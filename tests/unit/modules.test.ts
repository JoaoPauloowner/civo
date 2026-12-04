import { describe, expect, it } from "vitest";
import { getModuleBySlug, SYSTEM_MODULES } from "@/lib/modules/registry";

describe("registro dos módulos do CIVO", () => {
  it("contém exatamente os 9 módulos aprovados na arquitetura", () => {
    expect(SYSTEM_MODULES).toHaveLength(9);
    expect(SYSTEM_MODULES.map((m) => m.number)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
  });

  it("localiza módulos pelo slug e retorna undefined para slug inexistente", () => {
    const cardapio = getModuleBySlug("cardapio");
    expect(cardapio?.title).toBe("Cardápio inteligente");
    expect(getModuleBySlug("nao-existe")).toBeUndefined();
  });
});
