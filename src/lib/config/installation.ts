export type EstablishmentSegment = "pizzaria" | "lanchonete" | "misto";
export type NodeRole = "cloud" | "local_contingency";

export interface InstallationConfig {
  installationId: string;
  establishmentName: string;
  segment: EstablishmentSegment;
  nodeRole: NodeRole;
  nodeId: string;
  timezone: string;
  currency: string;
  databaseConfigured: boolean;
}

const VALID_SEGMENTS = new Set<EstablishmentSegment>([
  "pizzaria",
  "lanchonete",
  "misto",
]);

const VALID_ROLES = new Set<NodeRole>(["cloud", "local_contingency"]);

/**
 * Lê a configuração independente desta instalação a partir das variáveis de ambiente.
 * Cada estabelecimento possui sua própria instância e configuração, sem multitenancy.
 */
export function getInstallationConfig(
  env: Record<string, string | undefined> = process.env,
): InstallationConfig {
  const rawSegment = env.CIVO_SEGMENT?.trim().toLowerCase();
  const segment: EstablishmentSegment = VALID_SEGMENTS.has(
    rawSegment as EstablishmentSegment,
  )
    ? (rawSegment as EstablishmentSegment)
    : "misto";

  const rawRole = env.CIVO_NODE_ROLE?.trim().toLowerCase();
  const nodeRole: NodeRole = VALID_ROLES.has(rawRole as NodeRole)
    ? (rawRole as NodeRole)
    : "cloud";

  return {
    installationId: env.CIVO_INSTALLATION_ID?.trim() || "inst_local_dev",
    establishmentName:
      env.CIVO_ESTABLISHMENT_NAME?.trim() || "Estabelecimento Piloto",
    segment,
    nodeRole,
    nodeId:
      env.CIVO_NODE_ID?.trim() ||
      (nodeRole === "local_contingency" ? "node_local_01" : "node_cloud_01"),
    timezone: env.CIVO_TIMEZONE?.trim() || "America/Sao_Paulo",
    currency: env.CIVO_CURRENCY?.trim() || "BRL",
    databaseConfigured: Boolean(env.DATABASE_URL?.trim()),
  };
}

export function getTenantConfig(establishmentId: string): InstallationConfig {
  return {
    ...getInstallationConfig(),
    installationId: establishmentId,
  };
}

export function formatSegmentLabel(segment: EstablishmentSegment): string {
  switch (segment) {
    case "pizzaria":
      return "Pizzaria";
    case "lanchonete":
      return "Lanchonete";
    case "misto":
      return "Pizzaria e Lanchonete";
  }
}

export function formatNodeRoleLabel(role: NodeRole): string {
  return role === "cloud" ? "Nuvem (Principal)" : "Nó Local (Contingência)";
}
