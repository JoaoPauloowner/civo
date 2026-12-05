import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { getTenantConfig } from "@/lib/config/installation";
import { createPizzaSize } from "@/lib/menu/repository";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireApiPermission("menu.write");
  if (!auth.ok) {
    return auth.response;
  }

  let body: {
    name?: string;
    maxFlavors?: number;
    basePriceCents?: number;
    sortOrder?: number;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    const config = getTenantConfig(auth.session.user.establishmentId);
    const size = await createPizzaSize(auth.client, config, {
      name: String(body.name ?? ""),
      maxFlavors: Number(body.maxFlavors ?? 2),
      basePriceCents: Number(body.basePriceCents ?? 0),
      sortOrder: body.sortOrder,
    });
    return NextResponse.json({ size }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao criar tamanho." },
      { status: 400 },
    );
  }
}
