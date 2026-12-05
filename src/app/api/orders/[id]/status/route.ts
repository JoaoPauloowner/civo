import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/auth/rbac";
import { requireApiPermission } from "@/lib/auth/session";
import { getTenantConfig } from "@/lib/config/installation";
import { updateOrderStatus } from "@/lib/orders/repository";
import { VALID_ORDER_STATUSES, type OrderStatus } from "@/lib/orders/schema";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiPermission("orders.read");
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  let body: { status?: string };
  try {
    body = (await request.json()) as { status?: string };
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const nextStatus = String(body.status ?? "") as OrderStatus;
  if (!VALID_ORDER_STATUSES.has(nextStatus)) {
    return NextResponse.json(
      { error: "Status de pedido inválido." },
      { status: 400 },
    );
  }

  const role = auth.session.user.role;
  const canCancel = hasPermission(role, "orders.cancel");
  const canWriteOrders = hasPermission(role, "orders.write");
  const canKitchenUpdate = hasPermission(role, "kitchen.update");
  const canDeliveryUpdate = hasPermission(role, "delivery.update");

  let allowed = false;
  if (nextStatus === "cancelled") {
    allowed = canCancel;
  } else if (nextStatus === "preparing" || nextStatus === "ready") {
    allowed = canKitchenUpdate || canWriteOrders;
  } else if (nextStatus === "out_for_delivery" || nextStatus === "delivered") {
    allowed = canDeliveryUpdate || canWriteOrders;
  } else {
    allowed = canWriteOrders;
  }

  if (!allowed) {
    return NextResponse.json(
      { error: "Sem permissão para alterar para este status." },
      { status: 403 },
    );
  }

  try {
    const config = getTenantConfig(auth.session.user.establishmentId);
    const order = await updateOrderStatus(auth.client, config, id, nextStatus, {
      userId: auth.session.user.id,
      userName: auth.session.user.name,
    });
    return NextResponse.json({ order }, { status: 200 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Erro ao atualizar status.";
    return NextResponse.json(
      { error: msg },
      { status: msg === "Pedido não encontrado." ? 404 : 400 },
    );
  }
}
