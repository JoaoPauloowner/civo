import { describe, expect, it } from "vitest";
import { getTenantConfig } from "@/lib/config/installation";
import { createDatabaseClient } from "@/lib/db/client";
import { runMigrations } from "@/lib/db/migrate";
import {
  getWhatsappInstanceByName,
  listWhatsappConversations,
  recordWhatsappMessage,
  setConversationBotPaused,
  upsertWhatsappInstance,
} from "@/lib/whatsapp/evolution";

describe("integração WhatsApp Evolution API", () => {
  it("persiste instância, registra mensagens e pausa bot por estabelecimento", async () => {
    const db = createDatabaseClient("pglite://memory");
    const tenantA = getTenantConfig("est_wa_a");
    const tenantB = getTenantConfig("est_wa_b");

    try {
      await runMigrations(db);

      await upsertWhatsappInstance(db, tenantA, {
        instanceName: "pizzaria-alpha",
        apiUrl: "https://evo.example.com",
        apiKey: "secret-key",
        status: "connected",
      });

      const found = await getWhatsappInstanceByName(db, "pizzaria-alpha");
      expect(found?.establishmentId).toBe("est_wa_a");

      const rec = await recordWhatsappMessage(db, {
        establishmentId: "est_wa_a",
        customerPhone: "5511999998888",
        customerName: "Ana",
        direction: "inbound",
        senderType: "customer",
        body: "Oi, qual o horário?",
      });
      expect(rec.conversation.botPaused).toBe(false);

      await setConversationBotPaused(
        db,
        "est_wa_a",
        rec.conversation.id,
        true,
      );

      const convsA = await listWhatsappConversations(db, "est_wa_a");
      expect(convsA).toHaveLength(1);
      expect(convsA[0].botPaused).toBe(true);

      const convsB = await listWhatsappConversations(db, tenantB.installationId);
      expect(convsB).toHaveLength(0);
    } finally {
      await db.close();
    }
  });
});
