import { createDatabaseClient, type DatabaseClient } from "./client";

let cachedClient: DatabaseClient | null = null;
let cachedUrl: string | null = null;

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

  if (!cachedClient || cachedUrl !== connectionString) {
    cachedClient = createDatabaseClient(connectionString);
    cachedUrl = connectionString;
  }

  return cachedClient;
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
