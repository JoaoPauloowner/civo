-- CIVO — Migração 002: Cadastro e configuração do estabelecimento (Etapa 2.1)

CREATE TABLE IF NOT EXISTS establishment_profile (
  installation_id TEXT PRIMARY KEY,
  trade_name TEXT NOT NULL,
  legal_name TEXT NOT NULL DEFAULT '',
  document_number TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL,
  address JSONB NOT NULL,
  operating_hours JSONB NOT NULL,
  default_prep_minutes INTEGER NOT NULL DEFAULT 35 CHECK (
    default_prep_minutes >= 5 AND default_prep_minutes <= 240
  ),
  pickup_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  delivery_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  default_delivery_fee_cents INTEGER NOT NULL DEFAULT 0 CHECK (
    default_delivery_fee_cents >= 0
  ),
  minimum_order_cents INTEGER NOT NULL DEFAULT 0 CHECK (
    minimum_order_cents >= 0
  ),
  delivery_areas JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_manually_closed BOOLEAN NOT NULL DEFAULT FALSE,
  closure_reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
