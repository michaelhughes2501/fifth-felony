import { describe, expect, it, vi } from "vitest";
import { MAX_PER_SECTION, normalizeQuery, searchAll, totalHits } from "./search-all";

function fakeFetch(bodies: Record<string, unknown>, failing: string[] = []) {
  return vi.fn(async (url: string) => {
    const path = url.split("?")[0];
    if (failing.includes(path)) return { ok: false, json: async () => ({}) };
    return { ok: true, json: async () => bodies[path] ?? {} };
  });
}

describe("searchAll", () => {
  it("skips the network for blank or one-letter queries", async () => {
    const f = fakeFetch({});
    expect(await searchAll(" ", f)).toEqual([]);
    expect(await searchAll("a", f)).toEqual([]);
    expect(f).not.toHaveBeenCalled();
  });

  it("asks every section with the same encoded query and groups the results", async () => {
    const f = fakeFetch({
      "/api/jobs": { jobs: [{ id: 1, title: "Cook", company: "Diner", location: "Denver", description: "Line cook" }] },
      "/api/housing": { housing: [{ id: "h1", name: "Hope House", location: "Denver", type: "transitional" }] },
      "/api/legal": { legal: [] },
    });
    const groups = await searchAll("  denver  co ", f);
    expect(f).toHaveBeenCalledTimes(3);
    expect(f.mock.calls.map((c) => c[0])).toEqual([
      "/api/jobs?q=denver%20co", "/api/housing?q=denver%20co", "/api/legal?q=denver%20co",
    ]);
    expect(groups.map((g) => [g.key, g.hits.length, g.failed])).toEqual([["jobs", 1, false], ["housing", 1, false], ["legal", 0, false]]);
    expect(groups[0].hits[0]).toMatchObject({ id: "1", title: "Cook", subtitle: "Diner · Denver" });
    expect(totalHits(groups)).toBe(2);
  });

  it("keeps the other sections when one fails, and caps each section", async () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ id: i, name: `Place ${i}` }));
    const groups = await searchAll("help", fakeFetch({ "/api/housing": { housing: many } }, ["/api/jobs"]));
    expect(groups[0]).toMatchObject({ key: "jobs", failed: true, hits: [] });
    expect(groups[1].hits).toHaveLength(MAX_PER_SECTION);
  });

  it("normalizes and caps the query", () => {
    expect(normalizeQuery("  a   b ")).toBe("a b");
    expect(normalizeQuery("x".repeat(300))).toHaveLength(100);
    expect(normalizeQuery(undefined)).toBe("");
  });
});
