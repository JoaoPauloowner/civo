import { NextResponse } from "next/server";
import { getInstallationConfig } from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import { getEstablishmentProfile } from "@/lib/establishment/repository";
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

  let body: OrderPricingInput;
  try {
    body = (await request.json()) as OrderPricingInput;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    await runMigrations(client);
    const config = getInstallationConfig();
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
