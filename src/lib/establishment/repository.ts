import type { InstallationConfig } from "../config/installation";
import type { DatabaseClient } from "../db/client";
import { createDomainEvent } from "../sync/events";
import { generateGlobalId } from "../sync/identifiers";
import {
  createDefaultEstablishmentInput,
  type DeliveryArea,
  type EstablishmentAddress,
  type EstablishmentProfile,
  type EstablishmentProfileInput,
  type OperatingDaySchedule,
} from "./schema";

interface EstablishmentRow {
  [column: string]: unknown;
  installation_id: string;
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

export async function getEstablishmentProfile(
  client: DatabaseClient,
  config: InstallationConfig,
): Promise<EstablishmentProfile> {
  const result = await client.query<EstablishmentRow>(
    `
    SELECT
      installation_id, trade_name, legal_name, document_number, phone,
      address, operating_hours, default_prep_minutes, pickup_enabled,
      delivery_enabled, default_delivery_fee_cents, minimum_order_cents,
      delivery_areas, is_manually_closed, closure_reason, updated_at
    FROM establishment_profile
    WHERE installation_id = $1
    LIMIT 1
    `,
    [config.installationId],
  );

  const row = result.rows[0];
  if (!row) {
    return {
      installationId: config.installationId,
      persisted: false,
      updatedAt: null,
      ...createDefaultEstablishmentInput(config.establishmentName),
    };
  }

  return {
    installationId: row.installation_id,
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

export async function upsertEstablishmentProfile(
  client: DatabaseClient,
  config: InstallationConfig,
  data: EstablishmentProfileInput,
): Promise<EstablishmentProfile> {
  const aggregateId = generateGlobalId();
  const event = createDomainEvent({
    installationId: config.installationId,
    originNodeId: config.nodeId,
    aggregateType: "establishment",
    aggregateId,
    eventType: "establishment.updated",
    payload: {
      tradeName: data.tradeName,
      pickupEnabled: data.pickupEnabled,
      deliveryEnabled: data.deliveryEnabled,
      isManuallyClosed: data.isManuallyClosed,
    },
  });

  const defaultSlug = config.installationId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

  await client.exec("BEGIN");
  try {
    const res = await client.query<EstablishmentRow>(
      `
      INSERT INTO establishment_profile (
        installation_id, slug, trade_name, legal_name, document_number, phone,
        address, operating_hours, default_prep_minutes, pickup_enabled,
        delivery_enabled, default_delivery_fee_cents, minimum_order_cents,
        delivery_areas, is_manually_closed, closure_reason, updated_at
      ) VALUES (
        $1, $16, $2, $3, $4, $5,
        $6::jsonb, $7::jsonb, $8, $9,
        $10, $11, $12,
        $13::jsonb, $14, $15, NOW()
      )
      ON CONFLICT (installation_id) DO UPDATE SET
        slug = COALESCE(NULLIF(establishment_profile.slug, ''), EXCLUDED.slug),
        trade_name = EXCLUDED.trade_name,
        legal_name = EXCLUDED.legal_name,
        document_number = EXCLUDED.document_number,
        phone = EXCLUDED.phone,
        address = EXCLUDED.address,
        operating_hours = EXCLUDED.operating_hours,
        default_prep_minutes = EXCLUDED.default_prep_minutes,
        pickup_enabled = EXCLUDED.pickup_enabled,
        delivery_enabled = EXCLUDED.delivery_enabled,
        default_delivery_fee_cents = EXCLUDED.default_delivery_fee_cents,
        minimum_order_cents = EXCLUDED.minimum_order_cents,
        delivery_areas = EXCLUDED.delivery_areas,
        is_manually_closed = EXCLUDED.is_manually_closed,
        closure_reason = EXCLUDED.closure_reason,
        updated_at = NOW()
      RETURNING
        installation_id, trade_name, legal_name, document_number, phone,
        address, operating_hours, default_prep_minutes, pickup_enabled,
        delivery_enabled, default_delivery_fee_cents, minimum_order_cents,
        delivery_areas, is_manually_closed, closure_reason, updated_at
      `,
      [
        config.installationId,
        data.tradeName,
        data.legalName,
        data.documentNumber,
        data.phone,
        JSON.stringify(data.address),
        JSON.stringify(data.operatingHours),
        data.defaultPrepMinutes,
        data.pickupEnabled,
        data.deliveryEnabled,
        data.defaultDeliveryFeeCents,
        data.minimumOrderCents,
        JSON.stringify(data.deliveryAreas),
        data.isManuallyClosed,
        data.closureReason,
        defaultSlug,
      ],
    );

    await client.query(
      `
      INSERT INTO sync_outbox_events (
        event_id, installation_id, origin_node_id, aggregate_type,
        aggregate_id, event_type, schema_version, idempotency_key,
        payload, sync_status, occurred_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11)
      `,
      [
        event.eventId,
        event.installationId,
        event.originNodeId,
        event.aggregateType,
        event.aggregateId,
        event.eventType,
        event.schemaVersion,
        event.idempotencyKey,
        JSON.stringify(event.payload),
        event.syncStatus,
        event.occurredAt,
      ],
    );

    await client.exec("COMMIT");

    const row = res.rows[0];
    return {
      installationId: row.installation_id,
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
  } catch (err) {
    await client.exec("ROLLBACK");
    throw err;
  }
}
