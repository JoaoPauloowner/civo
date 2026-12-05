import { describe, expect, it } from "vitest";
import { getTenantConfig } from "@/lib/config/installation";
import { createDatabaseClient } from "@/lib/db/client";
import { runMigrations } from "@/lib/db/migrate";
import {
  batchInsertMenu,
  getFullMenuCatalog,
} from "@/lib/menu/repository";
import { MENU_TEMPLATES } from "@/lib/menu/templates";

describe("templates de nicho e importação em lote", () => {
  it("importa modelo pronto de lanchonete em transação única e isola por estabelecimento", async () => {
    const db = createDatabaseClient("pglite://memory");
    const tenantA = getTenantConfig("est_tpl_a");
    const tenantB = getTenantConfig("est_tpl_b");

    try {
      await runMigrations(db);
      const lanchonete = MENU_TEMPLATES.find((t) => t.id === "lanchonete")!;

      const imported = await batchInsertMenu(db, tenantA, {
        categories: lanchonete.categories,
        products: lanchonete.products,
        addons: lanchonete.addons,
        pizzaSizes: lanchonete.pizzaSizes,
      });

      expect(imported.categoriesCount).toBe(lanchonete.categories.length);
      expect(imported.productsCount).toBe(lanchonete.products.length);
      expect(imported.addonsCount).toBe(lanchonete.addons.length);

      const catalogA = await getFullMenuCatalog(db, tenantA);
      const catalogB = await getFullMenuCatalog(db, tenantB);

      expect(catalogA.products).toHaveLength(lanchonete.products.length);
      expect(catalogB.products).toHaveLength(0);
    } finally {
      await db.close();
    }
  });
});
