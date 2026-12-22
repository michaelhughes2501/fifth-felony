"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase-browser";
import { useToast } from "@/components/Toast";
import { PROFILE_FIELD_LIMITS, profileFormFromApi, profileUpdateFromForm, type ProfileForm } from "@/lib/profile-settings";

// Profile settings: name, city, goal and a short bio. Folded in from the NewLife copy and
// moved onto Open Road's GET/PUT /api/profile (Neon). Account controls such as blocking and
// deleting the account live on their own page, not here.
export default function SettingsPage() {
  const toast = useToast();
  const [form, setForm] = useState<ProfileForm>(profileFormFromApi(null));
  const [saved, setSaved] = useState<ProfileForm>(profileFormFromApi(null));
  const [state, setState] = useState<"loading" | "signed-out" | "ready" | "error">("loading");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    createClient().auth.getUser().then(async ({ data }) => {
      if (cancelled) return;
      if (!data.user) { setState("signed-out"); return; }
      try {
        const res = await fetch("/api/profile");
        if (!res.ok) throw new Error("load failed");
        const loaded = profileFormFromApi((await res.json()).profile);
        if (cancelled) return;
        setForm(loaded);
        setSaved(loaded);
        setState("ready");
      } catch {
        if (!cancelled) setState("error");
      }
    });
    return () => { cancelled = true; };
  }, []);

  const update = profileUpdateFromForm(form, saved);
  const dirty = Object.keys(update).length > 0;

  async function save() {
    if (!dirty) return;
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(update),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { toast(json.error || "Couldn't save your settings", "error"); return; }
      const next = profileFormFromApi(json.profile);
      setForm(next);
      setSaved(next);
      toast("Settings saved");
    } catch {
      toast("Something went wrong", "error");
    } finally {
      setSaving(false);
    }
  }

  if (state === "loading") {
    return <section className="container-edge py-16"><div className="card h-64 max-w-xl animate-pulse bg-cream-deep/50" /></section>;
  }

  if (state === "signed-out") {
    return (
      <section className="container-edge py-16">
        <div className="card max-w-lg">
          <h1 className="font-display text-3xl font-semibold text-forest">Settings</h1>
          <p className="mt-2 font-body text-ink/70">Sign in to update your profile.</p>
          <Link href="/login" className="btn-primary mt-4">Sign in</Link>
        </div>
      </section>
    );
  }

  if (state === "error") {
    return (
      <section className="container-edge py-16">
        <div className="card max-w-lg">
          <h1 className="font-display text-3xl font-semibold text-forest">Settings</h1>
          <p className="mt-2 font-body text-ink/70">Your profile couldn&apos;t be loaded right now. Please try again in a moment.</p>
        </div>
      </section>
    );
  }

  const field = (key: keyof ProfileForm, label: string, placeholder?: string) => (
    <div>
      <label htmlFor={`settings-${key}`} className="mb-1 block font-body text-sm font-semibold text-ink/70">{label}</label>
      <input id={`settings-${key}`} className="field" value={form[key]} maxLength={PROFILE_FIELD_LIMITS[key]}
        placeholder={placeholder} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </div>
  );

  return (
    <section className="container-edge max-w-xl py-16">
      <Link href="/dashboard" className="font-body text-sm font-semibold text-ink/55 hover:text-forest">← Dashboard</Link>
      <h1 className="rise mt-4 font-display text-4xl font-semibold text-forest sm:text-5xl">Settings</h1>
      <p className="mt-3 font-body text-lg text-ink/70">Update the profile other members and your dashboard see.</p>

      <div className="mt-8 space-y-5">
        {field("full_name", "Name")}
        {field("city", "City")}
        {field("goals", "Your goal", "e.g. Find steady work within 3 months")}
        <div>
          <label htmlFor="settings-bio" className="mb-1 block font-body text-sm font-semibold text-ink/70">About you</label>
          <textarea id="settings-bio" className="field min-h-28" value={form.bio} maxLength={PROFILE_FIELD_LIMITS.bio}
            placeholder="A few words about where you're headed (optional)"
            onChange={(e) => setForm({ ...form, bio: e.target.value })} />
        </div>

        <button type="button" className="btn-primary" onClick={save} disabled={saving || !dirty}>
          {saving ? "Saving…" : "Save settings"}
        </button>

        <p className="font-body text-sm text-ink/60">
          Blocked members and deleting your account are on the{" "}
          <Link href="/account" className="font-semibold text-forest hover:underline">Account</Link> page.
        </p>
      </div>
    </section>
  );
}
