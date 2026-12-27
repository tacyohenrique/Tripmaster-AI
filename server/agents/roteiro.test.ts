import { expect, it } from "vitest";
import { montarRoteiro } from "./roteiro";

it("coloca o aviso de estimativa uma vez só, com ou sem ajuda da IA", () => {
  const aviso = "Os valores são estimativas.";
  for (const texto of [
    "# Recife",
    "# Recife\n\nOs valores são estimativas. Confirme preços e disponibilidade antes de comprar.",
  ]) {
    const roteiro = montarRoteiro(texto);
    expect(roteiro.startsWith("# Recife\n\n")).toBe(true);
    expect(roteiro.split(aviso)).toHaveLength(2);
  }
});
