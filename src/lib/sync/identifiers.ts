import { randomUUID } from "node:crypto";

export type EntityType =
  | "order"
  | "menu"
  | "establishment"
  | "kitchen"
  | "delivery";

const UUID_V4_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Gera um identificador global único (UUIDv4) seguro para criação distribuída
 * entre nuvem e nó local sem colisão.
 */
export function generateGlobalId(): string {
  return randomUUID();
}

export function isValidGlobalId(value: string): boolean {
  return UUID_V4_REGEX.test(value);
}

/**
 * Gera uma chave de idempotência determinística para evitar duplicidade
 * em reenvios de rede ou replay da fila de sincronização.
 */
export function buildIdempotencyKey(params: {
  originNodeId: string;
  entityType: EntityType;
  aggregateId: string;
  action: string;
  sequence?: number;
}): string {
  const node = sanitizeSegment(params.originNodeId);
  const action = sanitizeSegment(params.action);
  const seq =
    typeof params.sequence === "number" ? `:${params.sequence}` : "";
  return `${node}:${params.entityType}:${params.aggregateId}:${action}${seq}`;
}

/**
 * Gera um código curto legível para impressão/cozinha com prefixo do nó de origem,
 * evitando conflito visual quando pedidos forem criados offline e online em paralelo.
 * Exemplo: C1-0042 (nuvem) ou L1-0042 (local).
 */
export function formatNodeOrderCode(
  originNodeId: string,
  localSequence: number,
): string {
  if (!Number.isInteger(localSequence) || localSequence < 1) {
    throw new Error("localSequence deve ser um inteiro positivo.");
  }

  const normalized = originNodeId.toLowerCase();
  const prefix = normalized.includes("local") ? "L" : "C";
  const numericSuffixMatch = normalized.match(/(\d+)$/);
  const nodeNumber = numericSuffixMatch ? numericSuffixMatch[1] : "1";
  const paddedSeq = String(localSequence).padStart(4, "0");

  return `${prefix}${nodeNumber}-${paddedSeq}`;
}

function sanitizeSegment(value: string): string {
  const trimmed = value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_");
  if (!trimmed) {
    throw new Error("Segmento de identificador não pode ser vazio.");
  }
  return trimmed;
}
