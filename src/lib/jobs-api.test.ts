import { describe, expect, it, vi } from "vitest";
import { fetchExternalJobs, normalizeExternalJob, safeHttpUrl } from "./jobs-api";

const env = { JOBS_API_URL: "https://jobs.example.com/search", JOBS_API_KEY: "k" };
const reply = (body: unknown, ok = true) => Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response);

describe("partner job feed", () => {
  it("makes no request when it is not configured", async () => {
    const f = vi.fn();
    expect(await fetchExternalJobs("cook", {}, f)).toEqual([]);
    expect(f).not.toHaveBeenCalled();
  });

  it("maps items, drops bad ones and passes the search", async () => {
    const f = vi.fn((_url: string, _init?: RequestInit) => reply({ results: [{ id: 1, title: "Cook", company: "Diner", url: "https://x.test/a" }, { title: "no id" }] }));
    const jobs = await fetchExternalJobs("cook", env, f);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({ id: "ext_1", title: "Cook", source: "external", fair_chance: true });
    expect(String(f.mock.calls[0][0])).toContain("q=cook");
  });

  it("returns [] when the feed fails", async () => {
    expect(await fetchExternalJobs("", env, () => reply({}, false))).toEqual([]);
    expect(await fetchExternalJobs("", env, () => Promise.reject(new Error("down")))).toEqual([]);
  });

  it("only lets plain web links through", () => {
    expect(safeHttpUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpUrl("https://ok.test/x")).toBe("https://ok.test/x");
    expect(normalizeExternalJob({ id: "2", title: "T", fair_chance: false })?.fair_chance).toBe(false);
  });
});
