"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase-browser";
import { SafetyActions } from "@/components/SafetyActions";

interface Reply {
  id: string;
  body: string;
  created_at: string;
  author: { id: string; full_name: string | null } | null;
}

interface Post {
  id: string;
  author_id: string | null;
  title: string;
  body: string;
  created_at: string;
  profiles?: { full_name: string | null } | null;
}

function ReplySection({ postId, signedIn, viewerId, onBlocked }: { postId: string; signedIn: boolean; viewerId: string | null; onBlocked: (id: string) => void }) {
  const [replies, setReplies] = useState<Reply[]>([]);
  const [open, setOpen] = useState(false);
  const [replyBody, setReplyBody] = useState("");
  const [replyError, setReplyError] = useState("");
  const [loadingReplies, setLoadingReplies] = useState(false);

  async function loadReplies() {
    setLoadingReplies(true);
    const res = await fetch(`/api/community/${postId}/replies`);
    const json = await res.json();
    setReplies(Array.isArray(json) ? json : []);
    setLoadingReplies(false);
  }

  function toggleReplies() {
    if (!open) loadReplies();
    setOpen((v) => !v);
  }

  async function submitReply() {
    setReplyError("");
    const res = await fetch(`/api/community/${postId}/replies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: replyBody }),
    });
    const json = await res.json();
    if (!res.ok) {
      setReplyError(json.error || "Something went wrong");
      return;
    }
    setReplyBody("");
    loadReplies();
  }

  return (
    <div className="mt-4 border-t border-forest/10 pt-4">
      <button
        className="font-body text-xs font-semibold text-clay hover:text-forest transition"
        onClick={toggleReplies}
      >
        {open ? "Hide replies" : "Show replies"}
      </button>

      {open && (
        <div className="mt-3 space-y-3">
          {loadingReplies ? (
            <div className="h-10 animate-pulse rounded-lg bg-cream-deep/40" />
          ) : replies.length === 0 ? (
            <p className="font-body text-xs text-ink/50">No replies yet.</p>
          ) : (
            replies.map((r) => (
              <div key={r.id} className="rounded-lg border border-forest/10 bg-white/50 px-4 py-3">
                <p className="font-body text-sm leading-relaxed text-ink/75 whitespace-pre-wrap">{r.body}</p>
                <p className="mt-1 font-body text-xs text-ink/45">
                  {r.author?.full_name || "A member"} · {new Date(r.created_at).toLocaleDateString()}
                </p>
                <SafetyActions
                  targetType="reply"
                  targetId={r.id}
                  authorId={r.author?.id ?? null}
                  authorName={r.author?.full_name ?? null}
                  viewerId={viewerId}
                  onBlocked={(id) => { setReplies((list) => list.filter((x) => x.author?.id !== id)); onBlocked(id); }}
                />
              </div>
            ))
          )}

          {signedIn && (
            <div className="mt-2">
              <textarea
                className="field min-h-20 w-full"
                placeholder="Write a reply…"
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
              />
              {replyError && <p className="mt-1 font-body text-xs text-clay">{replyError}</p>}
              <button
                className="btn-primary mt-2"
                onClick={submitReply}
                disabled={!replyBody.trim()}
              >
                Reply
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function CommunityPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  async function load() {
    setLoading(true);
    const res = await fetch("/api/community");
    const json = await res.json();
    setPosts(json.posts ?? []);
    setLoading(false);
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setSignedIn(!!data.user);
      setViewerId(data.user?.id ?? null);
    });
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function hideAuthor(authorId: string) {
    setPosts((list) => list.filter((post) => post.author_id !== authorId));
  }

  async function submit() {
    setError("");
    const res = await fetch("/api/community", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body }),
    });
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Something went wrong");
      return;
    }
    setTitle("");
    setBody("");
    load();
  }

  return (
    <section className="container-edge py-16">
      <div className="max-w-2xl">
        <h1 className="rise font-display text-4xl font-semibold text-forest sm:text-5xl">Community</h1>
        <p className="rise rise-1 mt-3 font-body text-lg text-ink/70">
          People walking the same road. Ask questions, share wins, lift each other up.
        </p>
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          {loading ? (
            <div className="card h-32 animate-pulse bg-cream-deep/50" />
          ) : posts.length === 0 ? (
            <p className="font-body text-ink/60">No posts yet. Be the first to start a conversation.</p>
          ) : (
            posts.map((p) => (
              <article key={p.id} className="card">
                <h3 className="font-display text-xl font-semibold text-forest">
                  <Link href={`/community/${p.id}`} className="hover:underline">{p.title}</Link>
                </h3>
                <p className="mt-2 font-body text-sm leading-relaxed text-ink/75 whitespace-pre-wrap">{p.body}</p>
                <p className="mt-4 font-body text-xs text-ink/45">
                  {p.profiles?.full_name || "A member"} · {new Date(p.created_at).toLocaleDateString()}
                </p>
                <SafetyActions
                  targetType="post"
                  targetId={p.id}
                  authorId={p.author_id}
                  authorName={p.profiles?.full_name ?? null}
                  viewerId={viewerId}
                  onBlocked={hideAuthor}
                />
                <ReplySection postId={p.id} signedIn={signedIn} viewerId={viewerId} onBlocked={hideAuthor} />
              </article>
            ))
          )}
        </div>

        <aside className="h-fit lg:sticky lg:top-24">
          {signedIn ? (
            <div className="card">
              <h3 className="font-display text-lg font-semibold text-forest">Share something</h3>
              <input className="field mt-3" placeholder="Title" value={title}
                onChange={(e) => setTitle(e.target.value)} />
              <textarea className="field mt-3 min-h-32" placeholder="What's on your mind?"
                value={body} onChange={(e) => setBody(e.target.value)} />
              {error && <p className="mt-2 font-body text-sm text-clay">{error}</p>}
              <button className="btn-primary mt-3 w-full" onClick={submit}>Post</button>
              <p className="mt-3 font-body text-xs text-ink/50">
                Posts follow the <Link href="/terms#community-rules" className="underline hover:text-forest">community rules</Link>.
                Report anything that breaks them.
              </p>
            </div>
          ) : (
            <div className="card bg-forest text-cream">
              <h3 className="font-display text-lg font-semibold">Join the conversation</h3>
              <p className="mt-2 font-body text-sm text-cream/80">Sign in to post and reply.</p>
              <Link href="/login" className="mt-4 inline-block rounded-full bg-gold px-5 py-2.5 font-body text-sm font-semibold text-forest-deep hover:bg-cream">
                Sign in →
              </Link>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
