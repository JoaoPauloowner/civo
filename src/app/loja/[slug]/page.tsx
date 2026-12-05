import { notFound } from "next/navigation";
import { PublicStorefront } from "@/components/PublicStorefront";
import { getTenantConfig } from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import {
  computeOpenStatus,
  getEstablishmentBySlug,
} from "@/lib/establishment/storefront";
import { getFullMenuCatalog } from "@/lib/menu/repository";

export const dynamic = "force-dynamic";

export default async function PublicStorefrontSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const client = getDatabaseClient();
  if (!client) {
    notFound();
  }

  await runMigrations(client);
  const establishment = await getEstablishmentBySlug(client, slug);
  if (!establishment) {
    notFound();
  }

  const tenantConfig = getTenantConfig(establishment.installationId);
  const fullCatalog = await getFullMenuCatalog(client, tenantConfig);
  const openStatus = computeOpenStatus({
    ...establishment,
    timezone: tenantConfig.timezone,
  });

  const activeCategoryIds = new Set(
    fullCatalog.categories.filter((c) => c.active).map((c) => c.id),
  );

  return (
    <PublicStorefront
      establishment={{
        slug: establishment.slug,
        tradeName: establishment.tradeName,
        phone: establishment.phone,
        address: establishment.address,
        defaultPrepMinutes: establishment.defaultPrepMinutes,
        pickupEnabled: establishment.pickupEnabled,
        deliveryEnabled: establishment.deliveryEnabled,
        defaultDeliveryFeeCents: establishment.defaultDeliveryFeeCents,
        minimumOrderCents: establishment.minimumOrderCents,
        deliveryAreas: establishment.deliveryAreas.filter((a) => a.active),
      }}
      openStatus={openStatus}
      catalog={{
        pizzaPricingPolicy: fullCatalog.pizzaPricingPolicy,
        categories: fullCatalog.categories.filter((c) => c.active),
        products: fullCatalog.products.filter(
          (p) => p.active && activeCategoryIds.has(p.categoryId),
        ),
        addons: fullCatalog.addons.filter((a) => a.active),
        pizzaSizes: fullCatalog.pizzaSizes.filter((s) => s.active),
      }}
    />
  );
}
