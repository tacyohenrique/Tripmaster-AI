import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { databaseConfig } from "./databaseConfig";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

// Aplica as migrações com o que já existe na imagem de produção, sem o drizzle-kit
async function aplicarMigracoes() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Configure DATABASE_URL");

  const conexao = new Client(databaseConfig(url));
  await conexao.connect();
  try {
    await migrate(drizzle(conexao), { migrationsFolder: "./drizzle" });
    console.log("Migrações aplicadas.");
  } finally {
    await conexao.end();
  }
}

aplicarMigracoes().catch(error => {
  console.error("Não foi possível aplicar as migrações:", error instanceof Error ? error.name : "erro");
  process.exitCode = 1;
});
