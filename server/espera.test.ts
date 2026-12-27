import { expect, it } from "vitest";
import { esperaDaConsulta } from "@shared/espera";

it("espera mais a cada falha, até um limite", () => {
  expect(esperaDaConsulta()).toBe(2000);
  let agora = 0;
  const esperas = Array.from({ length: 8 }, () => {
    const espera = esperaDaConsulta(agora);
    agora += espera;
    return espera;
  });
  expect(esperas).toEqual([...esperas].sort((a, b) => a - b));
  expect(esperas.at(-1)).toBe(15000);
});
