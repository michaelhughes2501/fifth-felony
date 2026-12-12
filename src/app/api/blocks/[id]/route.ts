import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/supabase-server";
import { uuidParamSchema } from "@/lib/request-validation";
import { SafetyModel } from "@/models/safety.model";

type Ctx = { params: Promise<{ id: string }> };
const NO_STORE = { "Cache-Control": "no-store" };

export async function DELETE(_req: Request, { params }: Ctx) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401, headers: NO_STORE });
  const parsed = uuidParamSchema.safeParse((await params).id);
  if (!parsed.success) return NextResponse.json({ error: "Invalid member id" }, { status: 400, headers: NO_STORE });
  try {
    await SafetyModel.unblock(user.id, parsed.data);
    return NextResponse.json({ unblocked: parsed.data }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "Could not unblock this member." }, { status: 500, headers: NO_STORE });
  }
}
