// Moderators and admins review open reports.
import { NextResponse } from "next/server";
import { requireRole } from "@/lib/rbac";
import { isMissingSafetyTable, SafetyModel } from "@/models/safety.model";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const auth = await requireRole("moderator");
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers: NO_STORE });
  try {
    return NextResponse.json({ reports: await SafetyModel.listOpen() }, { headers: NO_STORE });
  } catch (error) {
    if (isMissingSafetyTable(error)) return NextResponse.json({ reports: [], setup_needed: true }, { headers: NO_STORE });
    return NextResponse.json({ error: "Could not load reports." }, { status: 500, headers: NO_STORE });
  }
}
