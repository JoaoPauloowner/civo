import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, CheckCircle2, Clock, Database, Server } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { getCurrentSessionFromCookies } from "@/lib/auth/session";
import {
  formatNodeRoleLabel,
  formatSegmentLabel,
  getInstallationConfig,
} from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { checkDatabaseHealth, getDatabaseClient } from "@/lib/db/pool";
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
    const dbHealth = await checkDatabaseHealth();
    const segmentLabel = formatSegmentLabel(config.segment);
    const nodeRoleLabel = formatNodeRoleLabel(config.nodeRole);

    return (
      <AppShell
        config={config}
        segmentLabel={segmentLabel}
        nodeRoleLabel={nodeRoleLabel}
        modules={SYSTEM_MODULES}
        currentUser={session.user}
      >
      <div className="space-y-8">
        {/* Cabeçalho do painel */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                Etapa 1 · Fundação Técnica
              </span>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                Painel Administrativo — {config.establishmentName}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Estrutura inicial preparada para instalação individual na nuvem
                e futura contingência em nó local.
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs space-y-1 shrink-0">
              <div className="font-semibold text-slate-800">
                Identidade da Instalação
              </div>
              <div className="font-mono text-slate-600">
                ID: {config.installationId}
              </div>
              <div className="font-mono text-slate-600">
                Nó: {config.nodeId}
              </div>
            </div>
          </div>
        </section>

        {/* Status técnico real da fundação */}
        <section aria-label="Status técnico do ambiente">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
            Diagnóstico da Fundação
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Server className="h-4 w-4 text-amber-600" />
                <span>Modelo de Implantação</span>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                Instalação independente (single-tenant). Base de código única
                configurada via ambiente para{" "}
                <strong className="text-slate-900">{segmentLabel}</strong>.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Database className="h-4 w-4 text-amber-600" />
                <span>PostgreSQL</span>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                {dbHealth.status === "connected" && (
                  <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    Conectado ({dbHealth.latencyMs} ms)
                  </span>
                )}
                {dbHealth.status === "not_configured" && (
                  <span className="inline-flex items-center gap-1.5 font-medium text-amber-700">
                    <Clock className="h-4 w-4" />
                    DATABASE_URL não configurada neste ambiente local
                  </span>
                )}
                {dbHealth.status === "unavailable" && (
                  <span className="font-medium text-rose-700">
                    Indisponível: {dbHealth.error}
                  </span>
                )}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:col-span-2 lg:col-span-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-amber-600" />
                <span>Contingência e Eventos</span>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                Padrão de UUIDv4, chaves de idempotência e outbox definidos.
                Operação offline ativa será implementada na{" "}
                <strong className="text-slate-900">Etapa 9</strong>.
              </p>
            </div>
          </div>
        </section>

        {/* Grade dos 9 módulos */}
        <section aria-label="Módulos do sistema">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Estrutura dos 9 Módulos Aprovados
            </h3>
            <span className="text-xs text-slate-500">
              Construção incremental por etapas
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SYSTEM_MODULES.map((mod) => (
              <Link
                key={mod.slug}
                href={`/modulos/${mod.slug}`}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-amber-400 hover:shadow-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-700">
                      Módulo {mod.number}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        mod.status === "implemented"
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                          : mod.status === "foundation_ready"
                            ? "bg-sky-50 text-sky-700 border border-sky-200"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {mod.plannedStage}
                    </span>
                  </div>
                  <h4 className="mt-2 text-base font-semibold text-slate-900 group-hover:text-amber-700">
                    {mod.title}
                  </h4>
                  <p className="mt-1 text-sm text-slate-600">{mod.summary}</p>
                </div>

                <div className="mt-4 flex items-center gap-1 text-xs font-medium text-slate-500 group-hover:text-amber-700">
                  <span>Ver estrutura do módulo</span>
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
