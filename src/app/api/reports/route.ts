// Members report a post, reply or member. Moderators review reports in the provider portal (/admin).
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/supabase-server";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClientIp, reportCreateSchema } from "@/lib/request-validation";
import { isMissingSafetyTable, SafetyModel } from "@/models/safety.model";
import { logAudit } from "@/lib/audit";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401, headers: NO_STORE });
  if (!checkRateLimit(`report:${user.id}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429, headers: { ...NO_STORE, "Retry-After": "3600" } });
  }

  let body: unknown;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NO_STORE }); }
  const parsed = reportCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid report" }, { status: 400, headers: NO_STORE });
  if (parsed.data.target_type === "user" && parsed.data.target_id === user.id) {
    return NextResponse.json({ error: "You can't report yourself." }, { status: 400, headers: NO_STORE });
  }

  try {
    const report = await SafetyModel.report(user.id, parsed.data);
    if (!report) return NextResponse.json({ error: "That item no longer exists." }, { status: 404, headers: NO_STORE });
    await logAudit({ actorId: user.id, action: "report.create", target: `${report.target_type}:${report.target_id}`, meta: { reason: report.reason }, ip: getClientIp(req.headers) });
    return NextResponse.json({ report: { id: report.id, status: report.status } }, { status: 201, headers: NO_STORE });
  } catch (error) {
    const message = isMissingSafetyTable(error) ? "Reporting is being set up. Please email the support address on the Terms page." : "Could not send the report.";
    return NextResponse.json({ error: message }, { status: isMissingSafetyTable(error) ? 503 : 500, headers: NO_STORE });
  }
}
