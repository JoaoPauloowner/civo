import { describe, expect, it } from "vitest";
import { processAssistantMessage } from "@/lib/ai/assistant";
import { importMenuFromMedia } from "@/lib/ai/menu-import";
import { getTenantConfig } from "@/lib/config/installation";
import { createDatabaseClient } from "@/lib/db/client";
import { runMigrations } from "@/lib/db/migrate";
import { upsertEstablishmentProfile } from "@/lib/establishment/repository";
import { createDefaultEstablishmentInput } from "@/lib/establishment/schema";
import { createCategory, createProduct } from "@/lib/menu/repository";

describe("atendimento com IA e importação por foto (Etapa 4.1)", () => {
  it("responde dúvidas, monta rascunho de pedido e transfere para humano", async () => {
    const db = createDatabaseClient("pglite://memory");
    const tenant = getTenantConfig("est_ai_test");

    try {
      await runMigrations(db);
      await upsertEstablishmentProfile(db, tenant, {
        ...createDefaultEstablishmentInput("Pizzaria IA"),
      });

      const cat = await createCategory(db, tenant, {
        name: "Lanches",
        categoryType: "burger",
      });
      await createProduct(db, tenant, {
        categoryId: cat.id,
        name: "Smash IA",
        productType: "burger",
        basePriceCents: 2600,
      });

      const hoursReply = await processAssistantMessage(db, tenant, {
        message: "Qual o horário de funcionamento?",
      });
      expect(hoursReply.reply).toContain("Pizzaria IA");

      const orderReply = await processAssistantMessage(db, tenant, {
        message: "Quero pedir 1 Smash IA",
      });
      expect(orderReply.suggestedItems).toHaveLength(1);
      expect(orderReply.suggestedItems[0].label).toBe("Smash IA");

      const humanReply = await processAssistantMessage(db, tenant, {
        message: "Quero falar com um atendente humano",
      });
      expect(humanReply.shouldTransferToHuman).toBe(true);
    } finally {
      await db.close();
    }
  });

  it("retorna staging de importação por foto em modo demonstração sem chave", async () => {
    const result = await importMenuFromMedia({
      imageBase64: "data:image/png;base64,iVBORw0KGgo=",
      mimeType: "image/png",
    });
    expect(result.items.length).toBeGreaterThan(0);
  });
});
