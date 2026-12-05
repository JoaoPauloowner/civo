"use client";

import { Activity, AlertTriangle, CheckCircle2, Clock, Flame } from "lucide-react";
import type { OperationalIntelligence } from "@/lib/analytics/repository";

interface OperationalIntelligenceViewProps {
  intelligence: OperationalIntelligence;
}

export function OperationalIntelligenceView({
  intelligence,
}: OperationalIntelligenceViewProps) {
  const badgeStyle =
    intelligence.bottleneckLevel === "critical"
      ? "border-rose-300 bg-rose-50 text-rose-900"
      : intelligence.bottleneckLevel === "attention"
        ? "border-amber-300 bg-amber-50 text-amber-900"
        : "border-emerald-300 bg-emerald-50 text-emerald-900";

  const badgeLabel =
    intelligence.bottleneckLevel === "critical"
      ? "Gargalo Crítico"
      : intelligence.bottleneckLevel === "attention"
        ? "Atenção na Fila"
        : "Operação Normal";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Inteligência Operacional e Capacidade
          </h2>
          <p className="text-sm text-slate-600">
            Previsão dinâmica de preparo e detecção de gargalos em tempo real.
          </p>
        </div>

        <span
          data-testid="bottleneck-badge"
          className={`inline-flex items-center gap-1.5 self-start rounded-full border px-3.5 py-1.5 text-xs font-bold ${badgeStyle}`}
        >
          {intelligence.bottleneckLevel === "normal" ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertTriangle className="h-4 w-4" />
          )}
          {badgeLabel}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Clock className="h-4 w-4 text-amber-600" />
            Previsão Atual de Preparo
          </div>
          <div
            data-testid="estimated-prep-minutes"
            className="mt-2 text-2xl font-bold text-slate-900"
          >
            {intelligence.estimatedPrepMinutes} min
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Base configurada: {intelligence.basePrepMinutes} min
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Activity className="h-4 w-4 text-amber-600" />
            Pedidos Ativos na Fila
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {intelligence.activeQueueCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Recebidos + confirmados + preparo
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Flame className="h-4 w-4 text-orange-600" />
            Em Preparo Agora
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {intelligence.preparingCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">Forno / chapa</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Prontos Aguardando
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {intelligence.readyCount}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Retirada ou despacho
          </div>
        </div>
      </div>

      <div className={`rounded-xl border p-4 text-sm ${badgeStyle}`}>
        <strong>Diagnóstico:</strong> {intelligence.bottleneckMessage}
      </div>
    </div>
  );
}
