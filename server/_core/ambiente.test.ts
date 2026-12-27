import { expect, it } from "vitest";
import { conferirAmbiente, lerPorta } from "./ambiente";

const completo = {
  DATABASE_URL: "mysql://teste",
  JWT_SECRET: "teste",
  GEMINI_API_KEY: "teste",
};

it("não reclama da configuração completa", () => {
  expect(conferirAmbiente(completo)).toEqual({ erros: [], avisos: [] });
});

it.each(["DATABASE_URL", "JWT_SECRET"] as const)("acusa a falta de %s", nome => {
  const { erros } = conferirAmbiente({ ...completo, [nome]: "" });
  expect(erros).toHaveLength(1);
  expect(erros[0]).toContain(nome);
});

it("só avisa quando falta a chave de IA", () => {
  const { erros, avisos } = conferirAmbiente({ ...completo, GEMINI_API_KEY: "" });
  expect(erros).toEqual([]);
  expect(avisos[0]).toContain("GEMINI_API_KEY");
  const comGroq = { ...completo, GEMINI_API_KEY: "", GROQ_API_KEYS: "a,b" };
  expect(conferirAmbiente(comGroq).avisos).toEqual([]);
});

it("confere a porta", () => {
  expect(lerPorta(undefined)).toBe(3000);
  expect(lerPorta("8080")).toBe(8080);
  for (const errada of ["abc", "0", "70000", "80.5"]) {
    expect(lerPorta(errada)).toBeNull();
  }
});
