import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { Aviso } from "@/components/Aviso";
import { Markdown } from "@/components/Markdown";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Spinner } from "@/components/ui/spinner";
import { foiRecusado, mensagemDeErro } from "@/lib/erros";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { esperaDaConsulta } from "@shared/espera";
import { ETAPAS } from "@shared/etapas";
import { lerPedido, type Pedido } from "@shared/pedido";

interface RoteiroProps {
  sessionId: string;
  onNovo: () => void;
  onRefazer: (pedido: Pedido) => void;
}

const terminou = (status?: string) =>
  status === "completed" || status === "error";

export function Roteiro({ sessionId, onNovo, onRefazer }: RoteiroProps) {
  const utils = trpc.useUtils();
  const [abertoEm] = useState(Date.now);
  const consulta = trpc.sessions.get.useQuery(
    { sessionId },
    {
      // A própria consulta repetida já é a nova tentativa
      retry: false,
      refetchInterval: ({ state }) => {
        if (terminou(state.data?.status) || foiRecusado(state.error)) {
          return false;
        }
        if (!state.error) return esperaDaConsulta();
        return esperaDaConsulta(
          state.errorUpdatedAt - (state.dataUpdatedAt || abertoEm)
        );
      },
    }
  );
  const roteiro = consulta.data;
  const status = roteiro?.status;

  useEffect(() => {
    if (terminou(status)) void utils.sessions.list.invalidate();
  }, [status, utils]);

  // Sem internet, o navegador nem envia a consulta e ela fica parada
  const semConexao = consulta.isError || consulta.isPaused;

  if (!roteiro) {
    if (foiRecusado(consulta.error)) {
      return (
        <Aviso titulo="Não foi possível abrir o roteiro">
          <p>{mensagemDeErro(consulta.error)}</p>
          <Button onClick={onNovo}>Criar outro roteiro</Button>
        </Aviso>
      );
    }
    if (consulta.errorUpdateCount > 0 || consulta.isPaused) {
      return (
        <Aviso titulo="O servidor não respondeu">
          <p>O roteiro abre sozinho quando a conexão voltar.</p>
          <Button
            onClick={() => consulta.refetch()}
            aria-disabled={consulta.isFetching}
          >
            {consulta.isFetching ? "Tentando..." : "Tentar agora"}
          </Button>
        </Aviso>
      );
    }
    return (
      <Card className="p-8 items-center">
        <Spinner className="size-6" />
      </Card>
    );
  }

  if (status === "error") {
    return (
      <Aviso titulo="O roteiro não ficou pronto">
        <p>{roteiro.errorMessage}</p>
        <Button onClick={() => onRefazer(lerPedido(roteiro.inputText))}>
          <RotateCcw /> Tentar de novo
        </Button>
      </Aviso>
    );
  }

  if (status !== "completed" || !roteiro.result) {
    return (
      <Andamento
        etapa={roteiro.currentAgent}
        progresso={roteiro.progress}
        semConexao={semConexao}
      />
    );
  }

  const texto = roteiro.result;
  const copiar = () =>
    navigator.clipboard.writeText(texto).then(
      () => toast.success("Roteiro copiado"),
      () => toast.error("O navegador não permitiu copiar")
    );

  return (
    <div className="space-y-6">
      <Card className="p-5 sm:p-8 print:border-0 print:p-0 print:shadow-none">
        <Markdown>{texto}</Markdown>
      </Card>
      <div className="grid gap-3 sm:grid-cols-2 print:hidden">
        <Button size="lg" onClick={onNovo}>
          <Plus /> Criar outro roteiro
        </Button>
        <Button size="lg" variant="outline" onClick={() => window.print()}>
          <Printer /> Imprimir ou salvar em PDF
        </Button>
        <Button size="lg" variant="outline" onClick={copiar}>
          <Copy /> Copiar texto
        </Button>
        <Button
          size="lg"
          variant="outline"
          onClick={() => baixar(texto, roteiro.createdAt)}
        >
          <Download /> Baixar texto
        </Button>
      </div>
    </div>
  );
}

function baixar(texto: string, data: Date) {
  const url = URL.createObjectURL(
    new Blob([texto], { type: "text/plain;charset=utf-8" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `roteiro-tripmaster-${data.toISOString().slice(0, 10)}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}

function Andamento({
  etapa,
  progresso,
  semConexao,
}: {
  etapa: string | null;
  progresso: number;
  semConexao: boolean;
}) {
  const atual = Math.max(
    ETAPAS.findIndex(e => e.id === etapa),
    0
  );

  return (
    <Card className="gap-6 p-5 sm:p-8">
      <div>
        <h1 className="text-2xl font-bold mb-2">Montando seu roteiro</h1>
        <p className="text-muted-foreground">
          Você pode sair desta página. O roteiro continua sendo feito e aparece
          no histórico.
        </p>
      </div>
      <div role="status">
        {semConexao && (
          <p className="flex items-start gap-3 rounded-lg border border-primary/40 bg-primary/10 p-3 text-sm">
            <WifiOff className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              A conexão com o servidor caiu. O roteiro segue sendo feito e esta
              tela volta a atualizar sozinha.
            </span>
          </p>
        )}
      </div>
      <Progress value={progresso} aria-label="Progresso do roteiro" />
      <p className="sr-only" role="status">
        Etapa atual: {ETAPAS[atual].nome}
      </p>
      <ol className="grid gap-3 sm:grid-cols-2">
        {ETAPAS.map((e, i) => (
          <li
            key={e.id}
            aria-current={i === atual ? "step" : undefined}
            className={cn(
              "flex items-center gap-3",
              i > atual && "text-muted-foreground",
              i === atual && "font-medium"
            )}
          >
            <span
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full border text-xs",
                i < atual &&
                  "border-primary bg-primary text-primary-foreground",
                i === atual && "border-primary text-primary"
              )}
              aria-hidden
            >
              {i < atual ? (
                <Check className="size-4" />
              ) : i === atual ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                i + 1
              )}
            </span>
            {e.nome}
          </li>
        ))}
      </ol>
    </Card>
  );
}
