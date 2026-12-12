// Removes a member's sign-in record from Neon Auth when they delete their account,
// so their email and password are gone too, not only their app data.
//
// Settings (environment variables; the first two turn it on):
//   NEON_API_KEY      a Neon API key that can manage this project
//   NEON_PROJECT_ID   the Open Road Neon project id
//   NEON_BRANCH_ID    optional: the branch that holds Neon Auth (br-...)
//
// Without them, account deletion still removes all app data, and the server logs
// that the sign-in record has to be removed in the Neon console.

type Env = Record<string, string | undefined>;
type Fetch = typeof fetch;

export interface AuthAccounts {
  enabled: boolean;
  /** Returns true when the sign-in record is gone (or never existed). */
  remove(userId: string): Promise<boolean>;
}

export function createAuthAccounts(env: Env = process.env, fetchImpl: Fetch = fetch): AuthAccounts {
  const apiKey = env.NEON_API_KEY?.trim();
  const projectId = env.NEON_PROJECT_ID?.trim();
  const branchId = env.NEON_BRANCH_ID?.trim();

  if (!apiKey || !projectId) {
    return {
      enabled: false,
      async remove(userId) {
        console.warn(`[account] app data deleted; remove Neon Auth user ${userId} in the Neon console (NEON_API_KEY not set)`);
        return false;
      },
    };
  }

  const base = `https://console.neon.tech/api/v2/projects/${encodeURIComponent(projectId)}`;
  const scope = branchId ? `/branches/${encodeURIComponent(branchId)}` : "";

  return {
    enabled: true,
    async remove(userId) {
      try {
        const res = await fetchImpl(`${base}${scope}/auth/users/${encodeURIComponent(userId)}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
        });
        if (res.ok || res.status === 404) return true;
        console.error(`[account] Neon Auth refused to delete user ${userId}: HTTP ${res.status}`);
        return false;
      } catch (error) {
        console.error(`[account] could not reach Neon Auth to delete user ${userId}:`, error instanceof Error ? error.message : error);
        return false;
      }
    },
  };
}
