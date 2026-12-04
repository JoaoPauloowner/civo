"use client";

import { useState } from "react";
import { CheckCircle2, Plus, Save, Trash2 } from "lucide-react";
import {
  type DeliveryArea,
  type EstablishmentProfile,
  type EstablishmentProfileInput,
  validateEstablishmentInput,
} from "@/lib/establishment/schema";

interface EstablishmentFormProps {
  initialProfile: EstablishmentProfile;
}

function centsToReaisInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

function reaisInputToCents(value: string): number {
  const normalized = value.replace(/\./g, "").replace(",", ".").trim();
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return -1;
  }
  return Math.round(parsed * 100);
}

export function EstablishmentForm({ initialProfile }: EstablishmentFormProps) {
  const [form, setForm] = useState<EstablishmentProfileInput>({
    tradeName: initialProfile.tradeName,
    legalName: initialProfile.legalName,
    documentNumber: initialProfile.documentNumber,
    phone: initialProfile.phone,
    address: initialProfile.address,
    operatingHours: initialProfile.operatingHours,
    defaultPrepMinutes: initialProfile.defaultPrepMinutes,
    pickupEnabled: initialProfile.pickupEnabled,
    deliveryEnabled: initialProfile.deliveryEnabled,
    defaultDeliveryFeeCents: initialProfile.defaultDeliveryFeeCents,
    minimumOrderCents: initialProfile.minimumOrderCents,
    deliveryAreas: initialProfile.deliveryAreas,
    isManuallyClosed: initialProfile.isManuallyClosed,
    closureReason: initialProfile.closureReason,
  });

  const [defaultFeeText, setDefaultFeeText] = useState(() =>
    centsToReaisInput(initialProfile.defaultDeliveryFeeCents),
  );
  const [minOrderText, setMinOrderText] = useState(() =>
    centsToReaisInput(initialProfile.minimumOrderCents),
  );
  const [newNeighborhood, setNewNeighborhood] = useState("");
  const [newNeighborhoodFee, setNewNeighborhoodFee] = useState("6,00");

  const [persisted, setPersisted] = useState(initialProfile.persisted);
  const [updatedAt, setUpdatedAt] = useState(initialProfile.updatedAt);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function updateAddress(
    field: keyof EstablishmentProfileInput["address"],
    value: string,
  ) {
    setForm((prev) => ({
      ...prev,
      address: { ...prev.address, [field]: value },
    }));
  }

  function updateOperatingDay(
    index: number,
    patch: Partial<EstablishmentProfileInput["operatingHours"][number]>,
  ) {
    setForm((prev) => ({
      ...prev,
      operatingHours: prev.operatingHours.map((day, idx) =>
        idx === index ? { ...day, ...patch } : day,
      ),
    }));
  }

  function handleAddArea() {
    const neighborhood = newNeighborhood.trim();
    const feeCents = reaisInputToCents(newNeighborhoodFee);
    if (neighborhood.length < 2 || feeCents < 0) {
      setErrors((prev) => ({
        ...prev,
        newArea: "Informe o nome do bairro e uma taxa válida (ex.: 8,00).",
      }));
      return;
    }

    const area: DeliveryArea = {
      neighborhood,
      feeCents,
      active: true,
    };

    setForm((prev) => {
      const existingIndex = prev.deliveryAreas.findIndex(
        (item) =>
          item.neighborhood.toLowerCase() === neighborhood.toLowerCase(),
      );
      if (existingIndex >= 0) {
        return {
          ...prev,
          deliveryAreas: prev.deliveryAreas.map((item, idx) =>
            idx === existingIndex ? area : item,
          ),
        };
      }
      return {
        ...prev,
        deliveryAreas: [...prev.deliveryAreas, area],
      };
    });
    setNewNeighborhood("");
    setNewNeighborhoodFee("6,00");
    setErrors((prev) => {
      const next = { ...prev };
      delete next.newArea;
      return next;
    });
  }

  function handleRemoveArea(index: number) {
    setForm((prev) => ({
      ...prev,
      deliveryAreas: prev.deliveryAreas.filter((_, idx) => idx !== index),
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatusMessage(null);

    const payload: EstablishmentProfileInput = {
      ...form,
      defaultDeliveryFeeCents: reaisInputToCents(defaultFeeText),
      minimumOrderCents: reaisInputToCents(minOrderText),
    };

    const validation = validateEstablishmentInput(payload);
    if (!validation.ok || !validation.data) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setSaving(true);

    try {
      const res = await fetch("/api/establishment", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });

      const json = (await res.json()) as {
        profile?: EstablishmentProfile;
        error?: string;
        errors?: Record<string, string>;
      };

      if (!res.ok || !json.profile) {
        setErrors(json.errors ?? { form: json.error ?? "Erro ao salvar." });
        return;
      }

      setPersisted(true);
      setUpdatedAt(json.profile.updatedAt);
      setStatusMessage("Cadastro do estabelecimento salvo com sucesso.");
    } catch {
      setErrors({ form: "Falha de comunicação ao salvar os dados." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
            Etapa 2.1 · Cadastro do Estabelecimento
          </span>
          <h2 className="mt-2 text-2xl font-bold text-slate-900">
            Dados e Regras do Estabelecimento
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {persisted && updatedAt
              ? `Salvo no banco · Última atualização: ${new Date(updatedAt).toLocaleString("pt-BR")}`
              : "Ainda não salvo no banco de dados desta instalação."}
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? "Salvando..." : "Salvar configurações"}</span>
        </button>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {Object.keys(errors).length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 space-y-1"
        >
          <div className="font-semibold">
            Corrija os seguintes campos antes de salvar:
          </div>
          <ul className="list-disc pl-5 text-xs space-y-0.5">
            {Object.entries(errors).map(([key, msg]) => (
              <li key={key}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Dados comerciais */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <h3 className="text-base font-semibold text-slate-900">
          1. Identificação comercial
        </h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="tradeName"
              className="block text-sm font-medium text-slate-700"
            >
              Nome comercial *
            </label>
            <input
              id="tradeName"
              type="text"
              value={form.tradeName}
              onChange={(e) =>
                setForm((p) => ({ ...p, tradeName: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              placeholder="Ex.: Pizzaria Bella Massa"
            />
          </div>
          <div>
            <label
              htmlFor="legalName"
              className="block text-sm font-medium text-slate-700"
            >
              Razão social (opcional)
            </label>
            <input
              id="legalName"
              type="text"
              value={form.legalName}
              onChange={(e) =>
                setForm((p) => ({ ...p, legalName: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              placeholder="Ex.: Bella Massa Alimentos LTDA"
            />
          </div>
          <div>
            <label
              htmlFor="documentNumber"
              className="block text-sm font-medium text-slate-700"
            >
              CNPJ ou CPF (opcional)
            </label>
            <input
              id="documentNumber"
              type="text"
              value={form.documentNumber}
              onChange={(e) =>
                setForm((p) => ({ ...p, documentNumber: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              placeholder="00.000.000/0001-00"
            />
          </div>
          <div>
            <label
              htmlFor="phone"
              className="block text-sm font-medium text-slate-700"
            >
              Telefone / WhatsApp comercial *
            </label>
            <input
              id="phone"
              type="text"
              value={form.phone}
              onChange={(e) =>
                setForm((p) => ({ ...p, phone: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
              placeholder="(11) 99999-9999"
            />
          </div>
        </div>
      </section>

      {/* Endereço */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <h3 className="text-base font-semibold text-slate-900">2. Endereço</h3>
        <div className="grid gap-4 sm:grid-cols-6">
          <div className="sm:col-span-2">
            <label
              htmlFor="zipCode"
              className="block text-sm font-medium text-slate-700"
            >
              CEP
            </label>
            <input
              id="zipCode"
              type="text"
              value={form.address.zipCode}
              onChange={(e) => updateAddress("zipCode", e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="00000-000"
            />
          </div>
          <div className="sm:col-span-3">
            <label
              htmlFor="street"
              className="block text-sm font-medium text-slate-700"
            >
              Rua / Avenida *
            </label>
            <input
              id="street"
              type="text"
              value={form.address.street}
              onChange={(e) => updateAddress("street", e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-1">
            <label
              htmlFor="number"
              className="block text-sm font-medium text-slate-700"
            >
              Número
            </label>
            <input
              id="number"
              type="text"
              value={form.address.number}
              onChange={(e) => updateAddress("number", e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="complement"
              className="block text-sm font-medium text-slate-700"
            >
              Complemento
            </label>
            <input
              id="complement"
              type="text"
              value={form.address.complement}
              onChange={(e) => updateAddress("complement", e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="neighborhood"
              className="block text-sm font-medium text-slate-700"
            >
              Bairro *
            </label>
            <input
              id="neighborhood"
              type="text"
              value={form.address.neighborhood}
              onChange={(e) => updateAddress("neighborhood", e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-1">
            <label
              htmlFor="city"
              className="block text-sm font-medium text-slate-700"
            >
              Cidade *
            </label>
            <input
              id="city"
              type="text"
              value={form.address.city}
              onChange={(e) => updateAddress("city", e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="sm:col-span-1">
            <label
              htmlFor="state"
              className="block text-sm font-medium text-slate-700"
            >
              UF
            </label>
            <input
              id="state"
              type="text"
              maxLength={2}
              value={form.address.state}
              onChange={(e) => updateAddress("state", e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase"
              placeholder="SP"
            />
          </div>
        </div>
      </section>

      {/* Operação, Entrega e Retirada */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5">
        <h3 className="text-base font-semibold text-slate-900">
          3. Operação, entrega e retirada
        </h3>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="defaultPrepMinutes"
              className="block text-sm font-medium text-slate-700"
            >
              Tempo estimado padrão (min) *
            </label>
            <input
              id="defaultPrepMinutes"
              type="number"
              min={5}
              max={240}
              value={form.defaultPrepMinutes}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  defaultPrepMinutes: Number(e.target.value),
                }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="defaultDeliveryFee"
              className="block text-sm font-medium text-slate-700"
            >
              Taxa de entrega padrão (R$)
            </label>
            <input
              id="defaultDeliveryFee"
              type="text"
              value={defaultFeeText}
              onChange={(e) => setDefaultFeeText(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="6,00"
            />
          </div>
          <div>
            <label
              htmlFor="minimumOrder"
              className="block text-sm font-medium text-slate-700"
            >
              Valor mínimo do pedido (R$)
            </label>
            <input
              id="minimumOrder"
              type="text"
              value={minOrderText}
              onChange={(e) => setMinOrderText(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="20,00"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-1">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.pickupEnabled}
              onChange={(e) =>
                setForm((p) => ({ ...p, pickupEnabled: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-amber-600"
            />
            <span>Aceitar retirada no balcão</span>
          </label>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.deliveryEnabled}
              onChange={(e) =>
                setForm((p) => ({ ...p, deliveryEnabled: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-amber-600"
            />
            <span>Aceitar entregas</span>
          </label>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-rose-700">
            <input
              type="checkbox"
              checked={form.isManuallyClosed}
              onChange={(e) =>
                setForm((p) => ({ ...p, isManuallyClosed: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-rose-600"
            />
            <span>Fechar estabelecimento manualmente agora</span>
          </label>
        </div>

        {form.isManuallyClosed && (
          <div>
            <label
              htmlFor="closureReason"
              className="block text-sm font-medium text-slate-700"
            >
              Motivo do fechamento manual
            </label>
            <input
              id="closureReason"
              type="text"
              value={form.closureReason}
              onChange={(e) =>
                setForm((p) => ({ ...p, closureReason: e.target.value }))
              }
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Ex.: Manutenção no forno / Feriado"
            />
          </div>
        )}

        {/* Regiões e bairros atendidos */}
        <div className="border-t border-slate-200 pt-4 space-y-3">
          <h4 className="text-sm font-semibold text-slate-800">
            Bairros e regiões atendidas (taxas específicas)
          </h4>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              aria-label="Nome do bairro atendido"
              value={newNeighborhood}
              onChange={(e) => setNewNeighborhood(e.target.value)}
              placeholder="Nome do bairro (ex.: Centro)"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              aria-label="Taxa do bairro em reais"
              value={newNeighborhoodFee}
              onChange={(e) => setNewNeighborhoodFee(e.target.value)}
              placeholder="Taxa (ex.: 8,00)"
              className="w-full sm:w-36 rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={handleAddArea}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-slate-100 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-200"
            >
              <Plus className="h-4 w-4" />
              <span>Adicionar bairro</span>
            </button>
          </div>

          {form.deliveryAreas.length > 0 ? (
            <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
              {form.deliveryAreas.map((area, idx) => (
                <li
                  key={`${area.neighborhood}-${idx}`}
                  className="flex items-center justify-between px-3 py-2 text-sm"
                >
                  <div>
                    <span className="font-medium text-slate-800">
                      {area.neighborhood}
                    </span>
                    <span className="ml-3 text-slate-500">
                      R$ {centsToReaisInput(area.feeCents)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveArea(idx)}
                    aria-label={`Remover ${area.neighborhood}`}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-slate-500">
              Nenhum bairro específico cadastrado; aplica-se a taxa de entrega
              padrão.
            </p>
          )}
        </div>
      </section>

      {/* Horários e dias de funcionamento */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
        <h3 className="text-base font-semibold text-slate-900">
          4. Dias e horários de funcionamento
        </h3>
        <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
          {form.operatingHours.map((day, idx) => (
            <div
              key={day.dayOfWeek}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 text-sm"
            >
              <label className="inline-flex items-center gap-2.5 font-medium text-slate-800 min-w-40">
                <input
                  type="checkbox"
                  checked={day.enabled}
                  onChange={(e) =>
                    updateOperatingDay(idx, { enabled: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-slate-300 text-amber-600"
                />
                <span>{day.label}</span>
              </label>

              {day.enabled ? (
                <div className="flex items-center gap-2">
                  <input
                    type="time"
                    aria-label={`Abertura ${day.label}`}
                    value={day.openTime}
                    onChange={(e) =>
                      updateOperatingDay(idx, { openTime: e.target.value })
                    }
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-sm"
                  />
                  <span className="text-slate-400">às</span>
                  <input
                    type="time"
                    aria-label={`Fechamento ${day.label}`}
                    value={day.closeTime}
                    onChange={(e) =>
                      updateOperatingDay(idx, { closeTime: e.target.value })
                    }
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-sm"
                  />
                </div>
              ) : (
                <span className="text-xs font-medium text-slate-400">
                  Fechado neste dia
                </span>
              )}
            </div>
          ))}
        </div>
      </section>
    </form>
  );
}
