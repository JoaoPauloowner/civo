"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Bot,
  Camera,
  Check,
  CheckCircle2,
  Send,
  UserCheck,
} from "lucide-react";
import type { AssistantResponse } from "@/lib/ai/assistant";
import type {
  ImportedMenuDraftItem,
  MenuImportResult,
} from "@/lib/ai/menu-import";
import type { PersistedOrder } from "@/lib/orders/schema";

interface ChatMessage {
  id: string;
  sender: "customer" | "ai";
  text: string;
  shouldTransferToHuman?: boolean;
  suggestedItems?: AssistantResponse["suggestedItems"];
}

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export function AiAssistantAndImportView({
  establishmentName,
}: {
  establishmentName: string;
}) {
  const [activeTab, setActiveTab] = useState<"simulator" | "import">(
    "simulator",
  );

  // Simulador de IA
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "ai",
      text: `Olá! Sou o assistente virtual da ${establishmentName}. Pergunte sobre horário, cardápio ou peça um item pelo nome.`,
    },
  ]);
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [confirmingOrder, setConfirmingOrder] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<PersistedOrder | null>(
    null,
  );
  const [chatError, setChatError] = useState<string | null>(null);

  // Importador por Foto (Staging)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [importNotice, setImportNotice] = useState<string | null>(null);
  const [draftItems, setDraftItems] = useState<ImportedMenuDraftItem[]>([]);
  const [savingDraft, setSavingDraft] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState<string | null>(null);

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault();
    const text = inputText.trim();
    if (!text) return;

    setChatError(null);
    setMessages((prev) => [
      ...prev,
      { id: `c-${Date.now()}`, sender: "customer", text },
    ]);
    setInputText("");
    setSending(true);

    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const json = (await res.json()) as AssistantResponse & { error?: string };
      if (!res.ok) {
        setChatError(json.error ?? "Erro no simulador.");
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          sender: "ai",
          text: json.reply,
          shouldTransferToHuman: json.shouldTransferToHuman,
          suggestedItems: json.suggestedItems,
        },
      ]);
    } catch {
      setChatError("Erro de conexão com o simulador.");
    } finally {
      setSending(false);
    }
  }

  async function handleConfirmAiOrder(
    suggestedItems: AssistantResponse["suggestedItems"],
  ) {
    if (!suggestedItems || suggestedItems.length === 0) return;
    setConfirmingOrder(true);
    setChatError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel: "whatsapp",
          customerName: "Cliente Simulador IA",
          customerPhone: "(11) 99999-0000",
          fulfillmentType: "pickup",
          paymentMethod: "pix",
          items: suggestedItems.map((i) => i.quoteInput),
        }),
      });
      const json = (await res.json()) as {
        order?: PersistedOrder;
        error?: string;
      };
      if (!res.ok || !json.order) {
        setChatError(json.error ?? "Não foi possível confirmar o pedido.");
        return;
      }
      setConfirmedOrder(json.order);
    } finally {
      setConfirmingOrder(false);
    }
  }

  async function handleImageSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setSavedSuccess(null);

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result ?? "");
      setPreviewUrl(dataUrl);
      setAnalyzing(true);
      try {
        const res = await fetch("/api/ai/menu-import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: dataUrl,
            mimeType: file.type || "image/jpeg",
          }),
        });
        const json = (await res.json()) as MenuImportResult;
        if (res.ok && json.items) {
          setImportNotice(json.notice);
          setDraftItems(json.items);
        }
      } finally {
        setAnalyzing(false);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveImportedMenu() {
    if (draftItems.length === 0) return;
    setSavingDraft(true);
    setSavedSuccess(null);
    try {
      const categoriesMap = new Map<
        string,
        { key: string; name: string; categoryType: string; sortOrder: number }
      >();
      let idx = 1;
      for (const item of draftItems) {
        if (!categoriesMap.has(item.categoryName)) {
          categoriesMap.set(item.categoryName, {
            key: item.categoryName,
            name: item.categoryName,
            categoryType: item.categoryType,
            sortOrder: idx++,
          });
        }
      }

      const res = await fetch("/api/menu/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categories: Array.from(categoriesMap.values()),
          products: draftItems.map((i) => ({
            categoryKey: i.categoryName,
            name: i.name,
            description: i.description,
            productType: i.productType,
            basePriceCents: i.basePriceCents,
          })),
          addons: [],
          pizzaSizes: [],
        }),
      });
      if (res.ok) {
        setSavedSuccess(
          `${draftItems.length} itens importados e ativados no cardápio!`,
        );
        setDraftItems([]);
      }
    } finally {
      setSavingDraft(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Atendimento com IA & Importação por Foto
          </h2>
          <p className="text-sm text-slate-600">
            Simulador interno de pedidos e digitalização de cardápio físico.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("simulator")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              activeTab === "simulator"
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            <Bot className="h-4 w-4" />
            Simulador de IA
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("import")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              activeTab === "import"
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            <Camera className="h-4 w-4" />
            Importar por Foto
          </button>
        </div>
      </div>

      {activeTab === "simulator" ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          {confirmedOrder && (
            <div
              data-testid="ai-confirmed-order"
              className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              Pedido {confirmedOrder.orderCode} (canal WhatsApp/IA) enviado para
              a cozinha!
            </div>
          )}

          <div className="max-h-96 space-y-3 overflow-y-auto rounded-xl bg-slate-50 p-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.sender === "customer" ? "items-end" : "items-start"
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                    msg.sender === "customer"
                      ? "bg-amber-600 text-white"
                      : "border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  {msg.text}
                </div>

                {msg.shouldTransferToHuman && (
                  <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-sky-100 px-3 py-1 text-[11px] font-semibold text-sky-900">
                    <UserCheck className="h-3.5 w-3.5" />
                    Transferência para atendente humano acionada
                  </div>
                )}

                {msg.suggestedItems && msg.suggestedItems.length > 0 && (
                  <button
                    type="button"
                    disabled={confirmingOrder}
                    onClick={() =>
                      void handleConfirmAiOrder(msg.suggestedItems!)
                    }
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {confirmingOrder
                      ? "Confirmando..."
                      : "Confirmar Pedido no Sistema"}
                  </button>
                )}
              </div>
            ))}
          </div>

          {chatError && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {chatError}
            </div>
          )}

          <form onSubmit={handleSendMessage} className="flex gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ex: Qual o horário? ou Quero 1 Smash Clássico"
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs"
            />
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              Enviar
            </button>
          </form>
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Digitalizar Cardápio por Foto (Staging)
              </h3>
              <p className="text-xs text-slate-600">
                Envie uma foto (.jpg/.png) do cardápio físico para extrair itens
                e revisar antes de salvar.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700">
              <Camera className="h-4 w-4" />
              Selecionar Foto
              <input
                type="file"
                accept="image/*"
                onChange={handleImageSelected}
                className="hidden"
              />
            </label>
          </div>

          {previewUrl && (
            <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Pré-visualização do cardápio"
                className="h-20 w-20 rounded-lg object-cover"
              />
              <div className="text-xs text-slate-600">
                {analyzing
                  ? "Analisando imagem..."
                  : importNotice ?? "Imagem carregada."}
              </div>
            </div>
          )}

          {savedSuccess && (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900">
              {savedSuccess}
            </div>
          )}

          {draftItems.length > 0 && (
            <div className="space-y-3">
              <div className="space-y-2">
                {draftItems.map((item, index) => (
                  <div
                    key={`${item.name}-${index}`}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs ${
                      item.lowConfidence
                        ? "border-amber-300 bg-amber-50"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {item.lowConfidence && (
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                      )}
                      <div>
                        <div className="font-semibold text-slate-900">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.categoryName} · {item.description}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono font-bold text-slate-900">
                      {formatBRL(item.basePriceCents)}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={savingDraft}
                onClick={() => void handleSaveImportedMenu()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {savingDraft ? "Salvando..." : "Salvar e Ativar Cardápio"}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
