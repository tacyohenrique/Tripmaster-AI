import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { appRouter, gerando } from "../routers";
import { createContext } from "./context";
import { markInterruptedSessions } from "../db";
import { conferirAmbiente, lerPorta } from "./ambiente";
import { ENV } from "./env";
import { inesperado, motivo } from "./erros";
import { serveStatic } from "./static";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

const ESPERA_DO_BANCO_MS = 5_000;

/** Se o banco ainda não respondeu, tenta de novo até conseguir. */
async function encerrarInterrompidos() {
  try {
    const total = await markInterruptedSessions([...gerando]);
    if (total > 0) {
      console.log(`${total} roteiro(s) interrompido(s) na última parada`);
    }
  } catch (error) {
    console.error("[Banco] Roteiros não verificados:", motivo(error));
    setTimeout(encerrarInterrompidos, ESPERA_DO_BANCO_MS).unref();
  }
}

async function startServer() {
  const { erros, avisos } = conferirAmbiente(process.env);
  avisos.forEach(aviso => console.warn(`[Configuração] ${aviso}`));
  erros.forEach(erro => console.error(`[Configuração] ${erro}`));
  // No desenvolvimento dá para abrir as telas sem banco
  if (ENV.isProduction && erros.length > 0) process.exit(1);

  await encerrarInterrompidos();

  const app = express();
  const server = createServer(app);
  app.disable("x-powered-by");
  // Sem proxy na frente, qualquer um poderia inventar o próprio endereço
  app.set("trust proxy", ENV.proxiesConfiaveis);
  app.use((_req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      // O link de recuperação leva o token no endereço
      "Referrer-Policy": "no-referrer",
    });
    next();
  });
  // As telas só enviam textos curtos
  app.use(express.json({ limit: "100kb" }));
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
      onError: ({ error, path }) => {
        if (inesperado(error)) console.error(`[${path}]`, motivo(error));
      },
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    const { setupVite } = await import("./vite");
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferida = lerPorta(process.env.PORT) ?? 3000;
  // Em produção, outra porta deixaria o endereço esperado fora do ar
  const porta = ENV.isProduction
    ? preferida
    : await findAvailablePort(preferida);
  if (porta !== preferida) {
    console.log(`A porta ${preferida} está ocupada. Usando a ${porta}`);
  }

  server.once("error", (error: NodeJS.ErrnoException) => {
    console.error(
      error.code === "EADDRINUSE"
        ? `[Servidor] A porta ${porta} já está em uso. Libere a porta ou mude PORT`
        : `[Servidor] Não foi possível abrir a porta ${porta}: ${error.message}`
    );
    process.exit(1);
  });
  server.listen(porta, () => {
    console.log(`Servidor em http://localhost:${porta}/`);
  });

  // Ao atualizar a versão, termina os pedidos em andamento antes de sair
  const encerrar = () => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.once("SIGTERM", encerrar);
  process.once("SIGINT", encerrar);
}

startServer().catch(error => {
  console.error(error);
  process.exit(1);
});
