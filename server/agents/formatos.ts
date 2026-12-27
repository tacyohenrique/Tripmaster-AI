import { z } from "zod";

const texto = z.string().trim().min(1);
const reais = z.number().nonnegative();
const lista = z.array(z.string()).default([]);

export const perfilSchema = z.object({
  origin: z.string().nullish(),
  destination_hint: z.string().nullish(),
  period: z.string().nullish(),
  days: z.number().int().positive(),
  travelers: z.object({
    adults: z.number().int().nonnegative(),
    children: z.number().int().nonnegative().default(0),
  }),
  budget_brl: z.number().positive().nullable(),
  style: lista,
  restrictions: lista,
  assumptions: lista,
});

export const destinosSchema = z.object({
  recommended: z.object({
    name: texto,
    reason: texto,
    climate: z.string().nullish(),
    attention: z.string().nullish(),
  }),
  alternatives: z
    .array(z.object({ name: texto, reason: z.string().nullish() }))
    .default([]),
});

/** `recommended` é a posição da opção escolhida, e ela precisa existir */
function opcoes<T extends z.ZodRawShape>(opcao: T) {
  return {
    options: z.array(z.object(opcao)).min(1),
    recommended: z.number().int().nonnegative(),
  };
}
const escolhaExiste = (dados: { options: unknown[]; recommended: number }) =>
  dados.recommended < dados.options.length;
const semEscolha = { message: "A opção recomendada não está na lista" };

export const transporteSchema = z
  .object({
    ...opcoes({
      mode: texto,
      duration: z.string().nullish(),
      total_brl: reais,
      notes: z.string().nullish(),
    }),
    local_transport: z.object({ description: texto, total_brl: reais }),
  })
  .refine(escolhaExiste, semEscolha);

export const hospedagemSchema = z
  .object(
    opcoes({
      type: texto,
      area: texto,
      nightly_brl: reais,
      nights: z.number().int().nonnegative(),
      reason: z.string().nullish(),
    })
  )
  .refine(escolhaExiste, semEscolha);

export const experienciasSchema = z.object({
  days: z
    .array(
      z.object({
        // "4 a 6" nas viagens longas
        day: z.union([z.number().int().positive(), texto]),
        theme: texto,
        morning: z.string().nullish(),
        afternoon: z.string().nullish(),
        evening: z.string().nullish(),
        cost_brl: reais,
      })
    )
    .min(1),
  food: z.string().nullish(),
  food_total_brl: reais,
});

export const economiaSchema = z.object({ savings: z.array(texto).max(5) });

export type Perfil = z.infer<typeof perfilSchema>;
export type Destinos = z.infer<typeof destinosSchema>;
export type Transporte = z.infer<typeof transporteSchema>;
export type Hospedagem = z.infer<typeof hospedagemSchema>;
export type Experiencias = z.infer<typeof experienciasSchema>;
