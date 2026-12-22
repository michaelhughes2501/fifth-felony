// Checks the two pieces of the Supabase -> Neon move that used to live in the database:
//  1. the handle_new_user trigger (now getCurrentUser() -> provisionProfile() -> ensureProfile()), and
//  2. the row-level security policies and is_admin() (now enforced by the app's queries and rbac.ts).
//
// The real route handlers, controllers, models, src/lib/db.ts and src/lib/neon-auth.ts run unchanged.
// Only two things are replaced: the Neon HTTP driver is pointed at an in-memory PGlite Postgres loaded
// with neon/migrations/*.sql (so foreign keys and constraints are real), and the Neon Auth session
// is a test double. Nothing here connects to a real database.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const harness = vi.hoisted(() => ({
  db: null as null | { query: (text: string, params?: unknown[]) => Promise<{ rows: unknown[] }> },
  user: null as null | { id: string; email: string; name: string },
}));

vi.mock("@neondatabase/serverless", () => ({
  neonConfig: {},
  neon: () => ({
    query: async (text: string, params: unknown[] = []) => (await harness.db!.query(text, params)).rows,
  }),
}));

vi.mock("@neon/auth/next/server", () => ({
  createNeonAuth: () => ({
    getSession: async () => ({ data: harness.user ? { user: harness.user } : null }),
  }),
}));

import { resetProvisionedProfiles } from "@/lib/neon-auth";
import { isAdmin } from "@/lib/rbac";
import { getOrCreateConversation, listMessages, saveMessage } from "@/lib/conversations";
import { logUsage } from "@/lib/usage";
import { CaseModel } from "@/models/case.model";
import { GET as listCases, POST as createCase } from "@/app/api/cases/route";
import { DELETE as deleteCase, PUT as updateCase } from "@/app/api/cases/[id]/route";
import { GET as getRollCall, POST as postRollCall } from "@/app/api/roll-call/route";
import { GET as getMentalHealth } from "@/app/api/mental-health/route";
import { GET as getResidentDashboard } from "@/app/api/resident-dashboard/route";
import { GET as listApplications, POST as createApplication } from "@/app/api/applications/route";
import { DELETE as deleteApplication, PATCH as updateApplication } from "@/app/api/applications/[id]/route";
import { POST as createPost } from "@/app/api/community/route";
import { DELETE as deletePost, PATCH as updatePost } from "@/app/api/community/[id]/route";
import { GET as getAdminLogs } from "@/app/api/admin/logs/route";

let pg: PGlite;

// pgvector and pgcrypto are not bundled with PGlite. Neither is needed here: gen_random_uuid() is
// built into Postgres 13+, and the knowledge-base table (the only vector user) is not under test.
function loadMigrations(): string {
  const dir = join(process.cwd(), "neon", "migrations");
  return readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => readFileSync(join(dir, name), "utf8"))
    .join("\n")
    .replace(/CREATE EXTENSION[^;]*;/gi, "")
    // \r?\n: on Windows, git may check the .sql files out with CRLF line endings.
    .replace(/CREATE TABLE IF NOT EXISTS knowledge_docs[\s\S]*?\$\$;\r?\n/, "");
}

const sql = async <T = Record<string, unknown>>(text: string, params: unknown[] = []) =>
  (await pg.query<T>(text, params)).rows;

const signInAs = (id: string, name = "Test Person") => {
  harness.user = { id, email: `${id.slice(0, 8)}@example.test`, name };
};
const signOut = () => {
  harness.user = null;
};
const json = (method: string, body?: unknown) =>
  new Request("http://localhost/api/test", {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }) as never;
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

// Creates a profile the way a returning user already has one.
async function existingUser(role = "resident", name = "Existing Person"): Promise<string> {
  const id = randomUUID();
  await sql("INSERT INTO profiles(id,full_name,role) VALUES($1,$2,$3)", [id, name, role]);
  return id;
}

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "postgresql://app@db.internal.test/app");
  vi.stubEnv("NEON_AUTH_BASE_URL", "https://auth.internal.test");
  vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "x".repeat(32));
  pg = new PGlite();
  await pg.exec(loadMigrations());
  harness.db = pg;
}, 60_000);

afterAll(async () => {
  vi.unstubAllEnvs();
  await pg?.close();
});

beforeEach(async () => {
  signOut();
  resetProvisionedProfiles();
  await pg.exec("TRUNCATE profiles, jobs CASCADE");
});

describe("profile creation (replaces the handle_new_user trigger)", () => {
  it("without a profile row, a user's first write is rejected by the foreign key", async () => {
    await expect(
      CaseModel.create(randomUUID(), { case_number: "A-1", court: "District", case_type: "criminal", status: "open" }),
    ).rejects.toThrow(/foreign key/i);
  });

  it("a brand-new user's first write succeeds and the profile gets the trigger's defaults", async () => {
    const id = randomUUID();
    signInAs(id, "Jordan Rivers");
    expect(await sql("SELECT 1 FROM profiles WHERE id=$1", [id])).toHaveLength(0);

    const res = await createCase(json("POST", { case_number: "24CR0001", court: "Denver County Court" }));
    expect(res.status).toBe(201);

    const [profile] = await sql<{ full_name: string; role: string }>("SELECT full_name, role FROM profiles WHERE id=$1", [id]);
    expect(profile).toEqual({ full_name: "Jordan Rivers", role: "resident" });
  });

  it("works for first writes on other tables too (check-in, community post, application)", async () => {
    const [job] = await sql<{ id: string }>("INSERT INTO jobs(title,company) VALUES('Cook','Kitchen') RETURNING id");

    signInAs(randomUUID());
    expect((await postRollCall(json("POST", { status: "steady", mood_score: 4 }))).status).toBe(201);

    signInAs(randomUUID());
    expect((await createPost(json("POST", { title: "Hello", body: "First post" }))).status).toBe(201);

    const applicant = await existingUser();
    signInAs(applicant);
    expect((await createApplication(json("POST", { job_id: job.id }))).status).toBe(201);
    expect((await createApplication(json("POST", { job_id: job.id }))).status).toBe(409);
  });

  it("never changes an existing user's role or name", async () => {
    const id = await existingUser("admin", "Chosen Name");
    signInAs(id, "Name From Auth");
    await listCases();
    const [profile] = await sql<{ full_name: string; role: string }>("SELECT full_name, role FROM profiles WHERE id=$1", [id]);
    expect(profile).toEqual({ full_name: "Chosen Name", role: "admin" });
  });
});

describe("legal cases are private to their owner", () => {
  it("another user cannot list, change or delete them", async () => {
    const owner = await existingUser();
    const other = await existingUser();
    signInAs(owner);
    const created = await (await createCase(json("POST", { case_number: "CASE-9", court: "Arapahoe" }))).json();
    const caseId = created.case.id as string;

    signInAs(other);
    expect((await (await listCases()).json()).cases).toEqual([]);
    expect((await updateCase(json("PUT", { case_number: "HIJACKED", court: "X" }), ctx(caseId))).status).toBe(404);
    expect((await deleteCase(json("DELETE"), ctx(caseId))).status).toBe(404);

    const rows = await sql<{ case_number: string }>("SELECT case_number FROM legal_cases WHERE id=$1", [caseId]);
    expect(rows).toEqual([{ case_number: "CASE-9" }]);

    signInAs(owner);
    expect((await (await listCases()).json()).cases).toHaveLength(1);
  });
});

describe("daily check-ins are private to their owner", () => {
  it("another user sees none of them in roll call or mental-health history", async () => {
    const owner = await existingUser();
    const other = await existingUser();
    signInAs(owner);
    expect((await postRollCall(json("POST", { status: "needs_support", mood_score: 2, notes: "rough day" }))).status).toBe(201);

    signInAs(other);
    const rollCall = await (await getRollCall()).json();
    expect(rollCall.today).toBeNull();
    expect(rollCall.history).toEqual([]);
    expect((await (await getMentalHealth()).json()).checkins).toEqual([]);

    signInAs(owner);
    expect((await (await getMentalHealth()).json()).checkins).toHaveLength(1);
  });
});

describe("chat conversations and messages are private to their owner", () => {
  it("another user cannot reuse, write into or read someone else's conversation", async () => {
    const owner = await existingUser();
    const other = await existingUser();
    const convo = await getOrCreateConversation(owner, null, "Help with my resume");
    expect(convo).toBeTruthy();
    await saveMessage(owner, convo, "user", "private message");

    // Passing the owner's conversation id gets the other user a fresh conversation of their own.
    const otherConvo = await getOrCreateConversation(other, convo, "hi");
    expect(otherConvo).toBeTruthy();
    expect(otherConvo).not.toBe(convo);

    await saveMessage(other, convo, "user", "injected");
    expect(await listMessages(other, convo)).toEqual([]);

    const ownerView = await listMessages(owner, convo);
    expect(ownerView.map((m) => m.content)).toEqual(["private message"]);
  });
});

describe("job applications are private to their owner", () => {
  it("another user cannot list, change or delete them", async () => {
    const [job] = await sql<{ id: string }>("INSERT INTO jobs(title,company) VALUES('Welder','Shop') RETURNING id");
    const owner = await existingUser();
    const other = await existingUser();
    signInAs(owner);
    const appId = (await (await createApplication(json("POST", { job_id: job.id }))).json()).application.id as string;

    signInAs(other);
    expect((await (await listApplications()).json()).applications).toEqual([]);
    expect((await updateApplication(json("PATCH", { status: "closed" }), ctx(appId))).status).toBe(404);
    expect((await deleteApplication(json("DELETE"), ctx(appId))).status).toBe(404);

    expect(await sql("SELECT status FROM job_applications WHERE id=$1", [appId])).toEqual([{ status: "interested" }]);
  });
});

describe("community posts can only be changed by their author", () => {
  it("another user gets 404 and the post is unchanged", async () => {
    const author = await existingUser();
    const other = await existingUser();
    signInAs(author);
    const postId = (await (await createPost(json("POST", { title: "Mine", body: "Original" }))).json()).post.id as string;

    signInAs(other);
    expect((await updatePost(json("PATCH", { body: "Edited" }), ctx(postId))).status).toBe(404);
    expect((await deletePost(json("DELETE"), ctx(postId))).status).toBe(404);
    expect(await sql("SELECT body FROM community_posts WHERE id=$1", [postId])).toEqual([{ body: "Original" }]);
  });
});

describe("admin-only actions (is_admin)", () => {
  it("refuses signed-out users, residents and moderators; allows admins", async () => {
    expect((await getAdminLogs(new Request("http://localhost/api/admin/logs"))).status).toBe(401);

    signInAs(await existingUser("resident"));
    expect((await getAdminLogs(new Request("http://localhost/api/admin/logs?kind=audit"))).status).toBe(403);
    expect(await isAdmin()).toBe(false);

    signInAs(await existingUser("moderator"));
    expect((await getAdminLogs(new Request("http://localhost/api/admin/logs"))).status).toBe(403);
    expect(await isAdmin()).toBe(false);

    signInAs(await existingUser("admin"));
    const res = await getAdminLogs(new Request("http://localhost/api/admin/logs?kind=usage"));
    expect(res.status).toBe(200);
    expect(await isAdmin()).toBe(true);

    signInAs(await existingUser("super_admin"));
    expect(await isAdmin()).toBe(true);
  });

  it("a brand-new user is a resident, not an admin", async () => {
    signInAs(randomUUID());
    expect(await isAdmin()).toBe(false);
    expect((await getAdminLogs(new Request("http://localhost/api/admin/logs"))).status).toBe(403);
  });
});

describe("usage logs only record signed-in users", () => {
  it("skips anonymous usage and records the session user's", async () => {
    const user = await existingUser();
    await logUsage({ userId: null, feature: "chat", provider: "test", model: "m" });
    await logUsage({ userId: user, feature: "chat", provider: "test", model: "m" });
    expect(await sql("SELECT user_id FROM usage_logs")).toEqual([{ user_id: user }]);
  });
});

describe("resident dashboard after a check-in", () => {
  it("returns the summary with a streak (the driver returns timestamps as Date objects)", async () => {
    const owner = await existingUser();
    signInAs(owner);
    expect((await postRollCall(json("POST", { status: "steady", mood_score: 4 }))).status).toBe(201);
    const res = await getResidentDashboard();
    expect(res.status).toBe(200);
    expect((await res.json()).summary.goodTime.streak).toBe(1);
  });
});
