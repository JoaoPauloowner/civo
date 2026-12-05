import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { OrdersCenter } from "@/components/OrdersCenter";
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
import { listOrdersByEstablishment } from "@/lib/orders/repository";

export const dynamic = "force-dynamic";

export default async function OrdersModulePage() {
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
  const canRead = hasPermission(session.user.role, "orders.read");
  const [orders, catalog] = canRead
    ? await Promise.all([
        listOrdersByEstablishment(client, session.user.establishmentId, 100),
        getFullMenuCatalog(client, config),
      ])
    : [null, null];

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

        {!orders || !catalog ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
            Você não possui permissão para acessar a central de pedidos.
          </div>
        ) : (
          <OrdersCenter
            initialOrders={orders}
            userRole={session.user.role}
            catalog={catalog}
          />
        )}
      </div>
    </AppShell>
  );
}
