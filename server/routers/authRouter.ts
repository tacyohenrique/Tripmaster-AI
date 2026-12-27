import { z } from "zod";
import bcrypt from "bcryptjs";
import { publicProcedure, router } from "../_core/trpc";
import { TRPCError } from "@trpc/server";
import { ENV } from "../_core/env";
import { abrirSessao, encerrarSessao } from "../_core/session";
import { lembrarAparelho, lerAparelho } from "../_core/aparelho";
import {
  cadastrosPorEndereco,
  contarTentativaDeLogin,
  pedidosDeRecuperacao,
  tentativasDeLogin,
} from "../limites";
import {
  getUserByEmailOrUsername,
  createUserLocal,
  updatePasswordByResetToken,
  getUserByResetToken,
} from "../db";
import { enviarLink, hashDoToken, lerConfiguracaoDeEmail } from "../recuperacao";

const emailSchema = z.string().trim().toLowerCase().email("Email inválido");
// O bcrypt ignora o que passa de 72 bytes
const senhaSchema = z
  .string()
  .min(8, "A senha precisa ter pelo menos 8 caracteres")
  .refine(
    senha => new TextEncoder().encode(senha).length <= 72,
    "A senha é longa demais"
  );
/** Comparar com ela gasta o mesmo tempo que conferir uma senha de verdade */
const SENHA_DE_NINGUEM = bcrypt.hashSync(crypto.randomUUID(), 10);

export const authRouter = router({
  /** Quem está conectado, ou null */
  me: publicProcedure.query(({ ctx }) => ctx.user),

  register: publicProcedure
    .input(
      z.object({
        email: emailSchema,
        // Sem @, para ninguém se cadastrar com o e-mail de outra pessoa
        username: z
          .string()
          .trim()
          .min(3, "Nome de usuário muito curto")
          .max(30, "Nome de usuário muito longo")
          .regex(
            /^[\p{L}\p{N}._-]+$/u,
            "Use letras, números, ponto, hífen ou sublinhado no nome de usuário"
          ),
        password: senhaSchema,
      })
    )
    .mutation(async ({ input, ctx }) => {
      const existingUser = await getUserByEmailOrUsername(input.email);
      const existingUserByName = await getUserByEmailOrUsername(input.username);

      if (existingUser || existingUserByName) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Email ou nome de usuário já em uso",
        });
      }

      const endereco = ctx.req.ip ?? "desconhecido";
      if (!cadastrosPorEndereco.tentar(endereco)) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message:
            "Muitas contas criadas nesta rede. Tente de novo daqui a uma hora.",
        });
      }

      const passwordHash = await bcrypt.hash(input.password, 10);

      let id: number;
      try {
        id = await createUserLocal({
          email: input.email,
          username: input.username,
          password: passwordHash,
        });
      } catch (error) {
        cadastrosPorEndereco.devolver(endereco);
        // Dois cadastros iguais ao mesmo tempo: o banco recusa o segundo
        const causa = error instanceof Error ? error.cause ?? error : error;
        if ((causa as { code?: string }).code !== "ER_DUP_ENTRY") throw error;
        throw new TRPCError({
          code: "CONFLICT",
          message: "Email ou nome de usuário já em uso",
        });
      }

      if (ENV.cookieSecret) {
        abrirSessao(ctx.req, ctx.res, { id, sessionVersion: 1 });
        lembrarAparelho(ctx.req, ctx.res, id);
      }
      return { id, email: input.email, username: input.username };
    }),

  login: publicProcedure
    .input(
      z.object({
        identifier: z
          .string()
          .min(1, "Email ou usuário obrigatório")
          .max(320, "Email ou usuário muito longo"),
        password: z.string().min(1, "Senha obrigatória"),
      })
    )
    .mutation(async ({ input, ctx }) => {
      if (!ENV.cookieSecret) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Autenticação indisponível.",
        });
      }
      const user = await getUserByEmailOrUsername(input.identifier);
      // A mesma conta pode ser escrita de vários jeitos: e-mail, usuário, acento
      const aparelho = user && lerAparelho(ctx.req, user.id);
      // Quem erra de fora não bloqueia o aparelho onde a pessoa já entrou
      const chave = aparelho
        ? `aparelho:${aparelho}`
        : user
          ? `conta:${user.id}`
          : `nome:${input.identifier.toLowerCase()}`;
      // Conta antes de conferir a senha, que é demorado
      contarTentativaDeLogin(chave);

      const isValid = await bcrypt.compare(
        input.password,
        user?.password ?? SENHA_DE_NINGUEM
      );

      if (!user?.password || !isValid) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: "Credenciais inválidas",
        });
      }

      tentativasDeLogin.limpar(chave);

      abrirSessao(ctx.req, ctx.res, user);
      lembrarAparelho(ctx.req, ctx.res, user.id);
      return { id: user.id, email: user.email, username: user.username };
    }),

  logout: publicProcedure.mutation(({ ctx }) => {
    encerrarSessao(ctx.req, ctx.res);
    return { success: true };
  }),

  recoverPassword: publicProcedure
    .input(
      z.object({
        email: emailSchema,
      })
    )
    .mutation(async ({ input }) => {
      const configuracao = lerConfiguracaoDeEmail();
      if (!configuracao) {
        throw new TRPCError({
          code: "INTERNAL_SERVER_ERROR",
          message: "Recuperação por e-mail indisponível.",
        });
      }

      // A resposta é a mesma com ou sem conta, dentro ou fora do limite
      const user = await getUserByEmailOrUsername(input.email);
      const email = user?.email?.toLowerCase();
      if (user && email === input.email && pedidosDeRecuperacao.tentar(email)) {
        void enviarLink({ ...user, email }, configuracao);
      }
      return { success: true };
    }),

  resetPassword: publicProcedure
    .input(
      z.object({
        token: z.string(),
        newPassword: senhaSchema,
      })
    )
    .mutation(async ({ input, ctx }) => {
      const tokenHash = hashDoToken(input.token);
      const user = await getUserByResetToken(tokenHash);
      const tokenInvalido = new TRPCError({
        code: "BAD_REQUEST",
        message: "Token inválido ou expirado.",
      });

      if (!user || !user.resetTokenExpiry || new Date() > user.resetTokenExpiry) {
        throw tokenInvalido;
      }

      const passwordHash = await bcrypt.hash(input.newPassword, 10);

      // Outro envio do mesmo link pode ter chegado antes
      if (!(await updatePasswordByResetToken(tokenHash, passwordHash))) {
        throw tokenInvalido;
      }

      // Quem abriu o link provou que é dono da conta
      tentativasDeLogin.limpar(`conta:${user.id}`);
      if (ENV.cookieSecret) lembrarAparelho(ctx.req, ctx.res, user.id);
      return { success: true };
    }),
});
