// A member's block list. Blocking hides both members' posts and replies from each other
// and stops replies between them.
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/supabase-server";
import { blockCreateSchema } from "@/lib/request-validation";
import { isMissingSafetyTable, SafetyModel } from "@/models/safety.model";

const NO_STORE = { "Cache-Control": "no-store" };
const failure = (error: unknown, fallback: string) =>
  NextResponse.json(
    { error: isMissingSafetyTable(error) ? "Blocking is being set up. Please try again later." : fallback },
    { status: isMissingSafetyTable(error) ? 503 : 500, headers: NO_STORE },
  );

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401, headers: NO_STORE });
  try {
    return NextResponse.json({ blocked: await SafetyModel.listBlocked(user.id) }, { headers: NO_STORE });
  } catch (error) {
    return failure(error, "Could not load your block list.");
  }
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401, headers: NO_STORE });
  let body: unknown;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NO_STORE }); }
  const parsed = blockCreateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid member id" }, { status: 400, headers: NO_STORE });
  if (parsed.data.user_id === user.id) return NextResponse.json({ error: "You can't block yourself." }, { status: 400, headers: NO_STORE });
  try {
    const ok = await SafetyModel.block(user.id, parsed.data.user_id);
    return ok
      ? NextResponse.json({ blocked: parsed.data.user_id }, { status: 201, headers: NO_STORE })
      : NextResponse.json({ error: "Member not found" }, { status: 404, headers: NO_STORE });
  } catch (error) {
    return failure(error, "Could not block this member.");
  }
}
