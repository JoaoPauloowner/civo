"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  MapPin,
  Minus,
  Phone,
  Pizza,
  Plus,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import {
  calculateBurgerItemPriceCents,
  calculatePizzaItemPriceCents,
} from "@/lib/menu/pricing-rules";
import {
  PIZZA_POLICY_LABELS,
  type MenuAddon,
  type MenuCategory,
  type MenuProduct,
  type PizzaPricingPolicy,
  type PizzaSize,
} from "@/lib/menu/schema";
import type {
  DeliveryArea,
  EstablishmentAddress,
} from "@/lib/establishment/schema";
import type { StorefrontOpenStatus } from "@/lib/establishment/storefront";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
  type PersistedOrder,
} from "@/lib/orders/schema";
import type {
  FulfillmentType,
  OrderQuoteItemInput,
} from "@/lib/pricing/engine";

export interface PublicStorefrontProps {
  establishment: {
    slug: string;
    tradeName: string;
    phone: string;
    address: EstablishmentAddress;
    defaultPrepMinutes: number;
    pickupEnabled: boolean;
    deliveryEnabled: boolean;
    defaultDeliveryFeeCents: number;
    minimumOrderCents: number;
    deliveryAreas: DeliveryArea[];
  };
  openStatus: StorefrontOpenStatus;
  catalog: {
    pizzaPricingPolicy: PizzaPricingPolicy;
    categories: MenuCategory[];
    products: MenuProduct[];
    addons: MenuAddon[];
    pizzaSizes: PizzaSize[];
  };
}

interface CartItem {
  localId: string;
  label: string;
  details: string;
  unitPriceCents: number;
  quantity: number;
  quoteInput: OrderQuoteItemInput;
}

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function createLocalId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function PublicStorefront({
  establishment,
  openStatus,
  catalog,
}: PublicStorefrontProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Cart & Checkout state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartLoaded, setCartLoaded] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>(
    establishment.deliveryEnabled ? "delivery" : "pickup",
  );
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [street, setStreet] = useState("");
  const [addressNumber, setAddressNumber] = useState("");
  const [neighborhood, setNeighborhood] = useState(
    establishment.deliveryAreas[0]?.neighborhood ?? "",
  );
  const [complement, setComplement] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");
  const [changeForReais, setChangeForReais] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<PersistedOrder | null>(
    null,
  );
  const [checkoutIdempotencyKey, setCheckoutIdempotencyKey] = useState<string>(
    () => `cart-${createLocalId()}`,
  );

  // Pizza Builder state
  const pizzaFlavors = useMemo(
    () => catalog.products.filter((p) => p.productType === "pizza_flavor"),
    [catalog.products],
  );
  const crustAddons = useMemo(
    () => catalog.addons.filter((a) => a.addonType === "crust"),
    [catalog.addons],
  );
  const regularAddons = useMemo(
    () => catalog.addons.filter((a) => a.addonType !== "crust"),
    [catalog.addons],
  );

  const [pizzaModalOpen, setPizzaModalOpen] = useState(false);
  const [selectedSizeId, setSelectedSizeId] = useState<string>(
    catalog.pizzaSizes[0]?.id ?? "",
  );
  const [selectedFlavorIds, setSelectedFlavorIds] = useState<string[]>([]);
  const [selectedCrustId, setSelectedCrustId] = useState<string>("");
  const [selectedPizzaAddonIds, setSelectedPizzaAddonIds] = useState<string[]>(
    [],
  );

  // Product Customizer state
  const [activeProduct, setActiveProduct] = useState<MenuProduct | null>(null);
  const [selectedVariationName, setSelectedVariationName] =
    useState<string>("");
  const [removedIngredients, setRemovedIngredients] = useState<string[]>([]);
  const [selectedProductAddonIds, setSelectedProductAddonIds] = useState<
    string[]
  >([]);
  const [itemQuantity, setItemQuantity] = useState<number>(1);

  const storageKey = `civo_cart_${establishment.slug}`;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved) as CartItem[];
          if (Array.isArray(parsed)) {
            setCart(parsed);
          }
        }
      } catch {
        // ignore invalid storage
      } finally {
        setCartLoaded(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storageKey]);

  useEffect(() => {
    if (!cartLoaded) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart, cartLoaded, storageKey]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.products.filter((product) => {
      const matchesCat =
        selectedCategoryId === "all" ||
        product.categoryId === selectedCategoryId;
      const matchesQuery =
        !q ||
        product.name.toLowerCase().includes(q) ||
        product.description.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [catalog.products, selectedCategoryId, searchQuery]);

  const selectedSize =
    catalog.pizzaSizes.find((s) => s.id === selectedSizeId) ??
    catalog.pizzaSizes[0] ??
    null;

  const pizzaCalculatedCents = useMemo(() => {
    if (!selectedSize || selectedFlavorIds.length === 0) {
      return null;
    }
    const flavors = selectedFlavorIds
      .map((id) => pizzaFlavors.find((f) => f.id === id))
      .filter((f): f is MenuProduct => Boolean(f));
    if (flavors.length === 0) return null;

    const crust = crustAddons.find((c) => c.id === selectedCrustId) ?? null;
    const addons = regularAddons.filter((a) =>
      selectedPizzaAddonIds.includes(a.id),
    );
    try {
      return calculatePizzaItemPriceCents({
        size: selectedSize,
        flavors,
        policy: catalog.pizzaPricingPolicy,
        crust,
        addons,
      });
    } catch {
      return null;
    }
  }, [
    selectedSize,
    selectedFlavorIds,
    pizzaFlavors,
    crustAddons,
    selectedCrustId,
    regularAddons,
    selectedPizzaAddonIds,
    catalog.pizzaPricingPolicy,
  ]);

  const activeProductCalculatedUnitCents = useMemo(() => {
    if (!activeProduct) return 0;
    const addons = regularAddons.filter((a) =>
      selectedProductAddonIds.includes(a.id),
    );
    try {
      return calculateBurgerItemPriceCents({
        product: activeProduct,
        variationName: selectedVariationName || undefined,
        removedIngredients,
        addons,
      });
    } catch {
      return activeProduct.basePriceCents;
    }
  }, [
    activeProduct,
    regularAddons,
    selectedProductAddonIds,
    selectedVariationName,
    removedIngredients,
  ]);

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart],
  );

  const subtotalCents = useMemo(
    () =>
      cart.reduce((acc, item) => acc + item.unitPriceCents * item.quantity, 0),
    [cart],
  );

  const estimatedDeliveryFeeCents = useMemo(() => {
    if (fulfillmentType !== "delivery") return 0;
    const normalized = neighborhood.trim().toLowerCase();
    const area = normalized
      ? establishment.deliveryAreas.find(
          (a) => a.active && a.neighborhood.toLowerCase() === normalized,
        )
      : undefined;
    return area ? area.feeCents : establishment.defaultDeliveryFeeCents;
  }, [
    fulfillmentType,
    neighborhood,
    establishment.deliveryAreas,
    establishment.defaultDeliveryFeeCents,
  ]);

  const estimatedTotalCents = subtotalCents + estimatedDeliveryFeeCents;

  function openProductModal(product: MenuProduct) {
    setActiveProduct(product);
    setSelectedVariationName(product.variations[0]?.name ?? "");
    setRemovedIngredients([]);
    setSelectedProductAddonIds([]);
    setItemQuantity(1);
  }

  function openPizzaBuilder(initialFlavorId?: string) {
    setSelectedSizeId(catalog.pizzaSizes[0]?.id ?? "");
    setSelectedFlavorIds(initialFlavorId ? [initialFlavorId] : []);
    setSelectedCrustId("");
    setSelectedPizzaAddonIds([]);
    setPizzaModalOpen(true);
  }

  function toggleFlavor(flavorId: string) {
    const maxFlavors = selectedSize?.maxFlavors ?? 1;
    setSelectedFlavorIds((prev) => {
      if (prev.includes(flavorId)) {
        return prev.filter((id) => id !== flavorId);
      }
      if (prev.length >= maxFlavors) {
        return [...prev.slice(1), flavorId];
      }
      return [...prev, flavorId];
    });
  }

  function addPizzaToCart() {
    if (!selectedSize || pizzaCalculatedCents === null) return;
    const flavorNames = selectedFlavorIds
      .map((id) => pizzaFlavors.find((f) => f.id === id)?.name)
      .filter(Boolean)
      .join(" / ");
    const crustName = crustAddons.find((c) => c.id === selectedCrustId)?.name;
    const addonNames = regularAddons
      .filter((a) => selectedPizzaAddonIds.includes(a.id))
      .map((a) => a.name);

    const detailsParts: string[] = [];
    if (crustName) detailsParts.push(`Borda: ${crustName}`);
    if (addonNames.length > 0) detailsParts.push(`Adicionais: ${addonNames.join(", ")}`);

    setCart((prev) => [
      ...prev,
      {
        localId: createLocalId(),
        label: `Pizza ${selectedSize.name} (${flavorNames})`,
        details: detailsParts.join(" · "),
        unitPriceCents: pizzaCalculatedCents,
        quantity: 1,
        quoteInput: {
          kind: "pizza",
          sizeId: selectedSize.id,
          flavorIds: selectedFlavorIds,
          crustId: selectedCrustId || null,
          addonIds: selectedPizzaAddonIds,
          quantity: 1,
        },
      },
    ]);
    setPizzaModalOpen(false);
    setCartOpen(true);
  }

  function addProductToCart() {
    if (!activeProduct) return;
    const kind = activeProduct.productType === "burger" ? "burger" : "standard";
    const addonNames = regularAddons
      .filter((a) => selectedProductAddonIds.includes(a.id))
      .map((a) => a.name);

    const detailsParts: string[] = [];
    if (selectedVariationName) detailsParts.push(selectedVariationName);
    if (removedIngredients.length > 0) {
      detailsParts.push(`Sem: ${removedIngredients.join(", ")}`);
    }
    if (addonNames.length > 0) detailsParts.push(`+ ${addonNames.join(", ")}`);

    const quoteInput: OrderQuoteItemInput =
      kind === "burger"
        ? {
            kind: "burger",
            productId: activeProduct.id,
            variationName: selectedVariationName || undefined,
            removedIngredients,
            addonIds: selectedProductAddonIds,
            quantity: itemQuantity,
          }
        : {
            kind: "standard",
            productId: activeProduct.id,
            addonIds: selectedProductAddonIds,
            quantity: itemQuantity,
          };

    setCart((prev) => [
      ...prev,
      {
        localId: createLocalId(),
        label: activeProduct.name,
        details: detailsParts.join(" · "),
        unitPriceCents: activeProductCalculatedUnitCents,
        quantity: itemQuantity,
        quoteInput,
      },
    ]);
    setActiveProduct(null);
    setCartOpen(true);
  }

  function updateCartItemQuantity(localId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.localId !== localId) return item;
          const nextQty = item.quantity + delta;
          if (nextQty <= 0) return null;
          return {
            ...item,
            quantity: nextQty,
            quoteInput: {
              ...item.quoteInput,
              quantity: nextQty,
            },
          };
        })
        .filter((item): item is CartItem => item !== null),
    );
  }

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return;
    setOrderError(null);
    setSubmittingOrder(true);

    try {
      const parsedChange =
        paymentMethod === "cash" && changeForReais.trim()
          ? Math.round(Number(changeForReais.replace(",", ".")) * 100)
          : null;

      const res = await fetch(
        `/api/storefront/${establishment.slug}/orders`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customerName,
            customerPhone,
            fulfillmentType,
            deliveryAddress:
              fulfillmentType === "delivery"
                ? {
                    street,
                    number: addressNumber,
                    neighborhood,
                    complement,
                  }
                : null,
            paymentMethod,
            changeForCents:
              parsedChange !== null && Number.isFinite(parsedChange)
                ? parsedChange
                : null,
            notes: orderNotes,
            items: cart.map((c) => c.quoteInput),
            idempotencyKey: checkoutIdempotencyKey,
          }),
        },
      );

      const json = (await res.json()) as {
        order?: PersistedOrder;
        error?: string;
      };
      if (!res.ok || !json.order) {
        setOrderError(json.error ?? "Não foi possível enviar o pedido.");
        return;
      }

      setConfirmedOrder(json.order);
      setCart([]);
      setCheckoutIdempotencyKey(`cart-${createLocalId()}`);
      setCartOpen(false);
    } catch {
      setOrderError("Erro de conexão ao enviar o pedido.");
    } finally {
      setSubmittingOrder(false);
    }
  }

  const addressLine = [
    establishment.address.street,
    establishment.address.number,
    establishment.address.neighborhood,
    establishment.address.city,
    establishment.address.state,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Cabeçalho da Loja Pública */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-white">
                  <Store className="h-3.5 w-3.5" />
                  Cardápio Digital
                </span>
                <span
                  data-testid="storefront-open-badge"
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                    openStatus.isOpen
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                      : "bg-rose-100 text-rose-800 border border-rose-300"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      openStatus.isOpen ? "bg-emerald-600" : "bg-rose-600"
                    }`}
                  />
                  {openStatus.isOpen ? "Aberto agora" : "Fechado no momento"}
                </span>
              </div>

              <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                {establishment.tradeName}
              </h1>
              <p className="mt-1 text-sm text-slate-600">{openStatus.reason}</p>

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-slate-600">
                {addressLine && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-amber-600" />
                    {addressLine}
                  </span>
                )}
                {establishment.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-amber-600" />
                    {establishment.phone}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-amber-600" />
                  Preparo médio: {establishment.defaultPrepMinutes} min
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:min-w-[240px]">
              <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <Truck className="h-3.5 w-3.5 text-amber-600" />
                    Entrega
                  </span>
                  <span className="font-semibold text-slate-900">
                    {establishment.deliveryEnabled
                      ? `A partir de ${formatBRL(establishment.defaultDeliveryFeeCents)}`
                      : "Indisponível"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                    <ShoppingBag className="h-3.5 w-3.5 text-amber-600" />
                    Retirada
                  </span>
                  <span className="font-semibold text-slate-900">
                    {establishment.pickupEnabled
                      ? "Disponível"
                      : "Indisponível"}
                  </span>
                </div>
                {establishment.minimumOrderCents > 0 && (
                  <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-1.5">
                    <span className="text-slate-600">Pedido mínimo</span>
                    <span className="font-semibold text-slate-900">
                      {formatBRL(establishment.minimumOrderCents)}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                data-testid="open-cart-button"
                onClick={() => setCartOpen(true)}
                className="inline-flex items-center justify-between rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
              >
                <span className="inline-flex items-center gap-2">
                  <ShoppingCart className="h-4 w-4 text-amber-400" />
                  Sacola ({cartCount})
                </span>
                <span>{formatBRL(subtotalCents)}</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Conteúdo principal */}
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 space-y-6">
        {/* Confirmação de Pedido Recém-Criado */}
        {confirmedOrder && (
          <section
            data-testid="order-confirmation-card"
            className="rounded-2xl border border-emerald-300 bg-emerald-50 p-6 shadow-xs"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-emerald-950">
                      Pedido enviado com sucesso!
                    </h2>
                    <span
                      data-testid="confirmed-order-code"
                      className="rounded-full bg-emerald-700 px-3 py-0.5 text-xs font-bold text-white"
                    >
                      {confirmedOrder.orderCode}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-emerald-900">
                    Status atual:{" "}
                    <strong>
                      {ORDER_STATUS_LABELS[confirmedOrder.status]}
                    </strong>{" "}
                    · Pagamento:{" "}
                    <strong>
                      {PAYMENT_METHOD_LABELS[confirmedOrder.paymentMethod]}
                    </strong>{" "}
                    · Previsão de preparo: {establishment.defaultPrepMinutes}{" "}
                    min
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmedOrder(null)}
                className="self-start rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                Fazer novo pedido
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-emerald-200 bg-white p-4 text-xs text-slate-700 space-y-2">
              {confirmedOrder.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2"
                >
                  <span>
                    {item.quantity}x {item.label}
                  </span>
                  <span className="font-semibold">
                    {formatBRL(item.totalPriceCents)}
                  </span>
                </div>
              ))}
              <div className="border-t border-slate-200 pt-2 flex items-center justify-between text-slate-600">
                <span>
                  {confirmedOrder.fulfillmentType === "delivery"
                    ? "Taxa de entrega"
                    : "Retirada no balcão"}
                </span>
                <span>{formatBRL(confirmedOrder.deliveryFeeCents)}</span>
              </div>
              <div className="flex items-center justify-between text-sm font-bold text-slate-900">
                <span>Total</span>
                <span>{formatBRL(confirmedOrder.totalCents)}</span>
              </div>
            </div>
          </section>
        )}

        {/* Banner Montar Pizza (quando houver tamanhos e sabores ativos) */}
        {catalog.pizzaSizes.length > 0 && pizzaFlavors.length > 0 && (
          <section className="rounded-xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-5 shadow-xs">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-800">
                  <Pizza className="h-4 w-4" />
                  Montagem Personalizada
                </div>
                <h2 className="mt-1 text-lg font-bold text-slate-900">
                  Monte sua Pizza (1 ou mais sabores)
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  Regra do estabelecimento:{" "}
                  {PIZZA_POLICY_LABELS[catalog.pizzaPricingPolicy]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openPizzaBuilder()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700"
              >
                <Sparkles className="h-4 w-4" />
                Montar Pizza Agora
              </button>
            </div>
          </section>
        )}

        {/* Busca e Filtro por Categoria */}
        <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategoryId("all")}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedCategoryId === "all"
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              Todas ({catalog.products.length})
            </button>
            {catalog.categories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => setSelectedCategoryId(category.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  selectedCategoryId === category.id
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                {category.name}
              </button>
            ))}
          </div>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar no cardápio..."
            aria-label="Buscar no cardápio"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none sm:w-64"
          />
        </section>

        {/* Lista de Produtos */}
        {filteredProducts.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Nenhum produto disponível encontrado nesta categoria.
          </div>
        ) : (
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => {
              const category = catalog.categories.find(
                (c) => c.id === product.categoryId,
              );
              const isPizzaFlavor = product.productType === "pizza_flavor";
              return (
                <article
                  key={product.id}
                  data-testid={`storefront-product-${product.id}`}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-amber-300"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {category?.name ?? "Cardápio"}
                      </span>
                      <span className="text-sm font-bold text-amber-700">
                        {formatBRL(product.basePriceCents)}
                      </span>
                    </div>

                    <h3 className="mt-2.5 text-base font-semibold text-slate-900">
                      {product.name}
                    </h3>
                    {product.description && (
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">
                        {product.description}
                      </p>
                    )}

                    {product.ingredients.length > 0 && (
                      <p className="mt-2 text-[11px] text-slate-500">
                        Ingredientes:{" "}
                        {product.ingredients.map((i) => i.name).join(", ")}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      isPizzaFlavor
                        ? openPizzaBuilder(product.id)
                        : openProductModal(product)
                    }
                    className="mt-4 w-full rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
                  >
                    {isPizzaFlavor
                      ? "Selecionar na montagem"
                      : "Adicionar ao pedido"}
                  </button>
                </article>
              );
            })}
          </section>
        )}
      </main>

      {/* Modal Montar Pizza */}
      {pizzaModalOpen && selectedSize && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                Montar Pizza
              </h3>
              <button
                type="button"
                onClick={() => setPizzaModalOpen(false)}
                aria-label="Fechar montagem de pizza"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  1. Escolha o tamanho
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {catalog.pizzaSizes.map((size) => (
                    <button
                      key={size.id}
                      type="button"
                      onClick={() => {
                        setSelectedSizeId(size.id);
                        setSelectedFlavorIds((prev) =>
                          prev.slice(0, size.maxFlavors),
                        );
                      }}
                      className={`rounded-lg border p-2.5 text-left text-xs transition ${
                        selectedSize.id === size.id
                          ? "border-amber-500 bg-amber-50 text-amber-950"
                          : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      <div className="font-semibold">{size.name}</div>
                      <div className="text-[11px] text-slate-500">
                        Até {size.maxFlavors} sabor(es) · Base{" "}
                        {formatBRL(size.basePriceCents)}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  2. Sabores ({selectedFlavorIds.length}/
                  {selectedSize.maxFlavors})
                </p>
                <div className="mt-2 space-y-1.5">
                  {pizzaFlavors.map((flavor) => {
                    const checked = selectedFlavorIds.includes(flavor.id);
                    return (
                      <label
                        key={flavor.id}
                        className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                          checked
                            ? "border-amber-500 bg-amber-50"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <span className="flex items-center gap-2 font-medium text-slate-800">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleFlavor(flavor.id)}
                          />
                          {flavor.name}
                        </span>
                        <span className="font-semibold text-slate-700">
                          {formatBRL(flavor.basePriceCents)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {crustAddons.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    3. Borda (opcional)
                  </p>
                  <select
                    value={selectedCrustId}
                    onChange={(e) => setSelectedCrustId(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="">Sem borda recheada</option>
                    {crustAddons.map((crust) => (
                      <option key={crust.id} value={crust.id}>
                        {crust.name} (+{formatBRL(crust.priceCents)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {regularAddons.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    4. Adicionais
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {regularAddons.map((addon) => {
                      const checked = selectedPizzaAddonIds.includes(addon.id);
                      return (
                        <label
                          key={addon.id}
                          className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedPizzaAddonIds((prev) =>
                                  checked
                                    ? prev.filter((id) => id !== addon.id)
                                    : [...prev, addon.id],
                                )
                              }
                            />
                            {addon.name}
                          </span>
                          <span className="font-semibold">
                            +{formatBRL(addon.priceCents)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4">
              <div>
                <div className="text-[11px] text-slate-500">
                  Preço calculado
                </div>
                <div
                  data-testid="pizza-calculated-price"
                  className="text-lg font-bold text-slate-900"
                >
                  {pizzaCalculatedCents !== null
                    ? formatBRL(pizzaCalculatedCents)
                    : "Selecione ao menos 1 sabor"}
                </div>
              </div>
              <button
                type="button"
                disabled={pizzaCalculatedCents === null}
                onClick={addPizzaToCart}
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                Adicionar à sacola
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Personalizar Produto */}
      {activeProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {activeProduct.name}
              </h3>
              <button
                type="button"
                onClick={() => setActiveProduct(null)}
                aria-label="Fechar personalização"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {activeProduct.description && (
                <p className="text-xs text-slate-600">
                  {activeProduct.description}
                </p>
              )}

              {activeProduct.variations.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Variação
                  </p>
                  <select
                    value={selectedVariationName}
                    onChange={(e) => setSelectedVariationName(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  >
                    {activeProduct.variations.map((v) => (
                      <option key={v.name} value={v.name}>
                        {v.name} (
                        {v.priceDeltaCents >= 0
                          ? `+${formatBRL(v.priceDeltaCents)}`
                          : formatBRL(v.priceDeltaCents)}
                        )
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {activeProduct.ingredients.some((i) => i.removable) && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Remover ingredientes
                  </p>
                  <div className="mt-1.5 space-y-1.5">
                    {activeProduct.ingredients
                      .filter((i) => i.removable)
                      .map((ing) => {
                        const checked = removedIngredients.includes(ing.name);
                        return (
                          <label
                            key={ing.name}
                            className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setRemovedIngredients((prev) =>
                                  checked
                                    ? prev.filter((n) => n !== ing.name)
                                    : [...prev, ing.name],
                                )
                              }
                            />
                            Sem {ing.name}
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}

              {regularAddons.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Adicionais
                  </p>
                  <div className="mt-1.5 space-y-1.5">
                    {regularAddons.map((addon) => {
                      const checked = selectedProductAddonIds.includes(
                        addon.id,
                      );
                      return (
                        <label
                          key={addon.id}
                          className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedProductAddonIds((prev) =>
                                  checked
                                    ? prev.filter((id) => id !== addon.id)
                                    : [...prev, addon.id],
                                )
                              }
                            />
                            {addon.name}
                          </span>
                          <span className="font-semibold">
                            +{formatBRL(addon.priceCents)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-semibold text-slate-700">
                  Quantidade
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setItemQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Diminuir quantidade"
                    className="rounded-lg border border-slate-300 p-1.5 hover:bg-slate-100"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-6 text-center text-sm font-semibold">
                    {itemQuantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setItemQuantity((q) => q + 1)}
                    aria-label="Aumentar quantidade"
                    className="rounded-lg border border-slate-300 p-1.5 hover:bg-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4">
              <div>
                <div className="text-[11px] text-slate-500">Total do item</div>
                <div
                  data-testid="product-calculated-price"
                  className="text-lg font-bold text-slate-900"
                >
                  {formatBRL(activeProductCalculatedUnitCents * itemQuantity)}
                </div>
              </div>
              <button
                type="button"
                onClick={addProductToCart}
                className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Adicionar à sacola
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drawer da Sacola e Checkout */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-amber-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Sua Sacola ({cartCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Fechar sacola"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {cart.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  Sua sacola está vazia. Escolha itens do cardápio para começar.
                </div>
              ) : (
                <>
                  {/* Itens da Sacola */}
                  <div className="space-y-2.5">
                    {cart.map((item) => (
                      <div
                        key={item.localId}
                        className="rounded-xl border border-slate-200 p-3 text-xs"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-slate-900">
                              {item.label}
                            </div>
                            {item.details && (
                              <div className="mt-0.5 text-[11px] text-slate-500">
                                {item.details}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setCart((prev) =>
                                prev.filter((i) => i.localId !== item.localId),
                              )
                            }
                            aria-label={`Remover ${item.label}`}
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                updateCartItemQuantity(item.localId, -1)
                              }
                              className="rounded border border-slate-300 p-1 hover:bg-slate-100"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-5 text-center font-semibold">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                updateCartItemQuantity(item.localId, 1)
                              }
                              className="rounded border border-slate-300 p-1 hover:bg-slate-100"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="font-bold text-slate-900">
                            {formatBRL(item.unitPriceCents * item.quantity)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Formulário de Checkout */}
                  <form
                    id="storefront-checkout-form"
                    onSubmit={handleCheckoutSubmit}
                    className="space-y-4 border-t border-slate-200 pt-4 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-700">
                        Modalidade do pedido
                      </p>
                      <div className="mt-1.5 grid grid-cols-2 gap-2">
                        {establishment.deliveryEnabled && (
                          <button
                            type="button"
                            onClick={() => setFulfillmentType("delivery")}
                            className={`rounded-lg border px-3 py-2 font-semibold ${
                              fulfillmentType === "delivery"
                                ? "border-amber-500 bg-amber-50 text-amber-950"
                                : "border-slate-200 text-slate-600"
                            }`}
                          >
                            Entrega
                          </button>
                        )}
                        {establishment.pickupEnabled && (
                          <button
                            type="button"
                            onClick={() => setFulfillmentType("pickup")}
                            className={`rounded-lg border px-3 py-2 font-semibold ${
                              fulfillmentType === "pickup"
                                ? "border-amber-500 bg-amber-50 text-amber-950"
                                : "border-slate-200 text-slate-600"
                            }`}
                          >
                            Retirada no balcão
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid gap-2.5">
                      <label className="block">
                        <span className="font-semibold text-slate-700">
                          Seu nome
                        </span>
                        <input
                          type="text"
                          required
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Ex: Maria Silva"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                      </label>
                      <label className="block">
                        <span className="font-semibold text-slate-700">
                          WhatsApp / Telefone
                        </span>
                        <input
                          type="tel"
                          required
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="(11) 99999-9999"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                      </label>
                    </div>

                    {fulfillmentType === "delivery" && (
                      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                        <p className="font-semibold text-slate-700">
                          Endereço de entrega
                        </p>
                        <div className="grid grid-cols-3 gap-2">
                          <input
                            type="text"
                            required
                            value={street}
                            onChange={(e) => setStreet(e.target.value)}
                            placeholder="Rua / Avenida"
                            className="col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                          />
                          <input
                            type="text"
                            required
                            value={addressNumber}
                            onChange={(e) => setAddressNumber(e.target.value)}
                            placeholder="Número"
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                          />
                        </div>
                        <input
                          type="text"
                          required
                          value={neighborhood}
                          onChange={(e) => setNeighborhood(e.target.value)}
                          placeholder="Bairro"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                        />
                        <input
                          type="text"
                          value={complement}
                          onChange={(e) => setComplement(e.target.value)}
                          placeholder="Complemento / Referência (opcional)"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                        />
                      </div>
                    )}

                    <div>
                      <span className="font-semibold text-slate-700">
                        Forma de pagamento
                      </span>
                      <select
                        value={paymentMethod}
                        onChange={(e) =>
                          setPaymentMethod(e.target.value as PaymentMethod)
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      >
                        <option value="pix">Pix</option>
                        <option value="credit_card">Cartão de Crédito</option>
                        <option value="debit_card">Cartão de Débito</option>
                        <option value="cash">Dinheiro</option>
                      </select>
                      {paymentMethod === "cash" && (
                        <input
                          type="text"
                          value={changeForReais}
                          onChange={(e) => setChangeForReais(e.target.value)}
                          placeholder="Troco para quanto? (ex: 100,00)"
                          className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                        />
                      )}
                    </div>

                    <label className="block">
                      <span className="font-semibold text-slate-700">
                        Observações (opcional)
                      </span>
                      <textarea
                        rows={2}
                        value={orderNotes}
                        onChange={(e) => setOrderNotes(e.target.value)}
                        placeholder="Ex: Interfone 12, caprichar no orégano"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                      />
                    </label>

                    {orderError && (
                      <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                        {orderError}
                      </div>
                    )}
                  </form>
                </>
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-slate-200 bg-slate-50 px-5 py-4 space-y-3 text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatBRL(subtotalCents)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>
                      {fulfillmentType === "delivery"
                        ? "Entrega estimada"
                        : "Retirada"}
                    </span>
                    <span>{formatBRL(estimatedDeliveryFeeCents)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-slate-900 pt-1 border-t border-slate-200">
                    <span>Total estimado</span>
                    <span data-testid="cart-estimated-total">
                      {formatBRL(estimatedTotalCents)}
                    </span>
                  </div>
                </div>

                {subtotalCents < establishment.minimumOrderCents && (
                  <p className="text-[11px] font-medium text-amber-800">
                    Pedido mínimo: {formatBRL(establishment.minimumOrderCents)}.
                  </p>
                )}

                <button
                  type="submit"
                  form="storefront-checkout-form"
                  disabled={
                    submittingOrder ||
                    !openStatus.isOpen ||
                    subtotalCents < establishment.minimumOrderCents
                  }
                  className="w-full rounded-xl bg-amber-600 px-4 py-3 text-xs font-bold text-white shadow-xs transition hover:bg-amber-700 disabled:opacity-50"
                >
                  {submittingOrder
                    ? "Enviando pedido..."
                    : !openStatus.isOpen
                      ? "Loja fechada no momento"
                      : "Enviar Pedido"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
