import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email("Informe um e-mail válido.");
export const senhaSchema = z.string()
  .min(8, "Use pelo menos 8 caracteres.")
  .refine(value => new TextEncoder().encode(value).length <= 72, "Use uma senha de até 72 bytes.");

export const cadastroSchema = z.object({
  email: emailSchema,
  username: z.string().trim()
    .min(3, "Use pelo menos 3 caracteres.")
    .max(30, "Use até 30 caracteres.")
    .regex(/^[\p{L}\p{N}._-]+$/u, "Use letras, números, ponto, hífen ou sublinhado, sem espaços."),
  password: senhaSchema,
});
