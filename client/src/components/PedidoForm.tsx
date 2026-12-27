import { useState, type FormEvent } from "react";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { mensagemDeErro } from "@/lib/erros";
import { trpc, type RouterOutputs } from "@/lib/trpc";
import {
  montarPedido,
  TEXTO_MAX,
  TEXTO_MIN,
  type Pedido,
} from "@shared/pedido";

interface PedidoFormProps {
  inicial: Pedido;
  onCriado: (sessionId: string) => void;
}

function descreverCota(cota: RouterOutputs["sessions"]["limite"]) {
  if (cota.restam > 0) {
    return cota.restam === 1
      ? "Resta 1 roteiro para hoje."
      : `Restam ${cota.restam} roteiros para hoje.`;
  }
  const dia = cota.liberaEm.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });
  const hora = cota.liberaEm.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const motivo = cota.esgotado
    ? "O TripMaster chegou ao limite de roteiros de hoje."
    : "Você já usou seus roteiros de hoje.";
  return `${motivo} Libera de novo em ${dia}, às ${hora}.`;
}

export function PedidoForm({ inicial, onCriado }: PedidoFormProps) {
  const [pedido, setPedido] = useState(inicial);
  const utils = trpc.useUtils();
  const criar = trpc.sessions.create.useMutation({
    onSuccess: ({ sessionId }) => {
      void utils.sessions.list.invalidate();
      onCriado(sessionId);
    },
    onError: error => toast.error(mensagemDeErro(error)),
    // Outra aba também gasta a cota do dia
    onSettled: () => utils.sessions.limite.invalidate(),
  });
  const { data: cota } = trpc.sessions.limite.useQuery();
  const semVaga = cota?.restam === 0;

  const mudar = (campo: keyof Pedido, valor: string) =>
    setPedido(atual => ({ ...atual, [campo]: valor }));

  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (semVaga) return;
    if (pedido.texto.trim().length < TEXTO_MIN) {
      toast.error(`Conte um pouco mais: pelo menos ${TEXTO_MIN} letras.`);
      return;
    }
    criar.mutate({ inputText: montarPedido(pedido) });
  };

  return (
    <Card className="p-5 sm:p-8">
      <form onSubmit={enviar} className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold mb-2">Descreva sua viagem</h1>
          <p className="text-muted-foreground">
            Escreva do seu jeito. Quanto mais detalhes, melhor o roteiro.
          </p>
        </div>

        <fieldset disabled={criar.isPending} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="origem">De onde você sai?</Label>
              <Input
                id="origem"
                placeholder="Ex.: Olinda, PE"
                maxLength={100}
                value={pedido.origem}
                onChange={e => mudar("origem", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dias">Quantos dias?</Label>
              <Input
                id="dias"
                type="number"
                inputMode="numeric"
                placeholder="Ex.: 5"
                min={1}
                max={30}
                value={pedido.dias}
                onChange={e => mudar("dias", e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="texto">Como você imagina a viagem?</Label>
            <Textarea
              id="texto"
              placeholder="Ex.: casal, em julho, casa de praia, descanso e bons jantares. Até R$ 3.000."
              className="min-h-36"
              maxLength={TEXTO_MAX}
              required
              value={pedido.texto}
              onChange={e => mudar("texto", e.target.value)}
              onKeyDown={e => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              aria-describedby="texto-ajuda"
            />
            <p
              id="texto-ajuda"
              className="flex justify-between gap-4 text-sm text-muted-foreground"
            >
              <span>
                Diga destino, mês, orçamento, número de pessoas e estilo.
              </span>
              <span className="shrink-0 tabular-nums">
                {pedido.texto.length}/{TEXTO_MAX}
              </span>
            </p>
          </div>
        </fieldset>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={criar.isPending || semVaga}
          aria-describedby="cota"
        >
          {criar.isPending ? <Loader2 className="animate-spin" /> : <Send />}
          {criar.isPending ? "Enviando..." : "Gerar roteiro"}
        </Button>
        <p
          id="cota"
          role="status"
          className="text-center text-sm text-muted-foreground"
        >
          {cota && descreverCota(cota)}
        </p>
      </form>
    </Card>
  );
}
