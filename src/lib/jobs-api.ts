import type { Job } from "@/types";

// Optional partner job feed, folded in from the NewLife copy of this app.
//
// When JOBS_API_URL and JOBS_API_KEY are both set, /api/jobs adds the partner's
// listings after the database listings. When either is unset, nothing changes:
// fetchExternalJobs returns [] without making a request. A slow, failing or
// malformed feed also returns [], so it can never break the jobs page.
//
// Env (server only):
//   JOBS_API_URL - endpoint that accepts ?q=<search>
//   JOBS_API_KEY - sent as "Authorization: Bearer <key>"
//
// Expected response: { results: [...] } (or jobs / data), each item roughly
//   { id, title, company, city, summary, url, fair_chance, posted_at }

export type ExternalJob = Job & { source: "external" };

type Env = Record<string, string | undefined>;
type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export const EXTERNAL_JOB_LIMIT = 50;
const TIMEOUT_MS = 5_000;

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const trimmed = String(value).trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

// Only plain web links reach the page, so a feed can't inject javascript: or data: URLs.
export function safeHttpUrl(value: unknown): string | null {
  const raw = text(value, 2_000);
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function isoDate(value: unknown): string {
  const raw = text(value, 64);
  const time = raw ? Date.parse(raw) : Number.NaN;
  return Number.isNaN(time) ? new Date().toISOString() : new Date(time).toISOString();
}

// Maps one provider item onto the app's Job shape. Returns null for items with no title or id.
export function normalizeExternalJob(raw: unknown): ExternalJob | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = text(r.id ?? r.jobId, 200);
  const title = text(r.title ?? r.position, 200);
  if (!id || !title) return null;
  return {
    id: `ext_${id}`,
    title,
    company: text(r.company ?? r.employer, 200) ?? "Employer",
    location: text(r.city ?? r.location, 200),
    description: text(r.summary ?? r.description, 10_000),
    // Partner feeds are expected to be fair-chance boards; an explicit false is respected.
    fair_chance: r.fair_chance !== false,
    apply_url: safeHttpUrl(r.url ?? r.apply_url),
    created_at: isoDate(r.posted_at ?? r.created_at),
    source: "external",
  };
}

export function isExternalJobsConfigured(env: Env = process.env): boolean {
  return Boolean(env.JOBS_API_URL?.trim() && env.JOBS_API_KEY?.trim());
}

export async function fetchExternalJobs(
  q?: string,
  env: Env = process.env,
  fetchImpl: FetchLike = fetch,
): Promise<ExternalJob[]> {
  if (!isExternalJobsConfigured(env)) return [];
  try {
    const url = new URL(env.JOBS_API_URL!.trim());
    if (q) url.searchParams.set("q", q.slice(0, 200));
    const res = await fetchImpl(url.toString(), {
      headers: { Authorization: `Bearer ${env.JOBS_API_KEY!.trim()}`, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      // Next.js: reuse the provider's answer for 5 minutes to stay inside its rate limits.
      next: { revalidate: 300 },
    } as RequestInit);
    if (!res.ok) return [];
    const json = (await res.json()) as Record<string, unknown>;
    const list = [json.results, json.jobs, json.data].find(Array.isArray) as unknown[] | undefined;
    if (!list) return [];
    return list
      .map(normalizeExternalJob)
      .filter((job): job is ExternalJob => job !== null)
      .slice(0, EXTERNAL_JOB_LIMIT);
  } catch {
    return [];
  }
}
