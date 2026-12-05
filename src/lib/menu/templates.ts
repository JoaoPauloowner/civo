import type {
  AddonType,
  CategoryType,
  ProductType,
} from "./schema";

export interface MenuTemplateCategory {
  key: string;
  name: string;
  description: string;
  categoryType: CategoryType;
  sortOrder: number;
}

export interface MenuTemplateProduct {
  categoryKey: string;
  name: string;
  description: string;
  productType: ProductType;
  basePriceCents: number;
}

export interface MenuTemplateAddon {
  name: string;
  addonType: AddonType;
  priceCents: number;
}

export interface MenuTemplatePizzaSize {
  name: string;
  maxFlavors: number;
  basePriceCents: number;
  sortOrder: number;
}

export interface MenuTemplate {
  id: "pizzaria" | "lanchonete";
  title: string;
  subtitle: string;
  categories: MenuTemplateCategory[];
  products: MenuTemplateProduct[];
  addons: MenuTemplateAddon[];
  pizzaSizes: MenuTemplatePizzaSize[];
}

export const MENU_TEMPLATES: MenuTemplate[] = [
  {
    id: "pizzaria",
    title: "Pizzaria Clássica",
    subtitle:
      "Tamanhos, 16 sabores tradicionais/especiais/doces, bordas recheadas e bebidas.",
    pizzaSizes: [
      { name: "Broto", maxFlavors: 1, basePriceCents: 2800, sortOrder: 1 },
      { name: "Média", maxFlavors: 2, basePriceCents: 4200, sortOrder: 2 },
      { name: "Grande", maxFlavors: 2, basePriceCents: 5200, sortOrder: 3 },
      { name: "Família", maxFlavors: 3, basePriceCents: 6500, sortOrder: 4 },
    ],
    categories: [
      {
        key: "pizzas_tradicionais",
        name: "Pizzas Tradicionais",
        description: "Sabores clássicos da casa",
        categoryType: "pizza",
        sortOrder: 1,
      },
      {
        key: "pizzas_especiais",
        name: "Pizzas Especiais",
        description: "Receitas especiais e selecionadas",
        categoryType: "pizza",
        sortOrder: 2,
      },
      {
        key: "pizzas_doces",
        name: "Pizzas Doces",
        description: "Sobremesas assadas no forno",
        categoryType: "pizza",
        sortOrder: 3,
      },
      {
        key: "bebidas",
        name: "Bebidas",
        description: "Refrigerantes e águas",
        categoryType: "beverage",
        sortOrder: 4,
      },
    ],
    products: [
      {
        categoryKey: "pizzas_tradicionais",
        name: "Mussarela",
        description: "Molho de tomate, mussarela e orégano",
        productType: "pizza_flavor",
        basePriceCents: 0,
      },
      {
        categoryKey: "pizzas_tradicionais",
        name: "Calabresa",
        description: "Mussarela, calabresa fatiada e cebola",
        productType: "pizza_flavor",
        basePriceCents: 0,
      },
      {
        categoryKey: "pizzas_tradicionais",
        name: "Margherita",
        description: "Mussarela, tomate fatiado e manjericão fresco",
        productType: "pizza_flavor",
        basePriceCents: 200,
      },
      {
        categoryKey: "pizzas_tradicionais",
        name: "Portuguesa",
        description: "Mussarela, presunto, ovo, cebola e azeitona",
        productType: "pizza_flavor",
        basePriceCents: 400,
      },
      {
        categoryKey: "pizzas_tradicionais",
        name: "Frango com Catupiry",
        description: "Frango desfiado temperado e requeijão cremoso",
        productType: "pizza_flavor",
        basePriceCents: 400,
      },
      {
        categoryKey: "pizzas_tradicionais",
        name: "Napolitana",
        description: "Mussarela, tomate, parmesão e alho",
        productType: "pizza_flavor",
        basePriceCents: 200,
      },
      {
        categoryKey: "pizzas_especiais",
        name: "Quatro Queijos",
        description: "Mussarela, provolone, parmesão e gorgonzola",
        productType: "pizza_flavor",
        basePriceCents: 600,
      },
      {
        categoryKey: "pizzas_especiais",
        name: "Pepperoni",
        description: "Mussarela e pepperoni importado",
        productType: "pizza_flavor",
        basePriceCents: 700,
      },
      {
        categoryKey: "pizzas_especiais",
        name: "Bacon Crocante",
        description: "Mussarela, bacon em cubos e milho",
        productType: "pizza_flavor",
        basePriceCents: 600,
      },
      {
        categoryKey: "pizzas_especiais",
        name: "Carne Seca com Cream Cheese",
        description: "Carne seca desfiada, cebola roxa e cream cheese",
        productType: "pizza_flavor",
        basePriceCents: 900,
      },
      {
        categoryKey: "pizzas_doces",
        name: "Brigadeiro",
        description: "Chocolate ao leite e granulado",
        productType: "pizza_flavor",
        basePriceCents: 500,
      },
      {
        categoryKey: "pizzas_doces",
        name: "Romeu e Julieta",
        description: "Mussarela e goiabada cremosa",
        productType: "pizza_flavor",
        basePriceCents: 500,
      },
      {
        categoryKey: "bebidas",
        name: "Coca-Cola 2L",
        description: "Garrafa 2 litros",
        productType: "beverage",
        basePriceCents: 1400,
      },
      {
        categoryKey: "bebidas",
        name: "Guaraná Antarctica 2L",
        description: "Garrafa 2 litros",
        productType: "beverage",
        basePriceCents: 1200,
      },
      {
        categoryKey: "bebidas",
        name: "Refrigerante Lata 350ml",
        description: "Lata gelada 350ml",
        productType: "beverage",
        basePriceCents: 600,
      },
      {
        categoryKey: "bebidas",
        name: "Água Mineral 500ml",
        description: "Sem gás",
        productType: "beverage",
        basePriceCents: 400,
      },
    ],
    addons: [
      { name: "Borda de Catupiry", addonType: "crust", priceCents: 800 },
      { name: "Borda de Cheddar", addonType: "crust", priceCents: 800 },
      { name: "Borda de Chocolate", addonType: "crust", priceCents: 1000 },
    ],
  },
  {
    id: "lanchonete",
    title: "Lanchonete / Hamburgueria",
    subtitle:
      "Smash burgers, lanches tradicionais, porções, adicionais e bebidas.",
    pizzaSizes: [],
    categories: [
      {
        key: "smash_burgers",
        name: "Smash Burgers",
        description: "Hambúrgueres prensados na chapa",
        categoryType: "burger",
        sortOrder: 1,
      },
      {
        key: "lanches_tradicionais",
        name: "Lanches Tradicionais",
        description: "Clássicos de lanchonete",
        categoryType: "burger",
        sortOrder: 2,
      },
      {
        key: "porcoes",
        name: "Porções",
        description: "Acompanhamentos para compartilhar",
        categoryType: "standard",
        sortOrder: 3,
      },
      {
        key: "bebidas",
        name: "Bebidas",
        description: "Refrigerantes, sucos e águas",
        categoryType: "beverage",
        sortOrder: 4,
      },
    ],
    products: [
      {
        categoryKey: "smash_burgers",
        name: "Smash Clássico",
        description: "Pão brioche, blend 100g, queijo cheddar e molho da casa",
        productType: "burger",
        basePriceCents: 2200,
      },
      {
        categoryKey: "smash_burgers",
        name: "Smash Duplo Bacon",
        description: "Dois blends 100g, cheddar duplo e bacon crocante",
        productType: "burger",
        basePriceCents: 3100,
      },
      {
        categoryKey: "lanches_tradicionais",
        name: "X-Salada",
        description: "Hambúrguer, queijo, alface, tomate e maionese",
        productType: "burger",
        basePriceCents: 2400,
      },
      {
        categoryKey: "lanches_tradicionais",
        name: "X-Bacon",
        description: "Hambúrguer, queijo, bacon crocante, alface e tomate",
        productType: "burger",
        basePriceCents: 2800,
      },
      {
        categoryKey: "lanches_tradicionais",
        name: "X-Tudo",
        description: "Hambúrguer, queijo, presunto, bacon, ovo, alface e tomate",
        productType: "burger",
        basePriceCents: 3400,
      },
      {
        categoryKey: "porcoes",
        name: "Batata Frita (300g)",
        description: "Crocante com sal e orégano",
        productType: "standard",
        basePriceCents: 1800,
      },
      {
        categoryKey: "porcoes",
        name: "Nuggets (10 un.)",
        description: "Acompanha molho barbecue",
        productType: "standard",
        basePriceCents: 1900,
      },
      {
        categoryKey: "bebidas",
        name: "Refrigerante Lata 350ml",
        description: "Lata gelada 350ml",
        productType: "beverage",
        basePriceCents: 600,
      },
      {
        categoryKey: "bebidas",
        name: "Suco Natural 400ml",
        description: "Laranja ou limão",
        productType: "beverage",
        basePriceCents: 900,
      },
      {
        categoryKey: "bebidas",
        name: "Água Mineral 500ml",
        description: "Sem gás",
        productType: "beverage",
        basePriceCents: 400,
      },
    ],
    addons: [
      { name: "Bacon Extra", addonType: "addon", priceCents: 500 },
      { name: "Queijo Cheddar Extra", addonType: "addon", priceCents: 400 },
      { name: "Molho da Casa", addonType: "addon", priceCents: 300 },
      { name: "Hambúrguer Extra", addonType: "addon", priceCents: 800 },
    ],
  },
];
