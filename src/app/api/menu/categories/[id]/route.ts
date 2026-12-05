import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { getTenantConfig } from "@/lib/config/installation";
import { toggleCategoryActive } from "@/lib/menu/repository";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiPermission("menu.write");
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  let body: { active?: boolean };
  try {
    body = (await request.json()) as { active?: boolean };
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    const config = getTenantConfig(auth.session.user.establishmentId);
    const category = await toggleCategoryActive(
      auth.client,
      config,
      id,
      Boolean(body.active),
    );
    return NextResponse.json({ category }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao atualizar." },
      { status: 400 },
    );
  }
}
