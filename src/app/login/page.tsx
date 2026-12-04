import { redirect } from "next/navigation";
import { LoginView } from "@/components/LoginView";
import { getCurrentSessionFromCookies } from "@/lib/auth/session";
import { getInstallationConfig } from "@/lib/config/installation";
import { runMigrations } from "@/lib/db/migrate";
import { getDatabaseClient } from "@/lib/db/pool";
import { countUsers } from "@/lib/users/repository";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const config = getInstallationConfig();
  const client = getDatabaseClient();

  if (!client) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4 text-white">
        <div className="max-w-md rounded-xl border border-amber-500/40 bg-slate-900 p-6 text-sm">
          Banco de dados não configurado (`DATABASE_URL` ausente).
        </div>
      </div>
    );
  }

  await runMigrations(client);
  const session = await getCurrentSessionFromCookies(client);
  if (session) {
    redirect("/");
  }

  const totalUsers = await countUsers(client);

  return (
    <LoginView
      establishmentName={config.establishmentName}
      needsInitialSetup={totalUsers === 0}
    />
  );
}
