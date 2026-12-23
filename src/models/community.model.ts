import { query, queryOne, DATABASE_NOT_CONFIGURED, isDatabaseConfigured } from "@/lib/db";
import type { CommunityPost } from "@/types";
import { blockedClause, hiddenClause, isMissingSafetyTable } from "@/models/safety.model";
type PostRow = CommunityPost & { author_name: string | null };
const SELECT_POST = `SELECT p.id,p.title,p.body,p.created_at,p.author_id,pr.full_name AS author_name FROM community_posts p LEFT JOIN profiles pr ON pr.id=p.author_id`;
function post(row: PostRow): CommunityPost { const { author_name, ...data } = row; return { ...data, profiles: { full_name: author_name } }; }
export const CommunityModel = {
  // Leaves out posts by members the viewer has blocked (or who blocked the viewer) and posts
  // hidden by reports until a moderator reviews them.
  async list(viewerId: string | null = null): Promise<CommunityPost[]> {
    if (!isDatabaseConfigured()) return [];
    try {
      return (await query<PostRow>(
        `${SELECT_POST} WHERE NOT ${blockedClause("p.author_id", "$1")} AND NOT ${hiddenClause("post", "p.id")}
         ORDER BY p.created_at DESC LIMIT 50`,
        [viewerId],
      )).map(post);
    } catch (error) {
      if (!isMissingSafetyTable(error)) throw error;
      return (await query<PostRow>(`${SELECT_POST} ORDER BY p.created_at DESC LIMIT 50`)).map(post);
    }
  },
  // Same visibility as list(): a direct link must not bypass blocking or
  // report-hiding. Returns null (404) for blocked/hidden posts, exactly as
  // if the post did not exist.
  async get(id: string, viewerId: string | null = null): Promise<CommunityPost | null> {
    if (!isDatabaseConfigured()) return null;
    try {
      const row = await queryOne<PostRow>(
        `${SELECT_POST} WHERE p.id=$1 AND NOT ${blockedClause("p.author_id", "$2")} AND NOT ${hiddenClause("post", "p.id")}`,
        [id, viewerId],
      );
      return row ? post(row) : null;
    } catch (error) {
      if (!isMissingSafetyTable(error)) throw error;
      const row = await queryOne<PostRow>(`${SELECT_POST} WHERE p.id=$1`, [id]);
      return row ? post(row) : null;
    }
  },
  async create(authorId: string, title: string, body: string): Promise<CommunityPost> {
    if (!isDatabaseConfigured()) throw new Error(DATABASE_NOT_CONFIGURED);
    const row = await queryOne<CommunityPost>("INSERT INTO community_posts(author_id,title,body) VALUES($1,$2,$3) RETURNING *", [authorId,title,body]);
    if (!row) throw new Error("Could not create community post."); return row;
  },
  // Returns null when the post does not exist or was written by someone else ("posts update own").
  async update(id: string, patch: {title?: string;body?: string}, authorId: string): Promise<CommunityPost | null> {
    if (!isDatabaseConfigured()) throw new Error(DATABASE_NOT_CONFIGURED);
    const fields = (["title","body"] as const).filter((key)=>patch[key]!==undefined);
    if (!fields.length) throw new Error("No fields to update.");
    const set = fields.map((key,i)=>`${key}=$${i+3}`).join(",");
    return queryOne<CommunityPost>(`UPDATE community_posts SET ${set} WHERE id=$1 AND author_id=$2 RETURNING *`,[id,authorId,...fields.map(key=>patch[key])]);
  },
  // Returns false when nothing of the author's was deleted ("posts delete own").
  async remove(id: string, authorId: string): Promise<boolean> {
    if (!isDatabaseConfigured()) throw new Error(DATABASE_NOT_CONFIGURED);
    return Boolean(await queryOne<{id: string}>("DELETE FROM community_posts WHERE id=$1 AND author_id=$2 RETURNING id",[id,authorId]));
  },
  // Deletes a reply on the given post only when the author wrote it ("replies delete own").
  async removeReply(postId: string, replyId: string, authorId: string): Promise<boolean> {
    if (!isDatabaseConfigured()) throw new Error(DATABASE_NOT_CONFIGURED);
    return Boolean(await queryOne<{id: string}>("DELETE FROM community_replies WHERE id=$1 AND post_id=$2 AND author_id=$3 RETURNING id",[replyId,postId,authorId]));
  },
};
