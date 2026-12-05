import { describe, expect, it } from "vitest";
import { getInstallationConfig } from "@/lib/config/installation";
import { createDatabaseClient } from "@/lib/db/client";
import { runMigrations } from "@/lib/db/migrate";
import {
  calculateBurgerItemPriceCents,
  calculatePizzaItemPriceCents,
} from "@/lib/menu/pricing-rules";
import {
  createAddon,
  createCategory,
  createPizzaSize,
  createProduct,
  getFullMenuCatalog,
  toggleProductActive,
  updatePizzaPricingPolicy,
} from "@/lib/menu/repository";
import type { MenuAddon, MenuProduct, PizzaSize } from "@/lib/menu/schema";

describe("regras de cardápio: pizzaria e lanchonete (Etapa 2.3)", () => {
  const grande: PizzaSize = {
    id: "size-1",
    name: "Grande",
    maxFlavors: 2,
    basePriceCents: 0,
    sortOrder: 0,
    active: true,
  };

  const mussarela: MenuProduct = {
    id: "flav-1",
    categoryId: "cat-1",
    name: "Mussarela",
    description: "",
    productType: "pizza_flavor",
    basePriceCents: 4000,
    imageUrl: "",
    ingredients: [],
    variations: [],
    availableFrom: "",
    availableUntil: "",
    active: true,
  };

  const camarao: MenuProduct = {
    ...mussarela,
    id: "flav-2",
    name: "Camarão",
    basePriceCents: 6000,
  };

  const bordaCatupiry: MenuAddon = {
    id: "add-1",
    name: "Borda Catupiry",
    addonType: "crust",
    priceCents: 800,
    active: true,
  };

  it("calcula pizza meio a meio nas 3 políticas (maior valor, média e proporcional)", () => {
    expect(
      calculatePizzaItemPriceCents({
        size: grande,
        flavors: [mussarela, camarao],
        policy: "highest",
        crust: bordaCatupiry,
      }),
    ).toBe(6800);

    expect(
      calculatePizzaItemPriceCents({
        size: grande,
        flavors: [mussarela, camarao],
        policy: "average",
      }),
    ).toBe(5000);

    expect(
      calculatePizzaItemPriceCents({
        size: grande,
        flavors: [mussarela, camarao],
        policy: "proportional",
      }),
    ).toBe(5000);
  });

  it("rejeita quantidade de sabores acima do permitido pelo tamanho", () => {
    expect(() =>
      calculatePizzaItemPriceCents({
        size: grande,
        flavors: [mussarela, camarao, mussarela],
        policy: "highest",
      }),
    ).toThrow(/no máximo 2 sabor/);
  });

  it("valida ingredientes removíveis e adicionais em hambúrgueres", () => {
    const burger: MenuProduct = {
      id: "burg-1",
      categoryId: "cat-2",
      name: "X-Salada Artesanal",
      description: "",
      productType: "burger",
      basePriceCents: 2800,
      imageUrl: "",
      ingredients: [
        { name: "Cebola", removable: true },
        { name: "Pão Brioche", removable: false },
      ],
      variations: [{ name: "Duplo", priceDeltaCents: 1000 }],
      availableFrom: "",
      availableUntil: "",
      active: true,
    };

    const bacon: MenuAddon = {
      id: "add-bacon",
      name: "Bacon",
      addonType: "addon",
      priceCents: 500,
      active: true,
    };

    expect(
      calculateBurgerItemPriceCents({
        product: burger,
        variationName: "Duplo",
        removedIngredients: ["Cebola"],
        addons: [bacon],
      }),
    ).toBe(4300);

    expect(() =>
      calculateBurgerItemPriceCents({
        product: burger,
        removedIngredients: ["Pão Brioche"],
      }),
    ).toThrow(/não pode ser removido/);
  });

  it("persiste categorias, tamanhos, produtos e disponibilidade no banco", async () => {
    const db = createDatabaseClient("pglite://memory");
    const config = getInstallationConfig({ CIVO_INSTALLATION_ID: "inst_menu" });

    try {
      await runMigrations(db);
      await updatePizzaPricingPolicy(db, config, "average");

      const cat = await createCategory(db, config, {
        name: "Pizzas Especiais",
        categoryType: "pizza",
      });
      await createPizzaSize(db, config, {
        name: "Família",
        maxFlavors: 3,
        basePriceCents: 1000,
      });
      const prod = await createProduct(db, config, {
        categoryId: cat.id,
        name: "Calabresa",
        productType: "pizza_flavor",
        basePriceCents: 4500,
      });
      await createAddon(db, config, {
        name: "Borda Cheddar",
        addonType: "crust",
        priceCents: 900,
      });

      await toggleProductActive(db, config, prod.id, false);

      const catalog = await getFullMenuCatalog(db, config);
      expect(catalog.pizzaPricingPolicy).toBe("average");
      expect(catalog.categories).toHaveLength(1);
      expect(catalog.pizzaSizes).toHaveLength(1);
      expect(catalog.products[0]?.active).toBe(false);
      expect(catalog.addons).toHaveLength(1);
    } finally {
      await db.close();
    }
  });
});
