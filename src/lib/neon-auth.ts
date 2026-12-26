import { createNeonAuth } from "@neon/auth/next/server";
import { cache } from "react";
import { ensureProfile, isDatabaseConfigured } from "@/lib/db";

export const NEON_AUTH_NOT_CONFIGURED =
  "Neon Auth is not configured. Set NEON_AUTH_BASE_URL and NEON_AUTH_COOKIE_SECRET (32+ characters).";

// Aliases: prefixed names from the Neon/Vercel integration, and SESSION_SECRET
// as the cookie-secret alias. Canonical names are preferred.
export function neonAuthBaseUrl(): string | undefined {
  return process.env.NEON_AUTH_BASE_URL?.trim() || process.env.FIFTH_FELONY_NEON_AUTH_BASE_URL?.trim() || undefined;
}
export function neonAuthCookieSecret(): string | undefined {
  return (
    process.env.NEON_AUTH_COOKIE_SECRET?.trim() ||
    process.env.FIFTH_FELONY_NEON_AUTH_COOKIE_SECRET?.trim() ||
    process.env.SESSION_SECRET?.trim() ||
    undefined
  );
}

export function isNeonAuthConfigured(): boolean {
  return Boolean(neonAuthBaseUrl() && (neonAuthCookieSecret()?.length ?? 0) >= 32);
}

export const getNeonAuth = cache(() => {
  const baseUrl = neonAuthBaseUrl();
  const secret = neonAuthCookieSecret();
  if (!baseUrl || !secret || secret.length < 32) throw new Error(NEON_AUTH_NOT_CONFIGURED);
  return createNeonAuth({ baseUrl, cookies: { secret } });
});

export type AppUser = {
  id: string;
  email: string;
  user_metadata: { full_name: string; name: string };
};

// Users whose profile row this server instance has already created or confirmed.
// It only saves a database round trip; ensureProfile is safe to repeat.
const provisionedProfiles = new Set<string>();
const MAX_REMEMBERED_PROFILES = 10_000;

// Creates the user's `profiles` row if it is missing, replacing the Supabase
// `handle_new_user` trigger. Every table that stores a user's data references
// profiles(id), so this must run before a brand-new user's first write.
export async function provisionProfile(user: AppUser): Promise<void> {
  if (provisionedProfiles.has(user.id) || !isDatabaseConfigured()) return;
  await ensureProfile(user.id, user.user_metadata.full_name || null);
  if (provisionedProfiles.size >= MAX_REMEMBERED_PROFILES) provisionedProfiles.clear();
  provisionedProfiles.add(user.id);
}

// After an account is deleted, its profile row must be recreated if the same sign-in comes back.
export function forgetProvisionedProfile(userId: string): void {
  provisionedProfiles.delete(userId);
}

// Test hook: forget which profiles were provisioned.
export function resetProvisionedProfiles(): void {
  provisionedProfiles.clear();
}

// Server-side session lookup. Returns null when Neon Auth is not configured or nobody is signed in.
// Every signed-in request goes through here, so the profile row is created once, centrally.
export async function getCurrentUser(): Promise<AppUser | null> {
  if (!isNeonAuthConfigured()) return null;
  const { data } = await getNeonAuth().getSession();
  const user = data?.user;
  if (!user) return null;
  const appUser: AppUser = { id: user.id, email: user.email, user_metadata: { full_name: user.name, name: user.name } };
  try {
    await provisionProfile(appUser);
  } catch (error) {
    // The request's own database work reports the failure; keep the session usable.
    console.error("Could not create the profile for the signed-in user:", error instanceof Error ? error.message : error);
  }
  return appUser;
}
