import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { getTenantConfig } from "@/lib/config/installation";
import { createCategory } from "@/lib/menu/repository";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await requireApiPermission("menu.write");
  if (!auth.ok) {
    return auth.response;
  }

  let body: {
    name?: string;
    description?: string;
    categoryType?: string;
    sortOrder?: number;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    const config = getTenantConfig(auth.session.user.establishmentId);
    const category = await createCategory(auth.client, config, {
      name: String(body.name ?? ""),
      description: body.description,
      categoryType: String(body.categoryType ?? "standard"),
      sortOrder: body.sortOrder,
    });
    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao criar categoria." },
      { status: 400 },
    );
  }
}
