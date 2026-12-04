import { describe, expect, it } from "vitest";
import { createDomainEvent } from "@/lib/sync/events";
import {
  buildIdempotencyKey,
  formatNodeOrderCode,
  generateGlobalId,
  isValidGlobalId,
} from "@/lib/sync/identifiers";

describe("identificadores e eventos de sincronização", () => {
  it("gera UUIDv4 válidos e distintos", () => {
    const id1 = generateGlobalId();
    const id2 = generateGlobalId();

    expect(isValidGlobalId(id1)).toBe(true);
    expect(isValidGlobalId(id2)).toBe(true);
    expect(id1).not.toBe(id2);
  });

  it("gera código curto de pedido com prefixo do nó para evitar colisão", () => {
    expect(formatNodeOrderCode("node_cloud_01", 7)).toBe("C01-0007");
    expect(formatNodeOrderCode("node_local_02", 42)).toBe("L02-0042");
  });

  it("gera chave de idempotência determinística", () => {
    const aggId = generateGlobalId();
    const key = buildIdempotencyKey({
      originNodeId: "node_local_01",
      entityType: "order",
      aggregateId: aggId,
      action: "order.created",
      sequence: 1,
    });

    expect(key).toBe(`node_local_01:order:${aggId}:order_created:1`);
  });

  it("cria envelope de evento de domínio com status pending", () => {
    const event = createDomainEvent({
      installationId: "inst_piloto_01",
      originNodeId: "node_local_01",
      aggregateType: "order",
      eventType: "order.created",
      sequence: 1,
      payload: { channel: "balcao", totalCents: 4500 },
      occurredAt: new Date("2026-12-04T12:00:00.000Z"),
    });

    expect(isValidGlobalId(event.eventId)).toBe(true);
    expect(isValidGlobalId(event.aggregateId)).toBe(true);
    expect(event.installationId).toBe("inst_piloto_01");
    expect(event.originNodeId).toBe("node_local_01");
    expect(event.schemaVersion).toBe(1);
    expect(event.syncStatus).toBe("pending");
    expect(event.occurredAt).toBe("2026-12-04T12:00:00.000Z");
    expect(event.idempotencyKey).toContain("node_local_01:order:");
  });
});
