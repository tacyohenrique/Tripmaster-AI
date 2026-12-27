/** Até aqui, um dia por vez cabe com folga na resposta da IA */
const MAX_BLOCOS = 10;

/** Quantos dias entram em cada parte do dia a dia */
export function diasPorBloco(dias: number) {
  return Math.ceil(dias / MAX_BLOCOS);
}

/** Instrução para a viagem longa caber no tamanho da resposta */
export function avisoViagemLonga(dias: number): string {
  const bloco = diasPorBloco(dias);
  if (bloco === 1) return "";
  return `Viagem longa: ${dias} dias. Use o formato curto e junte os dias em blocos de ${bloco}, como "1 a ${bloco}". Cubra todos os dias, até o ${dias}, com uma frase por período.`;
}
