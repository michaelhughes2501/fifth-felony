// Admin-only read of usage and audit logs. Ports the Supabase policies
// "usage select admin" and "audit select admin" (both USING is_admin()).
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/rbac";
import { query, isDatabaseConfigured, DATABASE_NOT_CONFIGURED } from "@/lib/db";

const NO_STORE = { "Cache-Control": "no-store" };
const LIMIT = 100;

export async function GET(req: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE });

  const kind = new URL(req.url).searchParams.get("kind") ?? "usage";
  if (kind !== "usage" && kind !== "audit") {
    return NextResponse.json({ error: "kind must be usage or audit" }, { status: 400, headers: NO_STORE });
  }
  if (!isDatabaseConfigured()) return NextResponse.json({ error: DATABASE_NOT_CONFIGURED }, { status: 503, headers: NO_STORE });

  try {
    const rows = kind === "usage"
      ? await query(
          "SELECT id,user_id,feature,provider,model,prompt_tokens,completion_tokens,total_tokens,created_at FROM usage_logs ORDER BY created_at DESC LIMIT $1",
          [LIMIT],
        )
      : await query(
          "SELECT id,actor_id,action,target,meta,created_at FROM audit_logs ORDER BY created_at DESC LIMIT $1",
          [LIMIT],
        );
    return NextResponse.json({ kind, logs: rows }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "Could not load logs" }, { status: 500, headers: NO_STORE });
  }
}
