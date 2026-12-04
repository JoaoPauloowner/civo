import {
  buildIdempotencyKey,
  EntityType,
  generateGlobalId,
  isValidGlobalId,
} from "./identifiers";

export type SyncStatus = "pending" | "synced" | "conflict" | "failed";

export interface DomainEvent<
  TPayload extends Record<string, unknown> = Record<string, unknown>,
> {
  eventId: string;
  installationId: string;
  originNodeId: string;
  aggregateType: EntityType;
  aggregateId: string;
  eventType: string;
  schemaVersion: 1;
  occurredAt: string;
  idempotencyKey: string;
  payload: TPayload;
  syncStatus: SyncStatus;
}

export interface CreateDomainEventInput<
  TPayload extends Record<string, unknown> = Record<string, unknown>,
> {
  installationId: string;
  originNodeId: string;
  aggregateType: EntityType;
  aggregateId?: string;
  eventType: string;
  sequence?: number;
  payload: TPayload;
  occurredAt?: Date;
}

/**
 * Cria um envelope padronizado de evento de domínio pronto para fila de outbox
 * e sincronização futura entre nó local e nuvem.
 */
export function createDomainEvent<
  TPayload extends Record<string, unknown> = Record<string, unknown>,
>(input: CreateDomainEventInput<TPayload>): DomainEvent<TPayload> {
  if (!input.installationId.trim()) {
    throw new Error("installationId é obrigatório.");
  }
  if (!input.originNodeId.trim()) {
    throw new Error("originNodeId é obrigatório.");
  }
  if (!input.eventType.trim()) {
    throw new Error("eventType é obrigatório.");
  }

  const aggregateId = input.aggregateId ?? generateGlobalId();
  if (!isValidGlobalId(aggregateId)) {
    throw new Error("aggregateId deve ser um UUIDv4 válido.");
  }

  const eventId = generateGlobalId();
  const occurredAt = (input.occurredAt ?? new Date()).toISOString();
  const idempotencyKey = buildIdempotencyKey({
    originNodeId: input.originNodeId,
    entityType: input.aggregateType,
    aggregateId,
    action: input.eventType,
    sequence: input.sequence,
  });

  return {
    eventId,
    installationId: input.installationId.trim(),
    originNodeId: input.originNodeId.trim(),
    aggregateType: input.aggregateType,
    aggregateId,
    eventType: input.eventType.trim(),
    schemaVersion: 1,
    occurredAt,
    idempotencyKey,
    payload: input.payload,
    syncStatus: "pending",
  };
}
