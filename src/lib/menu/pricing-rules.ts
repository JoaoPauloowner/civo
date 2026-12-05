import type {
  MenuAddon,
  MenuProduct,
  PizzaPricingPolicy,
  PizzaSize,
} from "./schema";

export interface PizzaCalculationInput {
  size: PizzaSize;
  flavors: MenuProduct[];
  policy: PizzaPricingPolicy;
  crust?: MenuAddon | null;
  addons?: MenuAddon[];
}

/**
 * Calcula o preço final de uma pizza respeitando:
 * - tamanho ativo e limite máximo de sabores
 * - política configurável de meio a meio (maior valor, média ou proporcional)
 * - borda e adicionais
 */
export function calculatePizzaItemPriceCents(
  input: PizzaCalculationInput,
): number {
  if (!input.size.active) {
    throw new Error("Tamanho de pizza indisponível.");
  }

  if (input.flavors.length === 0) {
    throw new Error("Selecione ao menos 1 sabor para a pizza.");
  }

  if (input.flavors.length > input.size.maxFlavors) {
    throw new Error(
      `O tamanho ${input.size.name} permite no máximo ${input.size.maxFlavors} sabor(es).`,
    );
  }

  for (const flavor of input.flavors) {
    if (!flavor.active || flavor.productType !== "pizza_flavor") {
      throw new Error(`Sabor inválido ou indisponível: ${flavor.name}.`);
    }
  }

  const flavorPrices = input.flavors.map((f) => f.basePriceCents);
  let flavorsTotalCents = 0;

  if (input.policy === "highest") {
    flavorsTotalCents = Math.max(...flavorPrices);
  } else if (input.policy === "average") {
    const sum = flavorPrices.reduce((acc, price) => acc + price, 0);
    flavorsTotalCents = Math.round(sum / flavorPrices.length);
  } else {
    // proportional: cada sabor contribui com 1/N do seu preço
    const fraction = 1 / flavorPrices.length;
    flavorsTotalCents = Math.round(
      flavorPrices.reduce((acc, price) => acc + price * fraction, 0),
    );
  }

  const crustCents = input.crust ? input.crust.priceCents : 0;
  const addonsCents = (input.addons ?? []).reduce(
    (acc, addon) => acc + addon.priceCents,
    0,
  );

  return (
    input.size.basePriceCents + flavorsTotalCents + crustCents + addonsCents
  );
}

export interface BurgerCalculationInput {
  product: MenuProduct;
  variationName?: string;
  removedIngredients?: string[];
  addons?: MenuAddon[];
}

/**
 * Calcula o preço de um hambúrguer/lanche validando ingredientes removíveis,
 * variação selecionada e adicionais.
 */
export function calculateBurgerItemPriceCents(
  input: BurgerCalculationInput,
): number {
  if (!input.product.active) {
    throw new Error(`Produto indisponível: ${input.product.name}.`);
  }

  if (input.removedIngredients && input.removedIngredients.length > 0) {
    const removableSet = new Set(
      input.product.ingredients
        .filter((ing) => ing.removable)
        .map((ing) => ing.name.toLowerCase()),
    );

    for (const removed of input.removedIngredients) {
      if (!removableSet.has(removed.toLowerCase())) {
        throw new Error(
          `Ingrediente "${removed}" não pode ser removido deste item.`,
        );
      }
    }
  }

  let variationDelta = 0;
  if (input.variationName) {
    const variation = input.product.variations.find(
      (v) => v.name.toLowerCase() === input.variationName?.toLowerCase(),
    );
    if (!variation) {
      throw new Error(`Variação inválida: ${input.variationName}.`);
    }
    variationDelta = variation.priceDeltaCents;
  }

  const addonsCents = (input.addons ?? []).reduce(
    (acc, addon) => acc + addon.priceCents,
    0,
  );

  return input.product.basePriceCents + variationDelta + addonsCents;
}
