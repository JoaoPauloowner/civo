import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { DatabaseClient } from "./client";

export interface MigrationResult {
  applied: string[];
  skipped: string[];
}

const DEFAULT_MIGRATIONS_DIR = path.resolve(process.cwd(), "db", "migrations");

/**
 * Executa todas as migrações SQL pendentes em ordem alfabética dentro de transações.
 * Compatível com PostgreSQL (nuvem/Docker) e PGlite (desenvolvimento leve).
 */
export async function runMigrations(
  client: DatabaseClient,
  migrationsDir: string = DEFAULT_MIGRATIONS_DIR,
): Promise<MigrationResult> {
  await client.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const appliedRows = await client.query<{ version: string }>(
    "SELECT version FROM schema_migrations",
  );
  const alreadyApplied = new Set(appliedRows.rows.map((r) => r.version));

  const applied: string[] = [];
  const skipped: string[] = [];

  for (const file of files) {
    if (alreadyApplied.has(file)) {
      skipped.push(file);
      continue;
    }

    const sql = readFileSync(path.join(migrationsDir, file), "utf-8");

    await client.exec("BEGIN");
    try {
      await client.exec(sql);
      await client.query(
        "INSERT INTO schema_migrations (version) VALUES ($1)",
        [file],
      );
      await client.exec("COMMIT");
      applied.push(file);
    } catch (err) {
      await client.exec("ROLLBACK");
      throw err;
    }
  }

  return { applied, skipped };
}
