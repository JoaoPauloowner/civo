import { NextResponse } from "next/server";
import { processAssistantMessage } from "@/lib/ai/assistant";
import { getTenantConfig } from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import {
  getWhatsappInstanceByName,
  recordWhatsappMessage,
  sendEvolutionTextMessage,
  setConversationBotPaused,
} from "@/lib/whatsapp/evolution";

export const dynamic = "force-dynamic";

interface EvolutionWebhookPayload {
  event?: string;
  instance?: string;
  data?: {
    key?: {
      remoteJid?: string;
      fromMe?: boolean;
      id?: string;
    };
    pushName?: string;
    message?: {
      conversation?: string;
      extendedTextMessage?: { text?: string };
    };
  };
}

export async function POST(request: Request) {
  const client = getDatabaseClient();
  if (!client) {
    return NextResponse.json(
      { error: "Banco de dados não configurado." },
      { status: 503 },
    );
  }

  let body: EvolutionWebhookPayload;
  try {
    body = (await request.json()) as EvolutionWebhookPayload;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const eventName = (body.event ?? "messages.upsert").toLowerCase();
  if (eventName !== "messages.upsert" && eventName !== "messages_upsert") {
    return NextResponse.json({ ignored: true, reason: "event" }, { status: 200 });
  }

  if (body.data?.key?.fromMe) {
    return NextResponse.json({ ignored: true, reason: "from_me" }, { status: 200 });
  }

  const instanceName = body.instance?.trim();
  const remoteJid = body.data?.key?.remoteJid ?? "";
  const text =
    body.data?.message?.conversation ??
    body.data?.message?.extendedTextMessage?.text ??
    "";

  if (!instanceName || !remoteJid || !text.trim()) {
    return NextResponse.json(
      { ignored: true, reason: "missing_fields" },
      { status: 200 },
    );
  }

  await runMigrations(client);
  const instance = await getWhatsappInstanceByName(client, instanceName);
  if (!instance) {
    return NextResponse.json(
      { error: "Instância não encontrada." },
      { status: 404 },
    );
  }

  const customerPhone = remoteJid.split("@")[0];
  const inbound = await recordWhatsappMessage(client, {
    establishmentId: instance.establishmentId,
    customerPhone,
    customerName: body.data?.pushName ?? "",
    direction: "inbound",
    senderType: "customer",
    body: text.trim(),
    externalMessageId: body.data?.key?.id ?? null,
  });

  if (inbound.conversation.botPaused) {
    return NextResponse.json(
      { processed: true, botPaused: true, reply: null },
      { status: 200 },
    );
  }

  const tenantConfig = getTenantConfig(instance.establishmentId);
  const aiResult = await processAssistantMessage(client, tenantConfig, {
    message: text.trim(),
  });

  if (aiResult.shouldTransferToHuman) {
    await setConversationBotPaused(
      client,
      instance.establishmentId,
      inbound.conversation.id,
      true,
    );
  }

  await recordWhatsappMessage(client, {
    establishmentId: instance.establishmentId,
    customerPhone,
    direction: "outbound",
    senderType: "bot",
    body: aiResult.reply,
    botPaused: aiResult.shouldTransferToHuman ? true : undefined,
  });

  const delivery = await sendEvolutionTextMessage({
    apiUrl: instance.apiUrl,
    apiKey: instance.apiKey,
    instanceName: instance.instanceName,
    phone: customerPhone,
    text: aiResult.reply,
  });

  return NextResponse.json(
    {
      processed: true,
      botPaused: aiResult.shouldTransferToHuman,
      reply: aiResult.reply,
      evolutionDelivery: delivery,
    },
    { status: 200 },
  );
}
