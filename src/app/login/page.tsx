"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase-browser";

export default function LoginPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  async function submit() {
    setBusy(true);
    setMsg("");
    try {
      if (mode === "signup") {
        if (!agreed) throw new Error("Please confirm you're 18 or older and agree to the Terms and Community Rules.");
        const { error } = await supabase.auth.signUp({ email, password, options: { data: { name: fullName.trim() } } });
        if (error) throw error;
        setMsg("Check your email to confirm your account, then sign in.");
        setMode("signin");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.push("/dashboard");
        router.refresh();
      }
    } catch (e: any) {
      setMsg(e.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="container-edge flex min-h-[70vh] items-center justify-center py-16">
      <div className="w-full max-w-md rise">
        <div className="card">
          <h1 className="font-display text-3xl font-semibold text-forest">
            {mode === "signin" ? "Welcome back" : "Create your account"}
          </h1>
          <p className="mt-2 font-body text-sm text-ink/65">
            {mode === "signin"
              ? "Pick up where you left off."
              : "Free, private, and yours. Let's get started."}
          </p>

          <div className="mt-6 space-y-3">
            {mode === "signup" && (
              <input className="field" placeholder="Your name" value={fullName}
                onChange={(e) => setFullName(e.target.value)} />
            )}
            <input className="field" type="email" placeholder="Email" value={email}
              onChange={(e) => setEmail(e.target.value)} />
            <input className="field" type="password" placeholder="Password" value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()} />
          </div>

          {mode === "signup" && (
            <label className="mt-4 flex items-start gap-3 font-body text-sm text-ink/70">
              <input type="checkbox" className="mt-1 h-4 w-4 accent-forest" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
              <span>
                I&apos;m 18 or older and I agree to the{" "}
                <Link href="/terms" className="underline hover:text-forest">Terms and Community Rules</Link> and the{" "}
                <Link href="/privacy" className="underline hover:text-forest">Privacy Policy</Link>.
              </span>
            </label>
          )}

          {msg && <p className="mt-3 font-body text-sm text-clay">{msg}</p>}

          <button className="btn-primary mt-5 w-full" onClick={submit} disabled={busy || (mode === "signup" && !agreed)}>
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Sign up"}
          </button>

          <button
            className="mt-4 w-full font-body text-sm text-ink/60 hover:text-forest"
            onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMsg(""); }}
          >
            {mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}
          </button>
        </div>
      </div>
    </section>
  );
}
