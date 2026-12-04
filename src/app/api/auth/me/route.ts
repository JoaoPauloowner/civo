import { NextResponse } from "next/server";
import { ROLE_PERMISSIONS } from "@/lib/auth/rbac";
import { getCurrentSessionFromCookies } from "@/lib/auth/session";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export async function GET() {
  const client = getDatabaseClient();
  if (!client) {
    return NextResponse.json(
      { error: "Banco de dados não configurado." },
      { status: 503 },
    );
  }

  await runMigrations(client);
  const session = await getCurrentSessionFromCookies(client);
  if (!session) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  return NextResponse.json(
    {
      user: session.user,
      permissions: ROLE_PERMISSIONS[session.user.role],
      expiresAt: session.expiresAt,
    },
    { status: 200 },
  );
}
