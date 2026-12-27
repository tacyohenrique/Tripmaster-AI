const FUSO_DO_RECIFE_MS = 3 * 60 * 60 * 1000;
const DIA_MS = 24 * 60 * 60 * 1000;

/** O dia de hoje no Recife e a hora em que o próximo começa */
export function hojeNoRecife(agora = Date.now()) {
  const dia = new Date(agora - FUSO_DO_RECIFE_MS).toISOString().slice(0, 10);
  const inicio = Date.parse(`${dia}T00:00:00Z`) + FUSO_DO_RECIFE_MS;
  return { dia, liberaEm: new Date(inicio + DIA_MS) };
}

function lerNumero(valor: string | undefined, padrao: number) {
  const numero = Number(valor);
  return valor && Number.isInteger(numero) && numero >= 0 ? numero : padrao;
}

/** Limites do dia. Mudam pelo `.env`, sem mexer no código. */
export const lerLimites = (env = process.env) => ({
  porPessoa: lerNumero(env.ROTEIROS_POR_DIA, 5),
  geral: lerNumero(env.ROTEIROS_POR_DIA_TOTAL, 100),
});

export type Limites = ReturnType<typeof lerLimites>;

/** Quantos roteiros a pessoa ainda pode pedir hoje, e o que a impede */
export function calcularCota(
  usados: { pessoa: number; geral: number },
  limites: Limites
) {
  const daPessoa = Math.max(limites.porPessoa - usados.pessoa, 0);
  const doGeral = Math.max(limites.geral - usados.geral, 0);
  return {
    porPessoa: limites.porPessoa,
    restam: Math.min(daPessoa, doGeral),
    /** Acabou para todo mundo, e não só para esta pessoa */
    esgotado: doGeral === 0,
  };
}
