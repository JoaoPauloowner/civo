import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { UsersManager } from "@/components/UsersManager";
import { hasPermission } from "@/lib/auth/rbac";
import { getCurrentSessionFromCookies } from "@/lib/auth/session";
import {
  formatNodeRoleLabel,
  formatSegmentLabel,
  getInstallationConfig,
} from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import { SYSTEM_MODULES } from "@/lib/modules/registry";
import { listUsers } from "@/lib/users/repository";

export const dynamic = "force-dynamic";

export default async function UsersModulePage() {
  const client = getDatabaseClient();
  if (!client) {
    redirect("/login");
  }

  await runMigrations(client);
  const session = await getCurrentSessionFromCookies(client);
  if (!session) {
    redirect("/login");
  }

  const config = getInstallationConfig();
  const canRead = hasPermission(session.user.role, "users.read");
  const canWrite = hasPermission(session.user.role, "users.write");
  const users = canRead
    ? await listUsers(client, session.user.establishmentId)
    : [];

  return (
    <AppShell
      config={config}
      segmentLabel={formatSegmentLabel(config.segment)}
      nodeRoleLabel={formatNodeRoleLabel(config.nodeRole)}
      modules={SYSTEM_MODULES}
      currentUser={session.user}
    >
      <div className="space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar para Visão Geral</span>
        </Link>

        {!canRead ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
            Você não possui permissão para visualizar a gestão de usuários.
          </div>
        ) : (
          <UsersManager
            initialUsers={users}
            canWrite={canWrite}
            currentUserId={session.user.id}
          />
        )}
      </div>
    </AppShell>
  );
}
