import { NextResponse } from "next/server";
import {
  formatNodeRoleLabel,
  formatSegmentLabel,
  getInstallationConfig,
} from "@/lib/config/installation";
import { SYSTEM_MODULES } from "@/lib/modules/registry";

export const dynamic = "force-dynamic";

export async function GET() {
  const config = getInstallationConfig();

  return NextResponse.json(
    {
      installationId: config.installationId,
      establishmentName: config.establishmentName,
      segment: config.segment,
      segmentLabel: formatSegmentLabel(config.segment),
      nodeRole: config.nodeRole,
      nodeRoleLabel: formatNodeRoleLabel(config.nodeRole),
      nodeId: config.nodeId,
      timezone: config.timezone,
      currency: config.currency,
      databaseConfigured: config.databaseConfigured,
      modulesCount: SYSTEM_MODULES.length,
    },
    { status: 200 },
  );
}
