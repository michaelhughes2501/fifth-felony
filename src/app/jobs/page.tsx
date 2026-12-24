"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useUser } from "@/lib/use-user";
import { useToast } from "@/components/Toast";
import type { Job } from "@/types";
import {
  DEFAULT_JOB_CITY,
  JOB_CITIES,
  findJobCity,
  jobCityMapEmbedUrl,
  jobCityMapViewUrl,
  nearestJobCity,
  type JobCity,
} from "@/lib/job-cities";

export default function JobsPage() {
  const [q, setQ] = useState("");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [city, setCity] = useState<JobCity>(DEFAULT_JOB_CITY);
  const [locationNote, setLocationNote] = useState("");
  const { signedIn } = useUser();
  const toast = useToast();

  async function load(query = q, selectedCity = city) {
    setLoading(true);
    try {
      const search = [query.trim(), selectedCity.name].filter(Boolean).join(" ");
      const res = await fetch(`/api/jobs?q=${encodeURIComponent(search)}`);
      const json = await res.json();
      setJobs(json.jobs ?? []);
    } catch {
      setJobs([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load("", DEFAULT_JOB_CITY); }, []);

  function chooseCity(name: string) {
    const next = findJobCity(name);
    setCity(next);
    setLocationNote("");
    load(q, next);
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLocationNote(`Location is unavailable here, showing ${city.name}.`);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const next = nearestJobCity(position.coords.latitude, position.coords.longitude);
        setCity(next);
        setLocationNote(`Showing jobs near ${next.name}, ${next.state}.`);
        load(q, next);
      },
      () => setLocationNote(`Location was not shared, showing ${city.name}.`),
      { timeout: 8000 },
    );
  }

  async function save(jobId: string) {
    setSaving(jobId);
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_id: jobId }),
      });
      const json = await res.json();
      if (res.status === 401) {
        toast("Sign in to save jobs", "error");
      } else if (!res.ok) {
        toast(json.error?.includes("duplicate") ? "Already on your list" : "Couldn't save", "error");
      } else {
        toast("Saved to your dashboard");
      }
    } catch {
      toast("Something went wrong", "error");
    } finally {
      setSaving(null);
    }
  }

  return (
    <section className="container-edge py-16">
      <div className="max-w-2xl">
        <h1 className="rise font-display text-4xl font-semibold text-forest sm:text-5xl">Find work</h1>
        <p className="rise rise-1 mt-3 font-body text-lg text-ink/70">
          Fair-chance employers who are ready to hire. Every listing here welcomes people with a record.
        </p>
      </div>

      <div className="rise rise-2 mt-8 flex max-w-3xl flex-wrap gap-3">
        <input className="field min-w-52 flex-1" placeholder="Search by title or company…"
          value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && load()} />
        <select className="field w-auto" aria-label="City" value={city.name}
          onChange={(e) => chooseCity(e.target.value)}>
          {JOB_CITIES.map((option) => (
            <option key={option.name} value={option.name}>{option.name}, {option.state}</option>
          ))}
        </select>
        <button className="btn-primary shrink-0" onClick={() => load()}>Search</button>
        <button className="shrink-0 rounded-full border border-forest/25 px-4 py-2 font-body text-sm font-semibold text-forest transition hover:bg-forest hover:text-cream" onClick={useMyLocation}>
          Use my location
        </button>
      </div>
      {locationNote && <p className="mt-3 font-body text-sm text-ink/60">{locationNote}</p>}

      <div className="mt-8 overflow-hidden rounded-3xl border border-forest/15">
        <iframe
          key={city.name}
          title={`Map of ${city.name}, ${city.state}`}
          src={jobCityMapEmbedUrl(city)}
          className="h-80 w-full border-0"
          loading="lazy"
        />
      </div>
      <p className="mt-2 font-body text-sm text-ink/55">
        Showing {city.name}, {city.state}.{" "}
        <a href={jobCityMapViewUrl(city)} target="_blank" rel="noreferrer" className="font-semibold text-forest hover:underline">
          Open larger map
        </a>
      </p>

      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="card h-52 animate-pulse bg-cream-deep/50" />
          ))
        ) : jobs.length === 0 ? (
          <p className="font-body text-ink/60">No results found in {city.name} yet. Try a different search or city.</p>
        ) : (
          jobs.map((job) => (
            <div key={job.id} className="card flex flex-col">
              {(job.fair_chance || job.source === "external") && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {job.fair_chance && <span className="pill w-fit">Fair chance</span>}
                  {job.source === "external" && <span className="pill w-fit">Partner listing</span>}
                </div>
              )}
              <h3 className="font-display text-xl font-semibold text-forest">{job.title}</h3>
              <p className="mt-1 font-body text-sm font-semibold text-ink/80">{job.company}</p>
              <p className="font-body text-sm text-ink/55">{job.location}</p>
              <p className="mt-3 flex-1 font-body text-sm leading-relaxed text-ink/70">{job.description}</p>
              <div className="mt-4 flex items-center gap-4">
                {job.apply_url && (
                  <a href={job.apply_url} target="_blank" rel="noreferrer"
                     className="font-body text-sm font-semibold text-clay hover:underline">
                    Apply →
                  </a>
                )}
                {/* Partner listings live on the partner's site, so only database jobs can be saved. */}
                {job.source !== "external" && (
                  <button
                    onClick={() => save(job.id)}
                    disabled={saving === job.id}
                    className="ml-auto rounded-full border border-forest/25 px-4 py-1.5 font-body text-xs font-semibold text-forest transition hover:bg-forest hover:text-cream disabled:opacity-50"
                  >
                    {saving === job.id ? "Saving…" : "＋ Save"}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {!signedIn && (
        <p className="mt-8 font-body text-sm text-ink/55">
          <Link href="/login" className="font-semibold text-forest hover:underline">Sign in</Link>{" "}
          to save jobs and track your applications on your dashboard.
        </p>
      )}
    </section>
  );
}
