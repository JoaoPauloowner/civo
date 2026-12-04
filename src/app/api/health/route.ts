import { NextResponse } from "next/server";
import { getInstallationConfig } from "@/lib/config/installation";
import { checkDatabaseHealth } from "@/lib/db/pool";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = getInstallationConfig();
  const database = await checkDatabaseHealth();

  return NextResponse.json(
    {
      status: "ok",
      service: "civo",
      stage: "etapa-1-fundacao",
      timestamp: new Date().toISOString(),
      installation: {
        installationId: config.installationId,
        nodeRole: config.nodeRole,
        nodeId: config.nodeId,
      },
      database,
    },
    { status: 200 },
  );
}
