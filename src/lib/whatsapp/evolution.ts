import type { InstallationConfig } from "@/lib/config/installation";
import type { DatabaseClient } from "@/lib/db/client";
import { generateGlobalId } from "@/lib/sync/identifiers";

export type WhatsappInstanceStatus = "disconnected" | "connecting" | "connected";

export interface WhatsappInstance {
  id: string;
  establishmentId: string;
  instanceName: string;
  apiUrl: string;
  apiKey: string;
  status: WhatsappInstanceStatus;
  connectedPhone: string;
  updatedAt: string;
}

export interface WhatsappConversation {
  id: string;
  establishmentId: string;
  customerPhone: string;
  customerName: string;
  botPaused: boolean;
  lastMessageAt: string;
}

export interface WhatsappMessage {
  id: string;
  conversationId: string;
  direction: "inbound" | "outbound";
  senderType: "customer" | "bot" | "human";
  body: string;
  externalMessageId: string | null;
  createdAt: string;
}

interface InstanceRow {
  [column: string]: unknown;
  id: string;
  establishment_id: string;
  instance_name: string;
  api_url: string;
  api_key: string;
  status: WhatsappInstanceStatus;
  connected_phone: string;
  updated_at: string | Date;
}

function mapInstanceRow(row: InstanceRow): WhatsappInstance {
  return {
    id: row.id,
    establishmentId: row.establishment_id,
    instanceName: row.instance_name,
    apiUrl: row.api_url,
    apiKey: row.api_key,
    status: row.status,
    connectedPhone: row.connected_phone,
    updatedAt:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at),
  };
}

export async function getWhatsappInstance(
  client: DatabaseClient,
  establishmentId: string,
): Promise<WhatsappInstance | null> {
  const res = await client.query<InstanceRow>(
    `
    SELECT id, establishment_id, instance_name, api_url, api_key, status, connected_phone, updated_at
    FROM whatsapp_instances
    WHERE establishment_id = $1
    LIMIT 1
    `,
    [establishmentId],
  );
  return res.rows[0] ? mapInstanceRow(res.rows[0]) : null;
}

export async function getWhatsappInstanceByName(
  client: DatabaseClient,
  instanceName: string,
): Promise<WhatsappInstance | null> {
  const res = await client.query<InstanceRow>(
    `
    SELECT id, establishment_id, instance_name, api_url, api_key, status, connected_phone, updated_at
    FROM whatsapp_instances
    WHERE LOWER(instance_name) = LOWER($1)
    LIMIT 1
    `,
    [instanceName.trim()],
  );
  return res.rows[0] ? mapInstanceRow(res.rows[0]) : null;
}

export async function upsertWhatsappInstance(
  client: DatabaseClient,
  config: InstallationConfig,
  input: {
    instanceName: string;
    apiUrl?: string;
    apiKey?: string;
    status?: WhatsappInstanceStatus;
    connectedPhone?: string;
  },
): Promise<WhatsappInstance> {
  const instanceName = input.instanceName.trim();
  if (instanceName.length < 2) {
    throw new Error("Nome da instância Evolution API deve ter ao menos 2 caracteres.");
  }

  const id = generateGlobalId();
  const res = await client.query<InstanceRow>(
    `
    INSERT INTO whatsapp_instances (
      id, establishment_id, instance_name, api_url, api_key, status, connected_phone, updated_at
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, NOW()
    )
    ON CONFLICT (establishment_id) DO UPDATE SET
      instance_name = EXCLUDED.instance_name,
      api_url = EXCLUDED.api_url,
      api_key = EXCLUDED.api_key,
      status = EXCLUDED.status,
      connected_phone = EXCLUDED.connected_phone,
      updated_at = NOW()
    RETURNING id, establishment_id, instance_name, api_url, api_key, status, connected_phone, updated_at
    `,
    [
      id,
      config.installationId,
      instanceName,
      (input.apiUrl ?? "").trim(),
      (input.apiKey ?? "").trim(),
      input.status ?? "disconnected",
      (input.connectedPhone ?? "").trim(),
    ],
  );

  return mapInstanceRow(res.rows[0]);
}

export async function recordWhatsappMessage(
  client: DatabaseClient,
  input: {
    establishmentId: string;
    customerPhone: string;
    customerName?: string;
    direction: "inbound" | "outbound";
    senderType: "customer" | "bot" | "human";
    body: string;
    externalMessageId?: string | null;
    botPaused?: boolean;
  },
): Promise<{ conversation: WhatsappConversation; message: WhatsappMessage }> {
  const phone = input.customerPhone.replace(/\D/g, "") || input.customerPhone.trim();
  const convId = generateGlobalId();

  const convRes = await client.query<{
    id: string;
    establishment_id: string;
    customer_phone: string;
    customer_name: string;
    bot_paused: boolean;
    last_message_at: string | Date;
  }>(
    `
    INSERT INTO whatsapp_conversations (
      id, establishment_id, customer_phone, customer_name, bot_paused, last_message_at
    ) VALUES (
      $1, $2, $3, $4, $5, NOW()
    )
    ON CONFLICT (establishment_id, customer_phone) DO UPDATE SET
      customer_name = CASE
        WHEN EXCLUDED.customer_name <> '' THEN EXCLUDED.customer_name
        ELSE whatsapp_conversations.customer_name
      END,
      bot_paused = COALESCE($6, whatsapp_conversations.bot_paused),
      last_message_at = NOW()
    RETURNING id, establishment_id, customer_phone, customer_name, bot_paused, last_message_at
    `,
    [
      convId,
      input.establishmentId,
      phone,
      (input.customerName ?? "").trim(),
      input.botPaused ?? false,
      input.botPaused ?? null,
    ],
  );

  const convRow = convRes.rows[0];
  const msgId = generateGlobalId();

  const msgRes = await client.query<{
    id: string;
    conversation_id: string;
    direction: "inbound" | "outbound";
    sender_type: "customer" | "bot" | "human";
    body: string;
    external_message_id: string | null;
    created_at: string | Date;
  }>(
    `
    INSERT INTO whatsapp_messages (
      id, conversation_id, establishment_id, direction, sender_type, body, external_message_id
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7
    )
    RETURNING id, conversation_id, direction, sender_type, body, external_message_id, created_at
    `,
    [
      msgId,
      convRow.id,
      input.establishmentId,
      input.direction,
      input.senderType,
      input.body,
      input.externalMessageId ?? null,
    ],
  );

  const msgRow = msgRes.rows[0];
  return {
    conversation: {
      id: convRow.id,
      establishmentId: convRow.establishment_id,
      customerPhone: convRow.customer_phone,
      customerName: convRow.customer_name,
      botPaused: convRow.bot_paused,
      lastMessageAt:
        convRow.last_message_at instanceof Date
          ? convRow.last_message_at.toISOString()
          : String(convRow.last_message_at),
    },
    message: {
      id: msgRow.id,
      conversationId: msgRow.conversation_id,
      direction: msgRow.direction,
      senderType: msgRow.sender_type,
      body: msgRow.body,
      externalMessageId: msgRow.external_message_id,
      createdAt:
        msgRow.created_at instanceof Date
          ? msgRow.created_at.toISOString()
          : String(msgRow.created_at),
    },
  };
}

export async function listWhatsappConversations(
  client: DatabaseClient,
  establishmentId: string,
): Promise<WhatsappConversation[]> {
  const res = await client.query<{
    id: string;
    establishment_id: string;
    customer_phone: string;
    customer_name: string;
    bot_paused: boolean;
    last_message_at: string | Date;
  }>(
    `
    SELECT id, establishment_id, customer_phone, customer_name, bot_paused, last_message_at
    FROM whatsapp_conversations
    WHERE establishment_id = $1
    ORDER BY last_message_at DESC
    LIMIT 50
    `,
    [establishmentId],
  );

  return res.rows.map((row) => ({
    id: row.id,
    establishmentId: row.establishment_id,
    customerPhone: row.customer_phone,
    customerName: row.customer_name,
    botPaused: row.bot_paused,
    lastMessageAt:
      row.last_message_at instanceof Date
        ? row.last_message_at.toISOString()
        : String(row.last_message_at),
  }));
}

export async function setConversationBotPaused(
  client: DatabaseClient,
  establishmentId: string,
  conversationId: string,
  botPaused: boolean,
): Promise<void> {
  await client.query(
    `
    UPDATE whatsapp_conversations
    SET bot_paused = $1
    WHERE id = $2 AND establishment_id = $3
    `,
    [botPaused, conversationId, establishmentId],
  );
}

export async function sendEvolutionTextMessage(input: {
  apiUrl: string;
  apiKey: string;
  instanceName: string;
  phone: string;
  text: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const baseUrl = (input.apiUrl || process.env.EVOLUTION_API_URL || "")
    .trim()
    .replace(/\/$/, "");
  const apiKey = (input.apiKey || process.env.EVOLUTION_API_KEY || "").trim();

  if (!baseUrl || !apiKey) {
    return { sent: false, reason: "not_configured" };
  }

  try {
    const res = await fetch(
      `${baseUrl}/message/sendText/${encodeURIComponent(input.instanceName)}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: apiKey,
        },
        body: JSON.stringify({
          number: input.phone,
          text: input.text,
        }),
      },
    );
    return res.ok ? { sent: true } : { sent: false, reason: `http_${res.status}` };
  } catch {
    return { sent: false, reason: "network_error" };
  }
}

export async function connectEvolutionInstance(input: {
  apiUrl: string;
  apiKey: string;
  instanceName: string;
  webhookUrl: string;
}): Promise<{
  ok: boolean;
  status: WhatsappInstanceStatus;
  qrcodeBase64?: string | null;
  pairingCode?: string | null;
  error?: string;
}> {
  const baseUrl = (input.apiUrl || process.env.EVOLUTION_API_URL || "")
    .trim()
    .replace(/\/$/, "");
  const apiKey = (input.apiKey || process.env.EVOLUTION_API_KEY || "").trim();

  if (!baseUrl || !apiKey) {
    return {
      ok: false,
      status: "disconnected",
      error:
        "Evolution API não configurada no servidor (EVOLUTION_API_URL / EVOLUTION_API_KEY).",
    };
  }

  try {
    // Tenta criar a instância já com QR Code e webhook apontado para o CIVO
    const createRes = await fetch(`${baseUrl}/instance/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: apiKey,
      },
      body: JSON.stringify({
        instanceName: input.instanceName,
        qrcode: true,
        integration: "WHATSAPP-BAILEYS",
        webhook: {
          url: input.webhookUrl,
          byEvents: false,
          base64: false,
          events: ["MESSAGES_UPSERT"],
        },
      }),
    });

    if (createRes.ok) {
      const data = (await createRes.json()) as {
        qrcode?: { base64?: string; pairingCode?: string };
        base64?: string;
      };
      const qr = data.qrcode?.base64 ?? data.base64 ?? null;
      return {
        ok: true,
        status: qr ? "connecting" : "connected",
        qrcodeBase64: qr,
        pairingCode: data.qrcode?.pairingCode ?? null,
      };
    }

    // Se a instância já existe, solicita novo QR Code via /instance/connect
    const connectRes = await fetch(
      `${baseUrl}/instance/connect/${encodeURIComponent(input.instanceName)}`,
      {
        method: "GET",
        headers: { apikey: apiKey },
      },
    );

    if (!connectRes.ok) {
      return {
        ok: false,
        status: "disconnected",
        error: `Evolution API retornou HTTP ${connectRes.status}.`,
      };
    }

    const connectData = (await connectRes.json()) as {
      base64?: string;
      pairingCode?: string;
      instance?: { state?: string };
    };
    const isConnected = connectData.instance?.state === "open";
    return {
      ok: true,
      status: isConnected ? "connected" : "connecting",
      qrcodeBase64: connectData.base64 ?? null,
      pairingCode: connectData.pairingCode ?? null,
    };
  } catch {
    return {
      ok: false,
      status: "disconnected",
      error: "Erro de conexão com a Evolution API.",
    };
  }
}
