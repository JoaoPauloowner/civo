-- CIVO — Migração 006: Pedidos e Itens de Pedido (Etapa 2.6)

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY,
  establishment_id TEXT NOT NULL,
  order_code TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'storefront' CHECK (
    channel IN ('storefront', 'counter', 'whatsapp', 'manual')
  ),
  status TEXT NOT NULL DEFAULT 'received' CHECK (
    status IN (
      'received',
      'confirmed',
      'preparing',
      'ready',
      'out_for_delivery',
      'delivered',
      'cancelled'
    )
  ),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  fulfillment_type TEXT NOT NULL CHECK (
    fulfillment_type IN ('delivery', 'pickup')
  ),
  delivery_address JSONB,
  payment_method TEXT NOT NULL CHECK (
    payment_method IN ('pix', 'credit_card', 'debit_card', 'cash')
  ),
  change_for_cents INTEGER,
  notes TEXT NOT NULL DEFAULT '',
  subtotal_cents INTEGER NOT NULL,
  discount_cents INTEGER NOT NULL DEFAULT 0,
  surcharge_cents INTEGER NOT NULL DEFAULT 0,
  delivery_fee_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (establishment_id, order_code)
);

CREATE INDEX IF NOT EXISTS idx_orders_establishment_created
  ON orders (establishment_id, created_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  establishment_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('pizza', 'burger', 'standard')),
  label TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity >= 1),
  unit_price_cents INTEGER NOT NULL,
  total_price_cents INTEGER NOT NULL,
  configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_items_order
  ON order_items (order_id);
