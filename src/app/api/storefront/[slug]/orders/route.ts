import { NextResponse } from "next/server";
import { getTenantConfig } from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import {
  computeOpenStatus,
  getEstablishmentBySlug,
} from "@/lib/establishment/storefront";
import { createPersistedOrder } from "@/lib/orders/repository";
import type { CreateOrderInput } from "@/lib/orders/schema";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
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
  let body: CreateOrderInput;
  try {
    body = (await request.json()) as CreateOrderInput;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    await runMigrations(client);
    const establishment = await getEstablishmentBySlug(client, slug);
    if (!establishment) {
      return NextResponse.json(
        { error: "Estabelecimento não encontrado." },
        { status: 404 },
      );
    }

    const tenantConfig = getTenantConfig(establishment.installationId);
    const openStatus = computeOpenStatus({
      ...establishment,
      timezone: tenantConfig.timezone,
    });
    if (!openStatus.isOpen) {
      return NextResponse.json(
        { error: openStatus.reason },
        { status: 400 },
      );
    }

    const result = await createPersistedOrder(client, tenantConfig, {
      ...body,
      channel: "storefront",
    });

    return NextResponse.json(
      { order: result.order },
      { status: result.created ? 201 : 200 },
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Erro ao registrar pedido.",
      },
      { status: 400 },
    );
  }
}
