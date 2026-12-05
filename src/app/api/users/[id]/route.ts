import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/auth/session";
import { updateUser } from "@/lib/users/repository";

export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiPermission("users.write");
  if (!auth.ok) {
    return auth.response;
  }

  const { id } = await context.params;
  let body: { role?: string; active?: boolean };
  try {
    body = (await request.json()) as { role?: string; active?: boolean };
  } catch {
    return NextResponse.json(
      { error: "Corpo da requisição inválido." },
      { status: 400 },
    );
  }

  try {
    const user = await updateUser(auth.client, {
      targetUserId: id,
      actorUserId: auth.session.user.id,
      establishmentId: auth.session.user.establishmentId,
      role: body.role,
      active: body.active,
    });
    return NextResponse.json({ user }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Erro ao atualizar usuário.",
      },
      { status: 400 },
    );
  }
}
