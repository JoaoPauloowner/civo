import { NextResponse } from "next/server";
import { hasPermission } from "@/lib/auth/rbac";
import { requireApiPermission } from "@/lib/auth/session";
import {
  getOperationalIntelligence,
  getSalesAndProductMetrics,
  listDeliveryQueue,
} from "@/lib/analytics/repository";
import { getTenantConfig } from "@/lib/config/installation";
import { getEstablishmentProfile } from "@/lib/establishment/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireApiPermission("orders.read");
  if (!auth.ok) {
    return auth.response;
  }

  const role = auth.session.user.role;
  const canReports = hasPermission(role, "reports.read");
  const canDelivery = hasPermission(role, "delivery.read");

  if (!canReports && !canDelivery) {
    return NextResponse.json(
      { error: "Sem permissão para acessar indicadores ou entregas." },
      { status: 403 },
    );
  }

  const config = getTenantConfig(auth.session.user.establishmentId);
  const establishment = await getEstablishmentProfile(auth.client, config);

  const [intelligence, metrics, deliveryQueue] = await Promise.all([
    getOperationalIntelligence(
      auth.client,
      auth.session.user.establishmentId,
      establishment.defaultPrepMinutes,
    ),
    canReports
      ? getSalesAndProductMetrics(auth.client, auth.session.user.establishmentId)
      : Promise.resolve(null),
    canDelivery
      ? listDeliveryQueue(auth.client, auth.session.user.establishmentId)
      : Promise.resolve([]),
  ]);

  return NextResponse.json(
    { intelligence, metrics, deliveryQueue },
    { status: 200 },
  );
}
