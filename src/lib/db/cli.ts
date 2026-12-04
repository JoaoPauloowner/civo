import { createDatabaseClient } from "./client";
import { runMigrations } from "./migrate";
import { seedInstallation } from "./seed";

async function main() {
  const command = process.argv[2];
  const databaseUrl =
    process.env.DATABASE_URL?.trim() || "pglite://./.data/civo-db";

  const client = createDatabaseClient(databaseUrl);

  try {
    if (command === "migrate") {
      const res = await runMigrations(client);
      console.log(
        `[db:migrate] driver=${client.driver} aplicadas=${res.applied.length} ignoradas=${res.skipped.length}`,
      );
    } else if (command === "seed") {
      await runMigrations(client);
      await seedInstallation(client);
      console.log(`[db:seed] driver=${client.driver} instalação sincronizada.`);
    } else if (command === "reset") {
      await client.exec(`
        DROP TABLE IF EXISTS sync_outbox_events;
        DROP TABLE IF EXISTS installation_config;
        DROP TABLE IF EXISTS schema_migrations;
      `);
      const res = await runMigrations(client);
      await seedInstallation(client);
      console.log(
        `[db:reset] driver=${client.driver} banco reiniciado e migrado (${res.applied.length} migrações).`,
      );
    } else {
      console.error("Uso: cli.ts <migrate|seed|reset>");
      process.exitCode = 1;
    }
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error("[db:cli] Erro:", err);
  process.exit(1);
});
