"use client";
import { useEffect, useState } from "react";
import { useToast } from "@/components/Toast";

type Report = {
  id: string;
  target_type: "post" | "reply" | "user";
  target_id: string;
  reason: string;
  details: string | null;
  created_at: string;
  reporter_name: string | null;
  content: string | null;
  content_author_name: string | null;
  open_reports: number;
};

const REASON_LABELS: Record<string, string> = {
  child_safety: "Puts a child at risk", harassment: "Harassment", hate: "Hate", violence: "Threats or violence",
  sexual: "Sexual content", self_harm: "Self-harm", scam: "Scam", spam: "Spam", other: "Other",
};

// Moderator queue for member reports. Child safety reports are listed first.
export function ReportsQueue() {
  const toast = useToast();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [setupNeeded, setSetupNeeded] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/reports");
    const json = await res.json().catch(() => ({}));
    setReports(json.reports ?? []);
    setSetupNeeded(Boolean(json.setup_needed));
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function review(id: string, status: "actioned" | "dismissed", removeContent = false) {
    const res = await fetch(`/api/admin/reports/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, remove_content: removeContent }),
    });
    if (!res.ok) return toast("Could not update the report.", "error");
    toast(removeContent ? "Removed and closed." : status === "dismissed" ? "Dismissed." : "Closed.");
    load();
  }

  if (loading) return <div className="h-24 animate-pulse rounded-lg bg-cream-deep/50" />;
  if (setupNeeded) return <p className="font-body text-sm text-ink/60">Reports are switched on once the database update (migration 0003) has run.</p>;
  if (reports.length === 0) return <p className="font-body text-sm text-ink/60">No open reports.</p>;

  return (
    <ul className="space-y-4">
      {reports.map((r) => (
        <li key={r.id} className={"panel " + (r.reason === "child_safety" ? "border-clay" : "")}>
          <div className="flex flex-wrap items-center gap-2 font-body text-xs">
            <span className="pill">{r.target_type}</span>
            <span className={"font-semibold " + (r.reason === "child_safety" ? "text-clay" : "text-ink/70")}>{REASON_LABELS[r.reason] ?? r.reason}</span>
            <span className="text-ink/45">· {r.open_reports} open report{r.open_reports === 1 ? "" : "s"} · {new Date(r.created_at).toLocaleString()}</span>
          </div>
          <p className="mt-3 whitespace-pre-wrap font-body text-sm text-ink/80">{r.content ?? "(already deleted)"}</p>
          <p className="mt-1 font-body text-xs text-ink/50">
            By {r.content_author_name || "a member"} · reported by {r.reporter_name || "a member"}
          </p>
          {r.details && <p className="mt-2 font-body text-xs italic text-ink/60">“{r.details}”</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            {r.target_type !== "user" && r.content && (
              <button type="button" className="btn-primary px-4 py-2 text-xs" onClick={() => review(r.id, "actioned", true)}>Remove {r.target_type}</button>
            )}
            <button type="button" className="btn-ghost px-4 py-2 text-xs" onClick={() => review(r.id, "actioned")}>Mark handled</button>
            <button type="button" className="font-body text-xs font-semibold text-ink/55 hover:text-forest" onClick={() => review(r.id, "dismissed")}>Dismiss</button>
          </div>
        </li>
      ))}
    </ul>
  );
}
