import { beforeEach, expect, it, vi } from "vitest";
import { ETAPAS } from "@shared/etapas";
import { montarPedido } from "@shared/pedido";
import * as db from "../db";
import { RespostaCortada, runAgent } from "./base";
import { exemplo } from "./exemplo";
import { executePipeline } from "./pipeline";

vi.mock("./base", async importOriginal => ({
  ...(await importOriginal<typeof import("./base")>()),
  runAgent: vi.fn(),
}));
vi.mock("../db", () => ({
  updateSessionStatus: vi.fn(),
  updateSessionContext: vi.fn(),
  updateSessionResult: vi.fn(),
  updateSessionError: vi.fn(),
}));

const agente = vi.mocked(runAgent);
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(db.updateSessionStatus).mockResolvedValue(true);
});

const responder = async (id: string): Promise<unknown> =>
  structuredClone(
    { ...exemplo, orchestrator: "Resumo", presentation: "# Recife" }[id]
  );
const contextoDe = (id: string) =>
  agente.mock.calls.find(c => c[0] === id)?.[2] ?? "";

it("executa as etapas na ordem e salva o roteiro", async () => {
  agente.mockImplementation(responder);
  await executePipeline("s1", "Recife em julho");
  expect(agente.mock.calls.map(c => c[0])).toEqual(ETAPAS.map(e => e.id));
  const [, roteiro] = vi.mocked(db.updateSessionResult).mock.calls[0];
  expect(roteiro).toContain("# Recife");
  expect(roteiro).toContain("Os valores são estimativas.");
  expect(db.updateSessionStatus).toHaveBeenLastCalledWith("s1", "completed");
});

it("mostra a conta do servidor, com o total certo", async () => {
  agente.mockImplementation(responder);
  await executePipeline("s5", "Maragogi em julho");
  const [, roteiro] = vi.mocked(db.updateSessionResult).mock.calls[0];
  expect(roteiro).toContain("| **Total** | **R$ 2.585** |");
  expect(roteiro).toContain("- Levar lanche no passeio");
  expect(contextoDe("financial")).toContain('"total":2585');
});

it("pede o formato curto só na viagem longa", async () => {
  agente.mockImplementation(responder);
  await executePipeline("s6", "Maragogi em julho");
  expect(contextoDe("experiences")).not.toContain("Viagem longa");

  agente.mockClear();
  const pedido = montarPedido({ origem: "", dias: "30", texto: "Conhecer o Nordeste" });
  await executePipeline("s7", pedido);
  for (const etapa of ["experiences", "presentation"]) {
    expect(contextoDe(etapa)).toContain("Viagem longa: 30 dias");
  }
});

it("não mostra o erro técnico para a pessoa", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  agente.mockRejectedValue(new Error("groq respondeu 401: chave sk-123"));
  await executePipeline("s2", "Recife em julho");
  const [, mensagem] = vi.mocked(db.updateSessionError).mock.calls[0];
  expect(mensagem).toContain("Tente de novo");
  expect(mensagem).not.toContain("401");
  expect(db.updateSessionResult).not.toHaveBeenCalled();
});

it.each(["experiences", "presentation"])(
  "explica quando a etapa %s não coube",
  async etapa => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    agente.mockImplementation(async (id: string) => {
      if (id === etapa) {
        throw new Error("falhou", { cause: new RespostaCortada("cortada") });
      }
      return responder(id);
    });
    await executePipeline("s4", "Recife em julho");
    const [, mensagem] = vi.mocked(db.updateSessionError).mock.calls[0];
    expect(mensagem).toContain("menos dias");
    expect(db.updateSessionResult).not.toHaveBeenCalled();
  }
);

it("para de chamar a IA quando o roteiro é excluído", async () => {
  agente.mockResolvedValue("ok");
  vi.mocked(db.updateSessionStatus)
    .mockResolvedValueOnce(true)
    .mockResolvedValueOnce(false);
  await executePipeline("s3", "Recife em julho");
  expect(agente).toHaveBeenCalledTimes(1);
  expect(db.updateSessionError).not.toHaveBeenCalled();
});
