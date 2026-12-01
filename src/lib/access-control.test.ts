// Exercises the real RBAC, rate limiter and job routes (not copies of them).
// Neon Auth and the database are mocked; everything else runs as in production.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({
  user: null as null | { id: string; email: string; user_metadata: { full_name: string; name: string } },
  role: "resident" as string | null,
}));

vi.mock("@/lib/neon-auth", () => ({
  getCurrentUser: async () => session.user,
  isNeonAuthConfigured: () => true,
  NEON_AUTH_NOT_CONFIGURED: "not configured",
}));

vi.mock("@/lib/db", () => ({
  ensureProfile: vi.fn(async () => undefined),
  queryOne: vi.fn(async () => (session.role ? { role: session.role } : null)),
  query: vi.fn(async () => []),
}));

const jobModel = vi.hoisted(() => ({
  create: vi.fn(async (input: Record<string, unknown>) => ({ id: "11111111-1111-4111-8111-111111111111", ...input })),
  update: vi.fn(async (id: string, patch: Record<string, unknown>) => ({ id, ...patch })),
  remove: vi.fn(async () => undefined),
  list: vi.fn(async () => []),
  get: vi.fn(async () => null),
}));
vi.mock("@/models/job.model", () => ({ JobModel: jobModel }));

import { normalizeRole, requireRole, roleAtLeast } from "@/lib/rbac";
import { checkRateLimit, getRateLimitStatus } from "@/lib/rate-limit";
import { POST as createJob } from "@/app/api/jobs/route";
import { DELETE as deleteJob, PATCH as updateJob } from "@/app/api/jobs/[id]/route";

const JOB_ID = "11111111-1111-4111-8111-111111111111";
const signInAs = (role: string | null) => {
  session.user = { id: "user-1", email: "a@example.com", user_metadata: { full_name: "A", name: "A" } };
  session.role = role;
};
const jsonRequest = (method: string, body: unknown) =>
  new Request("http://localhost/api/jobs", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const ctx = { params: Promise.resolve({ id: JOB_ID }) };

beforeEach(() => {
  session.user = null;
  session.role = "resident";
  vi.clearAllMocks();
});

describe("rbac (src/lib/rbac.ts)", () => {
  it("maps legacy roles and enforces the hierarchy", () => {
    expect(normalizeRole("provider")).toBe("moderator");
    expect(normalizeRole("member")).toBe("resident");
    expect(normalizeRole("anything-else")).toBe("resident");
    expect(roleAtLeast("super_admin", "admin")).toBe(true);
    expect(roleAtLeast("moderator", "admin")).toBe(false);
  });

  it("returns 401 when nobody is signed in", async () => {
    await expect(requireRole("moderator")).resolves.toMatchObject({ ok: false, status: 401 });
  });

  it("returns 403 for a signed-in resident", async () => {
    signInAs("resident");
    await expect(requireRole("moderator")).resolves.toMatchObject({ ok: false, status: 403 });
  });

  it("treats a missing profile row as resident", async () => {
    signInAs(null);
    await expect(requireRole("moderator")).resolves.toMatchObject({ ok: false, status: 403 });
  });

  it("allows a moderator", async () => {
    signInAs("provider");
    await expect(requireRole("moderator")).resolves.toMatchObject({ ok: true, userId: "user-1", role: "moderator" });
  });
});

describe("rate limiter (src/lib/rate-limit.ts)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("blocks after the limit and resets after the window", () => {
    const key = `test:${Math.random()}`;
    for (let i = 0; i < 3; i++) expect(checkRateLimit(key, 3, 1000)).toBe(true);
    expect(checkRateLimit(key, 3, 1000)).toBe(false);
    expect(getRateLimitStatus(key, 3, 1000).remaining).toBe(0);
    vi.advanceTimersByTime(1001);
    expect(checkRateLimit(key, 3, 1000)).toBe(true);
  });

  it("keeps keys independent and sanitises bad limits", () => {
    const a = `a:${Math.random()}`;
    const b = `b:${Math.random()}`;
    expect(checkRateLimit(a, 1, 1000)).toBe(true);
    expect(checkRateLimit(a, 1, 1000)).toBe(false);
    expect(checkRateLimit(b, 1, 1000)).toBe(true);
    const c = `c:${Math.random()}`;
    expect(checkRateLimit(c, Number.NaN, Number.NaN)).toBe(true);
    expect(getRateLimitStatus(c).remaining).toBe(99);
  });
});

describe("job routes enforce roles before writing", () => {
  const job = { title: "Line cook", company: "Fresh Start Kitchen" };

  it("POST /api/jobs: 401 signed out, 403 resident, 201 moderator", async () => {
    expect((await createJob(jsonRequest("POST", job))).status).toBe(401);
    signInAs("resident");
    expect((await createJob(jsonRequest("POST", job))).status).toBe(403);
    expect(jobModel.create).not.toHaveBeenCalled();

    signInAs("moderator");
    const res = await createJob(jsonRequest("POST", job));
    expect(res.status).toBe(201);
    expect(jobModel.create).toHaveBeenCalledOnce();
  });

  it("PATCH and DELETE /api/jobs/[id] reject residents and allow admins", async () => {
    signInAs("resident");
    expect((await updateJob(jsonRequest("PATCH", { title: "x" }), ctx)).status).toBe(403);
    expect((await deleteJob(jsonRequest("DELETE", {}), ctx)).status).toBe(403);
    expect(jobModel.update).not.toHaveBeenCalled();
    expect(jobModel.remove).not.toHaveBeenCalled();

    signInAs("admin");
    expect((await updateJob(jsonRequest("PATCH", { title: "x" }), ctx)).status).toBe(200);
    expect((await deleteJob(jsonRequest("DELETE", {}), ctx)).status).toBe(200);
  });

  it("rejects malformed ids and payloads without touching the database", async () => {
    signInAs("admin");
    const bad = { params: Promise.resolve({ id: "not-a-uuid" }) };
    expect((await deleteJob(jsonRequest("DELETE", {}), bad)).status).toBe(400);
    expect((await createJob(jsonRequest("POST", { title: "no company" }))).status).toBe(400);
    expect(jobModel.remove).not.toHaveBeenCalled();
    expect(jobModel.create).not.toHaveBeenCalled();
  });
});
