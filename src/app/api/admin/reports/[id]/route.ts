import { NextResponse } from "next/server";
import { requireRole } from "@/lib/rbac";
import { reportReviewSchema, uuidParamSchema } from "@/lib/request-validation";
import { SafetyModel } from "@/models/safety.model";
import { logAudit } from "@/lib/audit";

type Ctx = { params: Promise<{ id: string }> };
const NO_STORE = { "Cache-Control": "no-store" };

export async function PATCH(req: Request, { params }: Ctx) {
  const auth = await requireRole("moderator");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE });
  const id = uuidParamSchema.safeParse((await params).id);
  if (!id.success) return NextResponse.json({ error: "Invalid report id" }, { status: 400, headers: NO_STORE });
  let body: unknown;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NO_STORE }); }
  const parsed = reportReviewSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid review" }, { status: 400, headers: NO_STORE });
  try {
    const report = await SafetyModel.review(id.data, auth.userId, parsed.data.status, parsed.data.remove_content ?? false);
    if (!report) return NextResponse.json({ error: "Report not found" }, { status: 404, headers: NO_STORE });
    await logAudit({ actorId: auth.userId, action: `report.${parsed.data.status}`, target: `${report.target_type}:${report.target_id}`, meta: { removed: parsed.data.remove_content ?? false } });
    return NextResponse.json({ report }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "Could not update the report." }, { status: 500, headers: NO_STORE });
  }
}
