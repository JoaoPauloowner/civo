"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  ShoppingBag,
  Truck,
  X,
  XCircle,
  Zap,
} from "lucide-react";
import { hasPermission, type UserRole } from "@/lib/auth/rbac";
import type { MenuCatalog } from "@/lib/menu/schema";
import {
  ORDER_CHANNEL_LABELS,
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TRANSITIONS,
  PAYMENT_METHOD_LABELS,
  type OrderStatus,
  type PaymentMethod,
  type PersistedOrder,
} from "@/lib/orders/schema";

interface OrdersCenterProps {
  initialOrders: PersistedOrder[];
  userRole: UserRole;
  catalog: MenuCatalog;
}

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function formatTimeAgo(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60000));
  if (minutes < 1) return "agora";
  if (minutes === 1) return "há 1 min";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `há ${hours}h ${minutes % 60}m`;
}

const STATUS_BADGE_STYLES: Record<OrderStatus, string> = {
  received: "bg-amber-100 text-amber-900 border-amber-300",
  confirmed: "bg-sky-100 text-sky-900 border-sky-300",
  preparing: "bg-orange-100 text-orange-900 border-orange-300",
  ready: "bg-emerald-100 text-emerald-900 border-emerald-300",
  out_for_delivery: "bg-indigo-100 text-indigo-900 border-indigo-300",
  delivered: "bg-slate-100 text-slate-700 border-slate-300",
  cancelled: "bg-rose-100 text-rose-800 border-rose-300",
};

const NEXT_ACTION_LABELS: Partial<Record<OrderStatus, string>> = {
  confirmed: "Confirmar",
  preparing: "Iniciar Preparo",
  ready: "Marcar Pronto",
  out_for_delivery: "Saiu p/ Entrega",
  delivered: "Finalizar Entrega",
  cancelled: "Cancelar",
};

export function OrdersCenter({
  initialOrders,
  userRole,
  catalog,
}: OrdersCenterProps) {
  const [orders, setOrders] = useState<PersistedOrder[]>(initialOrders);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [loading, setLoading] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Novo pedido balcão/manual
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [fulfillmentType, setFulfillmentType] = useState<"pickup" | "delivery">(
    "pickup",
  );
  const [street, setStreet] = useState("");
  const [addressNumber, setAddressNumber] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("pix");
  const [selectedProductId, setSelectedProductId] = useState<string>(
    catalog.products.find((p) => p.active && p.productType !== "pizza_flavor")
      ?.id ?? "",
  );
  const [quantity, setQuantity] = useState(1);
  const [creatingOrder, setCreatingOrder] = useState(false);

  const canWriteOrders = hasPermission(userRole, "orders.write");
  const canCancelOrders = hasPermission(userRole, "orders.cancel");
  const canKitchenUpdate = hasPermission(userRole, "kitchen.update");
  const canDeliveryUpdate = hasPermission(userRole, "delivery.update");

  const refreshOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { orders?: PersistedOrder[] };
      if (json.orders) {
        setOrders(json.orders);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => {
      void refreshOrders();
    }, 10000);
    return () => window.clearInterval(interval);
  }, [refreshOrders]);

  const countsByStatus = useMemo(() => {
    const map: Record<string, number> = { all: orders.length };
    for (const order of orders) {
      map[order.status] = (map[order.status] ?? 0) + 1;
    }
    return map;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    if (statusFilter === "all") return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  function canTransitionTo(nextStatus: OrderStatus): boolean {
    if (nextStatus === "cancelled") return canCancelOrders;
    if (nextStatus === "preparing" || nextStatus === "ready") {
      return canKitchenUpdate || canWriteOrders;
    }
    if (nextStatus === "out_for_delivery" || nextStatus === "delivered") {
      return canDeliveryUpdate || canWriteOrders;
    }
    return canWriteOrders;
  }

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
    setErrorMsg(null);
    setBusyOrderId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = (await res.json()) as {
        order?: PersistedOrder;
        error?: string;
      };
      if (!res.ok || !json.order) {
        setErrorMsg(json.error ?? "Erro ao atualizar status do pedido.");
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? json.order! : o)),
      );
    } catch {
      setErrorMsg("Erro de conexão ao atualizar pedido.");
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleCreateCounterOrder(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedProductId) {
      setErrorMsg("Selecione um produto do cardápio.");
      return;
    }
    const product = catalog.products.find((p) => p.id === selectedProductId);
    if (!product) return;

    setCreatingOrder(true);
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
          items: [
            product.productType === "burger"
              ? { kind: "burger", productId: product.id, quantity }
              : { kind: "standard", productId: product.id, quantity },
          ],
        }),
      });
      const json = (await res.json()) as {
        order?: PersistedOrder;
        error?: string;
      };
      if (!res.ok || !json.order) {
        setErrorMsg(json.error ?? "Erro ao criar pedido.");
        return;
      }
      setOrders((prev) => [json.order!, ...prev]);
      setNewOrderOpen(false);
      setCustomerName("");
      setCustomerPhone("");
      setQuantity(1);
    } finally {
      setCreatingOrder(false);
    }
  }

  const counterProducts = useMemo(
    () =>
      catalog.products.filter(
        (p) => p.active && p.productType !== "pizza_flavor",
      ),
    [catalog.products],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Central de Pedidos
          </h2>
          <p className="text-sm text-slate-600">
            Acompanhamento unificado de pedidos da loja digital e balcão.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshOrders()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
            />
            Atualizar
          </button>
          {canWriteOrders && (
            <Link
              href="/modulos/balcao"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              <Zap className="h-4 w-4 text-amber-600" />
              Balcão Ágil (PDV)
            </Link>
          )}
          {canWriteOrders && counterProducts.length > 0 && (
            <button
              type="button"
              onClick={() => setNewOrderOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <Plus className="h-4 w-4" />
              Novo Pedido (Balcão)
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Filtros de status */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            "all",
            "received",
            "confirmed",
            "preparing",
            "ready",
            "out_for_delivery",
            "delivered",
            "cancelled",
          ] as const
        ).map((status) => {
          const label =
            status === "all" ? "Todos" : ORDER_STATUS_LABELS[status];
          const count = countsByStatus[status] ?? 0;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === status
                  ? "bg-slate-900 text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {label} ({count})
            </button>
          );
        })}
      </div>

      {/* Lista de Pedidos */}
      {filteredOrders.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Nenhum pedido encontrado neste filtro.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {filteredOrders.map((order) => {
            const transitions = (ORDER_STATUS_TRANSITIONS[order.status] ?? [])
              .filter(canTransitionTo);

            return (
              <article
                key={order.id}
                data-testid={`order-card-${order.orderCode}`}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {order.orderCode}
                      </span>
                      <span
                        data-testid={`order-status-${order.orderCode}`}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          STATUS_BADGE_STYLES[order.status]
                        }`}
                      >
                        {ORDER_STATUS_LABELS[order.status]}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {ORDER_CHANNEL_LABELS[order.channel]}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Clock className="h-3.5 w-3.5" />
                      {formatTimeAgo(order.createdAt)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700">
                    <span className="font-semibold text-slate-900">
                      {order.customerName}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <Phone className="h-3 w-3" />
                      {order.customerPhone}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      {order.fulfillmentType === "delivery" ? (
                        <>
                          <Truck className="h-3 w-3 text-amber-600" />
                          Entrega
                        </>
                      ) : (
                        <>
                          <ShoppingBag className="h-3 w-3 text-amber-600" />
                          Retirada
                        </>
                      )}
                    </span>
                  </div>

                  {order.fulfillmentType === "delivery" &&
                    order.deliveryAddress && (
                      <div className="flex items-start gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span>
                          {order.deliveryAddress.street},{" "}
                          {order.deliveryAddress.number} —{" "}
                          {order.deliveryAddress.neighborhood}
                          {order.deliveryAddress.complement
                            ? ` (${order.deliveryAddress.complement})`
                            : ""}
                        </span>
                      </div>
                    )}

                  <ul className="space-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-700">
                    {order.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2"
                      >
                        <span>
                          <strong>{item.quantity}x</strong> {item.label}
                        </span>
                        <span className="font-medium">
                          {formatBRL(item.totalPriceCents)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {order.notes && (
                    <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                      Obs: {order.notes}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs">
                    <span className="text-slate-500">
                      {PAYMENT_METHOD_LABELS[order.paymentMethod]}
                      {order.changeForCents
                        ? ` (troco p/ ${formatBRL(order.changeForCents)})`
                        : ""}
                    </span>
                    <div className="text-sm font-bold text-slate-900">
                      Total: {formatBRL(order.totalCents)}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {transitions.map((nextStatus) => {
                      const isCancel = nextStatus === "cancelled";
                      return (
                        <button
                          key={nextStatus}
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={() =>
                            void handleStatusChange(order.id, nextStatus)
                          }
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                            isCancel
                              ? "border border-rose-300 bg-white text-rose-700 hover:bg-rose-50"
                              : "bg-slate-900 text-white hover:bg-slate-800"
                          }`}
                        >
                          {isCancel ? (
                            <XCircle className="h-3.5 w-3.5" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          {NEXT_ACTION_LABELS[nextStatus] ??
                            ORDER_STATUS_LABELS[nextStatus]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal Novo Pedido Balcão */}
      {newOrderOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Novo Pedido (Balcão / Manual)
              </h3>
              <button
                type="button"
                onClick={() => setNewOrderOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleCreateCounterOrder}
              className="mt-4 space-y-3 text-xs"
            >
              <label className="block">
                <span className="font-semibold text-slate-700">Cliente</span>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nome do cliente"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-slate-700">Telefone</span>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="(11) 99999-9999"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </label>

              <div className="grid grid-cols-3 gap-2">
                <label className="col-span-2 block">
                  <span className="font-semibold text-slate-700">Produto</span>
                  <select
                    value={selectedProductId}
                    onChange={(e) => setSelectedProductId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    {counterProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatBRL(p.basePriceCents)})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700">Qtd</span>
                  <input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-2"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="font-semibold text-slate-700">
                    Modalidade
                  </span>
                  <select
                    value={fulfillmentType}
                    onChange={(e) =>
                      setFulfillmentType(
                        e.target.value as "pickup" | "delivery",
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    <option value="pickup">Retirada</option>
                    <option value="delivery">Entrega</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700">
                    Pagamento
                  </span>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as PaymentMethod)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2"
                  >
                    <option value="pix">Pix</option>
                    <option value="credit_card">Cartão Crédito</option>
                    <option value="debit_card">Cartão Débito</option>
                    <option value="cash">Dinheiro</option>
                  </select>
                </label>
              </div>

              {fulfillmentType === "delivery" && (
                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <div className="grid grid-cols-3 gap-2">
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

              <button
                type="submit"
                disabled={creatingOrder}
                className="w-full rounded-lg bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {creatingOrder ? "Registrando..." : "Registrar Pedido"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
