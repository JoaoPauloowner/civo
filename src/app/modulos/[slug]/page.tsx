import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Info } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { getCurrentSessionFromCookies } from "@/lib/auth/session";
import {
  formatNodeRoleLabel,
  formatSegmentLabel,
  getInstallationConfig,
} from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import { getModuleBySlug, SYSTEM_MODULES } from "@/lib/modules/registry";

export const dynamic = "force-dynamic";

export default async function ModulePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const mod = getModuleBySlug(slug);

  if (!mod) {
    notFound();
  }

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

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
              Módulo {mod.number}
            </span>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              Previsão: {mod.plannedStage}
            </span>
          </div>

          <h2 className="mt-3 text-2xl font-bold text-slate-900">
            {mod.title}
          </h2>
          <p className="mt-1 text-sm text-slate-600">{mod.summary}</p>

          {mod.slug === "loja" ? (
            <div className="mt-6 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold">
                  Loja Digital Pública ativa (Etapa 2.5)
                </p>
                <p className="mt-1 text-emerald-800">
                  O cardápio público já está disponível sem necessidade de login.
                  O carrinho e checkout serão ativados na Etapa 2.6.
                </p>
              </div>
              <Link
                href="/loja"
                className="inline-flex shrink-0 items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                Abrir Loja Pública
              </Link>
            </div>
          ) : (
            <div className="mt-6 rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 flex gap-3">
              <Info className="h-5 w-5 shrink-0 text-sky-700 mt-0.5" />
              <div>
                <p className="font-semibold">
                  Estrutura reservada na Etapa 1 (Fundação)
                </p>
                <p className="mt-1 text-sky-800">
                  As funcionalidades operacionais deste módulo serão implementadas
                  somente na etapa correspondente ({mod.plannedStage}), após
                  validação e aprovação das etapas anteriores.
                </p>
              </div>
            </div>
          )}

          <div className="mt-6">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Escopo planejado para este módulo
            </h3>
            <ul className="mt-3 space-y-2">
              {mod.scopeItems.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-sm text-slate-700"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
