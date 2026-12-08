import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Store } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { getCurrentSessionFromCookies } from "@/lib/auth/session";
import {
  formatNodeRoleLabel,
  formatSegmentLabel,
  getInstallationConfig,
} from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import { SYSTEM_MODULES } from "@/lib/modules/registry";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const client = getDatabaseClient();
  if (client) {
    await runMigrations(client);
    const session = await getCurrentSessionFromCookies(client);
    if (!session) {
      redirect("/login");
    }

    const config = getInstallationConfig();
    const segmentLabel = formatSegmentLabel(config.segment);
    const nodeRoleLabel = formatNodeRoleLabel(config.nodeRole);
    const visibleModules = SYSTEM_MODULES.filter(
      (mod) => mod.slug !== "contingencia",
    );

    return (
      <AppShell
        config={config}
        segmentLabel={segmentLabel}
        nodeRoleLabel={nodeRoleLabel}
        modules={visibleModules}
        currentUser={session.user}
      >
      <div className="space-y-8">
        {/* Cabeçalho do painel */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Painel do Estabelecimento — {config.establishmentName}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Gerencie cardápio, pedidos, cozinha, entregas e WhatsApp em um
                só lugar.
              </p>
            </div>
            <Link
              href="/loja"
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-amber-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-amber-700"
            >
              <Store className="h-4 w-4" />
              Abrir Loja Pública
            </Link>
          </div>
        </section>

        {/* Grade dos módulos */}
        <section aria-label="Módulos do sistema">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Módulos do Sistema
            </h3>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleModules.map((mod) => (
              <Link
                key={mod.slug}
                href={`/modulos/${mod.slug}`}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-amber-400 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-700">
                      {mod.title}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        mod.status === "implemented"
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {mod.status === "implemented" ? "Ativo" : "Em breve"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{mod.summary}</p>
                </div>

                <div className="mt-4 flex items-center gap-1 text-xs font-medium text-slate-500 group-hover:text-amber-700">
                  <span>Acessar</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
    );
  }

  redirect("/login");
}
