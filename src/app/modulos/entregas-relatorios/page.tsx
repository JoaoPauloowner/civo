import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { DeliveryAndReportsView } from "@/components/DeliveryAndReportsView";
import {
  getSalesAndProductMetrics,
  listDeliveryQueue,
} from "@/lib/analytics/repository";
import { hasPermission } from "@/lib/auth/rbac";
import { getCurrentSessionFromCookies } from "@/lib/auth/session";
import {
  formatNodeRoleLabel,
  formatSegmentLabel,
  getTenantConfig,
} from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import { SYSTEM_MODULES } from "@/lib/modules/registry";

export const dynamic = "force-dynamic";

export default async function DeliveryAndReportsPage() {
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
  const canReports = hasPermission(session.user.role, "reports.read");
  const canDelivery = hasPermission(session.user.role, "delivery.read");
  const canUpdateDelivery = hasPermission(
    session.user.role,
    "delivery.update",
  );

  const [deliveryQueue, metrics] = await Promise.all([
    canDelivery
      ? listDeliveryQueue(client, session.user.establishmentId)
      : Promise.resolve([]),
    canReports
      ? getSalesAndProductMetrics(client, session.user.establishmentId)
      : Promise.resolve(null),
  ]);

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

        {!canReports && !canDelivery ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
            Você não possui permissão para acessar entregas ou relatórios.
          </div>
        ) : (
          <DeliveryAndReportsView
            initialDeliveryQueue={deliveryQueue}
            metrics={metrics}
            canUpdateDelivery={canUpdateDelivery}
          />
        )}
      </div>
    </AppShell>
  );
}
