import { expect, it } from "vitest";
import { exemplo } from "./exemplo";
import { calcularOrcamento, escreverCustos } from "./orcamento";

const calcular = (limite: number | null) =>
  calcularOrcamento(
    limite,
    exemplo.transport,
    exemplo.accommodation,
    exemplo.experiences
  );

it("soma as opções recomendadas e a reserva de 10%", () => {
  const orcamento = calcular(4000);
  // 300 + 160 + 3 x 250 + 800 + 340
  expect(orcamento.itens.map(i => i.valor)).toEqual([300, 160, 750, 800, 340]);
  expect(orcamento).toMatchObject({
    subtotal: 2350,
    reserva: 235,
    total: 2585,
    cabe: true,
  });
});

it("compara o total, com a reserva, e não o subtotal", () => {
  expect(calcular(2585).cabe).toBe(true);
  expect(calcular(2584).cabe).toBe(false);
  expect(calcular(null).cabe).toBeNull();
});

it("escreve a tabela e diz se cabe", () => {
  const texto = escreverCustos(calcular(4000), ["Levar\nlanche"]);
  expect(texto).toContain("| Hospedagem (pousada, 3 noites) | R$ 750 |");
  expect(texto).toContain("| **Total** | **R$ 2.585** |");
  expect(texto).toContain("Cabe no orçamento de R$ 4.000, com folga de R$ 1.415.");
  expect(texto).toContain("- Levar lanche");
  expect(escreverCustos(calcular(2000), [])).toContain("em R$ 585.");
  expect(escreverCustos(calcular(null), [])).not.toContain("orçamento de");
});

it("não deixa a resposta da IA quebrar a tabela", () => {
  const orcamento = calcular(null);
  orcamento.itens[0].categoria = "Transporte (carro | balsa\n)";
  const linha = escreverCustos(orcamento, []).split("\n")[4];
  expect(linha).toBe("| Transporte (carro   balsa ) | R$ 300 |");
});
