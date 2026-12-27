const NORMAL_MS = 2_000;
const MAXIMA_MS = 15_000;

/**
 * Quanto esperar até consultar o roteiro de novo. Enquanto o servidor não
 * responde, a espera cresce junto com o tempo de queda.
 */
export function esperaDaConsulta(semRespostaHaMs = 0) {
  return Math.min(Math.max(semRespostaHaMs, NORMAL_MS), MAXIMA_MS);
}
