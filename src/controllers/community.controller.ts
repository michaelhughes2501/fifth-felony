import { CommunityModel } from "@/models/community.model";
import { getSessionUser } from "@/lib/supabase-server";
import type { CommunityPost, Result } from "@/types";

// Signed-in user; their profile row is created centrally in getCurrentUser().
const requireUser = getSessionUser;

export const CommunityController = {
  async list(): Promise<Result<CommunityPost[]>> {
    try {
      const viewer = await requireUser().catch(() => null);
      return { ok: true, data: await CommunityModel.list(viewer?.id ?? null) };
    } catch {
      return { ok: false, error: "Could not load community posts.", status: 500 };
    }
  },

  async create(title: string, body: string): Promise<Result<CommunityPost>> {
    const user = await requireUser();
    if (!user) return { ok: false, error: "Sign in required", status: 401 };
    if (!title?.trim() || !body?.trim())
      return { ok: false, error: "Title and body are required", status: 400 };
    try {
      const post = await CommunityModel.create(user.id, title.trim(), body.trim());
      return { ok: true, data: post };
    } catch {
      return { ok: false, error: "Could not create community post.", status: 500 };
    }
  },

  async update(id: string, patch: { title?: string; body?: string }): Promise<Result<CommunityPost>> {
    const user = await requireUser();
    if (!user) return { ok: false, error: "Sign in required", status: 401 };
    try {
      const post = await CommunityModel.update(id, patch, user.id);
      return post ? { ok: true, data: post } : { ok: false, error: "Community post not found", status: 404 };
    } catch {
      return { ok: false, error: "Could not update community post.", status: 500 };
    }
  },

  async remove(id: string): Promise<Result<{ id: string }>> {
    const user = await requireUser();
    if (!user) return { ok: false, error: "Sign in required", status: 401 };
    try {
      return (await CommunityModel.remove(id, user.id))
        ? { ok: true, data: { id } }
        : { ok: false, error: "Community post not found", status: 404 };
    } catch {
      return { ok: false, error: "Could not delete community post.", status: 500 };
    }
  },

  // One post, for the single-post page (/community/[id]). Public, like the list.
  async get(id: string): Promise<Result<CommunityPost>> {
    try {
      const post = await CommunityModel.get(id);
      return post ? { ok: true, data: post } : { ok: false, error: "Community post not found", status: 404 };
    } catch {
      return { ok: false, error: "Could not load community post.", status: 500 };
    }
  },

  async removeReply(postId: string, replyId: string): Promise<Result<{ id: string }>> {
    const user = await requireUser();
    if (!user) return { ok: false, error: "Sign in required", status: 401 };
    try {
      return (await CommunityModel.removeReply(postId, replyId, user.id))
        ? { ok: true, data: { id: replyId } }
        : { ok: false, error: "Reply not found", status: 404 };
    } catch {
      return { ok: false, error: "Could not delete reply.", status: 500 };
    }
  },
};
