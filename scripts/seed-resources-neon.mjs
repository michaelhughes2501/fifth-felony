import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Pool, neonConfig } from "@neondatabase/serverless";

// Local development only (docker-compose.yml): talk to plain Postgres through a
// local Neon proxy. Unset in production.
if (process.env.NEON_LOCAL_PROXY) {
  const base = process.env.NEON_LOCAL_PROXY.replace(/\/$/, "");
  neonConfig.fetchEndpoint = () => `${base}/sql`;
  neonConfig.wsProxy = () => `${new URL(base).host}/v1`;
  neonConfig.useSecureWebSocket = false;
  neonConfig.pipelineTLS = false;
  neonConfig.pipelineConnect = false;
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is required to seed Neon resources.");

const pool = new Pool({ connectionString, max: 1 });
try {
  const sql = await readFile(resolve(process.cwd(), "neon/seed.sql"), "utf8");
  await pool.query(sql);
  console.log("Neon resource seed complete.");
} finally {
  await pool.end();
}
