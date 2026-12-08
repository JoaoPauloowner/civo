import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { getTenantConfig } from "@/lib/config/installation";
import {
  getWhatsappInstance,
  upsertWhatsappInstance,
  type WhatsappInstanceStatus,
} from "@/lib/whatsapp/evolution";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiPermission("establishment.read");
  if (!auth.ok) {
    return auth.response;
  }

  const instance = await getWhatsappInstance(
    auth.client,
    auth.session.user.establishmentId,
  );
  return NextResponse.json({ instance }, { status: 200 });
}

export async function PUT(request: Request) {
  const auth = await requireApiPermission("establishment.write");
  if (!auth.ok) {
    return auth.response;
  }

  let body: {
    instanceName?: string;
    apiUrl?: string;
    apiKey?: string;
    status?: WhatsappInstanceStatus;
    connectedPhone?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    const config = getTenantConfig(auth.session.user.establishmentId);
    const instance = await upsertWhatsappInstance(auth.client, config, {
      instanceName: String(body.instanceName ?? ""),
      apiUrl: body.apiUrl,
      apiKey: body.apiKey,
      status: body.status,
      connectedPhone: body.connectedPhone,
    });
    return NextResponse.json({ instance }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erro ao salvar instância Evolution API.",
      },
      { status: 400 },
    );
  }
}
