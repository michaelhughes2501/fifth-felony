"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MIN_QUERY, searchAll, totalHits, type SearchGroup } from "@/lib/search-all";

export default function SearchPage() {
  const [q, setQ] = useState("");
  const [groups, setGroups] = useState<SearchGroup[] | null>(null);
  const [loading, setLoading] = useState(false);

  async function run(query: string) {
    if (query.trim().length < MIN_QUERY) {
      setGroups(null);
      return;
    }
    setLoading(true);
    const result = await searchAll(query, (url) => fetch(url));
    setGroups(result);
    setLoading(false);
    const url = new URL(window.location.href);
    url.searchParams.set("q", query.trim());
    window.history.replaceState(null, "", url);
  }

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("q") ?? "";
    if (initial) {
      setQ(initial);
      void run(initial);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const found = groups ? totalHits(groups) : 0;

  return (
    <section className="container-edge py-16">
      <div className="max-w-2xl">
        <h1 className="rise font-display text-4xl font-semibold text-forest sm:text-5xl">Search everything</h1>
        <p className="rise rise-1 mt-3 font-body text-lg text-ink/70">
          One search across jobs, housing and legal aid.
        </p>
      </div>

      <form
        className="rise rise-2 mt-8 flex max-w-xl gap-3"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          void run(q);
        }}
      >
        <input
          className="field"
          aria-label="Search jobs, housing and legal aid"
          placeholder="Try a city, an employer, or “expungement”…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button type="submit" className="btn-primary shrink-0" disabled={loading}>
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      {groups && !loading && (
        <p className="mt-6 font-body text-sm text-ink/60" role="status">
          {found === 0 ? "No results found. Try a different word or a nearby city." : `${found} result${found === 1 ? "" : "s"}`}
        </p>
      )}

      {groups && !loading && (
        <div className="mt-8 space-y-12">
          {groups.map((g) => (
            <div key={g.key}>
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-2xl font-semibold text-forest">{g.label}</h2>
                <Link href={g.href} className="font-body text-sm font-semibold text-clay hover:underline">
                  See all {g.label.toLowerCase()} →
                </Link>
              </div>
              {g.failed ? (
                <p className="mt-3 font-body text-sm text-ink/60">Couldn't load {g.label.toLowerCase()} right now.</p>
              ) : g.hits.length === 0 ? (
                <p className="mt-3 font-body text-sm text-ink/60">Nothing in {g.label.toLowerCase()} for that search.</p>
              ) : (
                <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {g.hits.map((h) => (
                    <div key={h.id} className="card flex flex-col">
                      {h.tag && <span className="pill mb-3 w-fit capitalize">{h.tag}</span>}
                      <h3 className="font-display text-xl font-semibold text-forest">{h.title}</h3>
                      {h.subtitle && <p className="font-body text-sm text-ink/55">{h.subtitle}</p>}
                      {h.detail && <p className="mt-3 line-clamp-3 font-body text-sm leading-relaxed text-ink/70">{h.detail}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
