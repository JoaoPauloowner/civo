import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  clearSessionCookie,
  revokeSessionByToken,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { getDatabaseClient } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export async function POST() {
  const client = getDatabaseClient();
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (client && rawToken) {
    await revokeSessionByToken(client, rawToken);
  }

  const response = NextResponse.json({ ok: true }, { status: 200 });
  clearSessionCookie(response);
  return response;
}
