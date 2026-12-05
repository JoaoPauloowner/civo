import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { getInstallationConfig } from "@/lib/config/installation";
import {
  getFullMenuCatalog,
  updatePizzaPricingPolicy,
} from "@/lib/menu/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiPermission("menu.read");
  if (!auth.ok) {
    return auth.response;
  }

  const config = getInstallationConfig();
  const catalog = await getFullMenuCatalog(auth.client, config);
  return NextResponse.json({ catalog }, { status: 200 });
}

export async function PUT(request: Request) {
  const auth = await requireApiPermission("menu.write");
  if (!auth.ok) {
    return auth.response;
  }

  let body: { pizzaPricingPolicy?: string };
  try {
    body = (await request.json()) as { pizzaPricingPolicy?: string };
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    const config = getInstallationConfig();
    const policy = await updatePizzaPricingPolicy(
      auth.client,
      config,
      String(body.pizzaPricingPolicy ?? ""),
    );
    return NextResponse.json({ pizzaPricingPolicy: policy }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao atualizar regra." },
      { status: 400 },
    );
  }
}
