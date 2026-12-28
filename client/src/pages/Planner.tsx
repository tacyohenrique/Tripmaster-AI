import { useState } from "react";
import { LogOut, User } from "lucide-react";
import { useLocation, useParams } from "wouter";
import { Cabecalho } from "@/components/Cabecalho";
import { PedidoForm } from "@/components/PedidoForm";
import { Roteiro } from "@/components/Roteiro";
import { SessionHistory } from "@/components/SessionHistory";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { lerRascunho, salvarRascunho } from "@/lib/rascunho";
import type { Pedido } from "@shared/pedido";

export default function Planner() {
  const { logout, user } = useAuth();
  const { id } = useParams<{ id?: string }>();
  const [, navigate] = useLocation();
  const userId = user!.id;
  const [rascunho, setRascunho] = useState(() => lerRascunho(userId));

  const abrir = (sessionId: string) => navigate(`/planner/${sessionId}`);
  const novo = (pedido?: Pedido) => {
    if (pedido) salvarRascunho(userId, pedido);
    setRascunho(pedido ?? lerRascunho(userId));
    navigate("/planner");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-secondary print:bg-none">
      <Cabecalho>
        <span className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex">
          <User className="size-4" aria-hidden />
          {user?.username || user?.email}
        </span>
        <Button variant="outline" size="sm" onClick={logout}>
          <LogOut /> Sair
        </Button>
      </Cabecalho>

      <div className="container grid items-start gap-8 py-6 sm:py-12 lg:grid-cols-3 print:block print:p-0">
        <main className="lg:col-span-2">
          {id ? (
            <Roteiro
              key={id}
              sessionId={id}
              onNovo={() => novo()}
              onRefazer={novo}
            />
          ) : (
            <PedidoForm
              inicial={rascunho}
              onChange={pedido => {
                salvarRascunho(userId, pedido);
                setRascunho(pedido);
              }}
              onCriado={sessionId => {
                salvarRascunho(userId);
                setRascunho(lerRascunho(userId));
                abrir(sessionId);
              }}
            />
          )}
        </main>

        <aside className="lg:sticky lg:top-24 print:hidden">
          <Card className="gap-4 p-5">
            <h2 className="font-semibold">Histórico</h2>
            <SessionHistory
              currentSessionId={id ?? null}
              onSelectSession={abrir}
              onDeleted={excluido => excluido === id && novo()}
            />
          </Card>
        </aside>
      </div>
    </div>
  );
}
