import { TRPCError } from "@trpc/server";
import { expect, it } from "vitest";
import { mensagemPublica, motivo } from "./erros";

const falhaDoBanco = new Error("Failed query: select ... params: ana@example.com", {
  cause: Object.assign(new Error("connect ECONNREFUSED"), {
    code: "ECONNREFUSED",
  }),
});

it("não mostra o comando do banco para a pessoa", () => {
  const error = new TRPCError({
    code: "INTERNAL_SERVER_ERROR",
    cause: falhaDoBanco,
  });
  expect(mensagemPublica(error)).toContain("Tente de novo");
  expect(mensagemPublica(error)).not.toContain("query");
});

it("mantém as mensagens escritas para a pessoa", () => {
  const message = "Recuperação por e-mail indisponível.";
  for (const code of ["INTERNAL_SERVER_ERROR", "CONFLICT"] as const) {
    expect(mensagemPublica(new TRPCError({ code, message }))).toBe(message);
  }
});

it("registra o motivo sem os dados da pessoa", () => {
  expect(motivo(falhaDoBanco)).toBe("ECONNREFUSED: connect ECONNREFUSED");
  expect(motivo("texto")).toBe("texto");
});
