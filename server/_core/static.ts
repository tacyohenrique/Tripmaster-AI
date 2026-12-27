import express, { type Express, type RequestHandler } from "express";
import fs from "node:fs";
import path from "node:path";
import { brotliCompressSync, gzipSync } from "node:zlib";

const EXTENSOES = { br: ".br", gzip: ".gz" } as const;
type Codificacao = keyof typeof EXTENSOES;

/** A menor versão que o navegador aceita, ou null para o arquivo normal */
function escolher(req: express.Request): Codificacao | null {
  // Uma por vez: o navegador lista gzip primeiro, mas o br é menor
  if (req.acceptsEncodings("br")) return "br";
  return req.acceptsEncodings("gzip") ? "gzip" : null;
}

/** Troca o pedido pela cópia comprimida no build, quando ela existe. */
function usarComprimido(pasta: string): RequestHandler {
  const prontos = new Set(fs.readdirSync(pasta).map(nome => `/${nome}`));
  return (req, res, next) => {
    res.vary("Accept-Encoding");
    const codificacao = escolher(req);
    if (codificacao) {
      const comprimido = req.path + EXTENSOES[codificacao];
      if (prontos.has(comprimido)) {
        res.type(path.extname(req.path)).set("Content-Encoding", codificacao);
        req.url = comprimido;
      }
    }
    next();
  };
}

export function serveStatic(
  app: Express,
  pasta = path.resolve(import.meta.dirname, "public")
) {
  // Falha ao iniciar, e não no primeiro acesso, se faltar o pnpm build
  const pagina = fs.readFileSync(path.join(pasta, "index.html"));
  const paginas = { br: brotliCompressSync(pagina), gzip: gzipSync(pagina) };
  const assets = path.join(pasta, "assets");

  // O nome destes arquivos muda a cada versão, então o navegador pode guardá-los
  app.use(
    "/assets",
    usarComprimido(assets),
    express.static(assets, {
      immutable: true,
      maxAge: "1y",
      fallthrough: false,
    })
  );
  app.use(express.static(pasta, { index: false }));

  // As rotas das telas ficam no navegador
  app.get("*", (req, res) => {
    const codificacao = escolher(req);
    if (codificacao) res.set("Content-Encoding", codificacao);
    res
      .vary("Accept-Encoding")
      .set("Cache-Control", "no-cache")
      .type("html")
      .send(codificacao ? paginas[codificacao] : pagina);
  });
}
