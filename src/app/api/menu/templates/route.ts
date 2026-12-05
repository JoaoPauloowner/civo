import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { getTenantConfig } from "@/lib/config/installation";
import {
  batchInsertMenu,
  type BatchInsertMenuInput,
} from "@/lib/menu/repository";
import { MENU_TEMPLATES } from "@/lib/menu/templates";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiPermission("menu.read");
  if (!auth.ok) {
    return auth.response;
  }

  return NextResponse.json({ templates: MENU_TEMPLATES }, { status: 200 });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("menu.write");
  if (!auth.ok) {
    return auth.response;
  }

  let body: BatchInsertMenuInput;
  try {
    body = (await request.json()) as BatchInsertMenuInput;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  try {
    const config = getTenantConfig(auth.session.user.establishmentId);
    const result = await batchInsertMenu(auth.client, config, body);
    return NextResponse.json({ imported: result }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erro ao importar modelo de cardápio.",
      },
      { status: 400 },
    );
  }
}
