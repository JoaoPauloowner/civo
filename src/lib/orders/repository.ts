import type { InstallationConfig } from "@/lib/config/installation";
import type { DatabaseClient } from "@/lib/db/client";
import { getEstablishmentProfile } from "@/lib/establishment/repository";
import { getFullMenuCatalog } from "@/lib/menu/repository";
import { calculateOrderPricing } from "@/lib/pricing/engine";
import { createDomainEvent } from "@/lib/sync/events";
import { generateGlobalId } from "@/lib/sync/identifiers";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TRANSITIONS,
  VALID_ORDER_STATUSES,
  VALID_PAYMENT_METHODS,
  type CreateOrderInput,
  type OrderChannel,
  type OrderDeliveryAddress,
  type OrderStatus,
  type PaymentMethod,
  type PersistedOrder,
  type PersistedOrderItem,
} from "./schema";

interface OrderRow {
  [column: string]: unknown;
  id: string;
  establishment_id: string;
  order_code: string;
  channel: OrderChannel;
  status: OrderStatus;
  customer_name: string;
  customer_phone: string;
  fulfillment_type: "delivery" | "pickup";
  delivery_address: OrderDeliveryAddress | string | null;
  payment_method: PaymentMethod;
  change_for_cents: number | null;
  notes: string;
  subtotal_cents: number;
  discount_cents: number;
  surcharge_cents: number;
  delivery_fee_cents: number;
  total_cents: number;
  idempotency_key: string;
  created_at: string | Date;
  updated_at: string | Date;
}

interface OrderItemRow {
  [column: string]: unknown;
  id: string;
  order_id: string;
  kind: "pizza" | "burger" | "standard";
  label: string;
  quantity: number;
  unit_price_cents: number;
  total_price_cents: number;
  configuration: Record<string, unknown> | string;
}

function parseJsonNullable<T>(value: T | string | null): T | null {
  if (value === null || value === undefined) return null;
  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

function parseJsonObject(
  value: Record<string, unknown> | string,
): Record<string, unknown> {
  return typeof value === "string"
    ? (JSON.parse(value) as Record<string, unknown>)
    : value;
}

function mapOrderRow(
  row: OrderRow,
  items: PersistedOrderItem[],
): PersistedOrder {
  return {
    id: row.id,
    establishmentId: row.establishment_id,
    orderCode: row.order_code,
    channel: row.channel,
    status: row.status,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    fulfillmentType: row.fulfillment_type,
    deliveryAddress: parseJsonNullable<OrderDeliveryAddress>(
      row.delivery_address,
    ),
    paymentMethod: row.payment_method,
    changeForCents: row.change_for_cents,
    notes: row.notes,
    subtotalCents: row.subtotal_cents,
    discountCents: row.discount_cents,
    surchargeCents: row.surcharge_cents,
    deliveryFeeCents: row.delivery_fee_cents,
    totalCents: row.total_cents,
    idempotencyKey: row.idempotency_key,
    items,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
    updatedAt:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at),
  };
}

function mapOrderItemRow(row: OrderItemRow): PersistedOrderItem {
  return {
    id: row.id,
    orderId: row.order_id,
    kind: row.kind,
    label: row.label,
    quantity: row.quantity,
    unitPriceCents: row.unit_price_cents,
    totalPriceCents: row.total_price_cents,
    configuration: parseJsonObject(row.configuration),
  };
}

function generateOrderCode(orderId: string): string {
  return `PED-${orderId.replace(/-/g, "").slice(0, 6).toUpperCase()}`;
}

export async function getOrderById(
  client: DatabaseClient,
  establishmentId: string,
  orderId: string,
): Promise<PersistedOrder | null> {
  const orderRes = await client.query<OrderRow>(
    `
    SELECT
      id, establishment_id, order_code, channel, status,
      customer_name, customer_phone, fulfillment_type, delivery_address,
      payment_method, change_for_cents, notes,
      subtotal_cents, discount_cents, surcharge_cents, delivery_fee_cents, total_cents,
      idempotency_key, created_at, updated_at
    FROM orders
    WHERE id = $1 AND establishment_id = $2
    LIMIT 1
    `,
    [orderId, establishmentId],
  );

  const row = orderRes.rows[0];
  if (!row) {
    return null;
  }

  const itemsRes = await client.query<OrderItemRow>(
    `
    SELECT
      id, order_id, kind, label, quantity,
      unit_price_cents, total_price_cents, configuration
    FROM order_items
    WHERE order_id = $1 AND establishment_id = $2
    ORDER BY created_at ASC
    `,
    [row.id, establishmentId],
  );

  return mapOrderRow(row, itemsRes.rows.map(mapOrderItemRow));
}

export async function listOrdersByEstablishment(
  client: DatabaseClient,
  establishmentId: string,
  limit = 50,
): Promise<PersistedOrder[]> {
  const orderRes = await client.query<OrderRow>(
    `
    SELECT
      id, establishment_id, order_code, channel, status,
      customer_name, customer_phone, fulfillment_type, delivery_address,
      payment_method, change_for_cents, notes,
      subtotal_cents, discount_cents, surcharge_cents, delivery_fee_cents, total_cents,
      idempotency_key, created_at, updated_at
    FROM orders
    WHERE establishment_id = $1
    ORDER BY created_at DESC
    LIMIT $2
    `,
    [establishmentId, limit],
  );

  if (orderRes.rows.length === 0) {
    return [];
  }

  const results: PersistedOrder[] = [];
  for (const row of orderRes.rows) {
    const itemsRes = await client.query<OrderItemRow>(
      `
      SELECT
        id, order_id, kind, label, quantity,
        unit_price_cents, total_price_cents, configuration
      FROM order_items
      WHERE order_id = $1 AND establishment_id = $2
      ORDER BY created_at ASC
      `,
      [row.id, establishmentId],
    );
    results.push(mapOrderRow(row, itemsRes.rows.map(mapOrderItemRow)));
  }
  return results;
}

export async function createPersistedOrder(
  client: DatabaseClient,
  config: InstallationConfig,
  input: CreateOrderInput,
): Promise<{ order: PersistedOrder; created: boolean }> {
  const customerName = input.customerName.trim();
  if (customerName.length < 2) {
    throw new Error("Informe o nome do cliente (mínimo 2 caracteres).");
  }

  const phoneDigits = input.customerPhone.replace(/\D/g, "");
  if (phoneDigits.length < 8) {
    throw new Error("Informe um telefone válido para contato.");
  }

  if (!VALID_PAYMENT_METHODS.has(input.paymentMethod)) {
    throw new Error("Forma de pagamento inválida.");
  }

  let normalizedAddress: OrderDeliveryAddress | null = null;
  if (input.fulfillmentType === "delivery") {
    const addr = input.deliveryAddress;
    if (
      !addr ||
      !addr.street?.trim() ||
      !addr.number?.trim() ||
      !addr.neighborhood?.trim()
    ) {
      throw new Error(
        "Para entrega, informe rua, número e bairro.",
      );
    }
    normalizedAddress = {
      zipCode: addr.zipCode?.trim() || "",
      street: addr.street.trim(),
      number: addr.number.trim(),
      neighborhood: addr.neighborhood.trim(),
      city: addr.city?.trim() || "",
      state: addr.state?.trim() || "",
      complement: addr.complement?.trim() || "",
      reference: addr.reference?.trim() || "",
    };
  }

  const idempotencyKey =
    input.idempotencyKey?.trim() || `order-${generateGlobalId()}`;

  // Verifica idempotência antes de criar novo pedido
  const existingRes = await client.query<{ id: string }>(
    `
    SELECT id FROM orders
    WHERE idempotency_key = $1 AND establishment_id = $2
    LIMIT 1
    `,
    [idempotencyKey, config.installationId],
  );
  if (existingRes.rows[0]) {
    const existing = await getOrderById(
      client,
      config.installationId,
      existingRes.rows[0].id,
    );
    if (existing) {
      return { order: existing, created: false };
    }
  }

  const [catalog, establishment] = await Promise.all([
    getFullMenuCatalog(client, config),
    getEstablishmentProfile(client, config),
  ]);

  const quote = calculateOrderPricing(
    {
      fulfillmentType: input.fulfillmentType,
      neighborhood: normalizedAddress?.neighborhood,
      items: input.items,
    },
    { catalog, establishment },
  );

  let changeForCents: number | null = null;
  if (input.paymentMethod === "cash" && input.changeForCents !== undefined && input.changeForCents !== null) {
    if (!Number.isInteger(input.changeForCents) || input.changeForCents < 0) {
      throw new Error("Valor para troco inválido.");
    }
    if (input.changeForCents > 0 && input.changeForCents < quote.totalCents) {
      throw new Error("Valor para troco deve ser maior ou igual ao total do pedido.");
    }
    changeForCents = input.changeForCents > 0 ? input.changeForCents : null;
  }

  const orderId = generateGlobalId();
  const orderCode = generateOrderCode(orderId);
  const channel: OrderChannel = input.channel ?? "storefront";
  const notes = (input.notes ?? "").trim();

  const outboxEvent = createDomainEvent({
    installationId: config.installationId,
    originNodeId: config.nodeId,
    aggregateType: "order",
    aggregateId: orderId,
    eventType: "order.created",
    payload: {
      orderCode,
      channel,
      fulfillmentType: input.fulfillmentType,
      paymentMethod: input.paymentMethod,
      totalCents: quote.totalCents,
      itemsCount: quote.items.length,
    },
  });

  await client.exec("BEGIN");
  try {
    await client.query(
      `
      INSERT INTO orders (
        id, establishment_id, order_code, channel, status,
        customer_name, customer_phone, fulfillment_type, delivery_address,
        payment_method, change_for_cents, notes,
        subtotal_cents, discount_cents, surcharge_cents, delivery_fee_cents, total_cents,
        idempotency_key
      ) VALUES (
        $1, $2, $3, $4, 'received',
        $5, $6, $7, $8::jsonb,
        $9, $10, $11,
        $12, $13, $14, $15, $16,
        $17
      )
      `,
      [
        orderId,
        config.installationId,
        orderCode,
        channel,
        customerName,
        input.customerPhone.trim(),
        input.fulfillmentType,
        normalizedAddress ? JSON.stringify(normalizedAddress) : null,
        input.paymentMethod,
        changeForCents,
        notes,
        quote.subtotalCents,
        quote.discountCents,
        quote.surchargeCents,
        quote.deliveryFeeCents,
        quote.totalCents,
        idempotencyKey,
      ],
    );

    for (let i = 0; i < quote.items.length; i++) {
      const pricedItem = quote.items[i];
      const rawItem = input.items[i];
      const itemId = generateGlobalId();
      await client.query(
        `
        INSERT INTO order_items (
          id, order_id, establishment_id, kind, label,
          quantity, unit_price_cents, total_price_cents, configuration
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9::jsonb
        )
        `,
        [
          itemId,
          orderId,
          config.installationId,
          pricedItem.kind,
          pricedItem.label,
          pricedItem.quantity,
          pricedItem.unitPriceCents,
          pricedItem.totalPriceCents,
          JSON.stringify(rawItem),
        ],
      );
    }

    await client.query(
      `
      INSERT INTO sync_outbox_events (
        event_id, installation_id, origin_node_id, aggregate_type,
        aggregate_id, event_type, schema_version, idempotency_key,
        payload, sync_status, occurred_at
      ) VALUES (
        $1, $2, $3, $4,
        $5, $6, $7, $8,
        $9::jsonb, $10, $11
      )
      `,
      [
        outboxEvent.eventId,
        outboxEvent.installationId,
        outboxEvent.originNodeId,
        outboxEvent.aggregateType,
        outboxEvent.aggregateId,
        outboxEvent.eventType,
        outboxEvent.schemaVersion,
        outboxEvent.idempotencyKey,
        JSON.stringify(outboxEvent.payload),
        outboxEvent.syncStatus,
        outboxEvent.occurredAt,
      ],
    );

    await client.exec("COMMIT");
  } catch (err) {
    await client.exec("ROLLBACK");
    throw err;
  }

  const createdOrder = await getOrderById(
    client,
    config.installationId,
    orderId,
  );
  if (!createdOrder) {
    throw new Error("Falha ao recuperar pedido recém-criado.");
  }

  return { order: createdOrder, created: true };
}

export async function updateOrderStatus(
  client: DatabaseClient,
  config: InstallationConfig,
  orderId: string,
  nextStatus: OrderStatus,
  actor?: { userId?: string; userName?: string },
): Promise<PersistedOrder> {
  if (!VALID_ORDER_STATUSES.has(nextStatus)) {
    throw new Error("Status de pedido inválido.");
  }

  const existing = await getOrderById(client, config.installationId, orderId);
  if (!existing) {
    throw new Error("Pedido não encontrado.");
  }

  if (existing.status === nextStatus) {
    return existing;
  }

  const allowed = ORDER_STATUS_TRANSITIONS[existing.status] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(
      `Transição inválida de "${ORDER_STATUS_LABELS[existing.status]}" para "${ORDER_STATUS_LABELS[nextStatus]}".`,
    );
  }

  const event = createDomainEvent({
    installationId: config.installationId,
    originNodeId: config.nodeId,
    aggregateType: "order",
    aggregateId: existing.id,
    eventType: `order.status_${nextStatus}`,
    payload: {
      orderCode: existing.orderCode,
      fromStatus: existing.status,
      toStatus: nextStatus,
      actorUserId: actor?.userId ?? null,
      actorUserName: actor?.userName ?? null,
    },
  });

  await client.exec("BEGIN");
  try {
    await client.query(
      `
      UPDATE orders
      SET status = $1, updated_at = NOW()
      WHERE id = $2 AND establishment_id = $3
      `,
      [nextStatus, existing.id, config.installationId],
    );

    await client.query(
      `
      INSERT INTO sync_outbox_events (
        event_id, installation_id, origin_node_id, aggregate_type,
        aggregate_id, event_type, schema_version, idempotency_key,
        payload, sync_status, occurred_at
      ) VALUES (
        $1, $2, $3, $4,
        $5, $6, $7, $8,
        $9::jsonb, $10, $11
      )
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

    await client.exec("COMMIT");
  } catch (err) {
    await client.exec("ROLLBACK");
    throw err;
  }

  const updated = await getOrderById(client, config.installationId, existing.id);
  if (!updated) {
    throw new Error("Falha ao recuperar pedido atualizado.");
  }
  return updated;
}
