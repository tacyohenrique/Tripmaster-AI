const AVISO =
  "Os valores são estimativas. Confirme preços e disponibilidade antes de comprar.";

/** Fecha o texto da IA com o que não pode faltar, mesmo que ela esqueça. */
export function montarRoteiro(texto: string): string {
  const semAviso = texto.replaceAll(AVISO, "").trim();
  return `${semAviso}\n\n${AVISO}\n`;
}
