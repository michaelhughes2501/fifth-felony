// "Search everything" for Open Road, ported from New Horizon's resource
// search: one box that looks through jobs, housing and legal aid at once,
// using the same public list endpoints each page already uses.

export type SearchHit = { id: string; title: string; subtitle: string; detail: string; tag: string };
export type SearchGroup = { key: "jobs" | "housing" | "legal"; label: string; href: string; hits: SearchHit[]; failed: boolean };

type Row = Record<string, unknown>;
type Fetcher = (url: string) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;

const SECTIONS = [
  {
    key: "jobs" as const, label: "Jobs", href: "/jobs", endpoint: "/api/jobs", dataKey: "jobs",
    map: (j: Row): SearchHit => ({ id: String(j.id), title: str(j.title), subtitle: [str(j.company), str(j.location)].filter(Boolean).join(" · "), detail: str(j.description), tag: str(j.type ?? j.job_type) }),
  },
  {
    key: "housing" as const, label: "Housing", href: "/housing", endpoint: "/api/housing", dataKey: "housing",
    map: (h: Row): SearchHit => ({ id: String(h.id), title: str(h.name), subtitle: str(h.location), detail: str(h.description), tag: str(h.type) }),
  },
  {
    key: "legal" as const, label: "Legal aid", href: "/legal", endpoint: "/api/legal", dataKey: "legal",
    map: (r: Row): SearchHit => ({ id: String(r.id), title: str(r.name), subtitle: str(r.location), detail: str(r.description), tag: str(r.category) }),
  },
];

function str(v: unknown): string {
  return typeof v === "string" ? v : v == null ? "" : String(v);
}

export const MIN_QUERY = 2;
export const MAX_PER_SECTION = 6;

export function normalizeQuery(q: unknown): string {
  return String(q ?? "").trim().replace(/\s+/g, " ").slice(0, 100);
}

export async function searchAll(q: string, fetcher: Fetcher): Promise<SearchGroup[]> {
  const query = normalizeQuery(q);
  if (query.length < MIN_QUERY) return [];
  return Promise.all(
    SECTIONS.map(async (s) => {
      try {
        const res = await fetcher(`${s.endpoint}?q=${encodeURIComponent(query)}`);
        if (!res.ok) throw new Error(String(res.ok));
        const body = (await res.json()) as Record<string, unknown> | null;
        const list = body?.[s.dataKey];
        const rows: Row[] = Array.isArray(list) ? (list as Row[]) : [];
        return { key: s.key, label: s.label, href: s.href, hits: rows.slice(0, MAX_PER_SECTION).map(s.map), failed: false };
      } catch {
        return { key: s.key, label: s.label, href: s.href, hits: [], failed: true };
      }
    }),
  );
}

export function totalHits(groups: SearchGroup[]): number {
  return groups.reduce((n, g) => n + g.hits.length, 0);
}
