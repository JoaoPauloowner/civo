import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { getTenantConfig } from "@/lib/config/installation";
import {
  createPersistedOrder,
  listOrdersByEstablishment,
} from "@/lib/orders/repository";
import { VALID_ORDER_STATUSES, type CreateOrderInput, type OrderStatus } from "@/lib/orders/schema";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await requireApiPermission("orders.read");
  if (!auth.ok) {
    return auth.response;
  }

  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get("status");

  const orders = await listOrdersByEstablishment(
    auth.client,
    auth.session.user.establishmentId,
    100,
  );

  const filtered =
    statusFilter && VALID_ORDER_STATUSES.has(statusFilter as OrderStatus)
      ? orders.filter((o) => o.status === statusFilter)
      : orders;

  return NextResponse.json({ orders: filtered }, { status: 200 });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("orders.write");
  if (!auth.ok) {
    return auth.response;
  }

  let body: CreateOrderInput;
  try {
    body = (await request.json()) as CreateOrderInput;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    const config = getTenantConfig(auth.session.user.establishmentId);
    const result = await createPersistedOrder(auth.client, config, {
      ...body,
      channel: body.channel ?? "counter",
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
