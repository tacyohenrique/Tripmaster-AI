import express from "express";
import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { brotliCompressSync, brotliDecompressSync, gunzipSync, gzipSync } from "node:zlib";
import { afterAll, beforeAll, expect, it } from "vitest";
import { serveStatic } from "./static";

const js = "console.log('oi');\n".repeat(200);
const pagina = "<!doctype html><title>TripMaster</title>";
let pasta: string;
let servidor: http.Server;

beforeAll(async () => {
  pasta = fs.mkdtempSync(path.join(os.tmpdir(), "tripmaster-"));
  fs.mkdirSync(path.join(pasta, "assets"));
  fs.writeFileSync(path.join(pasta, "index.html"), pagina);
  fs.writeFileSync(path.join(pasta, "assets/app.js"), js);
  fs.writeFileSync(path.join(pasta, "assets/app.js.br"), brotliCompressSync(js));
  fs.writeFileSync(path.join(pasta, "assets/app.js.gz"), gzipSync(js));
  const app = express();
  serveStatic(app, pasta);
  servidor = app.listen(0);
  await new Promise(resolve => servidor.once("listening", resolve));
});
afterAll(() => {
  servidor.close();
  fs.rmSync(pasta, { recursive: true });
});

// O fetch abre o arquivo sozinho. Aqui interessa o que passou pela rede
function pedir(caminho: string, aceita?: string) {
  const { port } = servidor.address() as AddressInfo;
  return new Promise<{ status?: number; cabecalhos: http.IncomingHttpHeaders; corpo: Buffer }>(
    (resolve, reject) => {
      const headers = aceita ? { "accept-encoding": aceita } : {};
      http
        .get({ port, path: caminho, headers }, res => {
          const partes: Buffer[] = [];
          res.on("data", parte => partes.push(parte));
          res.on("end", () =>
            resolve({ status: res.statusCode, cabecalhos: res.headers, corpo: Buffer.concat(partes) })
          );
        })
        .on("error", reject);
    }
  );
}

it.each([
  ["gzip, deflate, br", "br", brotliDecompressSync],
  ["gzip", "gzip", gunzipSync],
] as const)("com %s, envia o arquivo em %s", async (aceita, codificacao, abrir) => {
  for (const [caminho, original, tipo] of [
    ["/assets/app.js", js, "javascript"],
    ["/planner", pagina, "html"],
  ]) {
    const { cabecalhos, corpo } = await pedir(caminho, aceita);
    expect(cabecalhos["content-encoding"]).toBe(codificacao);
    expect(cabecalhos["content-type"]).toContain(tipo);
    expect(cabecalhos.vary).toContain("Accept-Encoding");
    expect(abrir(corpo).toString()).toBe(original);
  }
});

it.each([undefined, "identity", "br;q=0, gzip;q=0"])(
  "sem suporte (%s), envia o arquivo normal",
  async aceita => {
    const { cabecalhos, corpo } = await pedir("/assets/app.js", aceita);
    expect(cabecalhos["content-encoding"]).toBeUndefined();
    expect(cabecalhos["cache-control"]).toContain("immutable");
    expect(corpo.toString()).toBe(js);
  }
);

it("arquivo que não existe responde 404, e não a página", async () => {
  expect((await pedir("/assets/antigo.js", "br")).status).toBe(404);
});
