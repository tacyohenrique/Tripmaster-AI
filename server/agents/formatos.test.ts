import { describe, expect, it } from "vitest";
import {
  experienciasSchema,
  hospedagemSchema,
  perfilSchema,
  transporteSchema,
} from "./formatos";
import { exemplo } from "./exemplo";

describe("formato de cada etapa", () => {
  it("aceita as respostas completas", () => {
    expect(perfilSchema.safeParse(exemplo.profile).success).toBe(true);
    expect(transporteSchema.safeParse(exemplo.transport).success).toBe(true);
    expect(hospedagemSchema.safeParse(exemplo.accommodation).success).toBe(true);
    expect(experienciasSchema.safeParse(exemplo.experiences).success).toBe(true);
  });

  it("recusa transporte sem dados", () => {
    expect(transporteSchema.safeParse({}).success).toBe(false);
    expect(
      transporteSchema.safeParse({ ...exemplo.transport, options: [] }).success
    ).toBe(false);
  });

  it("recusa número escrito como texto", () => {
    const [opcao] = exemplo.transport.options;
    expect(
      transporteSchema.safeParse({
        ...exemplo.transport,
        options: [{ ...opcao, total_brl: "R$ 1.600" }],
      }).success
    ).toBe(false);
  });

  it("recusa recomendação que não está na lista", () => {
    expect(
      hospedagemSchema.safeParse({ ...exemplo.accommodation, recommended: 9 })
        .success
    ).toBe(false);
  });

  it("exige dizer quando o orçamento não foi informado", () => {
    const { budget_brl: _, ...semOrcamento } = exemplo.profile;
    expect(perfilSchema.safeParse(semOrcamento).success).toBe(false);
    expect(
      perfilSchema.safeParse({ ...semOrcamento, budget_brl: null }).success
    ).toBe(true);
  });
});
