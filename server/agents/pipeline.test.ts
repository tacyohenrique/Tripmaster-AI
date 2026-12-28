import { beforeEach, expect, it, vi } from "vitest";
import { ETAPAS } from "@shared/etapas";
import * as db from "../db";
import { runAgent } from "./base";
import { executePipeline } from "./pipeline";

vi.mock("./base", () => ({ runAgent: vi.fn() }));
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

it("executa as etapas na ordem e salva o roteiro", async () => {
  agente.mockImplementation(async (id: string) => {
    if (id === "accommodation") return {
      options: [{ type: "pousada", area: "Boa Viagem", total_brl: 400 }],
      recommended: 0,
    };
    return id === "presentation" ? "# Recife" : { budget_brl: 3000 };
  });
  await executePipeline("s1", "Recife em julho");
  expect(agente.mock.calls.map(c => c[0])).toEqual(ETAPAS.map(e => e.id));
  expect(db.updateSessionResult).toHaveBeenCalledWith("s1", "# Recife");
  expect(db.updateSessionStatus).toHaveBeenLastCalledWith("s1", "completed");
});

it("usa a mesma hospedagem no orçamento e na apresentação", async () => {
  agente.mockImplementation(async (id: string) => {
    if (id === "accommodation") return {
      options: [
        { type: "hotel", area: "Tambaú", total_brl: 600 },
        { type: "pousada", area: "Manaíra", total_brl: 400 },
      ],
      recommended: 1,
    };
    return {};
  });
  await executePipeline("s1", "João Pessoa em março");
  for (const id of ["financial", "presentation"]) {
    const context = agente.mock.calls.find(call => call[0] === id)?.[2];
    expect(context).toContain("Manaíra");
    expect(context).not.toContain("Tambaú");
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

it("para de chamar a IA quando o roteiro é excluído", async () => {
  agente.mockResolvedValue("ok");
  vi.mocked(db.updateSessionStatus)
    .mockResolvedValueOnce(true)
    .mockResolvedValueOnce(false);
  await executePipeline("s3", "Recife em julho");
  expect(agente).toHaveBeenCalledTimes(1);
  expect(db.updateSessionError).not.toHaveBeenCalled();
});
