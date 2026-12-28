import { describe, expect, it, vi } from "vitest";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import { ENV } from "./_core/env";

vi.mock("./db", () => ({
  getUserByEmailOrUsername: async () => { throw new Error("detalhe interno SQL"); },
}));

async function request(path: string, input?: object) {
  const req = new Request(`http://localhost/api/trpc/${path}`, input ? {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ json: input }),
  } : undefined);
  const response = await fetchRequestHandler({
    endpoint: "/api/trpc", req, router: appRouter,
    createContext: () => ({ user: null, req: {} as TrpcContext["req"], res: {} as TrpcContext["res"] }),
  });
  return (await response.json()).error.json;
}

describe("erros devolvidos ao navegador", () => {
  it("separa os erros de campo e oculta a pilha", async () => {
    const error = await request("auth.register", { username: "nome com espaço", email: "incompleto", password: "á".repeat(37) });
    expect(error.data.fields).toMatchObject({
      username: expect.stringContaining("sem espaços"),
      email: "Informe um e-mail válido.",
      password: expect.stringContaining("72 bytes"),
    });
    expect(error.message).not.toContain("[");
    expect(error.data.stack).toBeUndefined();
  });

  it("mantém o erro do banco no servidor", async () => {
    const secret = ENV.cookieSecret;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      ENV.cookieSecret = "teste";
      const error = await request("auth.login", { identifier: "pessoa", password: "senha-de-teste" });
      expect(error.message).toContain("Tente novamente");
      expect(JSON.stringify(error)).not.toContain("SQL");
      expect(log).toHaveBeenCalled();
    } finally {
      ENV.cookieSecret = secret;
      log.mockRestore();
    }
  });

  it("orienta a entrar de novo quando a sessão venceu", async () => {
    const error = await request("sessions.list");
    expect(error.data.code).toBe("UNAUTHORIZED");
    expect(error.message).toContain("Entre de novo");
  });
});
