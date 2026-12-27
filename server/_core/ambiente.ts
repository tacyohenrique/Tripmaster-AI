/** Confere a configuração ao iniciar, para o erro não aparecer só no uso. */
export function conferirAmbiente(env: NodeJS.ProcessEnv) {
  const erros: string[] = [];
  const avisos: string[] = [];

  if (!env.DATABASE_URL) erros.push("DATABASE_URL não foi configurada");
  if (!env.JWT_SECRET) {
    erros.push("JWT_SECRET não foi configurado: ninguém conseguiria entrar");
  }
  if (lerPorta(env.PORT) === null) {
    erros.push(`PORT precisa ser um número de 1 a 65535, e veio "${env.PORT}"`);
  }

  if (!env.GEMINI_API_KEY && !env.GROQ_API_KEY && !env.GROQ_API_KEYS) {
    avisos.push(
      "Nenhuma chave de IA configurada: os roteiros vão falhar. Preencha GEMINI_API_KEY ou GROQ_API_KEY"
    );
  }
  return { erros, avisos };
}

/** Porta escolhida, 3000 quando não há escolha, ou null se for inválida */
export function lerPorta(valor: string | undefined): number | null {
  if (!valor) return 3000;
  const porta = Number(valor);
  return Number.isInteger(porta) && porta >= 1 && porta <= 65535 ? porta : null;
}
