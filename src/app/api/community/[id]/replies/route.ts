import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase-server";
import { query, queryOne } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { communityReplySchema, uuidParamSchema, getClientIp } from "@/lib/request-validation";
import { blockedClause, hiddenClause, isMissingSafetyTable, SafetyModel } from "@/models/safety.model";

type Ctx = { params: Promise<{ id: string }> };
type Reply = {
  id: string;
  post_id: string;
  author_id: string | null;
  body: string;
  created_at: string;
  author: { id: string; full_name: string | null } | null;
};

// A post hidden by reports, or written by a member the viewer blocked (or who
// blocked the viewer), is a 404 everywhere — including its replies, so a
// direct link cannot read or join a conversation the list already hides.
// Returns true when the post is visible; false when it must 404. Before the
// safety migration has run, falls back to plain existence (same as list()).
async function postVisible(postId: string, viewerId: string | null, ignoreBlock = false): Promise<boolean> {
  try {
    return Boolean(await queryOne(
      `SELECT id FROM community_posts p WHERE p.id=$1
        ${ignoreBlock ? "" : `AND NOT ${blockedClause("p.author_id", "$2")}`}
        AND NOT ${hiddenClause("post", "p.id")}`,
      ignoreBlock ? [postId] : [postId, viewerId],
    ));
  } catch (error) {
    if (!isMissingSafetyTable(error)) throw error;
    return Boolean(await queryOne("SELECT id FROM community_posts WHERE id=$1", [postId]));
  }
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) return NextResponse.json({ error: "Invalid post id" }, { status: 400 });
  const select = `SELECT r.*, CASE WHEN p.id IS NULL THEN NULL ELSE json_build_object('id',p.id,'full_name',p.full_name) END AS author
       FROM community_replies r LEFT JOIN profiles p ON p.id=r.author_id
       WHERE r.post_id=$1`;
  try {
    const viewer = (await createClient().auth.getUser()).data.user;
    if (!(await postVisible(parsedId.data, viewer?.id ?? null))) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    let rows: Reply[];
    try {
      // Leaves out replies between members who blocked each other and replies hidden by reports.
      rows = await query<Reply>(
        `${select} AND NOT ${blockedClause("r.author_id", "$2")} AND NOT ${hiddenClause("reply", "r.id")} ORDER BY r.created_at`,
        [parsedId.data, viewer?.id ?? null],
      );
    } catch (error) {
      if (!isMissingSafetyTable(error)) throw error;
      rows = await query<Reply>(`${select} ORDER BY r.created_at`, [parsedId.data]);
    }
    return NextResponse.json(rows);
  } catch {
    return NextResponse.json({ error: "Could not load replies" }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: Ctx) {
  const ip = getClientIp(req.headers);
  if (!checkRateLimit(`community-reply:${ip}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Rate limit exceeded." },
      { status: 429, headers: { "Retry-After": "3600", "Cache-Control": "no-store" } }
    );
  }

  const auth = createClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { id } = await params;
  const parsedId = uuidParamSchema.safeParse(id);
  if (!parsedId.success) return NextResponse.json({ error: "Invalid post id" }, { status: 400 });

  let body: unknown;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }); }
  const parsed = communityReplySchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid reply body" }, { status: 400 });

  try {
    const target = await queryOne<{ author_id: string | null }>("SELECT author_id FROM community_posts WHERE id=$1", [parsedId.data]);
    if (!target) return NextResponse.json({ error: "Post not found" }, { status: 404 });
    // No joining a report-hidden post either (block check below covers blocks).
    if (!(await postVisible(parsedId.data, user.id, true))) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    if (target.author_id && await SafetyModel.isBlockedEitherWay(user.id, target.author_id)) {
      return NextResponse.json({ error: "You can't reply to this member." }, { status: 403 });
    }
  } catch {
    return NextResponse.json({ error: "Could not save reply" }, { status: 500 });
  }

  try {
    const row = await queryOne<Reply>(
      "INSERT INTO community_replies(post_id,author_id,body) VALUES($1,$2,$3) RETURNING *",
      [parsedId.data, user.id, parsed.data.body],
    );
    return row
      ? NextResponse.json(row, { status: 201 })
      : NextResponse.json({ error: "Could not save reply" }, { status: 500 });
  } catch {
    return NextResponse.json({ error: "Could not save reply" }, { status: 500 });
  }
}
