// Server-side auth facade. Kept so existing controllers keep their call shape; the
// implementation is Neon Auth (see src/lib/neon-auth.ts).
import { getCurrentUser, isNeonAuthConfigured, NEON_AUTH_NOT_CONFIGURED, type AppUser } from "@/lib/neon-auth";

export const isSupabaseConfigured = isNeonAuthConfigured;
export const SUPABASE_NOT_CONFIGURED = NEON_AUTH_NOT_CONFIGURED;

// The signed-in user, or null when signed out, unconfigured or the session lookup fails.
// getCurrentUser() has already created the user's profile row (the old handle_new_user trigger).
export async function getSessionUser(): Promise<AppUser | null> {
  const { data: { user } } = await createClient().auth.getUser();
  return user;
}

export function createClient() {
  return {
    auth: {
      async getUser() {
        try {
          const user = await getCurrentUser();
          return { data: { user }, error: null };
        } catch (error) {
          return { data: { user: null }, error };
        }
      },
    },
  };
}
