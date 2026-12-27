import type { TRPCError } from "@trpc/server";
import { ZodError } from "zod";

const MENSAGEM_DE_FALHA =
  "O servidor não conseguiu responder agora. Tente de novo em instantes.";

/** A causa de origem, sem o SQL e os dados da pessoa que vêm em volta dela */
export function motivo(error: unknown): string {
  let atual = error;
  while (atual instanceof Error && atual.cause instanceof Error) {
    atual = atual.cause;
  }
  if (!(atual instanceof Error)) return String(atual);
  const { code } = atual as NodeJS.ErrnoException;
  return code ? `${code}: ${atual.message}` : atual.message;
}

/** Falha que ninguém previu. As outras têm mensagem escrita para a pessoa. */
export const inesperado = (error: TRPCError) =>
  error.code === "INTERNAL_SERVER_ERROR" && error.cause !== undefined;

export function mensagemPublica(error: TRPCError) {
  // Campo inválido: sem isto, a tela mostraria a lista de erros em JSON
  if (error.code === "BAD_REQUEST" && error.cause instanceof ZodError) {
    return error.cause.issues[0]?.message ?? error.message;
  }
  return inesperado(error) ? MENSAGEM_DE_FALHA : error.message;
}
