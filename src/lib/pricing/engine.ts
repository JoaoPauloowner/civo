import type { EstablishmentProfile } from "@/lib/establishment/schema";
import {
  calculateBurgerItemPriceCents,
  calculatePizzaItemPriceCents,
} from "@/lib/menu/pricing-rules";
import type { MenuAddon, MenuCatalog, MenuProduct } from "@/lib/menu/schema";

export type FulfillmentType = "delivery" | "pickup";

export type OrderQuoteItemInput =
  | {
      kind: "pizza";
      sizeId: string;
      flavorIds: string[];
      crustId?: string | null;
      addonIds?: string[];
      quantity: number;
    }
  | {
      kind: "burger";
      productId: string;
      variationName?: string;
      removedIngredients?: string[];
      addonIds?: string[];
      quantity: number;
    }
  | {
      kind: "standard";
      productId: string;
      addonIds?: string[];
      quantity: number;
    };

export interface OrderPricingInput {
  fulfillmentType: FulfillmentType;
  neighborhood?: string;
  items: OrderQuoteItemInput[];
  discountCents?: number;
  surchargeCents?: number;
}

export interface PricedOrderItem {
  kind: OrderQuoteItemInput["kind"];
  label: string;
  quantity: number;
  unitPriceCents: number;
  totalPriceCents: number;
}

export interface OrderPricingQuote {
  items: PricedOrderItem[];
  subtotalCents: number;
  discountCents: number;
  surchargeCents: number;
  deliveryFeeCents: number;
  totalCents: number;
}

function resolveAddons(
  addonIds: string[] | undefined,
  addonsById: Map<string, MenuAddon>,
): MenuAddon[] {
  if (!addonIds || addonIds.length === 0) {
    return [];
  }
  return addonIds.map((id) => {
    const addon = addonsById.get(id);
    if (!addon || !addon.active) {
      throw new Error(`Adicional inválido ou indisponível: ${id}.`);
    }
    return addon;
  });
}

function resolveProduct(
  productId: string,
  productsById: Map<string, MenuProduct>,
): MenuProduct {
  const product = productsById.get(productId);
  if (!product || !product.active) {
    throw new Error(`Produto inválido ou indisponível: ${productId}.`);
  }
  return product;
}

/**
 * Motor centralizado de preços (Etapa 2.4).
 * O servidor é a fonte da verdade: nenhum valor enviado pelo navegador é confiado.
 */
export function calculateOrderPricing(
  input: OrderPricingInput,
  context: {
    catalog: MenuCatalog;
    establishment: EstablishmentProfile;
  },
): OrderPricingQuote {
  const { catalog, establishment } = context;

  if (establishment.isManuallyClosed) {
    throw new Error(
      establishment.closureReason
        ? `Estabelecimento fechado: ${establishment.closureReason}`
        : "Estabelecimento fechado no momento.",
    );
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error("O pedido deve conter ao menos 1 item.");
  }

  const productsById = new Map(catalog.products.map((p) => [p.id, p]));
  const addonsById = new Map(catalog.addons.map((a) => [a.id, a]));
  const sizesById = new Map(catalog.pizzaSizes.map((s) => [s.id, s]));

  const pricedItems: PricedOrderItem[] = input.items.map((item) => {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new Error("Quantidade do item deve ser um inteiro >= 1.");
    }

    if (item.kind === "pizza") {
      const size = sizesById.get(item.sizeId);
      if (!size) {
        throw new Error(`Tamanho de pizza não encontrado: ${item.sizeId}.`);
      }

      const flavors = item.flavorIds.map((fid) =>
        resolveProduct(fid, productsById),
      );
      const crust = item.crustId
        ? resolveAddons([item.crustId], addonsById)[0]
        : null;
      const addons = resolveAddons(item.addonIds, addonsById);

      const unitPriceCents = calculatePizzaItemPriceCents({
        size,
        flavors,
        policy: catalog.pizzaPricingPolicy,
        crust,
        addons,
      });

      return {
        kind: "pizza",
        label: `Pizza ${size.name} (${flavors.map((f) => f.name).join(" / ")})`,
        quantity: item.quantity,
        unitPriceCents,
        totalPriceCents: unitPriceCents * item.quantity,
      };
    }

    if (item.kind === "burger") {
      const product = resolveProduct(item.productId, productsById);
      const addons = resolveAddons(item.addonIds, addonsById);
      const unitPriceCents = calculateBurgerItemPriceCents({
        product,
        variationName: item.variationName,
        removedIngredients: item.removedIngredients,
        addons,
      });

      return {
        kind: "burger",
        label: product.name,
        quantity: item.quantity,
        unitPriceCents,
        totalPriceCents: unitPriceCents * item.quantity,
      };
    }

    const product = resolveProduct(item.productId, productsById);
    const addons = resolveAddons(item.addonIds, addonsById);
    const addonsCents = addons.reduce((acc, a) => acc + a.priceCents, 0);
    const unitPriceCents = product.basePriceCents + addonsCents;

    return {
      kind: "standard",
      label: product.name,
      quantity: item.quantity,
      unitPriceCents,
      totalPriceCents: unitPriceCents * item.quantity,
    };
  });

  const subtotalCents = pricedItems.reduce(
    (acc, item) => acc + item.totalPriceCents,
    0,
  );

  if (subtotalCents < establishment.minimumOrderCents) {
    const minReais = (establishment.minimumOrderCents / 100)
      .toFixed(2)
      .replace(".", ",");
    throw new Error(`Valor mínimo do pedido é R$ ${minReais}.`);
  }

  let deliveryFeeCents = 0;
  if (input.fulfillmentType === "pickup") {
    if (!establishment.pickupEnabled) {
      throw new Error("Retirada no balcão não está habilitada.");
    }
    deliveryFeeCents = 0;
  } else if (input.fulfillmentType === "delivery") {
    if (!establishment.deliveryEnabled) {
      throw new Error("Entrega não está habilitada.");
    }
    const targetNeighborhood = input.neighborhood?.trim().toLowerCase();
    const matchedArea = targetNeighborhood
      ? establishment.deliveryAreas.find(
          (area) =>
            area.active &&
            area.neighborhood.toLowerCase() === targetNeighborhood,
        )
      : undefined;

    deliveryFeeCents = matchedArea
      ? matchedArea.feeCents
      : establishment.defaultDeliveryFeeCents;
  } else {
    throw new Error("Modalidade de entrega inválida.");
  }

  const discountCents = input.discountCents ?? 0;
  if (!Number.isInteger(discountCents) || discountCents < 0) {
    throw new Error("Desconto deve ser um inteiro em centavos >= 0.");
  }
  if (discountCents > subtotalCents) {
    throw new Error("Desconto não pode ser maior que o subtotal.");
  }

  const surchargeCents = input.surchargeCents ?? 0;
  if (!Number.isInteger(surchargeCents) || surchargeCents < 0) {
    throw new Error("Acréscimo deve ser um inteiro em centavos >= 0.");
  }

  const totalCents =
    subtotalCents - discountCents + surchargeCents + deliveryFeeCents;

  return {
    items: pricedItems,
    subtotalCents,
    discountCents,
    surchargeCents,
    deliveryFeeCents,
    totalCents,
  };
}
