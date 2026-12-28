import { expect, it } from "vitest";
import { retornoSeguro } from "../client/src/lib/rascunho";

it("só aceita destinos internos do planejador", () => {
  expect(retornoSeguro("/planner/abc-123")).toBe("/planner/abc-123");
  for (const path of ["https://example.org", "//example.org", "/planner/../login", "/planner/%2F%2Fexemplo", "/planner\\outro", null]) {
    expect(retornoSeguro(path)).toBe("/planner");
  }
});
