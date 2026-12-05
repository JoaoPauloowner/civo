import { NextResponse } from "next/server";
import { getTenantConfig } from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import {
  computeOpenStatus,
  getEstablishmentBySlug,
} from "@/lib/establishment/storefront";
import { getFullMenuCatalog } from "@/lib/menu/repository";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const client = getDatabaseClient();
  if (!client) {
    return NextResponse.json(
      { error: "Banco de dados não configurado." },
      { status: 503 },
    );
  }

  const { slug } = await context.params;
  await runMigrations(client);

  const establishment = await getEstablishmentBySlug(client, slug);
  if (!establishment) {
    return NextResponse.json(
      { error: "Estabelecimento não encontrado." },
      { status: 404 },
    );
  }

  const tenantConfig = getTenantConfig(establishment.installationId);
  const fullCatalog = await getFullMenuCatalog(client, tenantConfig);
  const openStatus = computeOpenStatus({
    ...establishment,
    timezone: tenantConfig.timezone,
  });

  // Filtra apenas itens ativos/disponíveis para o público
  const activeCategoryIds = new Set(
    fullCatalog.categories.filter((c) => c.active).map((c) => c.id),
  );

  return NextResponse.json(
    {
      establishment: {
        slug: establishment.slug,
        tradeName: establishment.tradeName,
        phone: establishment.phone,
        address: establishment.address,
        operatingHours: establishment.operatingHours,
        defaultPrepMinutes: establishment.defaultPrepMinutes,
        pickupEnabled: establishment.pickupEnabled,
        deliveryEnabled: establishment.deliveryEnabled,
        defaultDeliveryFeeCents: establishment.defaultDeliveryFeeCents,
        minimumOrderCents: establishment.minimumOrderCents,
        deliveryAreas: establishment.deliveryAreas.filter((a) => a.active),
      },
      openStatus,
      catalog: {
        pizzaPricingPolicy: fullCatalog.pizzaPricingPolicy,
        categories: fullCatalog.categories.filter((c) => c.active),
        products: fullCatalog.products.filter(
          (p) => p.active && activeCategoryIds.has(p.categoryId),
        ),
        addons: fullCatalog.addons.filter((a) => a.active),
        pizzaSizes: fullCatalog.pizzaSizes.filter((s) => s.active),
      },
    },
    { status: 200 },
  );
}
