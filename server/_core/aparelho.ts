import { parse } from "cookie";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { getSessionCookieOptions } from "./cookies";
import { ENV } from "./env";

const NOME = "app_aparelho";
const UM_ANO_MS = 365 * 24 * 60 * 60 * 1000;
const conteudoSchema = z.object({ aparelho: z.string(), dono: z.number() });

/**
 * Identifica o navegador onde esta conta já entrou antes. Não serve para entrar:
 * só separa a contagem de senhas erradas da pessoa da contagem de estranhos.
 */
export function lerAparelho(req: Request, userId: number): string | null {
  const token = parse(req.headers.cookie ?? "")[NOME];
  if (!token || !ENV.cookieSecret) return null;
  try {
    const { aparelho, dono } = conteudoSchema.parse(
      jwt.verify(token, ENV.cookieSecret, { algorithms: ["HS256"] })
    );
    return dono === userId ? aparelho : null;
  } catch {
    return null;
  }
}

export function lembrarAparelho(req: Request, res: Response, userId: number) {
  if (lerAparelho(req, userId)) return;
  const token = jwt.sign(
    { aparelho: crypto.randomUUID(), dono: userId },
    ENV.cookieSecret,
    { expiresIn: UM_ANO_MS / 1000 }
  );
  res.cookie(NOME, token, {
    ...getSessionCookieOptions(req),
    maxAge: UM_ANO_MS,
  });
}
