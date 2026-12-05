import { NextResponse } from "next/server";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import { getEstablishmentBySlug } from "@/lib/establishment/storefront";
import { getOrderById } from "@/lib/orders/repository";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string; orderId: string }> },
) {
  const client = getDatabaseClient();
  if (!client) {
    return NextResponse.json(
      { error: "Banco de dados não configurado." },
      { status: 503 },
    );
  }

  const { slug, orderId } = await context.params;
  await runMigrations(client);

  const establishment = await getEstablishmentBySlug(client, slug);
  if (!establishment) {
    return NextResponse.json(
      { error: "Estabelecimento não encontrado." },
      { status: 404 },
    );
  }

  const order = await getOrderById(client, establishment.installationId, orderId);
  if (!order) {
    return NextResponse.json(
      { error: "Pedido não encontrado." },
      { status: 404 },
    );
  }

  return NextResponse.json({ order }, { status: 200 });
}
