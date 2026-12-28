export function databaseConfig(connectionString: string) {
  const url = new URL(connectionString);
  if (url.hostname.endsWith(".neon.tech")) {
    // A URL do painel usa sslmode=require. Exija também a validação do host.
    url.searchParams.set("sslmode", "verify-full");
    url.searchParams.delete("ssl");
    url.searchParams.delete("uselibpqcompat");
  }
  return { connectionString: url.toString(), enableChannelBinding: true };
}
