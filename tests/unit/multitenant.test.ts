import { describe, expect, it } from "vitest";
import { getTenantConfig } from "@/lib/config/installation";
import { createDatabaseClient } from "@/lib/db/client";
import { runMigrations } from "@/lib/db/migrate";
import {
  createCategory,
  createProduct,
  getFullMenuCatalog,
  toggleProductActive,
} from "@/lib/menu/repository";
import {
  createUser,
  listUsers,
  updateUser,
} from "@/lib/users/repository";

describe("isolamento multitenant entre estabelecimentos", () => {
  it("isola usuários e cardápio estritamente por establishmentId", async () => {
    const db = createDatabaseClient("pglite://memory");
    const tenantA = getTenantConfig("est_pizzaria_a");
    const tenantB = getTenantConfig("est_lanchonete_b");

    try {
      await runMigrations(db);

      const adminA = await createUser(db, {
        establishmentId: tenantA.installationId,
        name: "Admin A",
        email: "admin-a@civo.local",
        password: "PasswordA123",
        role: "admin",
      });

      const adminB = await createUser(db, {
        establishmentId: tenantB.installationId,
        name: "Admin B",
        email: "admin-b@civo.local",
        password: "PasswordB123",
        role: "admin",
      });

      expect(await listUsers(db, tenantA.installationId)).toHaveLength(1);
      expect(await listUsers(db, tenantB.installationId)).toHaveLength(1);

      // Admin A não pode alterar usuário do Tenant B
      await expect(
        updateUser(db, {
          targetUserId: adminB.id,
          actorUserId: adminA.id,
          establishmentId: tenantA.installationId,
          active: false,
        }),
      ).rejects.toThrow(/não encontrado/);

      // Cardápio isolado por tenant
      const catA = await createCategory(db, tenantA, {
        name: "Pizzas A",
        categoryType: "pizza",
      });
      const prodA = await createProduct(db, tenantA, {
        categoryId: catA.id,
        name: "Calabresa A",
        productType: "pizza_flavor",
        basePriceCents: 4500,
      });

      const catB = await createCategory(db, tenantB, {
        name: "Lanches B",
        categoryType: "burger",
      });
      await createProduct(db, tenantB, {
        categoryId: catB.id,
        name: "X-Tudo B",
        productType: "burger",
        basePriceCents: 3200,
      });

      const menuA = await getFullMenuCatalog(db, tenantA);
      const menuB = await getFullMenuCatalog(db, tenantB);

      expect(menuA.categories.map((c) => c.name)).toEqual(["Pizzas A"]);
      expect(menuA.products.map((p) => p.name)).toEqual(["Calabresa A"]);
      expect(menuB.categories.map((c) => c.name)).toEqual(["Lanches B"]);
      expect(menuB.products.map((p) => p.name)).toEqual(["X-Tudo B"]);

      // Tenant B não pode alterar produto do Tenant A
      await expect(
        toggleProductActive(db, tenantB, prodA.id, false),
      ).rejects.toThrow(/não encontrado/);
    } finally {
      await db.close();
    }
  });
});
