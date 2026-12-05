import type { InstallationConfig } from "@/lib/config/installation";
import type { DatabaseClient } from "@/lib/db/client";
import { getEstablishmentProfile } from "@/lib/establishment/repository";
import { computeOpenStatus } from "@/lib/establishment/storefront";
import { getFullMenuCatalog } from "@/lib/menu/repository";
import type { OrderQuoteItemInput } from "@/lib/pricing/engine";

export interface AssistantMessageInput {
  message: string;
}

export interface AssistantResponse {
  mode: "openai" | "local_fallback";
  reply: string;
  shouldTransferToHuman: boolean;
  suggestedItems: {
    label: string;
    quantity: number;
    unitPriceCents: number;
    quoteInput: OrderQuoteItemInput;
  }[];
}

function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export async function processAssistantMessage(
  client: DatabaseClient,
  config: InstallationConfig,
  input: AssistantMessageInput,
): Promise<AssistantResponse> {
  const text = input.message.trim();
  if (!text) {
    throw new Error("Digite uma mensagem para o simulador.");
  }

  const [establishment, catalog] = await Promise.all([
    getEstablishmentProfile(client, config),
    getFullMenuCatalog(client, config),
  ]);

  const openStatus = computeOpenStatus({
    ...establishment,
    timezone: config.timezone,
  });

  const activeProducts = catalog.products.filter((p) => p.active);
  const lower = text.toLowerCase();

  // Transferência explícita para humano
  if (
    lower.includes("humano") ||
    lower.includes("atendente") ||
    lower.includes("pessoa") ||
    lower.includes("reclama")
  ) {
    return {
      mode: process.env.OPENAI_API_KEY ? "openai" : "local_fallback",
      reply:
        "Entendido! Estou transferindo seu atendimento para um atendente humano da equipe. Aguarde um instante.",
      shouldTransferToHuman: true,
      suggestedItems: [],
    };
  }

  // Se houver OPENAI_API_KEY, usa a API oficial da OpenAI
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (apiKey) {
    try {
      const menuSummary = activeProducts
        .slice(0, 25)
        .map((p) => `- ${p.name} (${formatBRL(p.basePriceCents)}) [id:${p.id}]`)
        .join("\n");

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.3,
          messages: [
            {
              role: "system",
              content: `Você é o atendente virtual do estabelecimento "${establishment.tradeName}". Status atual: ${openStatus.reason}. Cardápio ativo:\n${menuSummary}\nResponda de forma curta, simpática e em português do Brasil.`,
            },
            { role: "user", content: text },
          ],
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const aiReply = data.choices?.[0]?.message?.content?.trim();
        if (aiReply) {
          return {
            mode: "openai",
            reply: aiReply,
            shouldTransferToHuman: false,
            suggestedItems: [],
          };
        }
      }
    } catch {
      // Fallback silencioso para motor local se a chamada externa falhar
    }
  }

  // Motor local determinístico (custo R$ 0,00)
  if (
    lower.includes("horário") ||
    lower.includes("horario") ||
    lower.includes("aberto") ||
    lower.includes("funciona")
  ) {
    return {
      mode: "local_fallback",
      reply: `Olá! ${establishment.tradeName}: ${openStatus.reason}. ${
        establishment.deliveryEnabled
          ? `Fazemos entregas (taxa padrão ${formatBRL(establishment.defaultDeliveryFeeCents)}).`
          : ""
      }`,
      shouldTransferToHuman: false,
      suggestedItems: [],
    };
  }

  if (
    lower.includes("cardápio") ||
    lower.includes("cardapio") ||
    lower.includes("menu") ||
    lower.includes("tem o que")
  ) {
    const sample = activeProducts
      .slice(0, 6)
      .map((p) => `${p.name} (${formatBRL(p.basePriceCents)})`)
      .join(", ");
    return {
      mode: "local_fallback",
      reply: sample
        ? `Temos várias opções disponíveis hoje, como: ${sample}. Qual item você gostaria de pedir?`
        : "Nosso cardápio está sendo atualizado no momento.",
      shouldTransferToHuman: false,
      suggestedItems: [],
    };
  }

  // Tenta identificar produtos mencionados na mensagem
  const matched = activeProducts.filter(
    (p) =>
      p.productType !== "pizza_flavor" &&
      lower.includes(p.name.toLowerCase()),
  );

  if (matched.length > 0) {
    const suggestedItems = matched.map((p) => ({
      label: p.name,
      quantity: 1,
      unitPriceCents: p.basePriceCents,
      quoteInput: (p.productType === "burger"
        ? { kind: "burger", productId: p.id, quantity: 1 }
        : { kind: "standard", productId: p.id, quantity: 1 }) as OrderQuoteItemInput,
    }));

    const itemsText = suggestedItems
      .map((i) => `${i.quantity}x ${i.label} (${formatBRL(i.unitPriceCents)})`)
      .join(" + ");

    return {
      mode: "local_fallback",
      reply: `Perfeito! Montei o rascunho do seu pedido: ${itemsText}. Clique em "Confirmar Pedido no Sistema" abaixo para enviar para a cozinha.`,
      shouldTransferToHuman: false,
      suggestedItems,
    };
  }

  return {
    mode: "local_fallback",
    reply: `Olá! Bem-vindo(a) à ${establishment.tradeName}. Você pode perguntar sobre nosso horário, pedir o cardápio ou dizer o nome do lanche/bebida que deseja pedir.`,
    shouldTransferToHuman: false,
    suggestedItems: [],
  };
}
