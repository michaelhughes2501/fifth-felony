// Google Play safety features: reports, blocking, moderator review and account deletion.
// Same harness as neon-access-rules.test.ts: the real routes and models run against an in-memory
// PGlite Postgres loaded with neon/migrations/*.sql; only the Neon Auth session is a test double.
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
import { createAuthAccounts } from "@/lib/auth-accounts";
import { GET as listPosts, POST as createPost } from "@/app/api/community/route";
import { GET as getPost } from "@/app/api/community/[id]/route";
import { GET as listReplies, POST as createReply } from "@/app/api/community/[id]/replies/route";
import { POST as createReport } from "@/app/api/reports/route";
import { GET as listBlocks, POST as blockMember } from "@/app/api/blocks/route";
import { DELETE as unblockMember } from "@/app/api/blocks/[id]/route";
import { DELETE as deleteAccount } from "@/app/api/account/route";
import { GET as listReports } from "@/app/api/admin/reports/route";
import { PATCH as reviewReport } from "@/app/api/admin/reports/[id]/route";

let pg: PGlite;

function loadMigrations(): string {
  const dir = join(process.cwd(), "neon", "migrations");
  return readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => readFileSync(join(dir, name), "utf8"))
    .join("\n")
    .replace(/CREATE EXTENSION[^;]*;/gi, "")
    // PGlite does not bundle pgvector; the knowledge table and function are unrelated to these tests.
    .replace(/CREATE TABLE IF NOT EXISTS knowledge_docs[\s\S]*?\$\$;\r?\n/, "");
}

const sql = async <T = Record<string, unknown>>(text: string, params: unknown[] = []) =>
  (await pg.query<T>(text, params)).rows;
const json = (method: string, body?: unknown) =>
  new Request("http://localhost/api/test", {
    method,
    headers: { "content-type": "application/json", "x-real-ip": randomUUID() },
    body: body === undefined ? undefined : JSON.stringify(body),
  }) as never;
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

async function member(role = "resident", name = "Member"): Promise<string> {
  const id = randomUUID();
  await sql("INSERT INTO profiles(id,full_name,role) VALUES($1,$2,$3)", [id, name, role]);
  return id;
}
const signInAs = (id: string) => { harness.user = { id, email: `${id.slice(0, 8)}@example.test`, name: "Member" }; };
const signOut = () => { harness.user = null; };

async function post(authorId: string, title = "Hello"): Promise<string> {
  signInAs(authorId);
  const res = await createPost(json("POST", { title, body: "Body" }));
  return (await res.json()).post.id as string;
}
async function visibleTitles(viewer: string | null): Promise<string[]> {
  if (viewer) signInAs(viewer); else signOut();
  return ((await (await listPosts()).json()).posts as { title: string }[]).map((p) => p.title);
}

beforeAll(async () => {
  vi.stubEnv("DATABASE_URL", "postgresql://app@db.internal.test/app");
  vi.stubEnv("NEON_AUTH_BASE_URL", "https://auth.internal.test");
  vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "x".repeat(32));
  vi.stubEnv("NEON_API_KEY", "");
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
  await pg.exec("TRUNCATE profiles, content_reports CASCADE");
});

describe("reports", () => {
  it("needs a signed-in member and an item that exists", async () => {
    const author = await member();
    const postId = await post(author);
    signOut();
    expect((await createReport(json("POST", { target_type: "post", target_id: postId, reason: "spam" }))).status).toBe(401);

    signInAs(await member());
    expect((await createReport(json("POST", { target_type: "post", target_id: randomUUID(), reason: "spam" }))).status).toBe(404);
    expect((await createReport(json("POST", { target_type: "post", target_id: postId, reason: "nonsense" }))).status).toBe(400);
    expect((await createReport(json("POST", { target_type: "post", target_id: postId, reason: "spam" }))).status).toBe(201);
    // A second click updates the same open report instead of adding another.
    expect((await createReport(json("POST", { target_type: "post", target_id: postId, reason: "harassment" }))).status).toBe(201);
    expect(await sql("SELECT reason FROM content_reports")).toEqual([{ reason: "harassment" }]);
  });

  it("members can't report themselves", async () => {
    const me = await member();
    signInAs(me);
    expect((await createReport(json("POST", { target_type: "user", target_id: me, reason: "spam" }))).status).toBe(400);
  });

  it("hides a post after three members report it, until a moderator reviews it", async () => {
    const author = await member();
    const postId = await post(author, "Reported");
    for (let i = 0; i < 3; i++) {
      signInAs(await member());
      expect((await createReport(json("POST", { target_type: "post", target_id: postId, reason: "harassment" }))).status).toBe(201);
    }
    expect(await visibleTitles(null)).toEqual([]);

    const resident = await member();
    signInAs(resident);
    expect((await listReports()).status).toBe(403);

    const moderator = await member("moderator", "Mod");
    signInAs(moderator);
    const { reports } = await (await listReports()).json();
    expect(reports).toHaveLength(3);
    expect(reports[0]).toMatchObject({ target_type: "post", open_reports: 3, content_author_name: "Member" });

    // Dismissing closes all three reports on the post, so it shows again.
    expect((await reviewReport(json("PATCH", { status: "dismissed" }), ctx(reports[0].id))).status).toBe(200);
    expect(await visibleTitles(null)).toEqual(["Reported"]);
    expect(await sql("SELECT DISTINCT status FROM content_reports")).toEqual([{ status: "dismissed" }]);
  });

  it("lets a moderator remove a reported post", async () => {
    const postId = await post(await member());
    signInAs(await member());
    await createReport(json("POST", { target_type: "post", target_id: postId, reason: "child_safety" }));
    signInAs(await member("moderator"));
    const { reports } = await (await listReports()).json();
    expect((await reviewReport(json("PATCH", { status: "actioned", remove_content: true }), ctx(reports[0].id))).status).toBe(200);
    expect(await sql("SELECT id FROM community_posts WHERE id=$1", [postId])).toEqual([]);
  });
});

describe("direct links respect blocking and report-hiding", () => {
  it("a blocked member gets 404 for the post and its replies by direct link", async () => {
    const alice = await member();
    const bob = await member();
    const alicePost = await post(alice, "From Alice");
    signInAs(bob);
    await createReply(json("POST", { body: "hi" }), ctx(alicePost));
    signInAs(alice);
    await blockMember(json("POST", { user_id: bob }));

    signInAs(bob);
    expect((await getPost(json("GET"), ctx(alicePost))).status).toBe(404);
    expect((await listReplies(json("GET"), ctx(alicePost))).status).toBe(404);
    // A third member still sees both.
    signInAs(await member());
    expect((await getPost(json("GET"), ctx(alicePost))).status).toBe(200);
    expect((await listReplies(json("GET"), ctx(alicePost))).status).toBe(200);
  });

  it("a report-hidden post 404s by direct link and takes no new replies", async () => {
    const postId = await post(await member(), "Reported");
    for (let i = 0; i < 3; i++) {
      signInAs(await member());
      await createReport(json("POST", { target_type: "post", target_id: postId, reason: "harassment" }));
    }
    signOut();
    expect((await getPost(json("GET"), ctx(postId))).status).toBe(404);
    expect((await listReplies(json("GET"), ctx(postId))).status).toBe(404);
    signInAs(await member());
    expect((await createReply(json("POST", { body: "late" }), ctx(postId))).status).toBe(404);
  });
});

describe("blocking", () => {
  it("hides posts both ways and stops replies between the two members", async () => {
    const alice = await member();
    const bob = await member();
    const carol = await member();
    const alicePost = await post(alice, "From Alice");
    await post(bob, "From Bob");

    signInAs(alice);
    expect((await blockMember(json("POST", { user_id: alice }))).status).toBe(400);
    expect((await blockMember(json("POST", { user_id: randomUUID() }))).status).toBe(404);
    expect((await blockMember(json("POST", { user_id: bob }))).status).toBe(201);

    expect(await visibleTitles(alice)).toEqual(["From Alice"]);
    expect(await visibleTitles(bob)).toEqual(["From Bob"]);
    expect((await visibleTitles(carol)).sort()).toEqual(["From Alice", "From Bob"]);

    signInAs(bob);
    expect((await createReply(json("POST", { body: "hi" }), ctx(alicePost))).status).toBe(403);
    signInAs(carol);
    expect((await createReply(json("POST", { body: "welcome" }), ctx(alicePost))).status).toBe(201);

    signInAs(alice);
    expect((await (await listBlocks()).json()).blocked.map((b: { blocked_id: string }) => b.blocked_id)).toEqual([bob]);
    expect((await unblockMember(json("DELETE"), ctx(bob))).status).toBe(200);
    expect((await visibleTitles(alice)).sort()).toEqual(["From Alice", "From Bob"]);
  });

  it("hides replies from a blocked member", async () => {
    const alice = await member();
    const bob = await member();
    const postId = await post(alice);
    signInAs(bob);
    await createReply(json("POST", { body: "from bob" }), ctx(postId));
    signInAs(alice);
    await blockMember(json("POST", { user_id: bob }));
    const replies = await (await listReplies(json("GET"), ctx(postId))).json();
    expect(replies).toEqual([]);
  });

  it("the community still loads before the safety migration has run", async () => {
    await post(await member(), "Still here");
    await pg.exec("ALTER TABLE user_blocks RENAME TO user_blocks_off; ALTER TABLE content_reports RENAME TO content_reports_off;");
    try {
      expect(await visibleTitles(null)).toEqual(["Still here"]);
    } finally {
      await pg.exec("ALTER TABLE user_blocks_off RENAME TO user_blocks; ALTER TABLE content_reports_off RENAME TO content_reports;");
    }
  });
});

describe("account deletion", () => {
  it("needs a signed-in member who typed DELETE", async () => {
    expect((await deleteAccount(json("DELETE", { confirm: "DELETE" }))).status).toBe(401);
    signInAs(await member());
    expect((await deleteAccount(json("DELETE", { confirm: "yes" }))).status).toBe(400);
  });

  it("deletes the member's profile, posts, replies and private data but not other members' posts", async () => {
    const leaving = await member();
    const staying = await member();
    const leavingPost = await post(leaving, "Leaving");
    const stayingPost = await post(staying, "Staying");
    signInAs(staying);
    await createReply(json("POST", { body: "reply under leaving" }), ctx(leavingPost));
    signInAs(leaving);
    await createReply(json("POST", { body: "reply by leaving" }), ctx(stayingPost));
    await sql("INSERT INTO legal_cases(user_id,case_number,court) VALUES($1,'X-1','Court')", [leaving]);
    await sql("INSERT INTO user_blocks(blocker_id,blocked_id) VALUES($1,$2)", [leaving, staying]);

    const res = await deleteAccount(json("DELETE", { confirm: "DELETE" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ deleted: true, sign_in_removed: false });

    expect(await sql("SELECT id FROM profiles WHERE id=$1", [leaving])).toEqual([]);
    expect(await sql("SELECT title FROM community_posts")).toEqual([{ title: "Staying" }]);
    expect(await sql("SELECT body FROM community_replies")).toEqual([]);
    expect(await sql("SELECT 1 FROM legal_cases WHERE user_id=$1", [leaving])).toEqual([]);
    expect(await sql("SELECT 1 FROM user_blocks")).toEqual([]);
  });
});

describe("Neon Auth sign-in removal", () => {
  it("is off without NEON_API_KEY", async () => {
    expect(createAuthAccounts({}).enabled).toBe(false);
  });

  it("calls the Neon API and treats 404 as already gone", async () => {
    const calls: string[] = [];
    const fake = (status: number) => (async (url: string | URL | Request) => {
      calls.push(String(url));
      return new Response(null, { status });
    }) as typeof fetch;
    const env = { NEON_API_KEY: "k", NEON_PROJECT_ID: "proj-1", NEON_BRANCH_ID: "br-1" };
    expect(await createAuthAccounts(env, fake(200)).remove("u-1")).toBe(true);
    expect(await createAuthAccounts(env, fake(404)).remove("u-2")).toBe(true);
    expect(await createAuthAccounts(env, fake(500)).remove("u-3")).toBe(false);
    expect(calls[0]).toBe("https://console.neon.tech/api/v2/projects/proj-1/branches/br-1/auth/users/u-1");
  });
});
