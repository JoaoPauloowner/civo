# Arquitetura — CIVO (Etapa 1)

## 1. Modelo de implantação: Instalação Independente

O CIVO adota **uma única base de código** implantada de forma independente para cada estabelecimento cliente (**single-tenant por instância**).

- **Sem multitenancy:** não há tabela compartilhada de múltiplos clientes na mesma instância nem isolamento lógico complexo nesta fase.
- **Parametrização por ambiente:** cada instalação define `CIVO_INSTALLATION_ID`, `CIVO_ESTABLISHMENT_NAME`, `CIVO_SEGMENT` (`pizzaria`, `lanchonete`, `misto`), `CIVO_NODE_ROLE` (`cloud` ou `local_contingency`) e `CIVO_NODE_ID`.
- **Núcleo único para dois segmentos:** pizzarias e lanchonetes compartilham o mesmo motor estrutural, variando por configuração de cardápio e fluxo de preparo (etapas futuras).

## 2. Estrutura de diretórios

```text
CIVO/
├── db/
│   └── migrations/
│       └── 001_foundation.sql       # Schema inicial (configuração + outbox de eventos)
├── docs/
│   ├── ARQUITETURA.md
│   └── SINCRONIZACAO.md
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── health/route.ts      # Diagnóstico real da API e do PostgreSQL
│   │   │   └── installation/route.ts# Metadados seguros da instalação
│   │   ├── modulos/[slug]/page.tsx  # Páginas estruturais dos 9 módulos
│   │   ├── layout.tsx
│   │   └── page.tsx                 # Painel administrativo inicial
│   ├── components/
│   │   └── AppShell.tsx             # Navegação responsiva (desktop, tablet e celular)
│   └── lib/
│       ├── config/installation.ts   # Leitura tipada da configuração da instância
│       ├── db/pool.ts               # Pool PostgreSQL e health check
│       ├── modules/registry.ts      # Registro oficial dos 9 módulos
│       └── sync/
│           ├── identifiers.ts       # UUIDv4, chaves de idempotência e códigos por nó
│           └── events.ts            # Envelope padrão de eventos de domínio
├── tests/
│   ├── unit/                        # Testes Vitest
│   └── e2e/                         # Testes Playwright
├── Dockerfile
├── docker-compose.yml
└── .env.example
```

## 3. Compatibilidade da stack

Todas as tecnologias propostas foram avaliadas e mantidas sem desvios:
- **Next.js 16 + TypeScript + Tailwind CSS 4:** compatível com Node.js 24 LTS e build `standalone` para Docker.
- **PostgreSQL (`pg`):** driver direto, sem dependência obrigatória de Supabase, permitindo controle total da camada de dados e futura replicação/sincronização com o nó local.
- **Vitest + Playwright:** configurados e separados em `tests/unit` e `tests/e2e`.
