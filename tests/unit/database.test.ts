import { describe, expect, it } from "vitest";
import { createDatabaseClient } from "@/lib/db/client";
import { runMigrations } from "@/lib/db/migrate";
import { seedInstallation } from "@/lib/db/seed";
import { createDomainEvent } from "@/lib/sync/events";

describe("banco de dados e migrações (PGlite em memória)", () => {
  it("executa migrações com idempotência e persiste instalação e eventos", async () => {
    const db = createDatabaseClient("pglite://memory");

    try {
      const firstRun = await runMigrations(db);
      expect(firstRun.applied).toContain("001_foundation.sql");
      expect(firstRun.applied).toContain("002_establishment_profile.sql");
      expect(firstRun.skipped).toEqual([]);

      // Segunda execução não deve reaplicar migração já registrada
      const secondRun = await runMigrations(db);
      expect(secondRun.applied).toEqual([]);
      expect(secondRun.skipped).toEqual(firstRun.applied);

      // Seed de instalação e consulta real
      await seedInstallation(db);
      const instResult = await db.query<{
        installation_id: string;
        establishment_name: string;
      }>("SELECT installation_id, establishment_name FROM installation_config");

      expect(instResult.rows).toHaveLength(1);
      expect(instResult.rows[0]?.installation_id).toBe("inst_local_dev");

      // Gravação na tabela de outbox e bloqueio de duplicidade por idempotency_key
      const event = createDomainEvent({
        installationId: "inst_local_dev",
        originNodeId: "node_local_01",
        aggregateType: "order",
        eventType: "order.created",
        sequence: 1,
        payload: { totalCents: 5900 },
      });

      await db.query(
        `
        INSERT INTO sync_outbox_events (
          event_id, installation_id, origin_node_id, aggregate_type,
          aggregate_id, event_type, schema_version, idempotency_key,
          payload, sync_status, occurred_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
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

      const outboxRows = await db.query<{ event_id: string }>(
        "SELECT event_id FROM sync_outbox_events",
      );
      expect(outboxRows.rows).toHaveLength(1);
      expect(outboxRows.rows[0]?.event_id).toBe(event.eventId);

      // Tentativa de duplicar a mesma idempotency_key deve falhar no banco
      await expect(
        db.query(
          `
          INSERT INTO sync_outbox_events (
            event_id, installation_id, origin_node_id, aggregate_type,
            aggregate_id, event_type, schema_version, idempotency_key,
            payload, sync_status, occurred_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          `,
          [
            "00000000-0000-4000-8000-000000000099",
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
        ),
      ).rejects.toThrow();
    } finally {
      await db.close();
    }
  });
});
