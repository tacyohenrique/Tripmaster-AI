import { createHash } from "node:crypto";
import nodemailer from "nodemailer";
import type { User } from "../drizzle/schema";
import { updateUserResetToken } from "./db";
import { pedidosDeRecuperacao } from "./limites";

const UMA_HORA_MS = 60 * 60 * 1000;
const PRAZO_DO_ENVIO_MS = 15_000;

/** O banco guarda só o hash: quem ler a tabela não consegue usar o link */
export const hashDoToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

/** Endereço e acesso ao e-mail, ou null se a recuperação não foi configurada */
export function lerConfiguracaoDeEmail(env = process.env) {
  const { SMTP_USER, SMTP_PASS, APP_PUBLIC_URL } = env;
  if (!SMTP_USER || !SMTP_PASS || !APP_PUBLIC_URL) return null;
  return { usuario: SMTP_USER, senha: SMTP_PASS, endereco: APP_PUBLIC_URL };
}
type Configuracao = NonNullable<ReturnType<typeof lerConfiguracaoDeEmail>>;

/**
 * Envia o link sem ninguém esperar por ele, para a resposta não demorar mais
 * quando a conta existe. Só o envio que deu certo ocupa o limite de pedidos.
 */
export async function enviarLink(
  user: User & { email: string },
  { usuario, senha, endereco }: Configuracao
) {
  const token = crypto.randomUUID();
  const link = new URL("/reset-password", endereco);
  link.searchParams.set("token", token);

  try {
    await updateUserResetToken(
      user.id,
      hashDoToken(token),
      new Date(Date.now() + UMA_HORA_MS)
    );
    const transporte = nodemailer.createTransport({
      service: "gmail",
      auth: { user: usuario, pass: senha },
      connectionTimeout: PRAZO_DO_ENVIO_MS,
      greetingTimeout: PRAZO_DO_ENVIO_MS,
      socketTimeout: PRAZO_DO_ENVIO_MS,
    });
    await transporte.sendMail({
      from: usuario,
      to: user.email,
      subject: "TripMaster AI - Recuperação de Senha",
      html: `<p>Você solicitou a recuperação de senha.</p>
             <p>Clique no link abaixo para redefinir sua senha:</p>
             <a href="${link}">${link}</a>
             <p>Este link é válido por 1 hora.</p>`,
    });
  } catch (error) {
    pedidosDeRecuperacao.devolver(user.email.toLowerCase());
    // A mensagem do serviço de e-mail pode trazer o endereço da pessoa
    const { code, responseCode } = error as {
      code?: string;
      responseCode?: number;
    };
    console.error(
      `[E-mail] O link de recuperação não foi enviado: ${[code, responseCode].filter(Boolean).join(" ") || "motivo desconhecido"}`
    );
    // Um link anterior que ainda valia continua valendo
    await updateUserResetToken(
      user.id,
      user.resetToken,
      user.resetTokenExpiry
    ).catch(() => {});
  }
}
