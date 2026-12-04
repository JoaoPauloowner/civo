import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { EstablishmentForm } from "@/components/EstablishmentForm";
import {
  formatNodeRoleLabel,
  formatSegmentLabel,
  getInstallationConfig,
} from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import { getEstablishmentProfile } from "@/lib/establishment/repository";
import {
  createDefaultEstablishmentInput,
  type EstablishmentProfile,
} from "@/lib/establishment/schema";
import { SYSTEM_MODULES } from "@/lib/modules/registry";

export const dynamic = "force-dynamic";

export default async function EstablishmentModulePage() {
  const config = getInstallationConfig();
  const client = getDatabaseClient();

  let initialProfile: EstablishmentProfile = {
    installationId: config.installationId,
    persisted: false,
    updatedAt: null,
    ...createDefaultEstablishmentInput(config.establishmentName),
  };

  if (client) {
    await runMigrations(client);
    initialProfile = await getEstablishmentProfile(client, config);
  }

  return (
    <AppShell
      config={config}
      segmentLabel={formatSegmentLabel(config.segment)}
      nodeRoleLabel={formatNodeRoleLabel(config.nodeRole)}
      modules={SYSTEM_MODULES}
    >
      <div className="space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Voltar para Visão Geral</span>
        </Link>

        {!client ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
            Configure <code className="font-mono">DATABASE_URL</code> para
            habilitar a persistência do cadastro do estabelecimento.
          </div>
        ) : (
          <EstablishmentForm initialProfile={initialProfile} />
        )}
      </div>
    </AppShell>
  );
}
