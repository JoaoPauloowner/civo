import { mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";

export interface QueryResultRow {
  [column: string]: unknown;
}

export interface QueryResult<T extends QueryResultRow = QueryResultRow> {
  rows: T[];
  rowCount: number | null;
}

export interface DatabaseClient {
  readonly driver: "pg" | "pglite";
  query<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    params?: unknown[],
  ): Promise<QueryResult<T>>;
  exec(sql: string): Promise<void>;
  close(): Promise<void>;
}

export function createDatabaseClient(databaseUrl: string): DatabaseClient {
  const url = databaseUrl.trim();
  if (!url) {
    throw new Error("DATABASE_URL não pode ser vazia.");
  }

  if (url.startsWith("pglite://")) {
    const target = url.slice("pglite://".length);
    const isMemory = target === "memory" || target === ":memory:";

    if (!isMemory) {
      const resolved = path.resolve(process.cwd(), target);
      mkdirSync(resolved, { recursive: true });
    }

    const pglite = isMemory
      ? new PGlite()
      : new PGlite(path.resolve(process.cwd(), target));

    return {
      driver: "pglite",
      async query<T extends QueryResultRow = QueryResultRow>(
        sql: string,
        params: unknown[] = [],
      ): Promise<QueryResult<T>> {
        const res = await pglite.query<T>(sql, params);
        return {
          rows: res.rows,
          rowCount: res.affectedRows ?? res.rows.length,
        };
      },
      async exec(sql: string): Promise<void> {
        await pglite.exec(sql);
      },
      async close(): Promise<void> {
        await pglite.close();
      },
    };
  }

  if (url.startsWith("postgresql://") || url.startsWith("postgres://")) {
    const pool = new Pool({
      connectionString: url,
      max: 5,
      connectionTimeoutMillis: 3000,
    });

    return {
      driver: "pg",
      async query<T extends QueryResultRow = QueryResultRow>(
        sql: string,
        params: unknown[] = [],
      ): Promise<QueryResult<T>> {
        const res = await pool.query<T>(sql, params);
        return {
          rows: res.rows,
          rowCount: res.rowCount,
        };
      },
      async exec(sql: string): Promise<void> {
        await pool.query(sql);
      },
      async close(): Promise<void> {
        await pool.end();
      },
    };
  }

  throw new Error(
    "DATABASE_URL inválida. Use postgresql://... ou pglite://...",
  );
}
