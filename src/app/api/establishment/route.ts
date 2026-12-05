import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { getTenantConfig } from "@/lib/config/installation";
import {
  getEstablishmentProfile,
  upsertEstablishmentProfile,
} from "@/lib/establishment/repository";
import { validateEstablishmentInput } from "@/lib/establishment/schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiPermission("establishment.read");
  if (!auth.ok) {
    return auth.response;
  }

  try {
    const config = getTenantConfig(auth.session.user.establishmentId);
    const profile = await getEstablishmentProfile(auth.client, config);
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
  const auth = await requireApiPermission("establishment.write");
  if (!auth.ok) {
    return auth.response;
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
    const config = getTenantConfig(auth.session.user.establishmentId);
    const profile = await upsertEstablishmentProfile(
      auth.client,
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
