import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";
import { defineConfig, type Plugin } from "vite";

/** Grava uma cópia .br e outra .gz de cada JS e CSS, para o servidor só enviar */
function comprimirArquivos(): Plugin {
  return {
    name: "comprimir-arquivos",
    apply: "build",
    async writeBundle({ dir }, arquivos) {
      for (const nome of Object.keys(arquivos)) {
        if (!/\.(js|css)$/.test(nome)) continue;
        const destino = path.join(dir!, nome);
        const conteudo = await fs.readFile(destino);
        const br = await promisify(brotliCompress)(conteudo, {
          params: { [constants.BROTLI_PARAM_SIZE_HINT]: conteudo.length },
        });
        await fs.writeFile(`${destino}.br`, br);
        await fs.writeFile(
          `${destino}.gz`,
          await promisify(gzip)(conteudo, { level: 9 })
        );
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), comprimirArquivos()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "client", "src"),
      "@shared": path.resolve(import.meta.dirname, "shared"),
      "@assets": path.resolve(import.meta.dirname, "attached_assets"),
    },
  },
  envDir: path.resolve(import.meta.dirname),
  root: path.resolve(import.meta.dirname, "client"),
  publicDir: path.resolve(import.meta.dirname, "client", "public"),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    host: true,
    port: 5173,
    fs: {
      strict: false,
    },
  },
});