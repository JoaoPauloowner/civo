import { NextResponse } from "next/server";
import { processAssistantMessage } from "@/lib/ai/assistant";
import { requireApiPermission } from "@/lib/auth/session";
import { getTenantConfig } from "@/lib/config/installation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireApiPermission("orders.read");
  if (!auth.ok) {
    return auth.response;
  }

  let body: { message?: string };
  try {
    body = (await request.json()) as { message?: string };
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    const config = getTenantConfig(auth.session.user.establishmentId);
    const result = await processAssistantMessage(auth.client, config, {
      message: String(body.message ?? ""),
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erro ao processar mensagem no simulador.",
      },
      { status: 400 },
    );
  }
}
