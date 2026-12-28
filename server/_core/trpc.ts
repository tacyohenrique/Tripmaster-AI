import { initTRPC, TRPCError } from "@trpc/server";
import { ZodError } from "zod";
import superjson from "superjson";
import type { TrpcContext } from "./context";

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ error, shape }) {
    const fields: Record<string, string> = {};
    if (error.cause instanceof ZodError) {
      for (const issue of error.cause.issues) {
        const field = issue.path[0];
        if (typeof field === "string") fields[field] ??= issue.message;
      }
    }
    let message = Object.values(fields)[0] ?? shape.message;
    if (error.code === "INTERNAL_SERVER_ERROR") {
      console.error("[TripMaster]", shape.data.path, error.cause ?? error);
      message = "Não foi possível concluir a operação. Tente novamente em alguns minutos.";
    } else if (error.code === "BAD_REQUEST" && !Object.keys(fields).length && error.cause) {
      message = "Confira os dados enviados e tente novamente.";
    }
    const { stack: _stack, ...data } = shape.data;
    return { ...shape, message, data: { ...data, fields } };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

const isAuthed = t.middleware(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Sua sessão expirou. Entre de novo para continuar." });
  }
  return next({
    ctx: {
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(isAuthed);
