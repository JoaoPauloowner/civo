import { getInstallationConfig } from "../config/installation";
import type { DatabaseClient } from "./client";

/**
 * Garante o registro inicial da instalação atual na tabela installation_config.
 */
export async function seedInstallation(client: DatabaseClient): Promise<void> {
  const config = getInstallationConfig();

  await client.query(
    `
    INSERT INTO installation_config (
      installation_id,
      establishment_name,
      segment,
      node_role,
      node_id,
      timezone,
      currency
    ) VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (installation_id) DO UPDATE SET
      establishment_name = EXCLUDED.establishment_name,
      segment = EXCLUDED.segment,
      node_role = EXCLUDED.node_role,
      node_id = EXCLUDED.node_id,
      timezone = EXCLUDED.timezone,
      currency = EXCLUDED.currency,
      updated_at = NOW();
    `,
    [
      config.installationId,
      config.establishmentName,
      config.segment,
      config.nodeRole,
      config.nodeId,
      config.timezone,
      config.currency,
    ],
  );
}
