-- CIVO — Migração 007: Integração WhatsApp (Evolution API) e Histórico de Conversas

CREATE TABLE IF NOT EXISTS whatsapp_instances (
  id UUID PRIMARY KEY,
  establishment_id TEXT NOT NULL UNIQUE,
  instance_name TEXT NOT NULL UNIQUE,
  api_url TEXT NOT NULL DEFAULT '',
  api_key TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'disconnected' CHECK (
    status IN ('disconnected', 'connecting', 'connected')
  ),
  connected_phone TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS whatsapp_conversations (
  id UUID PRIMARY KEY,
  establishment_id TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_name TEXT NOT NULL DEFAULT '',
  bot_paused BOOLEAN NOT NULL DEFAULT FALSE,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (establishment_id, customer_phone)
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_conv_establishment
  ON whatsapp_conversations (establishment_id, last_message_at DESC);

CREATE TABLE IF NOT EXISTS whatsapp_messages (
  id UUID PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES whatsapp_conversations(id) ON DELETE CASCADE,
  establishment_id TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  sender_type TEXT NOT NULL CHECK (sender_type IN ('customer', 'bot', 'human')),
  body TEXT NOT NULL,
  external_message_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_msg_conv
  ON whatsapp_messages (conversation_id, created_at ASC);
