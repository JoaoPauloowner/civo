"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  RefreshCw,
} from "lucide-react";
import { hasPermission, type UserRole } from "@/lib/auth/rbac";
import {
  ORDER_CHANNEL_LABELS,
  ORDER_STATUS_LABELS,
  type OrderStatus,
  type PersistedOrder,
} from "@/lib/orders/schema";

interface KitchenDisplayProps {
  initialOrders: PersistedOrder[];
  userRole: UserRole;
}

function formatElapsed(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60000));
  if (minutes < 1) return "agora";
  return `${minutes} min`;
}

function formatItemConfig(config: Record<string, unknown>): string[] {
  const notes: string[] = [];
  if (typeof config.variationName === "string" && config.variationName) {
    notes.push(`Variação: ${config.variationName}`);
  }
  if (
    Array.isArray(config.removedIngredients) &&
    config.removedIngredients.length > 0
  ) {
    notes.push(`Sem: ${config.removedIngredients.join(", ")}`);
  }
  return notes;
}

export function KitchenDisplay({
  initialOrders,
  userRole,
}: KitchenDisplayProps) {
  const [orders, setOrders] = useState<PersistedOrder[]>(initialOrders);
  const [loading, setLoading] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canUpdateKitchen =
    hasPermission(userRole, "kitchen.update") ||
    hasPermission(userRole, "orders.write");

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
    }, 8000);
    return () => window.clearInterval(interval);
  }, [refreshOrders]);

  async function advanceOrder(orderId: string, nextStatus: OrderStatus) {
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
        setErrorMsg(json.error ?? "Erro ao atualizar pedido na cozinha.");
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? json.order! : o)),
      );
    } catch {
      setErrorMsg("Erro de conexão ao atualizar cozinha.");
    } finally {
      setBusyOrderId(null);
    }
  }

  const queuedOrders = useMemo(
    () =>
      orders
        .filter((o) => o.status === "received" || o.status === "confirmed")
        .reverse(),
    [orders],
  );
  const preparingOrders = useMemo(
    () => orders.filter((o) => o.status === "preparing").reverse(),
    [orders],
  );
  const readyOrders = useMemo(
    () => orders.filter((o) => o.status === "ready").reverse(),
    [orders],
  );

  const columns: {
    key: string;
    title: string;
    subtitle: string;
    items: PersistedOrder[];
    accentClass: string;
    nextStatus?: OrderStatus;
    actionLabel?: string;
  }[] = [
    {
      key: "queued",
      title: "Fila de Entrada",
      subtitle: "Recebidos e confirmados",
      items: queuedOrders,
      accentClass: "border-amber-300 bg-amber-50/50",
      nextStatus: "preparing",
      actionLabel: "Iniciar Preparo",
    },
    {
      key: "preparing",
      title: "Em Preparo",
      subtitle: "Forno, chapa e montagem",
      items: preparingOrders,
      accentClass: "border-orange-300 bg-orange-50/50",
      nextStatus: "ready",
      actionLabel: "Marcar Pronto",
    },
    {
      key: "ready",
      title: "Prontos",
      subtitle: "Aguardando entrega ou balcão",
      items: readyOrders,
      accentClass: "border-emerald-300 bg-emerald-50/50",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-700">
            <ChefHat className="h-4 w-4" />
            Painel de Cozinha (KDS)
          </div>
          <h2 className="mt-1 text-2xl font-bold text-slate-900">
            Fila de Produção
          </h2>
        </div>

        <button
          type="button"
          onClick={() => void refreshOrders()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
          />
          Atualizar Fila
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {errorMsg}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        {columns.map((col) => (
          <section
            key={col.key}
            data-testid={`kitchen-col-${col.key}`}
            className={`flex flex-col rounded-2xl border p-4 ${col.accentClass}`}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {col.title}
                </h3>
                <p className="text-xs text-slate-600">{col.subtitle}</p>
              </div>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-800 shadow-xs">
                {col.items.length}
              </span>
            </div>

            {col.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-6 text-center text-xs text-slate-500">
                Nenhum pedido nesta etapa.
              </div>
            ) : (
              <div className="space-y-3">
                {col.items.map((order) => (
                  <article
                    key={order.id}
                    data-testid={`kitchen-order-${order.orderCode}`}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                      <div>
                        <span className="font-mono text-sm font-bold text-slate-900">
                          {order.orderCode}
                        </span>
                        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {ORDER_CHANNEL_LABELS[order.channel]}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                        <Clock className="h-3.5 w-3.5" />
                        {formatElapsed(order.createdAt)}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">
                        {order.customerName}
                      </span>
                      <span>
                        {order.fulfillmentType === "delivery"
                          ? "Entrega"
                          : "Retirada"}{" "}
                        · {ORDER_STATUS_LABELS[order.status]}
                      </span>
                    </div>

                    <ul className="mt-3 space-y-2">
                      {order.items.map((item) => {
                        const details = formatItemConfig(item.configuration);
                        return (
                          <li
                            key={item.id}
                            className="rounded-lg bg-slate-50 px-3 py-2 text-xs"
                          >
                            <div className="font-bold text-slate-900">
                              {item.quantity}x {item.label}
                            </div>
                            {details.length > 0 && (
                              <div className="mt-0.5 text-[11px] font-medium text-amber-800">
                                {details.join(" · ")}
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>

                    {order.notes && (
                      <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-950">
                        Obs: {order.notes}
                      </div>
                    )}

                    {col.nextStatus && col.actionLabel && canUpdateKitchen && (
                      <button
                        type="button"
                        disabled={busyOrderId === order.id}
                        onClick={() =>
                          void advanceOrder(order.id, col.nextStatus!)
                        }
                        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-slate-800 disabled:opacity-50"
                      >
                        {col.nextStatus === "preparing" ? (
                          <Flame className="h-4 w-4 text-amber-400" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        )}
                        {col.actionLabel}
                      </button>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
