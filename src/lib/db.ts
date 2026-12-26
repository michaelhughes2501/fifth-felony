import { neon, neonConfig } from "@neondatabase/serverless";

// Local development only: route the Neon driver through a local Neon HTTP proxy
// in front of plain Postgres (see docker-compose.yml). Unset in production.
const localProxy = process.env.NEON_LOCAL_PROXY;
if (localProxy) {
  const base = localProxy.replace(/\/$/, "");
  neonConfig.fetchEndpoint = () => `${base}/sql`;
  neonConfig.wsProxy = () => `${new URL(base).host}/v1`;
  neonConfig.useSecureWebSocket = false;
  neonConfig.pipelineTLS = false;
  neonConfig.pipelineConnect = false;
}

let cachedUrl: string | undefined;
let client: ReturnType<typeof neon> | undefined;

// Aliases: the Neon/Vercel integration may provision prefixed or unpooled
// names. Prefer pooled DATABASE_URL for runtime; unpooled is fallback only.
export function databaseUrlFromEnv(): string | undefined {
  return (
    process.env.DATABASE_URL?.trim() ||
    process.env.FIFTH_FELONY_DATABASE_URL?.trim() ||
    process.env.DATABASE_URL_UNPOOLED?.trim() ||
    undefined
  );
}

function getClient() {
  const connectionString = databaseUrlFromEnv();
  if (!connectionString) throw new Error("Missing env: set DATABASE_URL (pooled) to connect to Neon.");
  if (connectionString !== cachedUrl) {
    cachedUrl = connectionString;
    client = neon(connectionString);
  }
  return client!;
}

export async function query<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  return await getClient().query(text, params) as T[];
}

export async function queryOne<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T | null> {
  return (await query<T>(text, params))[0] ?? null;
}

export async function checkDatabase(): Promise<void> {
  await queryOne<{ ok: number }>("SELECT 1 AS ok");
}

export function isDatabaseConfigured(): boolean {
  const value = databaseUrlFromEnv();
  if (!value || /placeholder|your[-_]database|ep-example/i.test(value)) return false;
  try {
    const url = new URL(value);
    return ["postgres:", "postgresql:"].includes(url.protocol) && Boolean(url.hostname);
  } catch {
    return false;
  }
}

export const DATABASE_NOT_CONFIGURED = "Neon is not configured. Set DATABASE_URL to a PostgreSQL connection string.";

// Neon replacement for the Supabase `handle_new_user` trigger
// (supabase/migrations/20240520000000_setup_schema.sql). That trigger inserted
// `profiles(id, full_name)` from the auth user's metadata and left `role` to the
// column default, which the RBAC migration set to 'resident'. Neon Auth has no
// trigger into this database, so getCurrentUser() in src/lib/neon-auth.ts calls
// this once for every signed-in request. It never changes an existing role and
// only fills in full_name when the profile has none yet.
export async function ensureProfile(userId: string, fullName?: string | null): Promise<void> {
  await query(
    `INSERT INTO profiles(id,full_name,role) VALUES($1,$2,'resident')
     ON CONFLICT(id) DO UPDATE SET full_name=EXCLUDED.full_name
     WHERE profiles.full_name IS NULL AND EXCLUDED.full_name IS NOT NULL`,
    [userId, fullName || null],
  );
}
