import type { Experiencias, Hospedagem, Transporte } from "./formatos";

export interface Orcamento {
  itens: { categoria: string; valor: number }[];
  subtotal: number;
  /** 10% do subtotal, para imprevistos */
  reserva: number;
  total: number;
  /** Quanto a pessoa quer gastar, ou null se ela não disse */
  limite: number | null;
  /** Null quando não há orçamento para comparar */
  cabe: boolean | null;
}

const somar = (valores: number[]) => valores.reduce((a, b) => a + b, 0);

/** Soma as opções recomendadas. A IA sugere os preços, mas não faz a conta. */
export function calcularOrcamento(
  limite: number | null,
  transporte: Transporte,
  hospedagem: Hospedagem,
  experiencias: Experiencias
): Orcamento {
  const ida = transporte.options[transporte.recommended];
  const estadia = hospedagem.options[hospedagem.recommended];
  const itens = [
    { categoria: `Transporte (${ida.mode})`, valor: ida.total_brl },
    { categoria: "Transporte no destino", valor: transporte.local_transport.total_brl },
    {
      categoria: `Hospedagem (${estadia.type}, ${estadia.nights} noite${estadia.nights === 1 ? "" : "s"})`,
      valor: estadia.nightly_brl * estadia.nights,
    },
    { categoria: "Alimentação", valor: experiencias.food_total_brl },
    { categoria: "Passeios", valor: somar(experiencias.days.map(d => d.cost_brl)) },
  ].map(item => ({ ...item, valor: Math.round(item.valor) }));

  const subtotal = somar(itens.map(i => i.valor));
  const reserva = Math.round(subtotal * 0.1);
  const total = subtotal + reserva;
  return {
    itens,
    subtotal,
    reserva,
    total,
    limite,
    cabe: limite === null ? null : total <= limite,
  };
}

const reais = (valor: number) => `R$ ${Math.round(valor).toLocaleString("pt-BR")}`;
/** Barra e quebra de linha partiriam a tabela */
const celula = (texto: string) => texto.replace(/[|\r\n]+/g, " ").trim();

/** Escreve a parte "Quanto custa" do roteiro. */
export function escreverCustos(orcamento: Orcamento, economias: string[]) {
  const linhas = [
    ...orcamento.itens.map(i => [celula(i.categoria), reais(i.valor)]),
    ["Subtotal", reais(orcamento.subtotal)],
    ["Reserva para imprevistos (10%)", reais(orcamento.reserva)],
    ["**Total**", `**${reais(orcamento.total)}**`],
  ].map(colunas => `| ${colunas.join(" | ")} |`);

  const partes = [
    "## Quanto custa",
    ["| Categoria | Valor |", "|---|---:|", ...linhas].join("\n"),
  ];
  if (orcamento.limite !== null) {
    const diferenca = reais(Math.abs(orcamento.limite - orcamento.total));
    partes.push(
      orcamento.cabe
        ? `Cabe no orçamento de ${reais(orcamento.limite)}, com folga de ${diferenca}.`
        : `Passa do orçamento de ${reais(orcamento.limite)} em ${diferenca}.`
    );
  }
  if (economias.length > 0) {
    partes.push(
      `Para economizar:\n\n${economias.map(e => `- ${e.replace(/\s+/g, " ").trim()}`).join("\n")}`
    );
  }
  return partes.join("\n\n");
}
