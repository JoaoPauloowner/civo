-- CIVO — Migração 001: Fundação técnica e preparação para sincronização
-- Modelo: instalação independente por estabelecimento (single-tenant).

CREATE TABLE IF NOT EXISTS installation_config (
  installation_id TEXT PRIMARY KEY,
  establishment_name TEXT NOT NULL,
  segment TEXT NOT NULL CHECK (segment IN ('pizzaria', 'lanchonete', 'misto')),
  node_role TEXT NOT NULL CHECK (node_role IN ('cloud', 'local_contingency')),
  node_id TEXT NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'America/Sao_Paulo',
  currency TEXT NOT NULL DEFAULT 'BRL',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tabela de Outbox para eventos de domínio (base para sincronização futura nuvem <-> nó local)
CREATE TABLE IF NOT EXISTS sync_outbox_events (
  event_id UUID PRIMARY KEY,
  installation_id TEXT NOT NULL,
  origin_node_id TEXT NOT NULL,
  aggregate_type TEXT NOT NULL CHECK (
    aggregate_type IN ('order', 'menu', 'establishment', 'kitchen', 'delivery')
  ),
  aggregate_id UUID NOT NULL,
  event_type TEXT NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  idempotency_key TEXT NOT NULL UNIQUE,
  payload JSONB NOT NULL,
  sync_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    sync_status IN ('pending', 'synced', 'conflict', 'failed')
  ),
  occurred_at TIMESTAMPTZ NOT NULL,
  synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sync_outbox_status_occurred
  ON sync_outbox_events (sync_status, occurred_at ASC);

CREATE INDEX IF NOT EXISTS idx_sync_outbox_aggregate
  ON sync_outbox_events (aggregate_type, aggregate_id);
