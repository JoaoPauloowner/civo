import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { getTenantConfig } from "@/lib/config/installation";
import { createAddon } from "@/lib/menu/repository";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireApiPermission("menu.write");
  if (!auth.ok) {
    return auth.response;
  }

  let body: { name?: string; addonType?: string; priceCents?: number };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    const config = getTenantConfig(auth.session.user.establishmentId);
    const addon = await createAddon(auth.client, config, {
      name: String(body.name ?? ""),
      addonType: String(body.addonType ?? "addon"),
      priceCents: Number(body.priceCents ?? 0),
    });
    return NextResponse.json({ addon }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao criar adicional." },
      { status: 400 },
    );
  }
}
