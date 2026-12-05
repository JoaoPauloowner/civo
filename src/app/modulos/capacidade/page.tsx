import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { OperationalIntelligenceView } from "@/components/OperationalIntelligenceView";
import { getOperationalIntelligence } from "@/lib/analytics/repository";
import { getCurrentSessionFromCookies } from "@/lib/auth/session";
import {
  formatNodeRoleLabel,
  formatSegmentLabel,
  getTenantConfig,
} from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import { getEstablishmentProfile } from "@/lib/establishment/repository";
import { SYSTEM_MODULES } from "@/lib/modules/registry";

export const dynamic = "force-dynamic";

export default async function CapacityModulePage() {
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
  const establishment = await getEstablishmentProfile(client, config);
  const intelligence = await getOperationalIntelligence(
    client,
    session.user.establishmentId,
    establishment.defaultPrepMinutes,
  );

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

        <OperationalIntelligenceView intelligence={intelligence} />
      </div>
    </AppShell>
  );
}
