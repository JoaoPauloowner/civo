"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Minus,
  Plus,
  Search,
  Send,
  Trash2,
  UserCheck,
  Zap,
} from "lucide-react";
import type { MenuCatalog, MenuProduct } from "@/lib/menu/schema";
import type { PaymentMethod, PersistedOrder } from "@/lib/orders/schema";
import type { CustomerHistoryEntry } from "@/app/api/orders/customers/route";

interface QuickCounterPOSProps {
  catalog: MenuCatalog;
}

interface CounterTicketItem {
  product: MenuProduct;
  quantity: number;
}

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function QuickCounterPOS({ catalog }: QuickCounterPOSProps) {
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [ticket, setTicket] = useState<CounterTicketItem[]>([]);

  // Cliente + Histórico automático
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [suggestions, setSuggestions] = useState<CustomerHistoryEntry[]>([]);
  const [fulfillmentType, setFulfillmentType] = useState<"pickup" | "delivery">(
    "pickup",
  );
  const [street, setStreet] = useState("");
  const [addressNumber, setAddressNumber] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastOrder, setLastOrder] = useState<PersistedOrder | null>(null);

  useEffect(() => {
    const q = customerPhone.trim() || customerName.trim();
    const timer = window.setTimeout(async () => {
      if (q.length < 2) {
        setSuggestions([]);
        return;
      }
      try {
        const res = await fetch(
          `/api/orders/customers?q=${encodeURIComponent(q)}`,
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          customers?: CustomerHistoryEntry[];
        };
        setSuggestions(json.customers ?? []);
      } catch {
        // ignore
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [customerPhone, customerName]);

  const activeCategories = useMemo(
    () => catalog.categories.filter((c) => c.active),
    [catalog.categories],
  );

  const activeProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.products.filter((p) => {
      if (!p.active || p.productType === "pizza_flavor") return false;
      const matchesCat =
        selectedCategoryId === "all" || p.categoryId === selectedCategoryId;
      const matchesQ = !q || p.name.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [catalog.products, selectedCategoryId, searchQuery]);

  const subtotalCents = useMemo(
    () =>
      ticket.reduce(
        (acc, item) => acc + item.product.basePriceCents * item.quantity,
        0,
      ),
    [ticket],
  );

  function addToTicket(product: MenuProduct) {
    setTicket((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: i.quantity + 1 }
            : i,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }

  function updateQuantity(productId: string, delta: number) {
    setTicket((prev) =>
      prev
        .map((i) =>
          i.product.id === productId
            ? { ...i, quantity: i.quantity + delta }
            : i,
        )
        .filter((i) => i.quantity > 0),
    );
  }

  function applyCustomerSuggestion(entry: CustomerHistoryEntry) {
    setCustomerName(entry.name);
    setCustomerPhone(entry.phone);
    if (entry.lastAddress) {
      setStreet(entry.lastAddress.street);
      setAddressNumber(entry.lastAddress.number);
      setNeighborhood(entry.lastAddress.neighborhood);
    }
    setSuggestions([]);
  }

  async function handleLaunchOrder(e: React.FormEvent) {
    e.preventDefault();
    if (ticket.length === 0) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "counter",
          customerName,
          customerPhone,
          fulfillmentType,
          deliveryAddress:
            fulfillmentType === "delivery"
              ? { street, number: addressNumber, neighborhood }
              : null,
          paymentMethod,
          items: ticket.map((t) =>
            t.product.productType === "burger"
              ? {
                  kind: "burger",
                  productId: t.product.id,
                  quantity: t.quantity,
                }
              : {
                  kind: "standard",
                  productId: t.product.id,
                  quantity: t.quantity,
                },
          ),
        }),
      });

      const json = (await res.json()) as {
        order?: PersistedOrder;
        error?: string;
      };
      if (!res.ok || !json.order) {
        setErrorMsg(json.error ?? "Erro ao lançar pedido.");
        return;
      }

      setLastOrder(json.order);
      setTicket([]);
      setCustomerName("");
      setCustomerPhone("");
      setSuggestions([]);
    } catch {
      setErrorMsg("Erro de conexão ao lançar pedido.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700">
            <Zap className="h-4 w-4" />
            PDV Balcão Ágil (3 toques)
          </div>
          <h2 className="mt-1 text-2xl font-bold text-slate-900">
            Lançamento Rápido de Pedidos
          </h2>
        </div>

        {lastOrder && (
          <div
            data-testid="counter-order-success"
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-900"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            Pedido {lastOrder.orderCode} enviado para a cozinha!
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Grade Tátil de Produtos (2 colunas) */}
        <div className="space-y-4 lg:col-span-2">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategoryId("all")}
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  selectedCategoryId === "all"
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-700"
                }`}
              >
                Todos
              </button>
              {activeCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    selectedCategoryId === cat.id
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar item..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-8 pr-3 py-1.5 text-xs sm:w-48"
              />
            </div>
          </div>

          {activeProducts.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Nenhum produto disponível. Importe um modelo pronto no módulo
              Cardápio.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
              {activeProducts.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  data-testid={`pos-product-${product.name}`}
                  onClick={() => addToTicket(product)}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-xs transition hover:border-amber-500 hover:bg-amber-50/40 active:scale-[0.98]"
                >
                  <div className="text-sm font-bold text-slate-900">
                    {product.name}
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-700">
                      {formatBRL(product.basePriceCents)}
                    </span>
                    <span className="rounded-md bg-amber-100 p-1 text-amber-800">
                      <Plus className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Comanda Rápida (1 coluna) */}
        <form
          onSubmit={handleLaunchOrder}
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
        >
          <div className="space-y-3 text-xs">
            <h3 className="text-base font-bold text-slate-900">
              Comanda do Balcão
            </h3>

            {/* Cliente + Autocompletar */}
            <div className="space-y-2 relative">
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Telefone / WhatsApp"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Nome do cliente"
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />

              {suggestions.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-2 space-y-1">
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-900">
                    <UserCheck className="h-3.5 w-3.5" />
                    Clientes encontrados:
                  </div>
                  {suggestions.map((s) => (
                    <button
                      key={`${s.phone}-${s.name}`}
                      type="button"
                      onClick={() => applyCustomerSuggestion(s)}
                      className="flex w-full items-center justify-between rounded bg-white px-2.5 py-1.5 text-left text-xs hover:bg-amber-100"
                    >
                      <span className="font-semibold text-slate-900">
                        {s.name} ({s.phone})
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {s.ordersCount} pedido(s)
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Itens selecionados */}
            <div className="border-t border-slate-100 pt-3 space-y-2">
              {ticket.length === 0 ? (
                <p className="py-4 text-center text-slate-400">
                  Toque nos produtos ao lado para adicionar.
                </p>
              ) : (
                ticket.map((item) => (
                  <div
                    key={item.product.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-semibold text-slate-900">
                        {item.product.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {formatBRL(item.product.basePriceCents * item.quantity)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.product.id, -1)}
                        className="rounded border border-slate-300 bg-white p-1"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center font-bold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.product.id, 1)}
                        className="rounded border border-slate-300 bg-white p-1"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateQuantity(item.product.id, -item.quantity)
                        }
                        className="ml-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <select
                value={fulfillmentType}
                onChange={(e) =>
                  setFulfillmentType(e.target.value as "pickup" | "delivery")
                }
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
              >
                <option value="pickup">Retirada</option>
                <option value="delivery">Entrega</option>
              </select>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-2"
              >
                <option value="pix">Pix</option>
                <option value="cash">Dinheiro</option>
                <option value="credit_card">Crédito</option>
                <option value="debit_card">Débito</option>
              </select>
            </div>

            {fulfillmentType === "delivery" && (
              <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="text"
                    required
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="Rua"
                    className="col-span-2 rounded border border-slate-300 bg-white px-2 py-1.5"
                  />
                  <input
                    type="text"
                    required
                    value={addressNumber}
                    onChange={(e) => setAddressNumber(e.target.value)}
                    placeholder="Nº"
                    className="rounded border border-slate-300 bg-white px-2 py-1.5"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={neighborhood}
                  onChange={(e) => setNeighborhood(e.target.value)}
                  placeholder="Bairro"
                  className="w-full rounded border border-slate-300 bg-white px-2 py-1.5"
                />
              </div>
            )}

            {errorMsg && (
              <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-rose-800">
                {errorMsg}
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 pt-3 space-y-3">
            <div className="flex items-center justify-between text-sm font-bold text-slate-900">
              <span>Subtotal</span>
              <span>{formatBRL(subtotalCents)}</span>
            </div>
            <button
              type="submit"
              disabled={submitting || ticket.length === 0}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-3 text-xs font-bold text-white shadow-xs hover:bg-amber-700 disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              {submitting ? "Lançando..." : "Lançar na Cozinha"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
