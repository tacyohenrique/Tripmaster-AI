import { expect, it } from "vitest";
import { avisoViagemLonga, diasPorBloco } from "./viagemLonga";

it("só junta os dias quando a viagem passa de 10", () => {
  expect(avisoViagemLonga(10)).toBe("");
  expect(avisoViagemLonga(11)).toContain("blocos de 2");
  expect(avisoViagemLonga(30)).toContain("blocos de 3");
});

it("nunca passa de 10 blocos", () => {
  for (let dias = 1; dias <= 90; dias++) {
    expect(Math.ceil(dias / diasPorBloco(dias))).toBeLessThanOrEqual(10);
  }
});
