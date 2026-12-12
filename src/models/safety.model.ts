import { query, queryOne, DATABASE_NOT_CONFIGURED, isDatabaseConfigured } from "@/lib/db";

export type ReportTarget = "post" | "reply" | "user";
export type ContentReport = {
  id: string;
  reporter_id: string | null;
  target_type: ReportTarget;
  target_id: string;
  reason: string;
  details: string | null;
  status: "open" | "actioned" | "dismissed";
  created_at: string;
  reviewed_at: string | null;
  reporter_name?: string | null;
  content?: string | null;
  content_author_id?: string | null;
  content_author_name?: string | null;
  open_reports?: number;
};
export type BlockedMember = { blocked_id: string; full_name: string | null; created_at: string };

// Items with this many open reports from different members are hidden until a moderator reviews them.
export const HIDE_AFTER_OPEN_REPORTS = 3;

// The safety tables come from neon/migrations/0003_safety.sql. Until that migration has run on a
// database, the community keeps working without blocking and report-hiding instead of failing.
export function isMissingSafetyTable(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === "42P01";
}

// SQL that is true when the viewer ($viewer) and the author (authorCol) have blocked each other in
// either direction. With no viewer (signed out) it is always false.
export function blockedClause(authorCol: string, viewerParam: string): string {
  return `EXISTS (SELECT 1 FROM user_blocks b WHERE (b.blocker_id=${viewerParam}::uuid AND b.blocked_id=${authorCol}) OR (b.blocker_id=${authorCol} AND b.blocked_id=${viewerParam}::uuid))`;
}

export function hiddenClause(targetType: "post" | "reply", idCol: string): string {
  return `(SELECT count(DISTINCT r.reporter_id) FROM content_reports r WHERE r.target_type='${targetType}' AND r.target_id=${idCol} AND r.status='open') >= ${HIDE_AFTER_OPEN_REPORTS}`;
}

function requireDatabase() {
  if (!isDatabaseConfigured()) throw new Error(DATABASE_NOT_CONFIGURED);
}

export const SafetyModel = {
  // Returns null when the reported item doesn't exist.
  async report(reporterId: string, input: { target_type: ReportTarget; target_id: string; reason: string; details?: string }): Promise<ContentReport | null> {
    requireDatabase();
    const exists = input.target_type === "post"
      ? await queryOne("SELECT id FROM community_posts WHERE id=$1", [input.target_id])
      : input.target_type === "reply"
        ? await queryOne("SELECT id FROM community_replies WHERE id=$1", [input.target_id])
        : await queryOne("SELECT id FROM profiles WHERE id=$1", [input.target_id]);
    if (!exists) return null;
    const row = await queryOne<ContentReport>(
      `INSERT INTO content_reports(reporter_id,target_type,target_id,reason,details) VALUES($1,$2,$3,$4,$5)
       ON CONFLICT (reporter_id,target_type,target_id) WHERE status='open'
       DO UPDATE SET reason=EXCLUDED.reason, details=EXCLUDED.details
       RETURNING id,reporter_id,target_type,target_id,reason,details,status,created_at,reviewed_at`,
      [reporterId, input.target_type, input.target_id, input.reason, input.details || null],
    );
    return row;
  },

  async listOpen(): Promise<ContentReport[]> {
    requireDatabase();
    return query<ContentReport>(
      `SELECT r.id,r.reporter_id,r.target_type,r.target_id,r.reason,r.details,r.status,r.created_at,r.reviewed_at,
              rp.full_name AS reporter_name,
              COALESCE(p.title || E'\\n' || p.body, rr.body, tp.full_name) AS content,
              COALESCE(p.author_id, rr.author_id, tp.id) AS content_author_id,
              ap.full_name AS content_author_name,
              (SELECT count(DISTINCT o.reporter_id)::int FROM content_reports o
                WHERE o.target_type=r.target_type AND o.target_id=r.target_id AND o.status='open') AS open_reports
       FROM content_reports r
       LEFT JOIN profiles rp ON rp.id=r.reporter_id
       LEFT JOIN community_posts p ON r.target_type='post' AND p.id=r.target_id
       LEFT JOIN community_replies rr ON r.target_type='reply' AND rr.id=r.target_id
       LEFT JOIN profiles tp ON r.target_type='user' AND tp.id=r.target_id
       LEFT JOIN profiles ap ON ap.id=COALESCE(p.author_id, rr.author_id, tp.id)
       WHERE r.status='open'
       ORDER BY (r.reason='child_safety') DESC, r.created_at ASC
       LIMIT 200`,
    );
  },

  // Closes every open report on the same item. With removeContent, deletes the post or reply too.
  async review(reportId: string, reviewerId: string, status: "actioned" | "dismissed", removeContent: boolean): Promise<ContentReport | null> {
    requireDatabase();
    const report = await queryOne<ContentReport>("SELECT * FROM content_reports WHERE id=$1", [reportId]);
    if (!report) return null;
    if (removeContent && status === "actioned") {
      if (report.target_type === "post") await query("DELETE FROM community_posts WHERE id=$1", [report.target_id]);
      if (report.target_type === "reply") await query("DELETE FROM community_replies WHERE id=$1", [report.target_id]);
    }
    await query(
      `UPDATE content_reports SET status=$1, reviewed_by=$2, reviewed_at=now()
       WHERE target_type=$3 AND target_id=$4 AND status='open'`,
      [status, reviewerId, report.target_type, report.target_id],
    );
    return queryOne<ContentReport>("SELECT * FROM content_reports WHERE id=$1", [reportId]);
  },

  // Returns false when the member to block doesn't exist.
  async block(blockerId: string, blockedId: string): Promise<boolean> {
    requireDatabase();
    if (!(await queryOne("SELECT id FROM profiles WHERE id=$1", [blockedId]))) return false;
    await query("INSERT INTO user_blocks(blocker_id,blocked_id) VALUES($1,$2) ON CONFLICT DO NOTHING", [blockerId, blockedId]);
    return true;
  },

  async unblock(blockerId: string, blockedId: string): Promise<void> {
    requireDatabase();
    await query("DELETE FROM user_blocks WHERE blocker_id=$1 AND blocked_id=$2", [blockerId, blockedId]);
  },

  async listBlocked(blockerId: string): Promise<BlockedMember[]> {
    requireDatabase();
    return query<BlockedMember>(
      `SELECT b.blocked_id, p.full_name, b.created_at FROM user_blocks b
       LEFT JOIN profiles p ON p.id=b.blocked_id WHERE b.blocker_id=$1 ORDER BY b.created_at DESC`,
      [blockerId],
    );
  },

  async isBlockedEitherWay(a: string, b: string): Promise<boolean> {
    if (!isDatabaseConfigured() || a === b) return false;
    try {
      return Boolean(await queryOne(
        "SELECT 1 FROM user_blocks WHERE (blocker_id=$1 AND blocked_id=$2) OR (blocker_id=$2 AND blocked_id=$1)",
        [a, b],
      ));
    } catch (error) {
      if (isMissingSafetyTable(error)) return false;
      throw error;
    }
  },

  // Deletes the member's posts and replies (and the replies under their posts), then their profile.
  // Every other table holding their data cascades from profiles; logs keep no link to them.
  // One statement, so it either all happens or none of it does.
  async deleteAccountData(userId: string): Promise<boolean> {
    requireDatabase();
    const row = await queryOne<{ id: string }>(
      `WITH replies AS (DELETE FROM community_replies WHERE author_id=$1),
            posts AS (DELETE FROM community_posts WHERE author_id=$1)
       DELETE FROM profiles WHERE id=$1 RETURNING id`,
      [userId],
    );
    return Boolean(row);
  },
};
