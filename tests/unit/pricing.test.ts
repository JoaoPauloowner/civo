import { describe, expect, it } from "vitest";
import { createDefaultEstablishmentInput } from "@/lib/establishment/schema";
import type { MenuCatalog } from "@/lib/menu/schema";
import { calculateOrderPricing } from "@/lib/pricing/engine";

describe("motor de preços centralizado (Etapa 2.4)", () => {
  const establishment = {
    installationId: "inst_pricing",
    persisted: true,
    updatedAt: null,
    ...createDefaultEstablishmentInput("Pizzaria & Burger"),
    minimumOrderCents: 2000,
    defaultDeliveryFeeCents: 600,
    deliveryAreas: [{ neighborhood: "Centro", feeCents: 900, active: true }],
  };

  const catalog: MenuCatalog = {
    pizzaPricingPolicy: "highest",
    categories: [],
    pizzaSizes: [
      {
        id: "size-g",
        name: "Grande",
        maxFlavors: 2,
        basePriceCents: 0,
        sortOrder: 0,
        active: true,
      },
    ],
    products: [
      {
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
      },
      {
        id: "flav-2",
        categoryId: "cat-1",
        name: "Camarão",
        description: "",
        productType: "pizza_flavor",
        basePriceCents: 6000,
        imageUrl: "",
        ingredients: [],
        variations: [],
        availableFrom: "",
        availableUntil: "",
        active: true,
      },
      {
        id: "burg-1",
        categoryId: "cat-2",
        name: "X-Bacon",
        description: "",
        productType: "burger",
        basePriceCents: 3000,
        imageUrl: "",
        ingredients: [{ name: "Cebola", removable: true }],
        variations: [],
        availableFrom: "",
        availableUntil: "",
        active: true,
      },
      {
        id: "beb-inativa",
        categoryId: "cat-3",
        name: "Suco Esgotado",
        description: "",
        productType: "beverage",
        basePriceCents: 1000,
        imageUrl: "",
        ingredients: [],
        variations: [],
        availableFrom: "",
        availableUntil: "",
        active: false,
      },
    ],
    addons: [
      {
        id: "borda-1",
        name: "Borda Catupiry",
        addonType: "crust",
        priceCents: 800,
        active: true,
      },
    ],
  };

  it("calcula pedido completo com entrega por bairro, desconto e acréscimo", () => {
    const quote = calculateOrderPricing(
      {
        fulfillmentType: "delivery",
        neighborhood: "Centro",
        discountCents: 500,
        surchargeCents: 200,
        items: [
          {
            kind: "pizza",
            sizeId: "size-g",
            flavorIds: ["flav-1", "flav-2"],
            crustId: "borda-1",
            quantity: 1,
          },
          {
            kind: "burger",
            productId: "burg-1",
            removedIngredients: ["Cebola"],
            quantity: 2,
          },
        ],
      },
      { catalog, establishment },
    );

    // Pizza: max(4000, 6000) + 800 = 6800
    // Burger: 3000 * 2 = 6000
    // Subtotal = 12800; -500 + 200 + 900 (Centro) = 13400
    expect(quote.subtotalCents).toBe(12800);
    expect(quote.deliveryFeeCents).toBe(900);
    expect(quote.totalCents).toBe(13400);
  });

  it("zera taxa de entrega na retirada e valida valor mínimo", () => {
    const quote = calculateOrderPricing(
      {
        fulfillmentType: "pickup",
        items: [{ kind: "burger", productId: "burg-1", quantity: 1 }],
      },
      { catalog, establishment },
    );

    expect(quote.deliveryFeeCents).toBe(0);
    expect(quote.totalCents).toBe(3000);

    expect(() =>
      calculateOrderPricing(
        {
          fulfillmentType: "pickup",
          items: [{ kind: "burger", productId: "burg-1", quantity: 1 }],
        },
        {
          catalog,
          establishment: { ...establishment, minimumOrderCents: 5000 },
        },
      ),
    ).toThrow(/Valor mínimo/);
  });

  it("rejeita produto indisponível, estabelecimento fechado e desconto inválido", () => {
    expect(() =>
      calculateOrderPricing(
        {
          fulfillmentType: "pickup",
          items: [{ kind: "standard", productId: "beb-inativa", quantity: 1 }],
        },
        { catalog, establishment },
      ),
    ).toThrow(/indisponível/);

    expect(() =>
      calculateOrderPricing(
        {
          fulfillmentType: "pickup",
          items: [{ kind: "burger", productId: "burg-1", quantity: 1 }],
        },
        {
          catalog,
          establishment: { ...establishment, isManuallyClosed: true },
        },
      ),
    ).toThrow(/fechado/);

    expect(() =>
      calculateOrderPricing(
        {
          fulfillmentType: "pickup",
          discountCents: 99999,
          items: [{ kind: "burger", productId: "burg-1", quantity: 1 }],
        },
        { catalog, establishment },
      ),
    ).toThrow(/Desconto não pode ser maior/);
  });
});
