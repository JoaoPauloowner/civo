import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { getTenantConfig } from "@/lib/config/installation";
import {
  connectEvolutionInstance,
  getWhatsappInstance,
  upsertWhatsappInstance,
} from "@/lib/whatsapp/evolution";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireApiPermission("establishment.write");
  if (!auth.ok) {
    return auth.response;
  }

  const config = getTenantConfig(auth.session.user.establishmentId);
  let instance = await getWhatsappInstance(
    auth.client,
    auth.session.user.establishmentId,
  );

  if (!instance) {
    const defaultName = `civo-${auth.session.user.establishmentId
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")}`;
    instance = await upsertWhatsappInstance(auth.client, config, {
      instanceName: defaultName,
      status: "connecting",
    });
  }

  const origin = new URL(request.url).origin;
  const webhookUrl = `${origin}/api/whatsapp/evolution/webhook`;

  const result = await connectEvolutionInstance({
    apiUrl: instance.apiUrl,
    apiKey: instance.apiKey,
    instanceName: instance.instanceName,
    webhookUrl,
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error ?? "Não foi possível gerar o QR Code." },
      { status: 400 },
    );
  }

  await upsertWhatsappInstance(auth.client, config, {
    instanceName: instance.instanceName,
    apiUrl: instance.apiUrl,
    apiKey: instance.apiKey,
    status: result.status,
    connectedPhone: instance.connectedPhone,
  });

  return NextResponse.json(
    {
      instanceName: instance.instanceName,
      status: result.status,
      qrcodeBase64: result.qrcodeBase64 ?? null,
      pairingCode: result.pairingCode ?? null,
    },
    { status: 200 },
  );
}
