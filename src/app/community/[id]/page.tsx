"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useUser } from "@/lib/use-user";
import { useToast } from "@/components/Toast";
import { SafetyActions } from "@/components/SafetyActions";

// Single-post page: the post, all of its replies, and a reply box.
// Folded in from the NewLife copy and moved onto Open Road's Neon routes:
// GET /api/community/[id], GET/POST /api/community/[id]/replies and
// DELETE /api/community/[id]/replies/[replyId].

interface Post {
  id: string;
  author_id: string | null;
  title: string;
  body: string;
  created_at: string;
  profiles?: { full_name: string | null } | null;
}

interface Reply {
  id: string;
  author_id: string | null;
  body: string;
  created_at: string;
  author: { id: string; full_name: string | null } | null;
}

export default function CommunityPostPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { userId, signedIn } = useUser();
  const toast = useToast();

  const [post, setPost] = useState<Post | null>(null);
  const [replies, setReplies] = useState<Reply[]>([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadReplies = useCallback(async () => {
    const res = await fetch(`/api/community/${id}/replies`);
    const json = await res.json().catch(() => []);
    setReplies(Array.isArray(json) ? json : []);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/community/${id}`);
        if (cancelled) return;
        if (!res.ok) { setMissing(true); return; }
        setPost((await res.json()).post ?? null);
        await loadReplies();
      } catch {
        if (!cancelled) setMissing(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id, loadReplies]);

  async function submitReply() {
    if (!body.trim()) return;
    setPosting(true);
    try {
      const res = await fetch(`/api/community/${id}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) { toast("Sign in to reply", "error"); return; }
      if (!res.ok) { toast(json.error || "Couldn't post reply", "error"); return; }
      setBody("");
      await loadReplies();
      toast("Reply posted");
    } catch {
      toast("Something went wrong", "error");
    } finally {
      setPosting(false);
    }
  }

  async function deleteReply(replyId: string) {
    const before = replies;
    setReplies((list) => list.filter((r) => r.id !== replyId));
    const res = await fetch(`/api/community/${id}/replies/${replyId}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) { setReplies(before); toast("Couldn't delete reply", "error"); return; }
    toast("Reply deleted");
  }

  async function deletePost() {
    const res = await fetch(`/api/community/${id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) { setConfirmDelete(false); toast("Couldn't delete post", "error"); return; }
    toast("Post deleted");
    router.push("/community");
  }

  if (loading) {
    return (
      <section className="container-edge py-16">
        <div className="card h-40 animate-pulse bg-cream-deep/50" />
      </section>
    );
  }

  if (missing || !post) {
    return (
      <section className="container-edge py-16">
        <p className="font-body text-ink/65">This post couldn&apos;t be found. It may have been deleted.</p>
        <Link href="/community" className="mt-3 inline-block font-body text-sm font-semibold text-forest hover:underline">
          ← Back to community
        </Link>
      </section>
    );
  }

  const isAuthor = signedIn && userId !== null && userId === post.author_id;

  return (
    <section className="container-edge max-w-3xl py-16">
      <Link href="/community" className="font-body text-sm font-semibold text-ink/55 hover:text-forest">
        ← Community
      </Link>

      <article className="card mt-5">
        <h1 className="font-display text-3xl font-semibold text-forest sm:text-4xl">{post.title}</h1>
        <p className="mt-2 font-body text-xs text-ink/45">
          {post.profiles?.full_name || "A member"} · {new Date(post.created_at).toLocaleDateString()}
        </p>
        <p className="mt-5 whitespace-pre-wrap font-body leading-relaxed text-ink/80">{post.body}</p>
        <SafetyActions
          targetType="post"
          targetId={post.id}
          authorId={post.author_id}
          authorName={post.profiles?.full_name ?? null}
          viewerId={userId}
          onBlocked={() => router.push("/community")}
        />

        {isAuthor && (
          <div className="mt-5 flex items-center gap-4 border-t border-forest/10 pt-4 font-body text-xs font-semibold">
            {confirmDelete ? (
              <>
                <span className="text-ink/60">Delete this post and its replies?</span>
                <button type="button" className="text-clay hover:underline" onClick={deletePost}>Yes, delete</button>
                <button type="button" className="text-ink/55 hover:text-forest" onClick={() => setConfirmDelete(false)}>Cancel</button>
              </>
            ) : (
              <button type="button" className="text-ink/45 hover:text-clay" onClick={() => setConfirmDelete(true)}>Delete post</button>
            )}
          </div>
        )}
      </article>

      <h2 className="mt-10 font-display text-xl font-semibold text-forest">
        {replies.length} {replies.length === 1 ? "reply" : "replies"}
      </h2>

      <div className="mt-5 space-y-4">
        {replies.length === 0 ? (
          <p className="font-body text-sm text-ink/55">No replies yet. Be the first to respond.</p>
        ) : (
          replies.map((r) => {
            const authorId = r.author?.id ?? r.author_id;
            return (
              <div key={r.id} className="rounded-xl border border-forest/10 bg-white/50 p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-body text-xs font-semibold text-forest">
                    {r.author?.full_name || "A member"}
                    <span className="ml-2 font-normal text-ink/40">{new Date(r.created_at).toLocaleDateString()}</span>
                  </p>
                  {signedIn && authorId && authorId === userId && (
                    <button type="button" onClick={() => deleteReply(r.id)}
                      className="shrink-0 font-body text-xs font-semibold text-ink/40 hover:text-clay">
                      Delete
                    </button>
                  )}
                </div>
                <p className="mt-2 whitespace-pre-wrap font-body text-sm leading-relaxed text-ink/80">{r.body}</p>
                <SafetyActions
                  targetType="reply"
                  targetId={r.id}
                  authorId={authorId ?? null}
                  authorName={r.author?.full_name ?? null}
                  viewerId={userId}
                  onBlocked={(blockedId) => setReplies((list) => list.filter((x) => (x.author?.id ?? x.author_id) !== blockedId))}
                />
              </div>
            );
          })
        )}
      </div>

      <div className="mt-8">
        {signedIn ? (
          <div className="card">
            <label htmlFor="reply-body" className="font-body text-sm font-semibold text-forest">Add a reply</label>
            <textarea id="reply-body" className="field mt-2 min-h-28" maxLength={5000}
              placeholder="Share your experience or encouragement…"
              value={body} onChange={(e) => setBody(e.target.value)} />
            <button type="button" className="btn-primary mt-3" onClick={submitReply} disabled={posting || !body.trim()}>
              {posting ? "Posting…" : "Post reply"}
            </button>
          </div>
        ) : (
          <div className="card bg-forest text-cream">
            <p className="font-body text-sm text-cream/85">
              <Link href="/login" className="font-semibold text-gold hover:underline">Sign in</Link> to join the conversation.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
