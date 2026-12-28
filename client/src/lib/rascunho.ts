import { PEDIDO_VAZIO, type Pedido } from "@shared/pedido";

const chave = (id: number) => `tripmaster:pedido:${id}`;

export function lerRascunho(id: number): Pedido {
  try {
    const raw = sessionStorage.getItem(chave(id));
    if (raw) {
      const data = JSON.parse(raw);
      if ([data.origem, data.dias, data.texto].every(value => typeof value === "string")) {
        return { origem: data.origem, dias: data.dias, texto: data.texto };
      }
    }
  } catch {
    // A navegação privada pode bloquear o armazenamento.
  }
  return PEDIDO_VAZIO;
}

export function salvarRascunho(id: number, pedido?: Pedido) {
  try {
    if (pedido) sessionStorage.setItem(chave(id), JSON.stringify(pedido));
    else sessionStorage.removeItem(chave(id));
  } catch {
    // O formulário continua disponível em memória.
  }
}

export function retornoSeguro(value: string | null) {
  return value && /^\/planner(?:\/[a-zA-Z0-9_-]+)?$/.test(value) ? value : "/planner";
}
