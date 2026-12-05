import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { createUser, listUsers } from "@/lib/users/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiPermission("users.read");
  if (!auth.ok) {
    return auth.response;
  }

  const users = await listUsers(auth.client, auth.session.user.establishmentId);
  return NextResponse.json({ users }, { status: 200 });
}

export async function POST(request: Request) {
  const auth = await requireApiPermission("users.write");
  if (!auth.ok) {
    return auth.response;
  }

  let body: {
    name?: string;
    email?: string;
    password?: string;
    role?: string;
  };
  try {
    body = (await request.json()) as {
      name?: string;
      email?: string;
      password?: string;
      role?: string;
    };
  } catch {
    return NextResponse.json(
      { error: "Corpo da requisição inválido." },
      { status: 400 },
    );
  }

  try {
    const user = await createUser(auth.client, {
      establishmentId: auth.session.user.establishmentId,
      name: String(body.name ?? ""),
      email: String(body.email ?? ""),
      password: String(body.password ?? ""),
      role: String(body.role ?? ""),
    });
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Erro ao criar usuário.",
      },
      { status: 400 },
    );
  }
}
