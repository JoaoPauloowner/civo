import { describe, expect, it } from "vitest";
import {
  getOperationalIntelligence,
  getSalesAndProductMetrics,
} from "@/lib/analytics/repository";
import { getTenantConfig } from "@/lib/config/installation";
import { createDatabaseClient } from "@/lib/db/client";
import { runMigrations } from "@/lib/db/migrate";
import { upsertEstablishmentProfile } from "@/lib/establishment/repository";
import { createDefaultEstablishmentInput } from "@/lib/establishment/schema";
import { createCategory, createProduct } from "@/lib/menu/repository";
import { createPersistedOrder } from "@/lib/orders/repository";

describe("inteligência operacional e relatórios (Etapa 3.2)", () => {
  it("calcula previsão de preparo, gargalo e métricas de vendas por estabelecimento", async () => {
    const db = createDatabaseClient("pglite://memory");
    const tenantA = getTenantConfig("est_analytics_a");
    const tenantB = getTenantConfig("est_analytics_b");

    try {
      await runMigrations(db);
      await upsertEstablishmentProfile(db, tenantA, {
        ...createDefaultEstablishmentInput("Pizzaria Analytics"),
        minimumOrderCents: 1000,
      });

      const cat = await createCategory(db, tenantA, {
        name: "Lanches",
        categoryType: "burger",
      });
      const prod = await createProduct(db, tenantA, {
        categoryId: cat.id,
        name: "X-Analytics",
        productType: "burger",
        basePriceCents: 2500,
      });

      for (let i = 0; i < 5; i++) {
        await createPersistedOrder(db, tenantA, {
          customerName: `Cliente ${i}`,
          customerPhone: `(11) 90000-000${i}`,
          fulfillmentType: "pickup",
          paymentMethod: "pix",
          items: [{ kind: "burger", productId: prod.id, quantity: 1 }],
        });
      }

      const intel = await getOperationalIntelligence(
        db,
        tenantA.installationId,
        30,
      );
      expect(intel.activeQueueCount).toBe(5);
      expect(intel.bottleneckLevel).toBe("attention");
      expect(intel.estimatedPrepMinutes).toBe(40);

      const metricsA = await getSalesAndProductMetrics(
        db,
        tenantA.installationId,
      );
      expect(metricsA.totalOrders).toBe(5);
      expect(metricsA.totalRevenueCents).toBe(12500);
      expect(metricsA.averageTicketCents).toBe(2500);
      expect(metricsA.topProducts[0].label).toBe("X-Analytics");
      expect(metricsA.topProducts[0].quantity).toBe(5);

      const metricsB = await getSalesAndProductMetrics(
        db,
        tenantB.installationId,
      );
      expect(metricsB.totalOrders).toBe(0);
    } finally {
      await db.close();
    }
  });
});
