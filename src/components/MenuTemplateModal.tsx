"use client";

import { useState } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { MENU_TEMPLATES, type MenuTemplate } from "@/lib/menu/templates";

interface MenuTemplateModalProps {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}

function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

function inputToCents(val: string): number {
  const num = Number(val.replace(",", ".").replace(/[^\d.]/g, ""));
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function MenuTemplateModal({
  open,
  onClose,
  onImported,
}: MenuTemplateModalProps) {
  const [selectedTemplate, setSelectedTemplate] =
    useState<MenuTemplate | null>(null);
  const [disabledProductKeys, setDisabledProductKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>(
    {},
  );
  const [importing, setImporting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  function selectTemplate(tpl: MenuTemplate) {
    setSelectedTemplate(tpl);
    setDisabledProductKeys(new Set());
    setPriceOverrides({});
    setErrorMsg(null);
  }

  function toggleProduct(key: string) {
    setDisabledProductKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function handleConfirmImport() {
    if (!selectedTemplate) return;
    setImporting(true);
    setErrorMsg(null);

    try {
      const selectedProducts = selectedTemplate.products
        .map((p, idx) => ({
          ...p,
          key: `${p.categoryKey}::${p.name}::${idx}`,
        }))
        .filter((p) => !disabledProductKeys.has(p.key))
        .map((p) => ({
          categoryKey: p.categoryKey,
          name: p.name,
          description: p.description,
          productType: p.productType,
          basePriceCents: priceOverrides[p.key] ?? p.basePriceCents,
        }));

      const usedCategoryKeys = new Set(
        selectedProducts.map((p) => p.categoryKey),
      );
      const selectedCategories = selectedTemplate.categories.filter((c) =>
        usedCategoryKeys.has(c.key),
      );

      const res = await fetch("/api/menu/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categories: selectedCategories,
          products: selectedProducts,
          addons: selectedTemplate.addons,
          pizzaSizes: selectedTemplate.pizzaSizes,
        }),
      });

      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Erro ao importar modelo.");
        return;
      }

      onImported();
      onClose();
    } catch {
      setErrorMsg("Erro de conexão ao importar modelo.");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-600" />
            <h3 className="text-base font-bold text-slate-900">
              Onboarding Rápido: Modelos Prontos de Cardápio
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modelos"
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {!selectedTemplate ? (
            <div className="space-y-3">
              <p className="text-sm text-slate-600">
                Escolha o nicho do seu estabelecimento para carregar categorias,
                produtos, tamanhos e adicionais em segundos:
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {MENU_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    data-testid={`select-template-${tpl.id}`}
                    onClick={() => selectTemplate(tpl)}
                    className="rounded-xl border border-slate-200 p-4 text-left transition hover:border-amber-500 hover:bg-amber-50/40"
                  >
                    <div className="text-sm font-bold text-slate-900">
                      {tpl.title}
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      {tpl.subtitle}
                    </p>
                    <div className="mt-3 text-[11px] font-semibold text-amber-700">
                      {tpl.products.length} itens · {tpl.addons.length}{" "}
                      adicionais
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    {selectedTemplate.title}
                  </h4>
                  <p className="text-xs text-slate-500">
                    Desmarque o que não vende e ajuste os preços com um clique.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTemplate(null)}
                  className="text-xs font-semibold text-amber-700 hover:underline"
                >
                  Trocar modelo
                </button>
              </div>

              <div className="space-y-2">
                {selectedTemplate.products.map((prod, idx) => {
                  const key = `${prod.categoryKey}::${prod.name}::${idx}`;
                  const checked = !disabledProductKeys.has(key);
                  const currentCents =
                    priceOverrides[key] ?? prod.basePriceCents;

                  return (
                    <div
                      key={key}
                      className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs ${
                        checked
                          ? "border-slate-200 bg-white"
                          : "border-slate-100 bg-slate-50 opacity-60"
                      }`}
                    >
                      <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleProduct(key)}
                        />
                        <div>
                          <div className="font-semibold text-slate-900">
                            {prod.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {prod.description}
                          </div>
                        </div>
                      </label>

                      <div className="flex items-center gap-1">
                        <span className="text-[11px] text-slate-500">R$</span>
                        <input
                          type="text"
                          aria-label={`Preço ${prod.name}`}
                          disabled={!checked}
                          defaultValue={centsToInput(currentCents)}
                          onBlur={(e) =>
                            setPriceOverrides((prev) => ({
                              ...prev,
                              [key]: inputToCents(e.target.value),
                            }))
                          }
                          className="w-20 rounded border border-slate-300 px-2 py-1 text-right font-mono text-xs"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {errorMsg && (
                <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {errorMsg}
                </div>
              )}
            </div>
          )}
        </div>

        {selectedTemplate && (
          <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={importing}
              onClick={() => void handleConfirmImport()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
              {importing ? "Importando..." : "Salvar e Ativar Cardápio"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
