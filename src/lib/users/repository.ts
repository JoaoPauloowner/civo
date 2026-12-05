import type { DatabaseClient } from "../db/client";
import { hashPassword, verifyPassword } from "../auth/password";
import { isValidRole, type UserRole } from "../auth/rbac";
import { generateGlobalId } from "../sync/identifiers";

export interface PublicUser {
  id: string;
  establishmentId: string;
  name: string;
  email: string;
  role: UserRole;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

interface UserRow {
  [column: string]: unknown;
  id: string;
  establishment_id: string;
  name: string;
  email: string;
  password_hash?: string;
  role: UserRole;
  active: boolean;
  created_at: string | Date;
  updated_at: string | Date;
}

function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    establishmentId: row.establishment_id,
    name: row.name,
    email: row.email,
    role: row.role,
    active: row.active,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
    updatedAt:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at),
  };
}

export async function countUsers(
  client: DatabaseClient,
  establishmentId?: string,
): Promise<number> {
  const res = establishmentId
    ? await client.query<{ total: string | number }>(
        "SELECT COUNT(*) AS total FROM users WHERE establishment_id = $1",
        [establishmentId],
      )
    : await client.query<{ total: string | number }>(
        "SELECT COUNT(*) AS total FROM users",
      );
  return Number(res.rows[0]?.total ?? 0);
}

export async function listUsers(
  client: DatabaseClient,
  establishmentId: string,
): Promise<PublicUser[]> {
  const res = await client.query<UserRow>(
    `
    SELECT id, establishment_id, name, email, role, active, created_at, updated_at
    FROM users
    WHERE establishment_id = $1
    ORDER BY created_at ASC
    `,
    [establishmentId],
  );
  return res.rows.map(toPublicUser);
}

export async function createUser(
  client: DatabaseClient,
  input: {
    establishmentId?: string;
    name: string;
    email: string;
    password: string;
    role: string;
  },
): Promise<PublicUser> {
  const establishmentId = input.establishmentId?.trim() || "inst_local_dev";
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const role = input.role.trim().toLowerCase();

  if (name.length < 2) {
    throw new Error("Nome deve ter ao menos 2 caracteres.");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("E-mail inválido.");
  }
  if (!isValidRole(role)) {
    throw new Error("Perfil de usuário inválido.");
  }

  const existing = await client.query<{ id: string }>(
    "SELECT id FROM users WHERE email = $1 LIMIT 1",
    [email],
  );
  if (existing.rows.length > 0) {
    throw new Error("Já existe um usuário cadastrado com este e-mail.");
  }

  const id = generateGlobalId();
  const passwordHash = hashPassword(input.password);

  const res = await client.query<UserRow>(
    `
    INSERT INTO users (id, establishment_id, name, email, password_hash, role, active)
    VALUES ($1, $2, $3, $4, $5, $6, TRUE)
    RETURNING id, establishment_id, name, email, role, active, created_at, updated_at
    `,
    [id, establishmentId, name, email, passwordHash, role],
  );

  return toPublicUser(res.rows[0]);
}

export async function authenticateUser(
  client: DatabaseClient,
  emailRaw: string,
  password: string,
): Promise<PublicUser | null> {
  const email = emailRaw.trim().toLowerCase();
  if (!email || !password) {
    return null;
  }

  const res = await client.query<UserRow & { password_hash: string }>(
    `
    SELECT id, establishment_id, name, email, password_hash, role, active, created_at, updated_at
    FROM users
    WHERE email = $1
    LIMIT 1
    `,
    [email],
  );

  const row = res.rows[0];
  if (!row || !row.active) {
    return null;
  }

  if (!verifyPassword(password, row.password_hash)) {
    return null;
  }

  return toPublicUser(row);
}

export async function updateUser(
  client: DatabaseClient,
  params: {
    targetUserId: string;
    actorUserId: string;
    establishmentId?: string;
    role?: string;
    active?: boolean;
  },
): Promise<PublicUser> {
  const existingRes = params.establishmentId
    ? await client.query<UserRow>(
        `
        SELECT id, establishment_id, name, email, role, active, created_at, updated_at
        FROM users
        WHERE id = $1 AND establishment_id = $2
        LIMIT 1
        `,
        [params.targetUserId, params.establishmentId],
      )
    : await client.query<UserRow>(
        `
        SELECT id, establishment_id, name, email, role, active, created_at, updated_at
        FROM users
        WHERE id = $1
        LIMIT 1
        `,
        [params.targetUserId],
      );

  const existing = existingRes.rows[0];
  if (!existing) {
    throw new Error("Usuário não encontrado.");
  }

  const nextRole = params.role ? params.role.trim().toLowerCase() : existing.role;
  if (!isValidRole(nextRole)) {
    throw new Error("Perfil de usuário inválido.");
  }

  const nextActive =
    typeof params.active === "boolean" ? params.active : existing.active;

  if (params.targetUserId === params.actorUserId && !nextActive) {
    throw new Error("Você não pode desativar seu próprio usuário.");
  }

  // Garante que sempre exista ao menos 1 administrador ativo no sistema
  if (
    existing.role === "admin" &&
    existing.active &&
    (nextRole !== "admin" || !nextActive)
  ) {
    const adminsRes = await client.query<{ total: string | number }>(
      "SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND active = TRUE",
    );
    const activeAdmins = Number(adminsRes.rows[0]?.total ?? 0);
    if (activeAdmins <= 1) {
      throw new Error(
        "Deve existir pelo menos um administrador ativo no sistema.",
      );
    }
  }

  const updated = await client.query<UserRow>(
    `
    UPDATE users
    SET role = $2, active = $3, updated_at = NOW()
    WHERE id = $1
    RETURNING id, establishment_id, name, email, role, active, created_at, updated_at
    `,
    [params.targetUserId, nextRole, nextActive],
  );

  // Se usuário foi desativado, revoga sessões ativas imediatamente
  if (!nextActive) {
    await client.query(
      "UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL",
      [params.targetUserId],
    );
  }

  return toPublicUser(updated.rows[0]);
}
