import { NextResponse } from "next/server";
import { getInstallationConfig } from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import {
  getEstablishmentProfile,
  upsertEstablishmentProfile,
} from "@/lib/establishment/repository";
import { validateEstablishmentInput } from "@/lib/establishment/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const client = getDatabaseClient();
  if (!client) {
    return NextResponse.json(
      { error: "Banco de dados não configurado nesta instalação." },
      { status: 503 },
    );
  }

  try {
    await runMigrations(client);
    const config = getInstallationConfig();
    const profile = await getEstablishmentProfile(client, config);
    return NextResponse.json({ profile }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erro ao consultar cadastro do estabelecimento.",
      },
      { status: 500 },
    );
  }
}

export async function PUT(request: Request) {
  const client = getDatabaseClient();
  if (!client) {
    return NextResponse.json(
      { error: "Banco de dados não configurado nesta instalação." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corpo da requisição JSON inválido." },
      { status: 400 },
    );
  }

  const validation = validateEstablishmentInput(body);
  if (!validation.ok || !validation.data) {
    return NextResponse.json(
      {
        error: "Dados do estabelecimento inválidos.",
        errors: validation.errors,
      },
      { status: 400 },
    );
  }

  try {
    await runMigrations(client);
    const config = getInstallationConfig();
    const profile = await upsertEstablishmentProfile(
      client,
      config,
      validation.data,
    );
    return NextResponse.json({ profile }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Erro ao salvar cadastro do estabelecimento.",
      },
      { status: 500 },
    );
  }
}
