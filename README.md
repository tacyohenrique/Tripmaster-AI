# TripMaster AI

**Português** · [English](README.en.md)

Planejador de viagens desenvolvido por TH7 para a disciplina de Residência em Software e IA. A versão original foi publicada no repositório de Higor. Esta edição parte daquela versão, no commit `c3d2b7e`.

O sistema recebe uma descrição da viagem e organiza o trabalho em etapas de perfil, destino, transporte, hospedagem, experiências, orçamento e apresentação. A interface permite acompanhar o andamento e consultar roteiros anteriores. Estimativas de custo e disponibilidade dependem dos dados usados durante a geração.

## Executar com Docker

Copie `.env.example` para `.env` e preencha `POSTGRES_PASSWORD`, `JWT_SECRET` e a chave do provedor de IA. Depois:

```sh
docker compose up -d --build
```

O Compose cria as tabelas antes de iniciar. Abra `http://localhost:3000`. Para publicar na internet, coloque um proxy com HTTPS na frente.

## Executar no computador

Use Node.js 22, pnpm 10.4.1 e PostgreSQL. Copie `.env.example` para `.env`, preencha `DATABASE_URL` e configure um valor exclusivo para `JWT_SECRET`. Defina o provedor em `LLM_PROVIDER` e informe `GEMINI_API_KEY` ou `GROQ_API_KEY` conforme a escolha. Para recuperação de senha por e-mail, configure `APP_PUBLIC_URL`, `SMTP_USER` e `SMTP_PASS`.

```sh
pnpm install --frozen-lockfile
pnpm build && pnpm db:migrate
pnpm dev
```

Abra `http://localhost:3000` ou a porta exibida no terminal.

## Como o roteiro é feito

Oito agentes trabalham em sequência. Cada um tem um prompt em `server/agents/prompts` e recebe o resultado dos anteriores. A ordem e os nomes ficam em `shared/etapas.ts`.

| Variável | Uso |
|---|---|
| `LLM_PROVIDER` | `gemini`, `groq` ou `auto`, que usa o Gemini |
| `GROQ_API_KEY` | Também serve de reserva quando a primeira tentativa falha |
| `GROQ_API_KEYS` | Várias chaves separadas por vírgula, alternadas no limite de uso |
| `GEMINI_MODEL`, `GROQ_MODEL` | Trocam o modelo sem mexer no código |

Cada pessoa gera um roteiro por vez. Se o servidor reiniciar no meio, o roteiro aparece como falha e pode ser refeito com um clique.

## Verificar

```sh
pnpm check
pnpm test
pnpm build
pnpm start
```

A suíte padrão usa respostas simuladas de Gemini e Groq e testa os agentes sem banco. `pnpm test:integration` exige um PostgreSQL descartável com as migrações aplicadas. `pnpm test:llm` é opcional, usa as chaves configuradas, faz chamadas reais ao provedor de IA e consome a cota dessa conta.

### Integração com PostgreSQL descartável

Em um terminal Bash com Docker, Node.js 22 e pnpm 10.4.1, execute na raiz após instalar as dependências. Use somente um banco local vazio. Se a porta 5432 estiver ocupada, libere outra porta e ajuste a URL antes de continuar.

```bash
(
  set -e
  id=$(docker run -d --rm -p 127.0.0.1:5432:5432 -e POSTGRES_DB=app_test -e POSTGRES_USER=runner -e POSTGRES_PASSWORD=local_test postgres:18)
  trap 'docker stop "$id"' EXIT
  for i in {1..60}; do
    if docker exec "$id" pg_isready -h 127.0.0.1 -U runner -d app_test; then break; fi
    sleep 2
  done
  docker exec "$id" pg_isready -h 127.0.0.1 -U runner -d app_test
  export DATABASE_URL="postgresql://runner:local_test@127.0.0.1:5432/app_test"
  pnpm db:migrate
  pnpm test:integration
)
```

Para o Neon, configure `DATABASE_URL` com a URL de conexão TLS no ambiente local. O banco do Compose é para uso local. Comece com um banco PostgreSQL vazio. A nova migração inicial substitui as migrações de MySQL e preserva a comparação de login sem distinção de caixa e acentos com ICU. Nunca execute a suíte de integração em produção.

[Trello público](https://trello.com/b/KWYtyD6I)
