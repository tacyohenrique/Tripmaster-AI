import { TRPCError } from "@trpc/server";
import { expect, it } from "vitest";
import { z } from "zod";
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

it("mostra o que está errado no campo, e não o JSON do erro", () => {
  const { error: cause } = z.string().min(3, "Nome muito curto").safeParse("a");
  const error = new TRPCError({ code: "BAD_REQUEST", cause });
  expect(mensagemPublica(error)).toBe("Nome muito curto");
});

it("registra o motivo sem os dados da pessoa", () => {
  expect(motivo(falhaDoBanco)).toBe("ECONNREFUSED: connect ECONNREFUSED");
  expect(motivo("texto")).toBe("texto");
});
