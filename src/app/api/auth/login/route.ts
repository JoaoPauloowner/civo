import { NextResponse } from "next/server";
import { applySessionCookie, createUserSession } from "@/lib/auth/session";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import { authenticateUser } from "@/lib/users/repository";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const client = getDatabaseClient();
  if (!client) {
    return NextResponse.json(
      { error: "Banco de dados não configurado nesta instalação." },
      { status: 503 },
    );
  }

  let body: { email?: string; password?: string };
  try {
    body = (await request.json()) as { email?: string; password?: string };
  } catch {
    return NextResponse.json(
      { error: "Corpo da requisição inválido." },
      { status: 400 },
    );
  }

  await runMigrations(client);

  const user = await authenticateUser(
    client,
    String(body.email ?? ""),
    String(body.password ?? ""),
  );

  if (!user) {
    return NextResponse.json(
      { error: "E-mail ou senha inválidos, ou usuário inativo." },
      { status: 401 },
    );
  }

  const session = await createUserSession(client, user.id);
  const response = NextResponse.json({ user }, { status: 200 });
  applySessionCookie(response, session.rawToken, session.expiresAt);
  return response;
}
