import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import {
  listWhatsappConversations,
  setConversationBotPaused,
} from "@/lib/whatsapp/evolution";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiPermission("orders.read");
  if (!auth.ok) {
    return auth.response;
  }

  const conversations = await listWhatsappConversations(
    auth.client,
    auth.session.user.establishmentId,
  );
  return NextResponse.json({ conversations }, { status: 200 });
}

export async function PATCH(request: Request) {
  const auth = await requireApiPermission("orders.write");
  if (!auth.ok) {
    return auth.response;
  }

  let body: { conversationId?: string; botPaused?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  if (!body.conversationId) {
    return NextResponse.json(
      { error: "conversationId é obrigatório." },
      { status: 400 },
    );
  }

  await setConversationBotPaused(
    auth.client,
    auth.session.user.establishmentId,
    body.conversationId,
    Boolean(body.botPaused),
  );

  return NextResponse.json({ ok: true }, { status: 200 });
}
