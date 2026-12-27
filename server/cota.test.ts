import { expect, it } from "vitest";
import { calcularCota, hojeNoRecife, lerLimites } from "./cota";

it("vira o dia à meia-noite do Recife, e não de Londres", () => {
  const as22h = Date.parse("2026-12-28T01:00:00Z");
  expect(hojeNoRecife(as22h)).toEqual({
    dia: "2026-12-27",
    liberaEm: new Date("2026-12-28T03:00:00Z"),
  });
  const meiaNoite = Date.parse("2026-12-28T03:00:00Z");
  expect(hojeNoRecife(meiaNoite).dia).toBe("2026-12-28");
});

it("lê os limites do ambiente e ignora valor errado", () => {
  expect(lerLimites({})).toEqual({ porPessoa: 5, geral: 100 });
  expect(
    lerLimites({ ROTEIROS_POR_DIA: "2", ROTEIROS_POR_DIA_TOTAL: "muitos" })
  ).toEqual({ porPessoa: 2, geral: 100 });
  expect(lerLimites({ ROTEIROS_POR_DIA: "0" }).porPessoa).toBe(0);
});

it("mostra o menor entre o que resta para a pessoa e para todos", () => {
  const limites = { porPessoa: 5, geral: 100 };
  expect(calcularCota({ pessoa: 2, geral: 10 }, limites).restam).toBe(3);
  expect(calcularCota({ pessoa: 0, geral: 99 }, limites).restam).toBe(1);
  expect(calcularCota({ pessoa: 0, geral: 100 }, limites)).toMatchObject({
    restam: 0,
    esgotado: true,
  });
  expect(calcularCota({ pessoa: 9, geral: 9 }, limites).restam).toBe(0);
});
