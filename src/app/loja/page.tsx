import Link from "next/link";
import { redirect } from "next/navigation";
import { Store } from "lucide-react";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import { getDefaultStorefrontSlug } from "@/lib/establishment/storefront";

export const dynamic = "force-dynamic";

export default async function PublicStorefrontIndexPage() {
  const client = getDatabaseClient();
  if (client) {
    await runMigrations(client);
    const defaultSlug = await getDefaultStorefrontSlug(client);
    if (defaultSlug) {
      redirect(`/loja/${defaultSlug}`);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
          <Store className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-slate-900">
          Nenhuma loja configurada ainda
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Cadastre o estabelecimento no painel administrativo para ativar a loja
          digital pública.
        </p>
        <Link
          href="/modulos/estabelecimento"
          className="mt-5 inline-flex items-center justify-center rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
        >
          Configurar estabelecimento
        </Link>
      </div>
    </main>
  );
}
