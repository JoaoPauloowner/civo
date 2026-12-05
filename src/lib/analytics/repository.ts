import type { DatabaseClient } from "@/lib/db/client";
import type { PersistedOrder } from "@/lib/orders/schema";
import { listOrdersByEstablishment } from "@/lib/orders/repository";

export type BottleneckLevel = "normal" | "attention" | "critical";

export interface OperationalIntelligence {
  activeQueueCount: number;
  preparingCount: number;
  readyCount: number;
  basePrepMinutes: number;
  estimatedPrepMinutes: number;
  bottleneckLevel: BottleneckLevel;
  bottleneckMessage: string;
}

export interface TopProductMetric {
  label: string;
  quantity: number;
  revenueCents: number;
}

export interface SalesMetrics {
  totalOrders: number;
  cancelledOrders: number;
  totalRevenueCents: number;
  averageTicketCents: number;
  byChannel: Record<string, number>;
  topProducts: TopProductMetric[];
}

export async function getOperationalIntelligence(
  client: DatabaseClient,
  establishmentId: string,
  basePrepMinutes = 30,
): Promise<OperationalIntelligence> {
  const res = await client.query<{ status: string; cnt: string | number }>(
    `
    SELECT status, COUNT(*)::int AS cnt
    FROM orders
    WHERE establishment_id = $1
      AND status IN ('received', 'confirmed', 'preparing', 'ready')
    GROUP BY status
    `,
    [establishmentId],
  );

  const counts = new Map<string, number>();
  for (const row of res.rows) {
    counts.set(row.status, Number(row.cnt));
  }

  const received = counts.get("received") ?? 0;
  const confirmed = counts.get("confirmed") ?? 0;
  const preparingCount = counts.get("preparing") ?? 0;
  const readyCount = counts.get("ready") ?? 0;
  const activeQueueCount = received + confirmed + preparingCount;

  const extraMinutes = Math.max(0, activeQueueCount - 3) * 5;
  const estimatedPrepMinutes = basePrepMinutes + extraMinutes;

  let bottleneckLevel: BottleneckLevel = "normal";
  let bottleneckMessage =
    "Operação fluida. Tempo de preparo dentro da meta padrão.";

  if (activeQueueCount >= 9) {
    bottleneckLevel = "critical";
    bottleneckMessage =
      "Pico crítico na cozinha! Considere pausar novos pedidos ou avisar prazo estendido.";
  } else if (activeQueueCount >= 5) {
    bottleneckLevel = "attention";
    bottleneckMessage =
      "Volume elevado na fila. Previsão de preparo ajustada automaticamente.";
  }

  return {
    activeQueueCount,
    preparingCount,
    readyCount,
    basePrepMinutes,
    estimatedPrepMinutes,
    bottleneckLevel,
    bottleneckMessage,
  };
}

export async function getSalesAndProductMetrics(
  client: DatabaseClient,
  establishmentId: string,
): Promise<SalesMetrics> {
  const ordersRes = await client.query<{
    status: string;
    channel: string;
    total_cents: number;
  }>(
    `
    SELECT status, channel, total_cents
    FROM orders
    WHERE establishment_id = $1
    `,
    [establishmentId],
  );

  let totalOrders = 0;
  let cancelledOrders = 0;
  let totalRevenueCents = 0;
  const byChannel: Record<string, number> = {};

  for (const row of ordersRes.rows) {
    if (row.status === "cancelled") {
      cancelledOrders += 1;
      continue;
    }
    totalOrders += 1;
    totalRevenueCents += Number(row.total_cents);
    byChannel[row.channel] = (byChannel[row.channel] ?? 0) + 1;
  }

  const averageTicketCents =
    totalOrders > 0 ? Math.round(totalRevenueCents / totalOrders) : 0;

  const topRes = await client.query<{
    label: string;
    qty: string | number;
    rev: string | number;
  }>(
    `
    SELECT
      oi.label AS label,
      SUM(oi.quantity)::int AS qty,
      SUM(oi.total_price_cents)::int AS rev
    FROM order_items oi
    INNER JOIN orders o ON o.id = oi.order_id
    WHERE oi.establishment_id = $1
      AND o.status <> 'cancelled'
    GROUP BY oi.label
    ORDER BY qty DESC, rev DESC
    LIMIT 5
    `,
    [establishmentId],
  );

  const topProducts: TopProductMetric[] = topRes.rows.map((r) => ({
    label: r.label,
    quantity: Number(r.qty),
    revenueCents: Number(r.rev),
  }));

  return {
    totalOrders,
    cancelledOrders,
    totalRevenueCents,
    averageTicketCents,
    byChannel,
    topProducts,
  };
}

export async function listDeliveryQueue(
  client: DatabaseClient,
  establishmentId: string,
): Promise<PersistedOrder[]> {
  const orders = await listOrdersByEstablishment(client, establishmentId, 100);
  return orders.filter(
    (o) =>
      o.fulfillmentType === "delivery" &&
      (o.status === "ready" ||
        o.status === "out_for_delivery" ||
        o.status === "delivered"),
  );
}
