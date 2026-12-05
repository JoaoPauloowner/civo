import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MenuManager } from "@/components/MenuManager";
import { hasPermission } from "@/lib/auth/rbac";
import { getCurrentSessionFromCookies } from "@/lib/auth/session";
import {
  formatNodeRoleLabel,
  formatSegmentLabel,
  getTenantConfig,
} from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import { getFullMenuCatalog } from "@/lib/menu/repository";
import { SYSTEM_MODULES } from "@/lib/modules/registry";

export const dynamic = "force-dynamic";

export default async function MenuModulePage() {
  const client = getDatabaseClient();
  if (!client) {
    redirect("/login");
  }

  await runMigrations(client);
  const session = await getCurrentSessionFromCookies(client);
  if (!session) {
    redirect("/login");
  }

  const config = getTenantConfig(session.user.establishmentId);
  const canRead = hasPermission(session.user.role, "menu.read");
  const canWrite = hasPermission(session.user.role, "menu.write");
  const catalog = canRead ? await getFullMenuCatalog(client, config) : null;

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

        {!catalog ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
            Você não possui permissão para acessar o cardápio.
          </div>
        ) : (
          <MenuManager initialCatalog={catalog} canWrite={canWrite} />
        )}
      </div>
    </AppShell>
  );
}
