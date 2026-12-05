export type CategoryType =
  | "standard"
  | "pizza"
  | "burger"
  | "beverage"
  | "combo";

export type ProductType =
  | "standard"
  | "pizza_flavor"
  | "burger"
  | "beverage"
  | "combo";

export type AddonType = "addon" | "crust" | "side" | "drink";

export type PizzaPricingPolicy = "highest" | "average" | "proportional";

export interface ProductIngredient {
  name: string;
  removable: boolean;
}

export interface ProductVariation {
  name: string;
  priceDeltaCents: number;
}

export interface MenuCategory {
  id: string;
  name: string;
  description: string;
  categoryType: CategoryType;
  sortOrder: number;
  active: boolean;
}

export interface MenuProduct {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  productType: ProductType;
  basePriceCents: number;
  imageUrl: string;
  ingredients: ProductIngredient[];
  variations: ProductVariation[];
  availableFrom: string;
  availableUntil: string;
  active: boolean;
}

export interface MenuAddon {
  id: string;
  name: string;
  addonType: AddonType;
  priceCents: number;
  active: boolean;
}

export interface PizzaSize {
  id: string;
  name: string;
  maxFlavors: number;
  basePriceCents: number;
  sortOrder: number;
  active: boolean;
}

export interface MenuCatalog {
  pizzaPricingPolicy: PizzaPricingPolicy;
  categories: MenuCategory[];
  products: MenuProduct[];
  addons: MenuAddon[];
  pizzaSizes: PizzaSize[];
}

export const CATEGORY_TYPE_LABELS: Record<CategoryType, string> = {
  standard: "Padrão",
  pizza: "Pizzas",
  burger: "Lanches / Hambúrgueres",
  beverage: "Bebidas",
  combo: "Combos",
};

export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  standard: "Produto Padrão",
  pizza_flavor: "Sabor de Pizza",
  burger: "Hambúrguer / Lanche",
  beverage: "Bebida",
  combo: "Combo",
};

export const ADDON_TYPE_LABELS: Record<AddonType, string> = {
  addon: "Adicional",
  crust: "Borda Recheada",
  side: "Acompanhamento",
  drink: "Bebida Adicional",
};

export const PIZZA_POLICY_LABELS: Record<PizzaPricingPolicy, string> = {
  highest: "Maior valor entre os sabores",
  average: "Média aritmética dos sabores",
  proportional: "Soma proporcional por fração",
};

export const VALID_CATEGORY_TYPES = new Set<CategoryType>([
  "standard",
  "pizza",
  "burger",
  "beverage",
  "combo",
]);

export const VALID_PRODUCT_TYPES = new Set<ProductType>([
  "standard",
  "pizza_flavor",
  "burger",
  "beverage",
  "combo",
]);

export const VALID_ADDON_TYPES = new Set<AddonType>([
  "addon",
  "crust",
  "side",
  "drink",
]);

export const VALID_PIZZA_POLICIES = new Set<PizzaPricingPolicy>([
  "highest",
  "average",
  "proportional",
]);
