"use client";

import { useState } from "react";
import {
  BarChart3,
  CheckCircle2,
  MapPin,
  Phone,
  Truck,
} from "lucide-react";
import type { SalesMetrics } from "@/lib/analytics/repository";
import {
  ORDER_CHANNEL_LABELS,
  ORDER_STATUS_LABELS,
  type OrderStatus,
  type PersistedOrder,
} from "@/lib/orders/schema";

interface DeliveryAndReportsViewProps {
  initialDeliveryQueue: PersistedOrder[];
  metrics: SalesMetrics | null;
  canUpdateDelivery: boolean;
}

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function DeliveryAndReportsView({
  initialDeliveryQueue,
  metrics,
  canUpdateDelivery,
}: DeliveryAndReportsViewProps) {
  const [deliveryQueue, setDeliveryQueue] =
    useState<PersistedOrder[]>(initialDeliveryQueue);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function updateDeliveryStatus(orderId: string, status: OrderStatus) {
    setErrorMsg(null);
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = (await res.json()) as {
        order?: PersistedOrder;
        error?: string;
      };
      if (!res.ok || !json.order) {
        setErrorMsg(json.error ?? "Erro ao atualizar entrega.");
        return;
      }
      setDeliveryQueue((prev) =>
        prev.map((o) => (o.id === orderId ? json.order! : o)),
      );
    } catch {
      setErrorMsg("Erro de conexão ao atualizar entrega.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          Entregas e Relatórios
        </h2>
        <p className="text-sm text-slate-600">
          Despacho de pedidos para entrega e indicadores de vendas do
          estabelecimento.
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {errorMsg}
        </div>
      )}

      {/* Despacho de Entregas */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Truck className="h-5 w-5 text-amber-600" />
          <h3 className="text-base font-bold text-slate-900">
            Fila de Entregas ({deliveryQueue.length})
          </h3>
        </div>

        {deliveryQueue.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Nenhum pedido de entrega pronto ou em rota no momento.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {deliveryQueue.map((order) => (
              <article
                key={order.id}
                data-testid={`delivery-card-${order.orderCode}`}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {order.orderCode}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                      {ORDER_STATUS_LABELS[order.status]}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-700">
                    <span className="font-semibold">{order.customerName}</span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Phone className="h-3 w-3" />
                      {order.customerPhone}
                    </span>
                  </div>

                  {order.deliveryAddress && (
                    <div className="flex items-start gap-1.5 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <span>
                        {order.deliveryAddress.street},{" "}
                        {order.deliveryAddress.number} —{" "}
                        {order.deliveryAddress.neighborhood}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs font-bold text-slate-900">
                    Total: {formatBRL(order.totalCents)}
                  </span>

                  {canUpdateDelivery && order.status === "ready" && (
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() =>
                        void updateDeliveryStatus(order.id, "out_for_delivery")
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                    >
                      <Truck className="h-3.5 w-3.5" />
                      Despachar Entrega
                    </button>
                  )}

                  {canUpdateDelivery &&
                    order.status === "out_for_delivery" && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() =>
                          void updateDeliveryStatus(order.id, "delivered")
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Confirmar Entrega
                      </button>
                    )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Indicadores de Vendas */}
      {metrics && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-amber-600" />
            <h3 className="text-base font-bold text-slate-900">
              Indicadores de Vendas
            </h3>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500">
                Pedidos Válidos
              </div>
              <div
                data-testid="metrics-total-orders"
                className="mt-1.5 text-2xl font-bold text-slate-900"
              >
                {metrics.totalOrders}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Cancelados: {metrics.cancelledOrders}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500">
                Faturamento Total
              </div>
              <div
                data-testid="metrics-total-revenue"
                className="mt-1.5 text-2xl font-bold text-emerald-700"
              >
                {formatBRL(metrics.totalRevenueCents)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="text-xs font-semibold text-slate-500">
                Ticket Médio
              </div>
              <div className="mt-1.5 text-2xl font-bold text-slate-900">
                {formatBRL(metrics.averageTicketCents)}
              </div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h4 className="text-sm font-bold text-slate-900">
                Pedidos por Canal
              </h4>
              {Object.keys(metrics.byChannel).length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  Sem dados ainda.
                </p>
              ) : (
                <ul className="mt-3 space-y-2 text-xs">
                  {Object.entries(metrics.byChannel).map(([channel, count]) => (
                    <li
                      key={channel}
                      className="flex items-center justify-between"
                    >
                      <span className="text-slate-700">
                        {ORDER_CHANNEL_LABELS[
                          channel as keyof typeof ORDER_CHANNEL_LABELS
                        ] ?? channel}
                      </span>
                      <span className="font-bold text-slate-900">{count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h4 className="text-sm font-bold text-slate-900">
                Produtos Mais Pedidos
              </h4>
              {metrics.topProducts.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500">
                  Sem dados ainda.
                </p>
              ) : (
                <ul className="mt-3 space-y-2 text-xs">
                  {metrics.topProducts.map((item) => (
                    <li
                      key={item.label}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate text-slate-700">
                        {item.label}
                      </span>
                      <span className="shrink-0 font-bold text-slate-900">
                        {item.quantity}x ({formatBRL(item.revenueCents)})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
