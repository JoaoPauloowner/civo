-- CIVO — Migração 005: Isolamento Multitenant por Estabelecimento (establishment_id + slug)

ALTER TABLE establishment_profile
  ADD COLUMN IF NOT EXISTS slug TEXT;

UPDATE establishment_profile
SET slug = LOWER(REGEXP_REPLACE(installation_id, '[^a-zA-Z0-9]+', '-', 'g'))
WHERE slug IS NULL OR slug = '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_establishment_profile_slug
  ON establishment_profile (slug);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS establishment_id TEXT NOT NULL DEFAULT 'inst_local_dev';

CREATE INDEX IF NOT EXISTS idx_users_establishment
  ON users (establishment_id);

ALTER TABLE menu_categories
  ADD COLUMN IF NOT EXISTS establishment_id TEXT NOT NULL DEFAULT 'inst_local_dev';

CREATE INDEX IF NOT EXISTS idx_menu_categories_establishment
  ON menu_categories (establishment_id);

ALTER TABLE menu_products
  ADD COLUMN IF NOT EXISTS establishment_id TEXT NOT NULL DEFAULT 'inst_local_dev';

CREATE INDEX IF NOT EXISTS idx_menu_products_establishment
  ON menu_products (establishment_id);

ALTER TABLE menu_addons
  ADD COLUMN IF NOT EXISTS establishment_id TEXT NOT NULL DEFAULT 'inst_local_dev';

CREATE INDEX IF NOT EXISTS idx_menu_addons_establishment
  ON menu_addons (establishment_id);

ALTER TABLE pizza_sizes
  ADD COLUMN IF NOT EXISTS establishment_id TEXT NOT NULL DEFAULT 'inst_local_dev';

CREATE INDEX IF NOT EXISTS idx_pizza_sizes_establishment
  ON pizza_sizes (establishment_id);
