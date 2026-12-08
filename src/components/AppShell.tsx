"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Activity,
  Bot,
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShoppingBag,
  Store,
  Truck,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { hasPermission, ROLE_LABELS } from "@/lib/auth/rbac";
import type { AuthenticatedUser } from "@/lib/auth/session";
import type { InstallationConfig } from "@/lib/config/installation";
import type { SystemModule } from "@/lib/modules/registry";

interface AppShellProps {
  config: InstallationConfig;
  segmentLabel: string;
  nodeRoleLabel: string;
  modules: SystemModule[];
  currentUser?: AuthenticatedUser | null;
  children: React.ReactNode;
}

const MODULE_ICONS: Record<string, React.ComponentType<{ className?: string }>> =
  {
    estabelecimento: Settings,
    cardapio: UtensilsCrossed,
    loja: Store,
    "atendimento-ia": Bot,
    pedidos: ClipboardList,
    cozinha: ChefHat,
    capacidade: Activity,
    "entregas-relatorios": Truck,
    contingencia: RefreshCw,
  };

export function AppShell({
  config,
  segmentLabel,
  nodeRoleLabel,
  modules,
  currentUser,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const canAccessUsers = currentUser
    ? hasPermission(currentUser.role, "users.read")
    : false;

  const navContent = (
    <nav aria-label="Navegação principal" className="flex flex-col gap-1 p-3">
      <Link
        href="/"
        onClick={() => setMobileMenuOpen(false)}
        className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
          pathname === "/"
            ? "bg-amber-500 text-slate-950"
            : "text-slate-200 hover:bg-slate-800 hover:text-white"
        }`}
      >
        <LayoutDashboard className="h-4 w-4 shrink-0" />
        <span>Visão Geral</span>
      </Link>

      {canAccessUsers && (
        <Link
          href="/modulos/usuarios"
          onClick={() => setMobileMenuOpen(false)}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            pathname === "/modulos/usuarios"
              ? "bg-amber-500 text-slate-950"
              : "text-slate-200 hover:bg-slate-800 hover:text-white"
          }`}
        >
          <Users className="h-4 w-4 shrink-0" />
          <span>Usuários e permissões</span>
        </Link>
      )}

      <div className="mt-4 mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        Módulos do Sistema
      </div>

      {modules
        .filter((mod) => mod.slug !== "contingencia")
        .map((mod) => {
        const href = `/modulos/${mod.slug}`;
        const isActive = pathname === href;
        const Icon = MODULE_ICONS[mod.slug] ?? ShoppingBag;

        return (
          <Link
            key={mod.slug}
            href={href}
            onClick={() => setMobileMenuOpen(false)}
            className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
              isActive
                ? "bg-amber-500 font-medium text-slate-950"
                : "text-slate-300 hover:bg-slate-800 hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {mod.number}. {mod.title}
              </span>
            </span>
          </Link>
        );
      })}
    </nav>
  );

  const userFooter = currentUser ? (
    <div className="border-t border-slate-800 p-4 text-xs text-slate-300 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="truncate">
          <div className="font-semibold text-white truncate">
            {currentUser.name}
          </div>
          <div className="text-[11px] text-amber-300">
            {ROLE_LABELS[currentUser.role]}
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Sair"
          className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sair</span>
        </button>
      </div>
      <div className="text-[11px] text-slate-500 truncate">
        {config.installationId} · {nodeRoleLabel}
      </div>
    </div>
  ) : (
    <div className="border-t border-slate-800 p-4 text-xs text-slate-400 space-y-1">
      <div>
        <span className="text-slate-500">Instalação:</span>{" "}
        <span className="font-mono text-slate-200">
          {config.installationId}
        </span>
      </div>
      <div>
        <span className="text-slate-500">Nó:</span>{" "}
        <span className="text-slate-200">{nodeRoleLabel}</span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Barra superior mobile/tablet */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-slate-950 px-4 py-3 text-white lg:hidden">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
            aria-expanded={mobileMenuOpen}
            className="rounded-md p-1.5 text-slate-200 hover:bg-slate-800"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
          <div className="truncate">
            <span className="font-bold tracking-tight text-amber-400">
              CIVO
            </span>
            <span className="ml-2 text-xs text-slate-300 truncate">
              {config.establishmentName}
            </span>
          </div>
        </div>
        {currentUser && (
          <button
            type="button"
            onClick={handleLogout}
            className="shrink-0 rounded-md bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
          >
            Sair
          </button>
        )}
      </header>

      {/* Drawer mobile/tablet */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 flex w-72 max-w-[85vw] flex-col bg-slate-950 text-white shadow-xl overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-4">
              <div>
                <div className="text-lg font-bold tracking-tight text-amber-400">
                  CIVO
                </div>
                <div className="text-xs text-slate-400">
                  {config.establishmentName}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fechar menu lateral"
                className="rounded-md p-1.5 text-slate-300 hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{navContent}</div>
            {userFooter}
          </aside>
        </div>
      )}

      {/* Sidebar fixa desktop */}
      <aside className="hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col bg-slate-950 text-white border-r border-slate-800">
        <div className="border-b border-slate-800 px-5 py-5">
          <div className="flex items-center justify-between">
            <span className="text-xl font-bold tracking-tight text-amber-400">
              CIVO
            </span>
            <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
              Etapa 2.2
            </span>
          </div>
          <p className="mt-1 text-sm font-medium text-slate-200 truncate">
            {config.establishmentName}
          </p>
          <p className="text-xs text-slate-400">{segmentLabel}</p>
        </div>

        <div className="flex-1 overflow-y-auto">{navContent}</div>
        {userFooter}
      </aside>

      {/* Conteúdo principal */}
      <div className="flex-1 flex flex-col min-w-0">
        <div className="hidden lg:flex items-center justify-between border-b border-slate-200 bg-white px-8 py-4">
          <div>
            <h1 className="text-sm font-semibold text-slate-900">
              Central Inteligente de Vendas e Operações
            </h1>
            <p className="text-xs text-slate-500">
              Instalação independente · Núcleo único para pizzarias e
              lanchonetes
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-md bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
              {segmentLabel}
            </span>
            <span className="rounded-md bg-amber-50 px-2.5 py-1 font-medium text-amber-800 border border-amber-200">
              {nodeRoleLabel}
            </span>
          </div>
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
