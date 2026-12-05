-- CIVO — Migração 004: Cardápio genérico + regras de pizzaria e lanchonete (Etapa 2.3)

CREATE TABLE IF NOT EXISTS menu_settings (
  installation_id TEXT PRIMARY KEY,
  pizza_pricing_policy TEXT NOT NULL DEFAULT 'highest' CHECK (
    pizza_pricing_policy IN ('highest', 'average', 'proportional')
  ),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS menu_categories (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category_type TEXT NOT NULL DEFAULT 'standard' CHECK (
    category_type IN ('standard', 'pizza', 'burger', 'beverage', 'combo')
  ),
  sort_order INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS menu_products (
  id UUID PRIMARY KEY,
  category_id UUID NOT NULL REFERENCES menu_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  product_type TEXT NOT NULL DEFAULT 'standard' CHECK (
    product_type IN ('standard', 'pizza_flavor', 'burger', 'beverage', 'combo')
  ),
  base_price_cents INTEGER NOT NULL CHECK (base_price_cents >= 0),
  image_url TEXT NOT NULL DEFAULT '',
  ingredients JSONB NOT NULL DEFAULT '[]'::jsonb,
  variations JSONB NOT NULL DEFAULT '[]'::jsonb,
  available_from TEXT NOT NULL DEFAULT '',
  available_until TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_menu_products_category
  ON menu_products (category_id);

CREATE TABLE IF NOT EXISTS menu_addons (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  addon_type TEXT NOT NULL DEFAULT 'addon' CHECK (
    addon_type IN ('addon', 'crust', 'side', 'drink')
  ),
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pizza_sizes (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,
  max_flavors INTEGER NOT NULL DEFAULT 2 CHECK (
    max_flavors >= 1 AND max_flavors <= 4
  ),
  base_price_cents INTEGER NOT NULL DEFAULT 0 CHECK (base_price_cents >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
