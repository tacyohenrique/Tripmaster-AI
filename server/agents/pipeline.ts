import type { Etapa } from "@shared/etapas";
import { lerPedido } from "@shared/pedido";
import { RespostaCortada, runAgent } from "./base";
import {
  destinosSchema,
  economiaSchema,
  experienciasSchema,
  hospedagemSchema,
  perfilSchema,
  transporteSchema,
} from "./formatos";
import { calcularOrcamento, escreverCustos } from "./orcamento";
import { montarRoteiro } from "./roteiro";
import {
  updateSessionStatus,
  updateSessionContext,
  updateSessionResult,
  updateSessionError,
} from "../db";
import { type PipelineContext, montarContexto } from "./utils";
import { avisoViagemLonga } from "./viagemLonga";

class RoteiroExcluido extends Error {}

/** Registra a etapa. Se a pessoa excluiu o roteiro, para antes de gastar mais IA. */
async function avancar(sessionId: string, etapa: Etapa) {
  if (!(await updateSessionStatus(sessionId, "processing", etapa))) {
    throw new RoteiroExcluido();
  }
}

/**
 * Executa as oito etapas em sequência. Em paralelo, os planos gratuitos de IA
 * recusam as chamadas por excesso de uso no mesmo minuto.
 */
export async function executePipeline(
  sessionId: string,
  userInput: string
): Promise<void> {
  const context: PipelineContext = {};
  const guardar = async (dados: PipelineContext) => {
    Object.assign(context, dados);
    await updateSessionContext(sessionId, context);
  };

  try {
    await avancar(sessionId, "orchestrator");
    const orchestrator = await runAgent("orchestrator", userInput);
    await guardar({ orchestrator });

    await avancar(sessionId, "profile");
    const profile = await runAgent(
      "profile",
      userInput,
      orchestrator,
      perfilSchema
    );
    // O campo do formulário vale mais que a leitura da IA
    const dias = Number(lerPedido(userInput).dias);
    if (dias > 0) profile.days = dias;
    await guardar({ profile });

    await avancar(sessionId, "destinations");
    const destinations = await runAgent(
      "destinations",
      userInput,
      montarContexto({ Perfil: profile }),
      destinosSchema
    );
    await guardar({ destinations });

    const base = { Perfil: profile, Destinos: destinations };
    const formatoCurto = avisoViagemLonga(profile.days);

    await avancar(sessionId, "transport");
    const transport = await runAgent(
      "transport",
      userInput,
      montarContexto(base),
      transporteSchema
    );
    await guardar({ transport });

    await avancar(sessionId, "accommodation");
    const accommodation = await runAgent(
      "accommodation",
      userInput,
      montarContexto(base),
      hospedagemSchema
    );
    await guardar({ accommodation });

    await avancar(sessionId, "experiences");
    const experiences = await runAgent(
      "experiences",
      userInput,
      montarContexto({ ...base, Tamanho: formatoCurto }),
      experienciasSchema
    );
    await guardar({ experiences });

    // A conta é do servidor. A IA só sugere onde economizar
    await avancar(sessionId, "financial");
    const orcamento = calcularOrcamento(
      profile.budget_brl,
      transport,
      accommodation,
      experiences
    );
    const { savings } = await runAgent(
      "financial",
      userInput,
      montarContexto({
        "Orçamento calculado": orcamento,
        Transporte: transport,
        Hospedagem: accommodation,
        "Dia a dia": experiences,
      }),
      economiaSchema
    );
    await guardar({ financial: { ...orcamento, economias: savings } });

    await avancar(sessionId, "presentation");
    const presentation = await runAgent(
      "presentation",
      userInput,
      montarContexto({
        Resumo: orchestrator,
        ...base,
        Transporte: transport,
        Hospedagem: accommodation,
        "Dia a dia": experiences,
        "Orçamento calculado": orcamento,
        Tamanho: formatoCurto,
      })
    );
    await guardar({ presentation });

    await updateSessionResult(
      sessionId,
      montarRoteiro(presentation, escreverCustos(orcamento, savings))
    );
    await updateSessionStatus(sessionId, "completed");
  } catch (error) {
    if (error instanceof RoteiroExcluido) return;
    // O motivo técnico fica no log. A pessoa recebe uma mensagem que ela entende
    console.error(`[Roteiro ${sessionId}]`, error);
    const cortado =
      error instanceof Error && error.cause instanceof RespostaCortada;
    await updateSessionError(
      sessionId,
      cortado
        ? "O roteiro ficou grande demais e não coube inteiro. Tente de novo com menos dias ou com um pedido mais curto."
        : "Não foi possível gerar o roteiro agora. Tente de novo em alguns minutos."
    );
  }
}
