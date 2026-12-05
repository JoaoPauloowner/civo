import type { DatabaseClient } from "../db/client";
import { getInstallationConfig } from "../config/installation";
import type {
  DeliveryArea,
  EstablishmentAddress,
  EstablishmentProfile,
  OperatingDaySchedule,
} from "./schema";

export interface StorefrontOpenStatus {
  isOpen: boolean;
  reason: string;
  todaySchedule: OperatingDaySchedule | null;
}

interface EstablishmentRow {
  [column: string]: unknown;
  installation_id: string;
  slug: string | null;
  trade_name: string;
  legal_name: string;
  document_number: string;
  phone: string;
  address: EstablishmentAddress | string;
  operating_hours: OperatingDaySchedule[] | string;
  default_prep_minutes: number;
  pickup_enabled: boolean;
  delivery_enabled: boolean;
  default_delivery_fee_cents: number;
  minimum_order_cents: number;
  delivery_areas: DeliveryArea[] | string;
  is_manually_closed: boolean;
  closure_reason: string;
  updated_at: string | Date;
}

function parseJsonField<T>(value: T | string): T {
  return typeof value === "string" ? (JSON.parse(value) as T) : value;
}

export async function getEstablishmentBySlug(
  client: DatabaseClient,
  slug: string,
): Promise<(EstablishmentProfile & { slug: string }) | null> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) {
    return null;
  }

  const res = await client.query<EstablishmentRow>(
    `
    SELECT
      installation_id, slug, trade_name, legal_name, document_number, phone,
      address, operating_hours, default_prep_minutes, pickup_enabled,
      delivery_enabled, default_delivery_fee_cents, minimum_order_cents,
      delivery_areas, is_manually_closed, closure_reason, updated_at
    FROM establishment_profile
    WHERE LOWER(slug) = $1 OR LOWER(installation_id) = $1
    LIMIT 1
    `,
    [normalized],
  );

  const row = res.rows[0];
  if (!row) {
    return null;
  }

  return {
    installationId: row.installation_id,
    slug: row.slug || normalized,
    persisted: true,
    tradeName: row.trade_name,
    legalName: row.legal_name,
    documentNumber: row.document_number,
    phone: row.phone,
    address: parseJsonField<EstablishmentAddress>(row.address),
    operatingHours: parseJsonField<OperatingDaySchedule[]>(row.operating_hours),
    defaultPrepMinutes: row.default_prep_minutes,
    pickupEnabled: row.pickup_enabled,
    deliveryEnabled: row.delivery_enabled,
    defaultDeliveryFeeCents: row.default_delivery_fee_cents,
    minimumOrderCents: row.minimum_order_cents,
    deliveryAreas: parseJsonField<DeliveryArea[]>(row.delivery_areas),
    isManuallyClosed: row.is_manually_closed,
    closureReason: row.closure_reason,
    updatedAt:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at),
  };
}

export async function getDefaultStorefrontSlug(
  client: DatabaseClient,
): Promise<string | null> {
  const res = await client.query<{
    slug: string | null;
    installation_id: string;
  }>(
    "SELECT slug, installation_id FROM establishment_profile ORDER BY updated_at DESC LIMIT 1",
  );
  const row = res.rows[0];
  if (!row) {
    return null;
  }
  return (
    row.slug ||
    row.installation_id.toLowerCase().replace(/[^a-z0-9]+/g, "-") ||
    getInstallationConfig().installationId
  );
}

/**
 * Calcula se o estabelecimento está aberto no momento considerando fechamento manual
 * e a grade de horários no fuso horário configurado.
 */
export function computeOpenStatus(
  establishment: Pick<
    EstablishmentProfile,
    "isManuallyClosed" | "closureReason" | "operatingHours"
  > & { timezone?: string },
  now: Date = new Date(),
): StorefrontOpenStatus {
  const tz = establishment.timezone || "America/Sao_Paulo";
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  const weekdayStr = parts.find((p) => p.type === "weekday")?.value ?? "Sun";
  const dayOfWeek = weekdayMap[weekdayStr] ?? now.getDay();
  const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  const currentTime = `${hour}:${minute}`;

  const todaySchedule =
    establishment.operatingHours.find((d) => d.dayOfWeek === dayOfWeek) ?? null;

  if (establishment.isManuallyClosed) {
    return {
      isOpen: false,
      reason: establishment.closureReason
        ? `Fechado manualmente: ${establishment.closureReason}`
        : "Estabelecimento fechado manualmente no momento.",
      todaySchedule,
    };
  }

  if (!todaySchedule || !todaySchedule.enabled) {
    return {
      isOpen: false,
      reason: "Fechado hoje conforme horário de funcionamento.",
      todaySchedule,
    };
  }

  if (
    currentTime >= todaySchedule.openTime &&
    currentTime < todaySchedule.closeTime
  ) {
    return {
      isOpen: true,
      reason: `Aberto hoje até ${todaySchedule.closeTime}`,
      todaySchedule,
    };
  }

  return {
    isOpen: false,
    reason: `Horário de hoje: ${todaySchedule.openTime} às ${todaySchedule.closeTime}`,
    todaySchedule,
  };
}
