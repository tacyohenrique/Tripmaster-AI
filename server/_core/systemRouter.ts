import { TRPCError } from "@trpc/server";
import { conferirBanco } from "../db";
import { publicProcedure, router } from "./trpc";

export const systemRouter = router({
  /** Usada pelo Docker. Falha quando o banco não responde. */
  health: publicProcedure.query(async () => {
    try {
      await conferirBanco();
    } catch (cause) {
      console.error("[Banco] Sem resposta:", cause);
      throw new TRPCError({
        code: "SERVICE_UNAVAILABLE",
        message: "O banco de dados não respondeu",
        cause,
      });
    }
    return { ok: true };
  }),
});
