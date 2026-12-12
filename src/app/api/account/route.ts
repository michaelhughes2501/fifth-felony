// In-app account deletion (Google Play requires it). Deletes the member's posts, replies,
// cases, check-ins, applications, chats and profile, then their Neon Auth sign-in record.
import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/supabase-server";
import { accountDeleteSchema, getClientIp } from "@/lib/request-validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { forgetProvisionedProfile } from "@/lib/neon-auth";
import { createAuthAccounts } from "@/lib/auth-accounts";
import { SafetyModel } from "@/models/safety.model";

const NO_STORE = { "Cache-Control": "no-store" };

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401, headers: NO_STORE });
  if (!checkRateLimit(`account-delete:${getClientIp(req.headers)}`, 5, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429, headers: { ...NO_STORE, "Retry-After": "3600" } });
  }
  let body: unknown;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON body" }, { status: 400, headers: NO_STORE }); }
  if (!accountDeleteSchema.safeParse(body).success) {
    return NextResponse.json({ error: 'Type DELETE to confirm.' }, { status: 400, headers: NO_STORE });
  }

  try {
    await SafetyModel.deleteAccountData(user.id);
    forgetProvisionedProfile(user.id);
  } catch {
    return NextResponse.json({ error: "Could not delete your account. Nothing was removed; please try again." }, { status: 500, headers: NO_STORE });
  }
  const signInRemoved = await createAuthAccounts().remove(user.id);
  return NextResponse.json({ deleted: true, sign_in_removed: signInRemoved }, { headers: NO_STORE });
}
