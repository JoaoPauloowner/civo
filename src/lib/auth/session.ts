import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { DatabaseClient } from "../db/client";
import { runMigrations } from "../db/migrate";
import { getDatabaseClient } from "../db/pool";
import { generateGlobalId } from "../sync/identifiers";
import { hasPermission, type Permission, type UserRole } from "./rbac";

export const SESSION_COOKIE_NAME = "civo_session";
const SESSION_TTL_HOURS = 24 * 7; // 7 dias

export interface AuthenticatedUser {
  id: string;
  establishmentId: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
}

export interface SessionContext {
  sessionId: string;
  user: AuthenticatedUser;
  expiresAt: string;
}

export function hashSessionToken(rawToken: string): string {
  return createHash("sha256").update(rawToken).digest("hex");
}

export async function createUserSession(
  client: DatabaseClient,
  userId: string,
): Promise<{ rawToken: string; expiresAt: Date }> {
  const sessionId = generateGlobalId();
  const rawToken = randomBytes(32).toString("hex");
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(
    Date.now() + SESSION_TTL_HOURS * 60 * 60 * 1000,
  );

  await client.query(
    `
    INSERT INTO user_sessions (id, user_id, token_hash, expires_at)
    VALUES ($1, $2, $3, $4)
    `,
    [sessionId, userId, tokenHash, expiresAt.toISOString()],
  );

  return { rawToken, expiresAt };
}

export async function getSessionByToken(
  client: DatabaseClient,
  rawToken: string,
): Promise<SessionContext | null> {
  if (!rawToken.trim()) {
    return null;
  }

  const tokenHash = hashSessionToken(rawToken);
  const result = await client.query<{
    session_id: string;
    expires_at: string | Date;
    user_id: string;
    establishment_id: string;
    name: string;
    email: string;
    role: UserRole;
    active: boolean;
  }>(
    `
    SELECT
      s.id AS session_id,
      s.expires_at,
      u.id AS user_id,
      u.establishment_id,
      u.name,
      u.email,
      u.role,
      u.active
    FROM user_sessions s
    INNER JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = $1
      AND s.revoked_at IS NULL
      AND s.expires_at > NOW()
      AND u.active = TRUE
    LIMIT 1
    `,
    [tokenHash],
  );

  const row = result.rows[0];
  if (!row) {
    return null;
  }

  return {
    sessionId: row.session_id,
    expiresAt:
      row.expires_at instanceof Date
        ? row.expires_at.toISOString()
        : String(row.expires_at),
    user: {
      id: row.user_id,
      establishmentId: row.establishment_id,
      name: row.name,
      email: row.email,
      role: row.role,
      active: row.active,
    },
  };
}

export async function revokeSessionByToken(
  client: DatabaseClient,
  rawToken: string,
): Promise<void> {
  if (!rawToken.trim()) {
    return;
  }

  const tokenHash = hashSessionToken(rawToken);
  await client.query(
    `
    UPDATE user_sessions
    SET revoked_at = NOW()
    WHERE token_hash = $1 AND revoked_at IS NULL
    `,
    [tokenHash],
  );
}

export async function getCurrentSessionFromCookies(
  client: DatabaseClient,
): Promise<SessionContext | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) {
    return null;
  }
  return getSessionByToken(client, rawToken);
}

export function applySessionCookie(
  response: NextResponse,
  rawToken: string,
  expiresAt: Date,
): void {
  response.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
    secure: process.env.NODE_ENV === "production",
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function requireApiPermission(permission?: Permission): Promise<
  | { ok: true; client: DatabaseClient; session: SessionContext }
  | { ok: false; response: NextResponse }
> {
  const client = getDatabaseClient();
  if (!client) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Banco de dados não configurado nesta instalação." },
        { status: 503 },
      ),
    };
  }

  await runMigrations(client);
  const session = await getCurrentSessionFromCookies(client);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Autenticação obrigatória." },
        { status: 401 },
      ),
    };
  }

  if (permission && !hasPermission(session.user.role, permission)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Você não possui permissão para esta operação." },
        { status: 403 },
      ),
    };
  }

  return { ok: true, client, session };
}
