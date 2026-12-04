import { NextResponse } from "next/server";
import { applySessionCookie, createUserSession } from "@/lib/auth/session";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import { countUsers, createUser } from "@/lib/users/repository";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const client = getDatabaseClient();
  if (!client) {
    return NextResponse.json(
      { error: "Banco de dados não configurado nesta instalação." },
      { status: 503 },
    );
  }

  let body: { name?: string; email?: string; password?: string };
  try {
    body = (await request.json()) as {
      name?: string;
      email?: string;
      password?: string;
    };
  } catch {
    return NextResponse.json(
      { error: "Corpo da requisição inválido." },
      { status: 400 },
    );
  }

  try {
    await runMigrations(client);
    const total = await countUsers(client);
    if (total > 0) {
      return NextResponse.json(
        {
          error:
            "O administrador inicial já foi configurado. Faça login normalmente.",
        },
        { status: 409 },
      );
    }

    const admin = await createUser(client, {
      name: String(body.name ?? ""),
      email: String(body.email ?? ""),
      password: String(body.password ?? ""),
      role: "admin",
    });

    const session = await createUserSession(client, admin.id);
    const response = NextResponse.json({ user: admin }, { status: 201 });
    applySessionCookie(response, session.rawToken, session.expiresAt);
    return response;
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erro ao configurar administrador inicial.",
      },
      { status: 400 },
    );
  }
}
