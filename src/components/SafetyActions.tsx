"use client";
import { useState } from "react";
import { useToast } from "@/components/Toast";

const REASONS: { value: string; label: string }[] = [
  { value: "harassment", label: "Harassment or bullying" },
  { value: "hate", label: "Hate or discrimination" },
  { value: "violence", label: "Threats or violence" },
  { value: "sexual", label: "Sexual content" },
  { value: "child_safety", label: "Puts a child at risk" },
  { value: "self_harm", label: "Self-harm or suicide" },
  { value: "scam", label: "Scam or fraud" },
  { value: "spam", label: "Spam" },
  { value: "other", label: "Something else" },
];

type Props = {
  targetType: "post" | "reply";
  targetId: string;
  authorId: string | null;
  authorName: string | null;
  viewerId: string | null;
  onBlocked?: (authorId: string) => void;
};

// Report and Block controls shown on each community post and reply.
export function SafetyActions({ targetType, targetId, authorId, authorName, viewerId, onBlocked }: Props) {
  const toast = useToast();
  const [mode, setMode] = useState<"idle" | "report" | "block">("idle");
  const [reason, setReason] = useState("harassment");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  if (!viewerId || (authorId && authorId === viewerId)) return null;
  const name = authorName || "this member";

  async function sendReport() {
    setBusy(true);
    const res = await fetch("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ target_type: targetType, target_id: targetId, reason, details: details.trim() || undefined }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast(json.error || "Could not send the report.", "error");
    toast("Thanks. A moderator will review it.");
    setMode("idle");
    setDetails("");
  }

  async function block() {
    if (!authorId) return;
    setBusy(true);
    const res = await fetch("/api/blocks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: authorId }),
    });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return toast(json.error || "Could not block this member.", "error");
    toast(`Blocked ${name}. You can unblock them under Account.`);
    setMode("idle");
    onBlocked?.(authorId);
  }

  return (
    <div className="mt-2 font-body text-xs">
      {mode === "idle" && (
        <div className="flex gap-4 text-ink/45">
          <button type="button" className="hover:text-clay" onClick={() => setMode("report")}>Report</button>
          {authorId && <button type="button" className="hover:text-clay" onClick={() => setMode("block")}>Block {name}</button>}
        </div>
      )}

      {mode === "report" && (
        <div className="mt-2 rounded-lg border border-forest/15 bg-white/70 p-3">
          <label className="block font-semibold text-ink/70" htmlFor={`reason-${targetId}`}>Why are you reporting this?</label>
          <select id={`reason-${targetId}`} className="field mt-2 py-2 text-sm" value={reason} onChange={(e) => setReason(e.target.value)}>
            {REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <textarea className="field mt-2 min-h-16 text-sm" maxLength={2000} placeholder="Anything a moderator should know (optional)"
            value={details} onChange={(e) => setDetails(e.target.value)} />
          {reason === "child_safety" && (
            <p className="mt-2 text-clay">If a child is in danger right now, call 911.</p>
          )}
          <div className="mt-2 flex gap-3">
            <button type="button" className="btn-primary px-4 py-2 text-xs" disabled={busy} onClick={sendReport}>Send report</button>
            <button type="button" className="text-ink/55 hover:text-forest" onClick={() => setMode("idle")}>Cancel</button>
          </div>
        </div>
      )}

      {mode === "block" && (
        <div className="mt-2 rounded-lg border border-forest/15 bg-white/70 p-3">
          <p className="text-ink/70">Block {name}? You won&apos;t see each other&apos;s posts or replies, and neither of you can reply to the other.</p>
          <div className="mt-2 flex gap-3">
            <button type="button" className="btn-primary px-4 py-2 text-xs" disabled={busy} onClick={block}>Block</button>
            <button type="button" className="text-ink/55 hover:text-forest" onClick={() => setMode("idle")}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
