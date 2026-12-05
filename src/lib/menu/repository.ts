import type { InstallationConfig } from "../config/installation";
import type { DatabaseClient } from "../db/client";
import { createDomainEvent } from "../sync/events";
import { generateGlobalId } from "../sync/identifiers";
import {
  type AddonType,
  type CategoryType,
  type MenuAddon,
  type MenuCatalog,
  type MenuCategory,
  type MenuProduct,
  type PizzaPricingPolicy,
  type PizzaSize,
  type ProductIngredient,
  type ProductType,
  type ProductVariation,
  VALID_ADDON_TYPES,
  VALID_CATEGORY_TYPES,
  VALID_PIZZA_POLICIES,
  VALID_PRODUCT_TYPES,
} from "./schema";

function parseJson<T>(value: T | string): T {
  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

async function recordMenuEvent(
  client: DatabaseClient,
  config: InstallationConfig,
  aggregateId: string,
  eventType: string,
  payload: Record<string, unknown>,
) {
  const event = createDomainEvent({
    installationId: config.installationId,
    originNodeId: config.nodeId,
    aggregateType: "menu",
    aggregateId,
    eventType,
    payload,
  });

  await client.query(
    `
    INSERT INTO sync_outbox_events (
      event_id, installation_id, origin_node_id, aggregate_type,
      aggregate_id, event_type, schema_version, idempotency_key,
      payload, sync_status, occurred_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11)
    `,
    [
      event.eventId,
      event.installationId,
      event.originNodeId,
      event.aggregateType,
      event.aggregateId,
      event.eventType,
      event.schemaVersion,
      event.idempotencyKey,
      JSON.stringify(event.payload),
      event.syncStatus,
      event.occurredAt,
    ],
  );
}

export async function getFullMenuCatalog(
  client: DatabaseClient,
  config: InstallationConfig,
): Promise<MenuCatalog> {
  const settingsRes = await client.query<{
    pizza_pricing_policy: PizzaPricingPolicy;
  }>(
    "SELECT pizza_pricing_policy FROM menu_settings WHERE installation_id = $1 LIMIT 1",
    [config.installationId],
  );

  const categoriesRes = await client.query<{
    id: string;
    name: string;
    description: string;
    category_type: CategoryType;
    sort_order: number;
    active: boolean;
  }>(
    "SELECT id, name, description, category_type, sort_order, active FROM menu_categories WHERE establishment_id = $1 ORDER BY sort_order ASC, created_at ASC",
    [config.installationId],
  );

  const productsRes = await client.query<{
    id: string;
    category_id: string;
    name: string;
    description: string;
    product_type: ProductType;
    base_price_cents: number;
    image_url: string;
    ingredients: ProductIngredient[] | string;
    variations: ProductVariation[] | string;
    available_from: string;
    available_until: string;
    active: boolean;
  }>(
    "SELECT id, category_id, name, description, product_type, base_price_cents, image_url, ingredients, variations, available_from, available_until, active FROM menu_products WHERE establishment_id = $1 ORDER BY created_at ASC",
    [config.installationId],
  );

  const addonsRes = await client.query<{
    id: string;
    name: string;
    addon_type: AddonType;
    price_cents: number;
    active: boolean;
  }>(
    "SELECT id, name, addon_type, price_cents, active FROM menu_addons WHERE establishment_id = $1 ORDER BY created_at ASC",
    [config.installationId],
  );

  const sizesRes = await client.query<{
    id: string;
    name: string;
    max_flavors: number;
    base_price_cents: number;
    sort_order: number;
    active: boolean;
  }>(
    "SELECT id, name, max_flavors, base_price_cents, sort_order, active FROM pizza_sizes WHERE establishment_id = $1 ORDER BY sort_order ASC, created_at ASC",
    [config.installationId],
  );

  return {
    pizzaPricingPolicy: settingsRes.rows[0]?.pizza_pricing_policy ?? "highest",
    categories: categoriesRes.rows.map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      categoryType: r.category_type,
      sortOrder: r.sort_order,
      active: r.active,
    })),
    products: productsRes.rows.map((r) => ({
      id: r.id,
      categoryId: r.category_id,
      name: r.name,
      description: r.description,
      productType: r.product_type,
      basePriceCents: r.base_price_cents,
      imageUrl: r.image_url,
      ingredients: parseJson<ProductIngredient[]>(r.ingredients),
      variations: parseJson<ProductVariation[]>(r.variations),
      availableFrom: r.available_from,
      availableUntil: r.available_until,
      active: r.active,
    })),
    addons: addonsRes.rows.map((r) => ({
      id: r.id,
      name: r.name,
      addonType: r.addon_type,
      priceCents: r.price_cents,
      active: r.active,
    })),
    pizzaSizes: sizesRes.rows.map((r) => ({
      id: r.id,
      name: r.name,
      maxFlavors: r.max_flavors,
      basePriceCents: r.base_price_cents,
      sortOrder: r.sort_order,
      active: r.active,
    })),
  };
}

export async function updatePizzaPricingPolicy(
  client: DatabaseClient,
  config: InstallationConfig,
  policy: string,
): Promise<PizzaPricingPolicy> {
  if (!VALID_PIZZA_POLICIES.has(policy as PizzaPricingPolicy)) {
    throw new Error("Política de cálculo de pizza inválida.");
  }

  await client.query(
    `
    INSERT INTO menu_settings (installation_id, pizza_pricing_policy, updated_at)
    VALUES ($1, $2, NOW())
    ON CONFLICT (installation_id) DO UPDATE SET
      pizza_pricing_policy = EXCLUDED.pizza_pricing_policy,
      updated_at = NOW()
    `,
    [config.installationId, policy],
  );

  await recordMenuEvent(client, config, generateGlobalId(), "menu.policy_updated", {
    pizzaPricingPolicy: policy,
  });

  return policy as PizzaPricingPolicy;
}

export async function createCategory(
  client: DatabaseClient,
  config: InstallationConfig,
  input: {
    name: string;
    description?: string;
    categoryType: string;
    sortOrder?: number;
  },
): Promise<MenuCategory> {
  const name = input.name.trim();
  if (name.length < 2) {
    throw new Error("Nome da categoria deve ter ao menos 2 caracteres.");
  }
  if (!VALID_CATEGORY_TYPES.has(input.categoryType as CategoryType)) {
    throw new Error("Tipo de categoria inválido.");
  }

  const id = generateGlobalId();
  const sortOrder = Number.isInteger(input.sortOrder) ? Number(input.sortOrder) : 0;

  const res = await client.query<{
    id: string;
    name: string;
    description: string;
    category_type: CategoryType;
    sort_order: number;
    active: boolean;
  }>(
    `
    INSERT INTO menu_categories (id, establishment_id, name, description, category_type, sort_order, active)
    VALUES ($1, $2, $3, $4, $5, $6, TRUE)
    RETURNING id, name, description, category_type, sort_order, active
    `,
    [
      id,
      config.installationId,
      name,
      (input.description ?? "").trim(),
      input.categoryType,
      sortOrder,
    ],
  );

  const row = res.rows[0];
  await recordMenuEvent(client, config, row.id, "menu.category_created", {
    name: row.name,
  });

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    categoryType: row.category_type,
    sortOrder: row.sort_order,
    active: row.active,
  };
}

export async function toggleCategoryActive(
  client: DatabaseClient,
  config: InstallationConfig,
  id: string,
  active: boolean,
): Promise<MenuCategory> {
  const res = await client.query<{
    id: string;
    name: string;
    description: string;
    category_type: CategoryType;
    sort_order: number;
    active: boolean;
  }>(
    `
    UPDATE menu_categories
    SET active = $2, updated_at = NOW()
    WHERE id = $1 AND establishment_id = $3
    RETURNING id, name, description, category_type, sort_order, active
    `,
    [id, active, config.installationId],
  );
  const row = res.rows[0];
  if (!row) {
    throw new Error("Categoria não encontrada.");
  }

  await recordMenuEvent(client, config, row.id, "menu.category_updated", {
    active: row.active,
  });

  return {
    id: row.id,
    name: row.name,
    description: row.description,
    categoryType: row.category_type,
    sortOrder: row.sort_order,
    active: row.active,
  };
}

export async function createProduct(
  client: DatabaseClient,
  config: InstallationConfig,
  input: {
    categoryId: string;
    name: string;
    description?: string;
    productType: string;
    basePriceCents: number;
    imageUrl?: string;
    ingredients?: ProductIngredient[];
    variations?: ProductVariation[];
    availableFrom?: string;
    availableUntil?: string;
  },
): Promise<MenuProduct> {
  const name = input.name.trim();
  if (name.length < 2) {
    throw new Error("Nome do produto deve ter ao menos 2 caracteres.");
  }
  if (!VALID_PRODUCT_TYPES.has(input.productType as ProductType)) {
    throw new Error("Tipo de produto inválido.");
  }
  if (!Number.isInteger(input.basePriceCents) || input.basePriceCents < 0) {
    throw new Error("Preço base deve ser um inteiro em centavos >= 0.");
  }

  const id = generateGlobalId();
  const res = await client.query<{
    id: string;
    category_id: string;
    name: string;
    description: string;
    product_type: ProductType;
    base_price_cents: number;
    image_url: string;
    ingredients: ProductIngredient[] | string;
    variations: ProductVariation[] | string;
    available_from: string;
    available_until: string;
    active: boolean;
  }>(
    `
    INSERT INTO menu_products (
      id, establishment_id, category_id, name, description, product_type, base_price_cents,
      image_url, ingredients, variations, available_from, available_until, active
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11, $12, TRUE)
    RETURNING id, category_id, name, description, product_type, base_price_cents,
      image_url, ingredients, variations, available_from, available_until, active
    `,
    [
      id,
      config.installationId,
      input.categoryId,
      name,
      (input.description ?? "").trim(),
      input.productType,
      input.basePriceCents,
      (input.imageUrl ?? "").trim(),
      JSON.stringify(input.ingredients ?? []),
      JSON.stringify(input.variations ?? []),
      (input.availableFrom ?? "").trim(),
      (input.availableUntil ?? "").trim(),
    ],
  );

  const row = res.rows[0];
  await recordMenuEvent(client, config, row.id, "menu.product_created", {
    name: row.name,
    basePriceCents: row.base_price_cents,
  });

  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description,
    productType: row.product_type,
    basePriceCents: row.base_price_cents,
    imageUrl: row.image_url,
    ingredients: parseJson<ProductIngredient[]>(row.ingredients),
    variations: parseJson<ProductVariation[]>(row.variations),
    availableFrom: row.available_from,
    availableUntil: row.available_until,
    active: row.active,
  };
}

export async function toggleProductActive(
  client: DatabaseClient,
  config: InstallationConfig,
  id: string,
  active: boolean,
): Promise<MenuProduct> {
  const res = await client.query<{
    id: string;
    category_id: string;
    name: string;
    description: string;
    product_type: ProductType;
    base_price_cents: number;
    image_url: string;
    ingredients: ProductIngredient[] | string;
    variations: ProductVariation[] | string;
    available_from: string;
    available_until: string;
    active: boolean;
  }>(
    `
    UPDATE menu_products
    SET active = $2, updated_at = NOW()
    WHERE id = $1 AND establishment_id = $3
    RETURNING id, category_id, name, description, product_type, base_price_cents,
      image_url, ingredients, variations, available_from, available_until, active
    `,
    [id, active, config.installationId],
  );

  const row = res.rows[0];
  if (!row) {
    throw new Error("Produto não encontrado.");
  }

  await recordMenuEvent(client, config, row.id, "menu.product_updated", {
    active: row.active,
  });

  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description,
    productType: row.product_type,
    basePriceCents: row.base_price_cents,
    imageUrl: row.image_url,
    ingredients: parseJson<ProductIngredient[]>(row.ingredients),
    variations: parseJson<ProductVariation[]>(row.variations),
    availableFrom: row.available_from,
    availableUntil: row.available_until,
    active: row.active,
  };
}

export async function createAddon(
  client: DatabaseClient,
  config: InstallationConfig,
  input: { name: string; addonType: string; priceCents: number },
): Promise<MenuAddon> {
  const name = input.name.trim();
  if (name.length < 2) {
    throw new Error("Nome do adicional deve ter ao menos 2 caracteres.");
  }
  if (!VALID_ADDON_TYPES.has(input.addonType as AddonType)) {
    throw new Error("Tipo de adicional inválido.");
  }
  if (!Number.isInteger(input.priceCents) || input.priceCents < 0) {
    throw new Error("Preço do adicional inválido.");
  }

  const id = generateGlobalId();
  const res = await client.query<{
    id: string;
    name: string;
    addon_type: AddonType;
    price_cents: number;
    active: boolean;
  }>(
    `
    INSERT INTO menu_addons (id, establishment_id, name, addon_type, price_cents, active)
    VALUES ($1, $2, $3, $4, $5, TRUE)
    RETURNING id, name, addon_type, price_cents, active
    `,
    [id, config.installationId, name, input.addonType, input.priceCents],
  );

  const row = res.rows[0];
  await recordMenuEvent(client, config, row.id, "menu.addon_created", {
    name: row.name,
  });

  return {
    id: row.id,
    name: row.name,
    addonType: row.addon_type,
    priceCents: row.price_cents,
    active: row.active,
  };
}

export async function toggleAddonActive(
  client: DatabaseClient,
  config: InstallationConfig,
  id: string,
  active: boolean,
): Promise<MenuAddon> {
  const res = await client.query<{
    id: string;
    name: string;
    addon_type: AddonType;
    price_cents: number;
    active: boolean;
  }>(
    `
    UPDATE menu_addons
    SET active = $2, updated_at = NOW()
    WHERE id = $1 AND establishment_id = $3
    RETURNING id, name, addon_type, price_cents, active
    `,
    [id, active, config.installationId],
  );

  const row = res.rows[0];
  if (!row) {
    throw new Error("Adicional não encontrado.");
  }

  await recordMenuEvent(client, config, row.id, "menu.addon_updated", {
    active: row.active,
  });

  return {
    id: row.id,
    name: row.name,
    addonType: row.addon_type,
    priceCents: row.price_cents,
    active: row.active,
  };
}

export async function createPizzaSize(
  client: DatabaseClient,
  config: InstallationConfig,
  input: {
    name: string;
    maxFlavors: number;
    basePriceCents: number;
    sortOrder?: number;
  },
): Promise<PizzaSize> {
  const name = input.name.trim();
  if (name.length < 2) {
    throw new Error("Nome do tamanho deve ter ao menos 2 caracteres.");
  }
  if (
    !Number.isInteger(input.maxFlavors) ||
    input.maxFlavors < 1 ||
    input.maxFlavors > 4
  ) {
    throw new Error("Quantidade máxima de sabores deve ser entre 1 e 4.");
  }
  if (!Number.isInteger(input.basePriceCents) || input.basePriceCents < 0) {
    throw new Error("Preço base do tamanho inválido.");
  }

  const id = generateGlobalId();
  const sortOrder = Number.isInteger(input.sortOrder) ? Number(input.sortOrder) : 0;

  const res = await client.query<{
    id: string;
    name: string;
    max_flavors: number;
    base_price_cents: number;
    sort_order: number;
    active: boolean;
  }>(
    `
    INSERT INTO pizza_sizes (id, establishment_id, name, max_flavors, base_price_cents, sort_order, active)
    VALUES ($1, $2, $3, $4, $5, $6, TRUE)
    RETURNING id, name, max_flavors, base_price_cents, sort_order, active
    `,
    [
      id,
      config.installationId,
      name,
      input.maxFlavors,
      input.basePriceCents,
      sortOrder,
    ],
  );

  const row = res.rows[0];
  await recordMenuEvent(client, config, row.id, "menu.pizza_size_created", {
    name: row.name,
    maxFlavors: row.max_flavors,
  });

  return {
    id: row.id,
    name: row.name,
    maxFlavors: row.max_flavors,
    basePriceCents: row.base_price_cents,
    sortOrder: row.sort_order,
    active: row.active,
  };
}

export interface BatchInsertMenuInput {
  categories: {
    key: string;
    name: string;
    description?: string;
    categoryType: string;
    sortOrder?: number;
  }[];
  products: {
    categoryKey: string;
    name: string;
    description?: string;
    productType: string;
    basePriceCents: number;
  }[];
  addons: {
    name: string;
    addonType: string;
    priceCents: number;
  }[];
  pizzaSizes: {
    name: string;
    maxFlavors: number;
    basePriceCents: number;
    sortOrder?: number;
  }[];
}

export async function batchInsertMenu(
  client: DatabaseClient,
  config: InstallationConfig,
  input: BatchInsertMenuInput,
): Promise<{
  categoriesCount: number;
  productsCount: number;
  addonsCount: number;
  pizzaSizesCount: number;
}> {
  if (!Array.isArray(input.products) || input.products.length === 0) {
    throw new Error("Selecione ao menos 1 produto para importar.");
  }

  await client.exec("BEGIN");
  try {
    const categoryMap = new Map<string, string>();
    for (const cat of input.categories) {
      const created = await createCategory(client, config, {
        name: cat.name,
        description: cat.description,
        categoryType: cat.categoryType,
        sortOrder: cat.sortOrder,
      });
      categoryMap.set(cat.key, created.id);
    }

    let productsCount = 0;
    for (const prod of input.products) {
      const categoryId = categoryMap.get(prod.categoryKey);
      if (!categoryId) {
        continue;
      }
      await createProduct(client, config, {
        categoryId,
        name: prod.name,
        description: prod.description,
        productType: prod.productType,
        basePriceCents: prod.basePriceCents,
      });
      productsCount += 1;
    }

    for (const addon of input.addons) {
      await createAddon(client, config, {
        name: addon.name,
        addonType: addon.addonType,
        priceCents: addon.priceCents,
      });
    }

    for (const size of input.pizzaSizes) {
      await createPizzaSize(client, config, {
        name: size.name,
        maxFlavors: size.maxFlavors,
        basePriceCents: size.basePriceCents,
        sortOrder: size.sortOrder,
      });
    }

    await recordMenuEvent(client, config, generateGlobalId(), "menu.template_imported", {
      categoriesCount: categoryMap.size,
      productsCount,
      addonsCount: input.addons.length,
      pizzaSizesCount: input.pizzaSizes.length,
    });

    await client.exec("COMMIT");

    return {
      categoriesCount: categoryMap.size,
      productsCount,
      addonsCount: input.addons.length,
      pizzaSizesCount: input.pizzaSizes.length,
    };
  } catch (err) {
    await client.exec("ROLLBACK");
    throw err;
  }
}
