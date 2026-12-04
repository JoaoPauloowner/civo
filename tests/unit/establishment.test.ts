import { describe, expect, it } from "vitest";
import { getInstallationConfig } from "@/lib/config/installation";
import { createDatabaseClient } from "@/lib/db/client";
import { runMigrations } from "@/lib/db/migrate";
import {
  getEstablishmentProfile,
  upsertEstablishmentProfile,
} from "@/lib/establishment/repository";
import {
  createDefaultEstablishmentInput,
  validateEstablishmentInput,
} from "@/lib/establishment/schema";

describe("validação e persistência do estabelecimento (Etapa 2.1)", () => {
  it("valida dados completos e rejeita campos inválidos", () => {
    const valid = createDefaultEstablishmentInput("Pizzaria Teste");
    valid.phone = "(11) 98765-4321";
    valid.documentNumber = "12.345.678/0001-90";
    valid.address = {
      zipCode: "01001-000",
      street: "Rua das Pizzas",
      number: "100",
      complement: "",
      neighborhood: "Centro",
      city: "São Paulo",
      state: "SP",
    };

    const okResult = validateEstablishmentInput(valid);
    expect(okResult.ok).toBe(true);
    expect(okResult.data?.tradeName).toBe("Pizzaria Teste");

    const invalidResult = validateEstablishmentInput({
      ...valid,
      tradeName: "A",
      documentNumber: "123",
      pickupEnabled: false,
      deliveryEnabled: false,
      defaultPrepMinutes: 2,
    });
    expect(invalidResult.ok).toBe(false);
    expect(invalidResult.errors.tradeName).toBeDefined();
    expect(invalidResult.errors.documentNumber).toBeDefined();
    expect(invalidResult.errors.fulfillment).toBeDefined();
    expect(invalidResult.errors.defaultPrepMinutes).toBeDefined();
  });

  it("persiste e atualiza cadastro no banco e registra evento de outbox", async () => {
    const db = createDatabaseClient("pglite://memory");
    const config = getInstallationConfig({
      CIVO_INSTALLATION_ID: "inst_teste_21",
      CIVO_ESTABLISHMENT_NAME: "Lanchonete Brasa",
    });

    try {
      await runMigrations(db);

      const initial = await getEstablishmentProfile(db, config);
      expect(initial.persisted).toBe(false);
      expect(initial.tradeName).toBe("Lanchonete Brasa");

      const input = createDefaultEstablishmentInput("Lanchonete Brasa");
      input.phone = "11999998888";
      input.address = {
        zipCode: "04500-000",
        street: "Av. Central",
        number: "450",
        complement: "Loja 2",
        neighborhood: "Vila Nova",
        city: "São Paulo",
        state: "SP",
      };
      input.deliveryAreas = [
        { neighborhood: "Vila Nova", feeCents: 500, active: true },
      ];

      const saved = await upsertEstablishmentProfile(db, config, input);
      expect(saved.persisted).toBe(true);
      expect(saved.deliveryAreas).toHaveLength(1);

      const reloaded = await getEstablishmentProfile(db, config);
      expect(reloaded.persisted).toBe(true);
      expect(reloaded.address.street).toBe("Av. Central");
      expect(reloaded.deliveryAreas[0]?.neighborhood).toBe("Vila Nova");

      const events = await db.query<{ event_type: string }>(
        "SELECT event_type FROM sync_outbox_events",
      );
      expect(events.rows).toHaveLength(1);
      expect(events.rows[0]?.event_type).toBe("establishment.updated");
    } finally {
      await db.close();
    }
  });
});
