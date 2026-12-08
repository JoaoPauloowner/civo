"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Camera,
  Check,
  CheckCircle2,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  Send,
  UserCheck,
} from "lucide-react";
import type { AssistantResponse } from "@/lib/ai/assistant";
import type {
  ImportedMenuDraftItem,
  MenuImportResult,
} from "@/lib/ai/menu-import";
import type { PersistedOrder } from "@/lib/orders/schema";
import type {
  WhatsappConversation,
  WhatsappInstance,
} from "@/lib/whatsapp/evolution";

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
  const [activeTab, setActiveTab] = useState<
    "simulator" | "whatsapp" | "import"
  >("simulator");

  // WhatsApp Evolution API state
  const [waInstanceName, setWaInstanceName] = useState("civo-principal");
  const [waApiUrl, setWaApiUrl] = useState("");
  const [waApiKey, setWaApiKey] = useState("");
  const [waStatus, setWaStatus] = useState<string>("disconnected");
  const [waSaving, setWaSaving] = useState(false);
  const [waConnecting, setWaConnecting] = useState(false);
  const [waQrCode, setWaQrCode] = useState<string | null>(null);
  const [waPairingCode, setWaPairingCode] = useState<string | null>(null);
  const [waError, setWaError] = useState<string | null>(null);
  const [waFeedback, setWaFeedback] = useState<string | null>(null);
  const [waConversations, setWaConversations] = useState<
    WhatsappConversation[]
  >([]);

  useEffect(() => {
    if (activeTab !== "whatsapp") return;
    let cancelled = false;
    async function loadWhatsappData() {
      try {
        const [instRes, convRes] = await Promise.all([
          fetch("/api/whatsapp/instance", { cache: "no-store" }),
          fetch("/api/whatsapp/conversations", { cache: "no-store" }),
        ]);
        if (cancelled) return;
        if (instRes.ok) {
          const j = (await instRes.json()) as {
            instance: WhatsappInstance | null;
          };
          if (j.instance) {
            setWaInstanceName(j.instance.instanceName);
            setWaApiUrl(j.instance.apiUrl);
            setWaApiKey(j.instance.apiKey);
            setWaStatus(j.instance.status);
          }
        }
        if (convRes.ok) {
          const j = (await convRes.json()) as {
            conversations: WhatsappConversation[];
          };
          setWaConversations(j.conversations ?? []);
        }
      } catch {
        // ignore
      }
    }
    void loadWhatsappData();
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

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

        <div className="flex flex-wrap gap-2">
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
            onClick={() => setActiveTab("whatsapp")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold ${
              activeTab === "whatsapp"
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp (Evolution API)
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
      ) : activeTab === "whatsapp" ? (
        <section className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Conexão Evolution API (WhatsApp)
                </h3>
                <p className="text-xs text-slate-600">
                  Configure a instância do estabelecimento e aponte o webhook da
                  Evolution API para{" "}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px]">
                    /api/whatsapp/evolution/webhook
                  </code>
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                Status: {waStatus}
              </span>
            </div>

            {waFeedback && (
              <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                {waFeedback}
              </div>
            )}

            {waError && (
              <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {waError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="flex-1 text-xs text-amber-950">
                <strong>Conexão 1 Clique (sem parte técnica):</strong> clique
                para gerar o QR Code e aponte a câmera do WhatsApp do
                estabelecimento.
              </div>
              <button
                type="button"
                disabled={waConnecting}
                onClick={async () => {
                  setWaConnecting(true);
                  setWaError(null);
                  setWaFeedback(null);
                  try {
                    const res = await fetch("/api/whatsapp/instance/connect", {
                      method: "POST",
                    });
                    const j = (await res.json()) as {
                      status?: string;
                      qrcodeBase64?: string | null;
                      pairingCode?: string | null;
                      error?: string;
                    };
                    if (!res.ok) {
                      setWaError(j.error ?? "Erro ao gerar QR Code.");
                      return;
                    }
                    if (j.status) setWaStatus(j.status);
                    setWaQrCode(j.qrcodeBase64 ?? null);
                    setWaPairingCode(j.pairingCode ?? null);
                    if (!j.qrcodeBase64 && j.status === "connected") {
                      setWaFeedback("WhatsApp já está conectado!");
                    }
                  } finally {
                    setWaConnecting(false);
                  }
                }}
                className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
              >
                {waConnecting
                  ? "Gerando QR Code..."
                  : "Conectar WhatsApp (Gerar QR Code)"}
              </button>
            </div>

            {waQrCode && (
              <div className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={
                    waQrCode.startsWith("data:")
                      ? waQrCode
                      : `data:image/png;base64,${waQrCode}`
                  }
                  alt="QR Code WhatsApp"
                  className="h-52 w-52 rounded-lg border border-slate-200 bg-white p-2"
                />
                <p className="text-xs text-slate-600">
                  Abra o WhatsApp → Aparelhos conectados → Conectar aparelho →
                  Escaneie este QR Code.
                </p>
                {waPairingCode && (
                  <p className="font-mono text-xs font-bold text-slate-800">
                    Código de pareamento: {waPairingCode}
                  </p>
                )}
              </div>
            )}

            <details className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <summary className="cursor-pointer text-xs font-semibold text-slate-600">
                Configurações avançadas (suporte técnico)
              </summary>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setWaSaving(true);
                  setWaFeedback(null);
                  try {
                    const res = await fetch("/api/whatsapp/instance", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        instanceName: waInstanceName,
                        apiUrl: waApiUrl,
                        apiKey: waApiKey,
                        status:
                          waApiUrl && waApiKey ? "connected" : "disconnected",
                      }),
                    });
                    if (res.ok) {
                      const j = (await res.json()) as {
                        instance: WhatsappInstance;
                      };
                      setWaStatus(j.instance.status);
                      setWaFeedback("Configuração da Evolution API salva!");
                    }
                  } finally {
                    setWaSaving(false);
                  }
                }}
                className="mt-3 grid gap-3 sm:grid-cols-3 text-xs"
              >
                <label className="block">
                  <span className="font-semibold text-slate-700">
                    Nome da Instância
                  </span>
                  <input
                    type="text"
                    required
                    value={waInstanceName}
                    onChange={(e) => setWaInstanceName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700">
                    URL da Evolution API
                  </span>
                  <input
                    type="url"
                    value={waApiUrl}
                    onChange={(e) => setWaApiUrl(e.target.value)}
                    placeholder="https://evolution.seudominio.com"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-slate-700">
                    API Key (Token)
                  </span>
                  <input
                    type="password"
                    value={waApiKey}
                    onChange={(e) => setWaApiKey(e.target.value)}
                    placeholder="Token da instância"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  />
                </label>
                <div className="sm:col-span-3">
                  <button
                    type="submit"
                    disabled={waSaving}
                    className="rounded-lg bg-amber-600 px-4 py-2 font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                  >
                    {waSaving ? "Salvando..." : "Salvar Instância WhatsApp"}
                  </button>
                </div>
              </form>
            </details>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-3">
            <h3 className="text-base font-bold text-slate-900">
              Conversas Recebidas ({waConversations.length})
            </h3>
            {waConversations.length === 0 ? (
              <p className="text-xs text-slate-500">
                Nenhuma mensagem recebida via webhook ainda.
              </p>
            ) : (
              <div className="space-y-2">
                {waConversations.map((conv) => (
                  <div
                    key={conv.id}
                    data-testid={`wa-conv-${conv.customerPhone}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">
                        {conv.customerName || conv.customerPhone}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {conv.customerPhone}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          conv.botPaused
                            ? "bg-amber-100 text-amber-900"
                            : "bg-emerald-100 text-emerald-900"
                        }`}
                      >
                        {conv.botPaused ? "Aguardando Humano" : "Bot Ativo"}
                      </span>

                      <button
                        type="button"
                        onClick={async () => {
                          const nextPaused = !conv.botPaused;
                          await fetch("/api/whatsapp/conversations", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              conversationId: conv.id,
                              botPaused: nextPaused,
                            }),
                          });
                          setWaConversations((prev) =>
                            prev.map((c) =>
                              c.id === conv.id
                                ? { ...c, botPaused: nextPaused }
                                : c,
                            ),
                          );
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {conv.botPaused ? (
                          <>
                            <PlayCircle className="h-3.5 w-3.5 text-emerald-600" />
                            Retomar Bot
                          </>
                        ) : (
                          <>
                            <PauseCircle className="h-3.5 w-3.5 text-amber-600" />
                            Pausar Bot
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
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
