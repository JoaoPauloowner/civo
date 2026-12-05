import { describe, expect, it } from "vitest";
import { getTenantConfig } from "@/lib/config/installation";
import { createDatabaseClient } from "@/lib/db/client";
import { runMigrations } from "@/lib/db/migrate";
import { upsertEstablishmentProfile } from "@/lib/establishment/repository";
import { createDefaultEstablishmentInput } from "@/lib/establishment/schema";
import {
  computeOpenStatus,
  getDefaultStorefrontSlug,
  getEstablishmentBySlug,
} from "@/lib/establishment/storefront";

describe("loja digital pública (Etapa 2.5)", () => {
  it("calcula status de aberto e fechado corretamente", () => {
    const baseHours = [
      { dayOfWeek: 0, label: "Domingo", enabled: false, openTime: "18:00", closeTime: "23:00" },
      { dayOfWeek: 1, label: "Segunda-feira", enabled: true, openTime: "18:00", closeTime: "23:00" },
    ];

    // Segunda-feira 20:00 America/Sao_Paulo -> 23:00 UTC
    const openInstant = new Date("2026-12-07T23:00:00Z");
    const openResult = computeOpenStatus({
      isManuallyClosed: false,
      closureReason: "",
      operatingHours: baseHours,
      timezone: "America/Sao_Paulo",
    }, openInstant);
    expect(openResult.isOpen).toBe(true);
    expect(openResult.reason).toContain("23:00");

    // Segunda-feira 15:00 America/Sao_Paulo -> 18:00 UTC (antes de abrir)
    const closedInstant = new Date("2026-12-07T18:00:00Z");
    const closedResult = computeOpenStatus({
      isManuallyClosed: false,
      closureReason: "",
      operatingHours: baseHours,
      timezone: "America/Sao_Paulo",
    }, closedInstant);
    expect(closedResult.isOpen).toBe(false);
    expect(closedResult.reason).toContain("18:00 às 23:00");

    // Fechamento manual prevalece sobre horário
    const manualClosed = computeOpenStatus({
      isManuallyClosed: true,
      closureReason: "Feriado",
      operatingHours: baseHours,
      timezone: "America/Sao_Paulo",
    }, openInstant);
    expect(manualClosed.isOpen).toBe(false);
    expect(manualClosed.reason).toContain("Feriado");
  });

  it("resolve estabelecimento por slug público e slug padrão", async () => {
    const db = createDatabaseClient("pglite://memory");
    const tenant = getTenantConfig("est_loja_teste");
    try {
      await runMigrations(db);
      const input = createDefaultEstablishmentInput("Pizzaria Bella");
      await upsertEstablishmentProfile(db, tenant, {
        ...input,
        tradeName: "Pizzaria Bella",
      });

      const found = await getEstablishmentBySlug(db, "est-loja-teste");
      expect(found).not.toBeNull();
      expect(found?.tradeName).toBe("Pizzaria Bella");

      const defaultSlug = await getDefaultStorefrontSlug(db);
      expect(defaultSlug).toBe("est-loja-teste");

      const missing = await getEstablishmentBySlug(db, "nao-existe");
      expect(missing).toBeNull();
    } finally {
      await db.close();
    }
  });
});
