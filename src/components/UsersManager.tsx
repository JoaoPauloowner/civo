"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import {
  ROLE_LABELS,
  type UserRole,
  VALID_ROLES,
} from "@/lib/auth/rbac";
import type { PublicUser } from "@/lib/users/repository";

interface UsersManagerProps {
  initialUsers: PublicUser[];
  canWrite: boolean;
  currentUserId: string;
}

export function UsersManager({
  initialUsers,
  canWrite,
  currentUserId,
}: UsersManagerProps) {
  const [users, setUsers] = useState<PublicUser[]>(initialUsers);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("attendant");
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });

      const json = (await res.json()) as { user?: PublicUser; error?: string };
      if (!res.ok || !json.user) {
        setError(json.error ?? "Erro ao criar usuário.");
        return;
      }

      setUsers((prev) => [...prev, json.user!]);
      setName("");
      setEmail("");
      setPassword("");
      setRole("attendant");
      setStatusMessage(`Usuário ${json.user.name} criado com sucesso.`);
    } catch {
      setError("Erro de comunicação ao criar usuário.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleActive(user: PublicUser) {
    setError(null);
    setStatusMessage(null);

    const res = await fetch(`/api/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !user.active }),
    });

    const json = (await res.json()) as { user?: PublicUser; error?: string };
    if (!res.ok || !json.user) {
      setError(json.error ?? "Não foi possível atualizar o usuário.");
      return;
    }

    setUsers((prev) =>
      prev.map((u) => (u.id === json.user!.id ? json.user! : u)),
    );
    setStatusMessage(
      `Usuário ${json.user.name} ${json.user.active ? "ativado" : "desativado"}.`,
    );
  }

  async function handleRoleChange(user: PublicUser, nextRole: UserRole) {
    setError(null);
    setStatusMessage(null);

    const res = await fetch(`/api/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });

    const json = (await res.json()) as { user?: PublicUser; error?: string };
    if (!res.ok || !json.user) {
      setError(json.error ?? "Não foi possível alterar o perfil.");
      return;
    }

    setUsers((prev) =>
      prev.map((u) => (u.id === json.user!.id ? json.user! : u)),
    );
    setStatusMessage(
      `Perfil de ${json.user.name} alterado para ${ROLE_LABELS[json.user.role]}.`,
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
          Etapa 2.2 · Usuários e Permissões
        </span>
        <h2 className="mt-2 text-2xl font-bold text-slate-900">
          Equipe e Controle de Acesso
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Gerencie os perfis (Administrador, Gerente, Atendente, Cozinha e
          Entregador) desta instalação.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {statusMessage}
        </div>
      )}

      {canWrite && (
        <form
          onSubmit={handleCreateUser}
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-900 flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-amber-600" />
            <span>Cadastrar novo usuário</span>
          </h3>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="user-name"
                className="block text-sm font-medium text-slate-700"
              >
                Nome *
              </label>
              <input
                id="user-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="user-email"
                className="block text-sm font-medium text-slate-700"
              >
                E-mail *
              </label>
              <input
                id="user-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="user-password"
                className="block text-sm font-medium text-slate-700"
              >
                Senha (mín. 8) *
              </label>
              <input
                id="user-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor="user-role"
                className="block text-sm font-medium text-slate-700"
              >
                Perfil *
              </label>
              <select
                id="user-role"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {VALID_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
          >
            {submitting ? "Cadastrando..." : "Cadastrar usuário"}
          </button>
        </form>
      )}

      <section className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h3 className="text-base font-semibold text-slate-900">
            Usuários cadastrados ({users.length})
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Nome</th>
                <th className="px-5 py-3">E-mail</th>
                <th className="px-5 py-3">Perfil</th>
                <th className="px-5 py-3">Status</th>
                {canWrite && <th className="px-5 py-3 text-right">Ações</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-5 py-3 font-medium text-slate-900">
                    {u.name}
                    {u.id === currentUserId && (
                      <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                        Você
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-slate-600">{u.email}</td>
                  <td className="px-5 py-3">
                    {canWrite ? (
                      <select
                        aria-label={`Perfil de ${u.name}`}
                        value={u.role}
                        onChange={(e) =>
                          handleRoleChange(u, e.target.value as UserRole)
                        }
                        className="rounded border border-slate-300 px-2 py-1 text-xs bg-white"
                      >
                        {VALID_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span>{ROLE_LABELS[u.role]}</span>
                    )}
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        u.active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {u.active ? "Ativo" : "Inativo"}
                    </span>
                  </td>
                  {canWrite && (
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        disabled={u.id === currentUserId && u.active}
                        onClick={() => handleToggleActive(u)}
                        className="rounded border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        {u.active ? "Desativar" : "Ativar"}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
