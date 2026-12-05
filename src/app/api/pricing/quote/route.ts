import { NextResponse } from "next/server";
import { getInstallationConfig, getTenantConfig } from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import { getEstablishmentProfile } from "@/lib/establishment/repository";
import { getEstablishmentBySlug } from "@/lib/establishment/storefront";
import { getFullMenuCatalog } from "@/lib/menu/repository";
import {
  calculateOrderPricing,
  type OrderPricingInput,
} from "@/lib/pricing/engine";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const client = getDatabaseClient();
  if (!client) {
    return NextResponse.json(
      { error: "Banco de dados não configurado." },
      { status: 503 },
    );
  }

  let body: OrderPricingInput & { slug?: string };
  try {
    body = (await request.json()) as OrderPricingInput & { slug?: string };
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    await runMigrations(client);
    let config = getInstallationConfig();

    if (body.slug) {
      const est = await getEstablishmentBySlug(client, body.slug);
      if (!est) {
        return NextResponse.json(
          { error: "Estabelecimento não encontrado." },
          { status: 404 },
        );
      }
      config = getTenantConfig(est.installationId);
    }

    const [catalog, establishment] = await Promise.all([
      getFullMenuCatalog(client, config),
      getEstablishmentProfile(client, config),
    ]);

    const quote = calculateOrderPricing(body, { catalog, establishment });
    return NextResponse.json({ quote }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Erro ao calcular orçamento.",
      },
      { status: 400 },
    );
  }
}
