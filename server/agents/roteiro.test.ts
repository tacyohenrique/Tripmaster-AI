import { expect, it } from "vitest";
import { montarRoteiro } from "./roteiro";

const custos = "## Quanto custa\n\n| Total | R$ 2.585 |";

it("coloca o aviso de estimativa uma vez só, com ou sem ajuda da IA", () => {
  for (const texto of [
    "# Recife",
    "# Recife\n\nOs valores são estimativas. Confirme preços e disponibilidade antes de comprar.",
  ]) {
    const roteiro = montarRoteiro(texto, custos);
    expect(roteiro.startsWith("# Recife\n\n")).toBe(true);
    expect(roteiro.split("Os valores são estimativas.")).toHaveLength(2);
  }
});

it("troca a tabela da IA pela do servidor, no lugar certo", () => {
  const roteiro = montarRoteiro(
    "# Recife\n\n## Dia a dia\n\n### Dia 1\n\nPraia\n\n## Quanto custa\n\n| Total | R$ 9 |\n\n## Antes de viajar\n\n- Reservar",
    custos
  );
  expect(roteiro).not.toContain("R$ 9 ");
  const titulos = roteiro.match(/^##+ .+$/gm);
  expect(titulos).toEqual([
    "## Dia a dia",
    "### Dia 1",
    "## Quanto custa",
    "## Antes de viajar",
  ]);
});
