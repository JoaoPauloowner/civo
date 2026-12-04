import { createDatabaseClient, type DatabaseClient } from "./client";

const globalForDb = globalThis as unknown as {
  __civoDbClient?: DatabaseClient;
  __civoDbUrl?: string;
};

export interface DatabaseHealth {
  configured: boolean;
  driver?: "pg" | "pglite";
  status: "connected" | "unavailable" | "not_configured";
  latencyMs?: number;
  error?: string;
}

export function getDatabaseClient(): DatabaseClient | null {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    return null;
  }

  if (
    !globalForDb.__civoDbClient ||
    globalForDb.__civoDbUrl !== connectionString
  ) {
    globalForDb.__civoDbClient = createDatabaseClient(connectionString);
    globalForDb.__civoDbUrl = connectionString;
  }

  return globalForDb.__civoDbClient;
}

/**
 * Verifica a conectividade real com o banco (PostgreSQL ou PGlite local)
 * quando DATABASE_URL está configurada.
 */
export async function checkDatabaseHealth(): Promise<DatabaseHealth> {
  const client = getDatabaseClient();
  if (!client) {
    return {
      configured: false,
      status: "not_configured",
    };
  }

  const start = Date.now();
  try {
    await client.query("SELECT 1");
    return {
      configured: true,
      driver: client.driver,
      status: "connected",
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    return {
      configured: true,
      driver: client.driver,
      status: "unavailable",
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : "Erro desconhecido no banco",
    };
  }
}
