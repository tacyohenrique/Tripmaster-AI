import type { ReactNode } from "react";
import { AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/card";

/** Cartão que toma o lugar do conteúdo quando ele não pode aparecer. */
export function Aviso({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  return (
    <Card className="items-center gap-4 p-8 text-center" role="alert">
      <AlertCircle className="size-10 text-destructive" aria-hidden />
      <h1 className="text-xl font-semibold">{titulo}</h1>
      {children}
    </Card>
  );
}
