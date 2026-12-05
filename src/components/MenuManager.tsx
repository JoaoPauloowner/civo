"use client";

import { useState } from "react";
import { Pizza, Plus, Sparkles, UtensilsCrossed } from "lucide-react";
import { MenuTemplateModal } from "./MenuTemplateModal";
import {
  ADDON_TYPE_LABELS,
  type AddonType,
  CATEGORY_TYPE_LABELS,
  type CategoryType,
  type MenuAddon,
  type MenuCatalog,
  type MenuCategory,
  type MenuProduct,
  PIZZA_POLICY_LABELS,
  type PizzaPricingPolicy,
  type PizzaSize,
  PRODUCT_TYPE_LABELS,
  type ProductType,
} from "@/lib/menu/schema";

interface MenuManagerProps {
  initialCatalog: MenuCatalog;
  canWrite: boolean;
}

function formatCents(cents: number): string {
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
}

function parseReaisToCents(raw: string): number {
  const parsed = Number(raw.replace(/\./g, "").replace(",", ".").trim());
  if (!Number.isFinite(parsed) || parsed < 0) {
    return -1;
  }
  return Math.round(parsed * 100);
}

export function MenuManager({ initialCatalog, canWrite }: MenuManagerProps) {
  const [catalog, setCatalog] = useState<MenuCatalog>(initialCatalog);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Categoria
  const [catName, setCatName] = useState("");
  const [catType, setCatType] = useState<CategoryType>("pizza");

  // Tamanho de pizza
  const [sizeName, setSizeName] = useState("");
  const [sizeMaxFlavors, setSizeMaxFlavors] = useState(2);
  const [sizePriceText, setSizePriceText] = useState("0,00");

  // Produto / Sabor
  const [prodCategoryId, setProdCategoryId] = useState(
    initialCatalog.categories[0]?.id ?? "",
  );
  const [prodName, setProdName] = useState("");
  const [prodType, setProdType] = useState<ProductType>("pizza_flavor");
  const [prodPriceText, setProdPriceText] = useState("45,00");
  const [prodIngredientsText, setProdIngredientsText] = useState("");

  // Adicional / Borda
  const [addonName, setAddonName] = useState("");
  const [addonType, setAddonType] = useState<AddonType>("crust");
  const [addonPriceText, setAddonPriceText] = useState("8,00");

  async function handlePolicyChange(policy: PizzaPricingPolicy) {
    setError(null);
    setStatusMessage(null);
    const res = await fetch("/api/menu", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pizzaPricingPolicy: policy }),
    });
    const json = (await res.json()) as {
      pizzaPricingPolicy?: PizzaPricingPolicy;
      error?: string;
    };
    if (!res.ok || !json.pizzaPricingPolicy) {
      setError(json.error ?? "Erro ao atualizar política.");
      return;
    }
    setCatalog((prev) => ({
      ...prev,
      pizzaPricingPolicy: json.pizzaPricingPolicy!,
    }));
    setStatusMessage("Política de cálculo de pizza atualizada.");
  }

  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const res = await fetch("/api/menu/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: catName,
        categoryType: catType,
        sortOrder: catalog.categories.length,
      }),
    });
    const json = (await res.json()) as {
      category?: MenuCategory;
      error?: string;
    };
    if (!res.ok || !json.category) {
      setError(json.error ?? "Erro ao criar categoria.");
      return;
    }

    setCatalog((prev) => ({
      ...prev,
      categories: [...prev.categories, json.category!],
    }));
    if (!prodCategoryId) {
      setProdCategoryId(json.category.id);
    }
    setCatName("");
    setStatusMessage(`Categoria "${json.category.name}" criada.`);
  }

  async function handleCreatePizzaSize(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const basePriceCents = parseReaisToCents(sizePriceText);
    if (basePriceCents < 0) {
      setError("Informe um preço base válido para o tamanho.");
      return;
    }

    const res = await fetch("/api/menu/pizza-sizes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: sizeName,
        maxFlavors: sizeMaxFlavors,
        basePriceCents,
        sortOrder: catalog.pizzaSizes.length,
      }),
    });
    const json = (await res.json()) as { size?: PizzaSize; error?: string };
    if (!res.ok || !json.size) {
      setError(json.error ?? "Erro ao criar tamanho.");
      return;
    }

    setCatalog((prev) => ({
      ...prev,
      pizzaSizes: [...prev.pizzaSizes, json.size!],
    }));
    setSizeName("");
    setStatusMessage(`Tamanho "${json.size.name}" cadastrado.`);
  }

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const basePriceCents = parseReaisToCents(prodPriceText);
    if (basePriceCents < 0) {
      setError("Informe um preço válido para o produto.");
      return;
    }

    const ingredients = prodIngredientsText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((name) => ({ name, removable: true }));

    const res = await fetch("/api/menu/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryId: prodCategoryId,
        name: prodName,
        productType: prodType,
        basePriceCents,
        ingredients,
      }),
    });
    const json = (await res.json()) as {
      product?: MenuProduct;
      error?: string;
    };
    if (!res.ok || !json.product) {
      setError(json.error ?? "Erro ao criar produto.");
      return;
    }

    setCatalog((prev) => ({
      ...prev,
      products: [...prev.products, json.product!],
    }));
    setProdName("");
    setProdIngredientsText("");
    setStatusMessage(`Produto "${json.product.name}" cadastrado.`);
  }

  async function handleToggleProduct(prod: MenuProduct) {
    const res = await fetch(`/api/menu/products/${prod.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !prod.active }),
    });
    const json = (await res.json()) as {
      product?: MenuProduct;
      error?: string;
    };
    if (!res.ok || !json.product) {
      setError(json.error ?? "Erro ao atualizar produto.");
      return;
    }
    setCatalog((prev) => ({
      ...prev,
      products: prev.products.map((p) =>
        p.id === json.product!.id ? json.product! : p,
      ),
    }));
  }

  async function handleCreateAddon(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);

    const priceCents = parseReaisToCents(addonPriceText);
    if (priceCents < 0) {
      setError("Informe um preço válido para o adicional.");
      return;
    }

    const res = await fetch("/api/menu/addons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: addonName,
        addonType,
        priceCents,
      }),
    });
    const json = (await res.json()) as { addon?: MenuAddon; error?: string };
    if (!res.ok || !json.addon) {
      setError(json.error ?? "Erro ao criar adicional.");
      return;
    }

    setCatalog((prev) => ({
      ...prev,
      addons: [...prev.addons, json.addon!],
    }));
    setAddonName("");
    setStatusMessage(`Item "${json.addon.name}" cadastrado.`);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
          Etapa 2.3 · Cardápio Inteligente
        </span>
        <h2 className="mt-2 text-2xl font-bold text-slate-900">
          Cardápio para Pizzaria e Lanchonete
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Gerencie categorias, sabores de pizza, tamanhos, política de meio a
          meio, hambúrgueres com ingredientes removíveis, bordas e adicionais.
        </p>
        {canWrite && (
          <div className="mt-4">
            <button
              type="button"
              onClick={() => setTemplateModalOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-amber-700"
            >
              <Sparkles className="h-4 w-4" />
              Importar Modelo Pronto
            </button>
          </div>
        )}
      </div>

      <MenuTemplateModal
        open={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        onImported={() => window.location.reload()}
      />

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {statusMessage}
        </div>
      )}

      {/* Regras de Pizzaria */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex items-center gap-2">
          <Pizza className="h-5 w-5 text-amber-600" />
          <h3 className="text-base font-semibold text-slate-900">
            1. Regras de Pizzaria (Meio a Meio e Tamanhos)
          </h3>
        </div>

        <div>
          <label
            htmlFor="pizzaPolicy"
            className="block text-sm font-medium text-slate-700"
          >
            Política de preço para pizza com vários sabores
          </label>
          <select
            id="pizzaPolicy"
            disabled={!canWrite}
            value={catalog.pizzaPricingPolicy}
            onChange={(e) =>
              handlePolicyChange(e.target.value as PizzaPricingPolicy)
            }
            className="mt-1 w-full sm:w-96 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            {(
              Object.keys(PIZZA_POLICY_LABELS) as PizzaPricingPolicy[]
            ).map((key) => (
              <option key={key} value={key}>
                {PIZZA_POLICY_LABELS[key]}
              </option>
            ))}
          </select>
        </div>

        {canWrite && (
          <form
            onSubmit={handleCreatePizzaSize}
            className="grid gap-3 sm:grid-cols-4 items-end border-t border-slate-200 pt-4"
          >
            <div>
              <label
                htmlFor="sizeName"
                className="block text-xs font-medium text-slate-700"
              >
                Tamanho (ex.: Grande)
              </label>
              <input
                id="sizeName"
                type="text"
                required
                value={sizeName}
                onChange={(e) => setSizeName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="sizeMaxFlavors"
                className="block text-xs font-medium text-slate-700"
              >
                Máx. sabores (1 a 4)
              </label>
              <input
                id="sizeMaxFlavors"
                type="number"
                min={1}
                max={4}
                value={sizeMaxFlavors}
                onChange={(e) => setSizeMaxFlavors(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="sizePrice"
                className="block text-xs font-medium text-slate-700"
              >
                Acréscimo do tamanho (R$)
              </label>
              <input
                id="sizePrice"
                type="text"
                value={sizePriceText}
                onChange={(e) => setSizePriceText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" />
              <span>Adicionar tamanho</span>
            </button>
          </form>
        )}

        {catalog.pizzaSizes.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {catalog.pizzaSizes.map((s) => (
              <span
                key={s.id}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800"
              >
                {s.name} · até {s.maxFlavors} sabor(es) ·{" "}
                {formatCents(s.basePriceCents)}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Categorias */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <h3 className="text-base font-semibold text-slate-900">
          2. Categorias ({catalog.categories.length})
        </h3>

        {canWrite && (
          <form
            onSubmit={handleCreateCategory}
            className="grid gap-3 sm:grid-cols-3 items-end"
          >
            <div>
              <label
                htmlFor="catName"
                className="block text-xs font-medium text-slate-700"
              >
                Nome da categoria
              </label>
              <input
                id="catName"
                type="text"
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Ex.: Pizzas Tradicionais"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="catType"
                className="block text-xs font-medium text-slate-700"
              >
                Tipo
              </label>
              <select
                id="catType"
                value={catType}
                onChange={(e) => setCatType(e.target.value as CategoryType)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {(Object.keys(CATEGORY_TYPE_LABELS) as CategoryType[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {CATEGORY_TYPE_LABELS[key]}
                    </option>
                  ),
                )}
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" />
              <span>Criar categoria</span>
            </button>
          </form>
        )}

        {catalog.categories.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {catalog.categories.map((cat) => (
              <span
                key={cat.id}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800"
              >
                {cat.name} ({CATEGORY_TYPE_LABELS[cat.categoryType]})
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Produtos / Sabores / Hambúrgueres */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <UtensilsCrossed className="h-5 w-5 text-amber-600" />
          <h3 className="text-base font-semibold text-slate-900">
            3. Produtos e Sabores ({catalog.products.length})
          </h3>
        </div>

        {canWrite && (
          <form
            onSubmit={handleCreateProduct}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end"
          >
            <div>
              <label
                htmlFor="prodCategory"
                className="block text-xs font-medium text-slate-700"
              >
                Categoria
              </label>
              <select
                id="prodCategory"
                required
                value={prodCategoryId}
                onChange={(e) => setProdCategoryId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Selecione...</option>
                {catalog.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="prodName"
                className="block text-xs font-medium text-slate-700"
              >
                Nome do produto / sabor
              </label>
              <input
                id="prodName"
                type="text"
                required
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="Ex.: Calabresa / X-Burger"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="prodType"
                className="block text-xs font-medium text-slate-700"
              >
                Tipo
              </label>
              <select
                id="prodType"
                value={prodType}
                onChange={(e) => setProdType(e.target.value as ProductType)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {(Object.keys(PRODUCT_TYPE_LABELS) as ProductType[]).map(
                  (key) => (
                    <option key={key} value={key}>
                      {PRODUCT_TYPE_LABELS[key]}
                    </option>
                  ),
                )}
              </select>
            </div>
            <div>
              <label
                htmlFor="prodPrice"
                className="block text-xs font-medium text-slate-700"
              >
                Preço base (R$)
              </label>
              <input
                id="prodPrice"
                type="text"
                value={prodPriceText}
                onChange={(e) => setProdPriceText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={catalog.categories.length === 0}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              <span>Cadastrar produto</span>
            </button>
            <div className="sm:col-span-2 lg:col-span-5">
              <label
                htmlFor="prodIngredients"
                className="block text-xs font-medium text-slate-700"
              >
                Ingredientes removíveis (separados por vírgula — opcional)
              </label>
              <input
                id="prodIngredients"
                type="text"
                value={prodIngredientsText}
                onChange={(e) => setProdIngredientsText(e.target.value)}
                placeholder="Ex.: Cebola, Tomate, Picles"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </form>
        )}

        {catalog.products.length > 0 && (
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
            {catalog.products.map((prod) => (
              <div
                key={prod.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <div>
                  <span className="font-medium text-slate-900">
                    {prod.name}
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    ({PRODUCT_TYPE_LABELS[prod.productType]}) ·{" "}
                    {formatCents(prod.basePriceCents)}
                  </span>
                  {prod.ingredients.length > 0 && (
                    <div className="text-xs text-slate-500 mt-0.5">
                      Removíveis:{" "}
                      {prod.ingredients.map((i) => i.name).join(", ")}
                    </div>
                  )}
                </div>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => handleToggleProduct(prod)}
                    className={`self-start sm:self-auto rounded-full px-3 py-1 text-xs font-medium ${
                      prod.active
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-slate-100 text-slate-500 border border-slate-200"
                    }`}
                  >
                    {prod.active ? "Disponível" : "Indisponível"}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Adicionais, Bordas e Acompanhamentos */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <h3 className="text-base font-semibold text-slate-900">
          4. Bordas, Adicionais e Acompanhamentos ({catalog.addons.length})
        </h3>

        {canWrite && (
          <form
            onSubmit={handleCreateAddon}
            className="grid gap-3 sm:grid-cols-4 items-end"
          >
            <div>
              <label
                htmlFor="addonName"
                className="block text-xs font-medium text-slate-700"
              >
                Nome
              </label>
              <input
                id="addonName"
                type="text"
                required
                value={addonName}
                onChange={(e) => setAddonName(e.target.value)}
                placeholder="Ex.: Borda Catupiry / Bacon"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="addonType"
                className="block text-xs font-medium text-slate-700"
              >
                Tipo
              </label>
              <select
                id="addonType"
                value={addonType}
                onChange={(e) => setAddonType(e.target.value as AddonType)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {(Object.keys(ADDON_TYPE_LABELS) as AddonType[]).map((key) => (
                  <option key={key} value={key}>
                    {ADDON_TYPE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="addonPrice"
                className="block text-xs font-medium text-slate-700"
              >
                Preço (R$)
              </label>
              <input
                id="addonPrice"
                type="text"
                value={addonPriceText}
                onChange={(e) => setAddonPriceText(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400"
            >
              <Plus className="h-4 w-4" />
              <span>Adicionar item</span>
            </button>
          </form>
        )}

        {catalog.addons.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {catalog.addons.map((a) => (
              <span
                key={a.id}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800"
              >
                {a.name} ({ADDON_TYPE_LABELS[a.addonType]}) ·{" "}
                {formatCents(a.priceCents)}
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
