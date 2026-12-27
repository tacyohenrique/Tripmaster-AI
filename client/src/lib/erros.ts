import { TRPCClientError } from "@trpc/client";

/** O servidor recebeu o pedido e recusou. Repetir não muda a resposta. */
export function foiRecusado(error: unknown) {
  return (
    error instanceof TRPCClientError && (error.data?.httpStatus ?? 500) < 500
  );
}

/** Texto para a pessoa. Sem resposta do servidor, o erro original é técnico. */
export function mensagemDeErro(error: unknown): string {
  if (error instanceof TRPCClientError && error.data) return error.message;
  return "Sem resposta do servidor. Confira a internet e tente de novo.";
}
