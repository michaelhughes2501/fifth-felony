"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase-browser";
import { useToast } from "@/components/Toast";

type Blocked = { blocked_id: string; full_name: string | null; created_at: string };

export default function AccountPage() {
  const supabase = createClient();
  const router = useRouter();
  const toast = useToast();
  const [email, setEmail] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [blocked, setBlocked] = useState<Blocked[]>([]);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      setEmail(data.user?.email ?? null);
      setChecking(false);
      if (!data.user) return;
      const res = await fetch("/api/blocks");
      if (res.ok) setBlocked((await res.json()).blocked ?? []);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function unblock(id: string) {
    const res = await fetch(`/api/blocks/${id}`, { method: "DELETE" });
    if (!res.ok) return toast("Could not unblock this member.", "error");
    setBlocked((list) => list.filter((b) => b.blocked_id !== id));
    toast("Unblocked.");
  }

  async function deleteAccount() {
    setError("");
    setDeleting(true);
    const res = await fetch("/api/account", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm: confirmText.trim() }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setDeleting(false);
      setError(json.error || "Could not delete your account.");
      return;
    }
    await supabase.auth.signOut().catch(() => undefined);
    router.push("/?account=deleted");
    router.refresh();
  }

  if (checking) {
    return <section className="container-edge py-16"><div className="h-32 animate-pulse rounded-lg bg-cream-deep/50" /></section>;
  }
  if (!email) {
    return (
      <section className="container-edge py-16">
        <div className="card max-w-lg">
          <h1 className="font-display text-3xl font-semibold text-forest">Account</h1>
          <p className="mt-2 font-body text-ink/70">Sign in to manage your account.</p>
          <Link href="/login" className="btn-primary mt-4">Sign in</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="container-edge py-16">
      <div className="max-w-2xl space-y-10">
        <div>
          <h1 className="rise font-display text-4xl font-semibold text-forest">Account</h1>
          <p className="mt-2 font-body text-ink/65">Signed in as {email}.</p>
        </div>

        <div className="panel">
          <h2 className="font-display text-2xl font-semibold text-forest">Blocked members</h2>
          <p className="mt-1 font-body text-sm text-ink/60">You and the people you block can&apos;t see each other&apos;s posts or reply to each other.</p>
          {blocked.length === 0 ? (
            <p className="mt-4 font-body text-sm text-ink/55">You haven&apos;t blocked anyone.</p>
          ) : (
            <ul className="mt-4 space-y-2">
              {blocked.map((b) => (
                <li key={b.blocked_id} className="flex items-center justify-between rounded-lg border border-forest/10 bg-white/60 px-4 py-3">
                  <span className="font-body text-sm text-ink">{b.full_name || "A member"}</span>
                  <button type="button" className="font-body text-sm font-semibold text-clay hover:text-forest" onClick={() => unblock(b.blocked_id)}>Unblock</button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel border-clay/30">
          <h2 className="font-display text-2xl font-semibold text-forest">Delete account</h2>
          <p className="mt-2 font-body text-sm text-ink/70">
            This permanently deletes your profile, community posts and replies, case notes, check-ins, saved jobs and
            assistant chats, and signs you out. It can&apos;t be undone. <Link href="/delete-account" className="underline">What gets deleted</Link>
          </p>
          <label htmlFor="confirm-delete" className="mt-4 block font-body text-sm font-semibold text-ink/70">Type DELETE to confirm</label>
          <input id="confirm-delete" className="field mt-2" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
          {error && <p className="mt-2 font-body text-sm text-clay">{error}</p>}
          <button
            type="button"
            className="btn-primary mt-4 bg-clay hover:bg-clay/90"
            disabled={confirmText.trim() !== "DELETE" || deleting}
            onClick={deleteAccount}
          >
            {deleting ? "Deleting…" : "Delete my account"}
          </button>
        </div>
      </div>
    </section>
  );
}
