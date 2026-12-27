const AVISO =
  "Os valores são estimativas. Confirme preços e disponibilidade antes de comprar.";

/** Divide o Markdown em partes, cada uma começando no próprio título `##` */
const separarPartes = (texto: string) => texto.split(/^(?=## )/m);

/**
 * Fecha o texto da IA com o que não pode faltar nem sair errado:
 * a tabela de custos calculada pelo servidor e o aviso de estimativa.
 */
export function montarRoteiro(texto: string, custos: string): string {
  const partes = separarPartes(texto.replaceAll(AVISO, ""))
    // Se a IA escreveu a própria tabela, vale a do servidor
    .filter(parte => !/^## quanto custa/i.test(parte))
    .map(parte => parte.trim())
    .filter(Boolean);
  const antes = partes.findIndex(parte => /^## antes de viajar/i.test(parte));
  partes.splice(antes < 0 ? partes.length : antes, 0, custos);
  return `${[...partes, AVISO].join("\n\n")}\n`;
}
