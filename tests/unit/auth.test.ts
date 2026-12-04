import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { hasPermission } from "@/lib/auth/rbac";
import {
  createUserSession,
  getSessionByToken,
  revokeSessionByToken,
} from "@/lib/auth/session";
import { createDatabaseClient } from "@/lib/db/client";
import { runMigrations } from "@/lib/db/migrate";
import {
  authenticateUser,
  createUser,
  updateUser,
} from "@/lib/users/repository";

describe("autenticação, senhas e RBAC (Etapa 2.2)", () => {
  it("gera hash seguro com scrypt e verifica em tempo constante", () => {
    const hash = hashPassword("SenhaForte123!");
    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(hash).not.toContain("SenhaForte123!");
    expect(verifyPassword("SenhaForte123!", hash)).toBe(true);
    expect(verifyPassword("SenhaErrada", hash)).toBe(false);
  });

  it("aplica matriz de permissões por perfil", () => {
    expect(hasPermission("admin", "users.write")).toBe(true);
    expect(hasPermission("manager", "establishment.write")).toBe(true);
    expect(hasPermission("manager", "users.write")).toBe(false);
    expect(hasPermission("attendant", "orders.write")).toBe(true);
    expect(hasPermission("attendant", "establishment.write")).toBe(false);
    expect(hasPermission("kitchen", "kitchen.update")).toBe(true);
    expect(hasPermission("kitchen", "establishment.read")).toBe(false);
    expect(hasPermission("driver", "delivery.update")).toBe(true);
    expect(hasPermission("driver", "users.read")).toBe(false);
  });

  it("cria usuários, autentica, protege último admin e revoga sessão", async () => {
    const db = createDatabaseClient("pglite://memory");
    try {
      await runMigrations(db);

      const admin = await createUser(db, {
        name: "Admin Piloto",
        email: "admin@civo.local",
        password: "AdminPassword123",
        role: "admin",
      });

      const kitchen = await createUser(db, {
        name: "Chef Cozinha",
        email: "cozinha@civo.local",
        password: "CozinhaPassword123",
        role: "kitchen",
      });

      // E-mail duplicado deve falhar
      await expect(
        createUser(db, {
          name: "Outro",
          email: "admin@civo.local",
          password: "OutraPassword123",
          role: "attendant",
        }),
      ).rejects.toThrow(/Já existe um usuário/);

      // Autenticação válida e inválida
      expect(
        await authenticateUser(db, "admin@civo.local", "AdminPassword123"),
      ).not.toBeNull();
      expect(
        await authenticateUser(db, "admin@civo.local", "Errada123"),
      ).toBeNull();

      // Não pode remover o último admin ativo
      await expect(
        updateUser(db, {
          targetUserId: admin.id,
          actorUserId: admin.id,
          role: "attendant",
        }),
      ).rejects.toThrow(/pelo menos um administrador ativo/);

      // Sessão criada, lida e revogada no logout
      const session = await createUserSession(db, kitchen.id);
      const loaded = await getSessionByToken(db, session.rawToken);
      expect(loaded?.user.email).toBe("cozinha@civo.local");
      expect(loaded?.user.role).toBe("kitchen");

      await revokeSessionByToken(db, session.rawToken);
      const afterLogout = await getSessionByToken(db, session.rawToken);
      expect(afterLogout).toBeNull();
    } finally {
      await db.close();
    }
  });
});
