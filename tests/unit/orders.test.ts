import { describe, expect, it } from "vitest";
import { getTenantConfig } from "@/lib/config/installation";
import { createDatabaseClient } from "@/lib/db/client";
import { runMigrations } from "@/lib/db/migrate";
import { upsertEstablishmentProfile } from "@/lib/establishment/repository";
import { createDefaultEstablishmentInput } from "@/lib/establishment/schema";
import {
  createCategory,
  createProduct,
} from "@/lib/menu/repository";
import {
  createPersistedOrder,
  getOrderById,
  listOrdersByEstablishment,
  updateOrderStatus,
} from "@/lib/orders/repository";

describe("criação persistida de pedidos (Etapa 2.6)", () => {
  it("persiste pedido, itens e evento outbox com cálculo autoritativo e idempotência", async () => {
    const db = createDatabaseClient("pglite://memory");
    const tenantA = getTenantConfig("est_orders_a");
    const tenantB = getTenantConfig("est_orders_b");

    try {
      await runMigrations(db);
      const baseEst = createDefaultEstablishmentInput("Pizzaria Pedidos");
      await upsertEstablishmentProfile(db, tenantA, {
        ...baseEst,
        minimumOrderCents: 2000,
        defaultDeliveryFeeCents: 700,
        deliveryAreas: [{ neighborhood: "Centro", feeCents: 500, active: true }],
      });

      const cat = await createCategory(db, tenantA, {
        name: "Lanches",
        categoryType: "burger",
      });
      const burger = await createProduct(db, tenantA, {
        categoryId: cat.id,
        name: "X-Salada",
        productType: "burger",
        basePriceCents: 2500,
        variations: [{ name: "Duplo", priceDeltaCents: 800 }],
      });

      const { order, created } = await createPersistedOrder(db, tenantA, {
        customerName: "João Cliente",
        customerPhone: "(11) 98888-7777",
        fulfillmentType: "delivery",
        deliveryAddress: {
          street: "Rua das Flores",
          number: "123",
          neighborhood: "Centro",
        },
        paymentMethod: "pix",
        items: [
          {
            kind: "burger",
            productId: burger.id,
            variationName: "Duplo",
            quantity: 1,
          },
        ],
        idempotencyKey: "idem-order-1",
      });

      expect(created).toBe(true);
      expect(order.orderCode).toMatch(/^PED-[A-F0-9]{6}$/);
      expect(order.subtotalCents).toBe(3300);
      expect(order.deliveryFeeCents).toBe(500);
      expect(order.totalCents).toBe(3800);
      expect(order.status).toBe("received");
      expect(order.items).toHaveLength(1);

      // Idempotência: mesma chave retorna mesmo pedido sem duplicar
      const replay = await createPersistedOrder(db, tenantA, {
        customerName: "João Cliente",
        customerPhone: "(11) 98888-7777",
        fulfillmentType: "delivery",
        deliveryAddress: {
          street: "Rua das Flores",
          number: "123",
          neighborhood: "Centro",
        },
        paymentMethod: "pix",
        items: [
          {
            kind: "burger",
            productId: burger.id,
            variationName: "Duplo",
            quantity: 1,
          },
        ],
        idempotencyKey: "idem-order-1",
      });
      expect(replay.created).toBe(false);
      expect(replay.order.id).toBe(order.id);

      // Evento outbox registrado
      const outbox = await db.query<{ event_type: string; aggregate_id: string }>(
        "SELECT event_type, aggregate_id FROM sync_outbox_events WHERE aggregate_id = $1",
        [order.id],
      );
      expect(outbox.rows).toHaveLength(1);
      expect(outbox.rows[0].event_type).toBe("order.created");

      // Isolamento multitenant: tenantB não enxerga pedido do tenantA
      expect(await getOrderById(db, tenantB.installationId, order.id)).toBeNull();
      expect(await listOrdersByEstablishment(db, tenantB.installationId)).toHaveLength(0);

      // Transições de status (Etapa 3.1)
      const confirmed = await updateOrderStatus(db, tenantA, order.id, "confirmed", {
        userId: "u1",
        userName: "Atendente",
      });
      expect(confirmed.status).toBe("confirmed");

      const preparing = await updateOrderStatus(db, tenantA, order.id, "preparing");
      expect(preparing.status).toBe("preparing");

      const ready = await updateOrderStatus(db, tenantA, order.id, "ready");
      expect(ready.status).toBe("ready");

      // Transição inválida (voltar para received) deve falhar
      await expect(
        updateOrderStatus(db, tenantA, order.id, "received"),
      ).rejects.toThrow(/Transição inválida/i);

      // Tenant B não pode alterar pedido do Tenant A
      await expect(
        updateOrderStatus(db, tenantB, order.id, "cancelled"),
      ).rejects.toThrow(/Pedido não encontrado/i);
    } finally {
      await db.close();
    }
  });
});
