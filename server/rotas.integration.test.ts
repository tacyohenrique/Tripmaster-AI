import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sql } from "drizzle-orm";
import type { TrpcContext } from "./_core/context";
import { ENV } from "./_core/env";
import { lerSessao } from "./_core/session";
import { executePipeline } from "./agents/pipeline";
import {
  getDb,
  getSessionById,
  getUserByEmailOrUsername,
  markInterruptedSessions,
  updateSessionStatus,
} from "./db";
import { cadastrosPorEndereco } from "./limites";
import { appRouter } from "./routers";

if (
  !process.env.DATABASE_URL?.match(
    /^mysql:\/\/[^@]+@(localhost|127\.0\.0\.1)(:\d+)?\/app_test(\?|$)/
  )
) {
  throw new Error("Use um MySQL local descartável com o banco app_test");
}

const envio = vi.hoisted(() => vi.fn());
vi.mock("nodemailer", () => ({
  default: { createTransport: () => ({ sendMail: envio }) },
}));
vi.mock("./agents/pipeline", () => ({
  executePipeline: vi.fn().mockResolvedValue(undefined),
}));

const senha = "senha-de-teste";
let numero = 0;

function navegador(ip = "127.0.0.1") {
  const cookies = new Map<string, string>();
  const req = { headers: {}, protocol: "http", ip } as TrpcContext["req"];
  const res = {
    cookie: (nome: string, valor: string) => void cookies.set(nome, valor),
    clearCookie: (nome: string) => void cookies.delete(nome),
  } as unknown as TrpcContext["res"];
  return {
    async api() {
      req.headers.cookie = [...cookies].map(c => c.join("=")).join("; ");
      return appRouter.createCaller({ req, res, user: await lerSessao(req) });
    },
  };
}

/** O envio acontece depois da resposta */
async function lerLinkEnviado() {
  await vi.waitFor(() => expect(envio).toHaveBeenCalled());
  return envio.mock.lastCall![0].html.match(/token=([\w-]+)/)![1] as string;
}

async function novaConta() {
  const nome = `pessoa${++numero}`;
  const email = `${nome}@example.com`;
  const aba = navegador();
  await (await aba.api()).auth.register({ email, username: nome, password: senha });
  await (await aba.api()).auth.login({ identifier: nome, password: senha });
  return { nome, email, aba };
}

beforeEach(async () => {
  ENV.cookieSecret = "segredo-so-para-testes";
  envio.mockReset();
  cadastrosPorEndereco.limpar("127.0.0.1");
  const db = await getDb();
  await db!.execute(sql`delete from sessions`);
  await db!.execute(sql`delete from daily_usage`);
  await db!.execute(sql`delete from users`);
});

describe("acesso", () => {
  it("entra, reconhece a pessoa e sai", async () => {
    const { nome, aba } = await novaConta();
    expect(await (await aba.api()).auth.me()).toMatchObject({ username: nome });
    await (await aba.api()).auth.logout();
    expect(await (await aba.api()).auth.me()).toBeNull();
  });

  it("recusa e-mail repetido, inclusive em cadastros simultâneos", async () => {
    const api = await navegador().api();
    const cadastro = (username: string) =>
      api.auth.register({ email: "Ana@example.com", username, password: senha });
    const resultados = await Promise.allSettled([
      cadastro("ana.um"),
      cadastro("ana.dois"),
    ]);
    expect(resultados.filter(r => r.status === "fulfilled")).toHaveLength(1);
    await expect(cadastro("ana.tres")).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("não aceita um e-mail como nome de usuário", async () => {
    const api = await navegador().api();
    await expect(
      api.auth.register({
        email: "bia@example.com",
        username: "outra@example.com",
        password: senha,
      })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("troca a senha uma vez pelo link e encerra as sessões abertas", async () => {
    vi.stubEnv("SMTP_USER", "teste");
    vi.stubEnv("SMTP_PASS", "teste");
    vi.stubEnv("APP_PUBLIC_URL", "https://example.com");
    const { email, aba } = await novaConta();
    const api = await navegador().api();
    await api.auth.recoverPassword({ email });

    const token = await lerLinkEnviado();
    const user = await getUserByEmailOrUsername(email);
    expect(user!.resetToken).not.toBe(token);

    await api.auth.resetPassword({ token, newPassword: "outra-senha" });
    expect(await (await aba.api()).auth.me()).toBeNull();
    await expect(
      api.auth.resetPassword({ token, newPassword: "mais-uma-senha" })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    vi.unstubAllEnvs();
  });
});

describe("limites", () => {
  const erros = (resultados: PromiseSettledResult<unknown>[], code: string) =>
    resultados.filter(r => r.status === "rejected" && r.reason.code === code)
      .length;

  it("confere no máximo 5 senhas, mesmo com tentativas simultâneas", async () => {
    const { nome } = await novaConta();
    const api = await navegador().api();
    const resultados = await Promise.allSettled(
      Array.from({ length: 20 }, (_, i) =>
        api.auth.login({ identifier: nome, password: `errada-${i}` })
      )
    );
    expect(erros(resultados, "UNAUTHORIZED")).toBe(5);
    expect(erros(resultados, "TOO_MANY_REQUESTS")).toBe(15);
  });

  it("quem erra de fora não tranca o dono da conta", async () => {
    const { nome, aba } = await novaConta();
    await (await aba.api()).auth.logout();
    const estranho = await navegador().api();
    for (let i = 0; i < 6; i++) {
      await estranho.auth
        .login({ identifier: nome, password: "errada" })
        .catch(() => {});
    }
    await expect(
      estranho.auth.login({ identifier: nome, password: senha })
    ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
    await expect(
      (await aba.api()).auth.login({ identifier: nome, password: senha })
    ).resolves.toMatchObject({ username: nome });
  });

  it("o aparelho conhecido também tem limite, e não vale para outra conta", async () => {
    const ana = await novaConta();
    const bia = await novaConta();
    const errar = async (nome: string) =>
      (await ana.aba.api()).auth.login({ identifier: nome, password: "errada" });
    for (const nome of [ana.nome, bia.nome]) {
      for (let i = 0; i < 5; i++) {
        await expect(errar(nome)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
      }
      await expect(errar(nome)).rejects.toMatchObject({
        code: "TOO_MANY_REQUESTS",
      });
    }
  });

  it("aceita uma turma inteira e barra a fila de cadastros", async () => {
    for (let i = 0; i < 60; i++) {
      cadastrosPorEndereco.registrar("10.0.0.7");
    }
    const cadastrar = async (ip: string) =>
      (await navegador(ip).api()).auth.register({
        email: `rede${++numero}@example.com`,
        username: `rede${numero}`,
        password: senha,
      });
    await expect(cadastrar("10.0.0.7")).rejects.toMatchObject({
      code: "TOO_MANY_REQUESTS",
    });
    await expect(cadastrar("10.0.0.8")).resolves.toBeDefined();
  });

  it("soma as tentativas por e-mail, usuário e variações do nome", async () => {
    const { nome, email } = await novaConta();
    const api = await navegador().api();
    const errar = (identifier: string) =>
      api.auth.login({ identifier, password: "errada" });
    // O MySQL trata acento e maiúscula como iguais ao procurar a conta
    for (const nomeUsado of [nome, email, nome.toUpperCase()]) {
      await expect(errar(nomeUsado)).rejects.toMatchObject({
        code: "UNAUTHORIZED",
      });
    }
    const comAcento = nome.replace("pessoa", "pessoá");
    await expect(errar(comAcento)).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
    await expect(errar(email)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    for (const nomeUsado of [nome, email, comAcento]) {
      await expect(errar(nomeUsado)).rejects.toMatchObject({
        code: "TOO_MANY_REQUESTS",
      });
    }
  });

  it("usa o link de recuperação uma vez, mesmo com dois envios juntos", async () => {
    vi.stubEnv("SMTP_USER", "teste");
    vi.stubEnv("SMTP_PASS", "teste");
    vi.stubEnv("APP_PUBLIC_URL", "https://example.com");
    const { email } = await novaConta();
    const api = await navegador().api();
    await api.auth.recoverPassword({ email });
    vi.unstubAllEnvs();
    const token = await lerLinkEnviado();
    const resultados = await Promise.allSettled(
      ["primeira-senha", "segunda-senha"].map(newPassword =>
        api.auth.resetPassword({ token, newPassword })
      )
    );
    expect(resultados.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(erros(resultados, "BAD_REQUEST")).toBe(1);
  });
});

describe("recuperação de senha", () => {
  const configurar = () => {
    vi.stubEnv("SMTP_USER", "teste");
    vi.stubEnv("SMTP_PASS", "teste");
    vi.stubEnv("APP_PUBLIC_URL", "https://example.com");
  };
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("responde igual com conta, sem conta e com o envio fora do ar", async () => {
    configurar();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { email } = await novaConta();
    const api = await navegador().api();
    envio.mockRejectedValue(new Error("fora do ar"));
    for (const endereco of [email, "ninguem@example.com"]) {
      await expect(
        api.auth.recoverPassword({ email: endereco })
      ).resolves.toEqual({ success: true });
    }
    await vi.waitFor(() => expect(envio).toHaveBeenCalledTimes(1));
  });

  it("não espera o envio para responder", async () => {
    configurar();
    const { email } = await novaConta();
    envio.mockReturnValue(new Promise(() => {}));
    const api = await navegador().api();
    await expect(api.auth.recoverPassword({ email })).resolves.toBeDefined();
    // Sem esperar, este envio cairia na contagem do próximo teste
    await vi.waitFor(() => expect(envio).toHaveBeenCalledTimes(1));
  });

  it("envio que falhou não gasta o limite, e o registro não mostra o endereço", async () => {
    configurar();
    const registro = vi.spyOn(console, "error").mockImplementation(() => {});
    const { email } = await novaConta();
    const api = await navegador().api();
    envio.mockRejectedValue(
      Object.assign(new Error(`550 ${email} recusado`), { code: "EENVELOPE" })
    );
    for (let i = 1; i <= 5; i++) {
      await api.auth.recoverPassword({ email });
      await vi.waitFor(() => expect(registro).toHaveBeenCalledTimes(i));
    }
    expect(envio).toHaveBeenCalledTimes(5);
    expect(registro.mock.calls.flat().join()).toContain("EENVELOPE");
    expect(registro.mock.calls.flat().join()).not.toContain(email);

    // O serviço voltou: três envios saem e o quarto espera
    envio.mockReset().mockResolvedValue(undefined);
    for (let i = 0; i < 4; i++) await api.auth.recoverPassword({ email });
    await vi.waitFor(() => expect(envio).toHaveBeenCalledTimes(3));
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(envio).toHaveBeenCalledTimes(3);
  });

  it("o link anterior continua valendo se o novo não saiu", async () => {
    configurar();
    const registro = vi.spyOn(console, "error").mockImplementation(() => {});
    const { email } = await novaConta();
    const api = await navegador().api();
    await api.auth.recoverPassword({ email });
    const token = await lerLinkEnviado();
    const antes = (await getUserByEmailOrUsername(email))!.resetToken;

    envio.mockRejectedValue(new Error("fora do ar"));
    await api.auth.recoverPassword({ email });
    await vi.waitFor(() => expect(registro).toHaveBeenCalled());
    await vi.waitFor(async () =>
      expect((await getUserByEmailOrUsername(email))!.resetToken).toBe(antes)
    );
    await expect(
      api.auth.resetPassword({ token, newPassword: "outra-senha" })
    ).resolves.toEqual({ success: true });
  });
});

describe("servidor", () => {
  it("a checagem consulta o banco", async () => {
    const api = await navegador().api();
    await expect(api.system.health()).resolves.toEqual({ ok: true });
  });
});

describe("roteiros", () => {
  const pedido = { inputText: "Quero conhecer Recife em julho" };

  it("exige uma conta", async () => {
    const api = await navegador().api();
    await expect(api.sessions.list()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("não mostra nem exclui o roteiro de outra pessoa", async () => {
    const ana = await (await novaConta()).aba.api();
    const bia = await (await novaConta()).aba.api();
    const { sessionId } = await ana.sessions.create(pedido);
    for (const acao of [bia.sessions.get, bia.sessions.delete]) {
      await expect(acao({ sessionId })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    }
    expect(await bia.sessions.list()).toEqual([]);
    expect(await ana.sessions.list()).toHaveLength(1);
  });

  it("gera um por vez, mesmo com dois cliques", async () => {
    vi.mocked(executePipeline).mockClear();
    const api = await (await novaConta()).aba.api();
    const resultados = await Promise.allSettled([
      api.sessions.create(pedido),
      api.sessions.create(pedido),
    ]);
    expect(resultados.filter(r => r.status === "fulfilled")).toHaveLength(1);
    expect(executePipeline).toHaveBeenCalledTimes(1);

    const [{ sessionId }] = await api.sessions.list();
    await updateSessionStatus(sessionId, "completed");
    await expect(api.sessions.create(pedido)).resolves.toBeDefined();
  });

  it("excluir o roteiro não libera outro enquanto a IA ainda trabalha", async () => {
    let terminar = () => {};
    vi.mocked(executePipeline).mockImplementationOnce(
      () => new Promise<void>(resolve => (terminar = resolve))
    );
    const api = await (await novaConta()).aba.api();
    const { sessionId } = await api.sessions.create(pedido);
    await api.sessions.delete({ sessionId });
    await expect(api.sessions.create(pedido)).rejects.toMatchObject({
      code: "CONFLICT",
    });
    terminar();
    await expect(api.sessions.create(pedido)).resolves.toBeDefined();
  });

  it("conta os roteiros do dia, mesmo os excluídos", async () => {
    vi.stubEnv("ROTEIROS_POR_DIA", "2");
    const api = await (await novaConta()).aba.api();
    for (const restam of [1, 0]) {
      const { sessionId } = await api.sessions.create(pedido);
      await api.sessions.delete({ sessionId });
      // A vaga da IA só é devolvida no próximo ciclo
      await new Promise(resolve => setImmediate(resolve));
      expect(await api.sessions.limite()).toMatchObject({ porPessoa: 2, restam });
    }
    await expect(api.sessions.create(pedido)).rejects.toMatchObject({
      code: "TOO_MANY_REQUESTS",
    });
    expect((await api.sessions.limite()).esgotado).toBe(false);
    vi.unstubAllEnvs();
  });

  it("respeita o limite geral com pedidos simultâneos", async () => {
    vi.stubEnv("ROTEIROS_POR_DIA_TOTAL", "3");
    const contas = [];
    for (let i = 0; i < 6; i++) contas.push(await (await novaConta()).aba.api());
    const resultados = await Promise.allSettled(
      contas.map(api => api.sessions.create(pedido))
    );
    expect(resultados.filter(r => r.status === "fulfilled")).toHaveLength(3);
    for (const r of resultados) {
      if (r.status === "rejected") expect(r.reason.code).toBe("TOO_MANY_REQUESTS");
    }
    // Quem foi barrado não perde a vaga pessoal
    const sessoes = await Promise.all(contas.map(api => api.sessions.list()));
    const barrada = contas[sessoes.findIndex(lista => lista.length === 0)];
    expect(await barrada.sessions.limite()).toMatchObject({
      restam: 0,
      esgotado: true,
    });
    vi.unstubAllEnvs();
  });

  it("libera quem ficou preso quando o servidor parou", async () => {
    const api = await (await novaConta()).aba.api();
    const { sessionId } = await api.sessions.create(pedido);
    const { userId } = (await getSessionById(sessionId))!;
    // Quem está sendo atendido agora não pode ser interrompido
    expect(await markInterruptedSessions([userId])).toBe(0);
    expect(await markInterruptedSessions()).toBe(1);
    expect((await getSessionById(sessionId))?.status).toBe("error");
    await expect(api.sessions.create(pedido)).resolves.toBeDefined();
  });
});
