# CIVO — Central Inteligente de Vendas e Operações

Sistema próprio de vendas e operações para **pizzarias e lanchonetes**, com base de código única e implantação independente (single-tenant) por estabelecimento.

> **Estado atual:** Etapa 1 (Fundação Técnica). Os módulos operacionais serão implementados incrementalmente nas etapas seguintes após validação.

## Stack adotada

- **Frontend e API própria:** Next.js (App Router) + TypeScript + Tailwind CSS
- **Banco de dados:** PostgreSQL (`pg`)
- **Testes:** Vitest (unitários) e Playwright (E2E)
- **Implantação:** Docker (`Dockerfile` + `docker-compose.yml`)

## Execução local

1. Copie o arquivo de exemplo de variáveis de ambiente:
   ```bash
   cp .env.example .env.local
   ```
2. Ajuste `CIVO_INSTALLATION_ID`, `CIVO_ESTABLISHMENT_NAME`, `CIVO_SEGMENT` (`pizzaria`, `lanchonete` ou `misto`) e `DATABASE_URL` (opcional na Etapa 1).
3. Instale as dependências e inicie o servidor de desenvolvimento:
   ```bash
   npm install
   npm run dev
   ```
4. Acesse [http://localhost:3000](http://localhost:3000).

## Comandos úteis

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | Inicia o servidor de desenvolvimento |
| `npm run build` | Gera o build de produção |
| `npm run start` | Executa o build de produção |
| `npm run lint` | Executa o ESLint |
| `npm run typecheck` | Verifica tipos TypeScript (`tsc --noEmit`) |
| `npm test` | Executa os testes unitários (Vitest) |
| `npm run test:e2e` | Executa os testes E2E (Playwright) |

## Execução com Docker

Quando o Docker estiver instalado e em execução no ambiente:

```bash
docker compose up --build -d
```

Isso iniciará o PostgreSQL 16 (aplicando automaticamente `db/migrations/001_foundation.sql`) e a aplicação CIVO na porta `3000`.

## Documentação técnica

- [Arquitetura do sistema](docs/ARQUITETURA.md)
- [Padrão de identificação e futura sincronização](docs/SINCRONIZACAO.md)
