import { Pool } from "pg";

let pool: Pool | null = null;

export interface DatabaseHealth {
  configured: boolean;
  status: "connected" | "unavailable" | "not_configured";
  latencyMs?: number;
  error?: string;
}

export function getDatabasePool(): Pool | null {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    return null;
  }

  if (!pool) {
    pool = new Pool({
      connectionString,
      max: 5,
      connectionTimeoutMillis: 3000,
    });
  }

  return pool;
}

/**
 * Verifica a conectividade real com o PostgreSQL quando DATABASE_URL está configurada.
 * Não simula conexão quando não há banco configurado.
 */
export async function checkDatabaseHealth(): Promise<DatabaseHealth> {
  const activePool = getDatabasePool();
  if (!activePool) {
    return {
      configured: false,
      status: "not_configured",
    };
  }

  const start = Date.now();
  try {
    await activePool.query("SELECT 1");
    return {
      configured: true,
      status: "connected",
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    return {
      configured: true,
      status: "unavailable",
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : "Erro desconhecido no banco",
    };
  }
}
