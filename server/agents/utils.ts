import type {
  Destinos,
  Experiencias,
  Hospedagem,
  Perfil,
  Transporte,
} from "./formatos";
import type { Orcamento } from "./orcamento";

export interface PipelineContext {
  orchestrator?: string;
  profile?: Perfil;
  destinations?: Destinos;
  transport?: Transporte;
  accommodation?: Hospedagem;
  experiences?: Experiencias;
  financial?: Orcamento & { economias: string[] };
  presentation?: string;
}

/** Junta em texto o que as etapas anteriores produziram, para a próxima ler. */
export function montarContexto(partes: Record<string, unknown>): string {
  return Object.entries(partes)
    .filter(([, valor]) => valor !== undefined && valor !== "")
    .map(([titulo, valor]) => {
      const texto = typeof valor === "string" ? valor : JSON.stringify(valor);
      return `## ${titulo}\n${texto}`;
    })
    .join("\n\n");
}
