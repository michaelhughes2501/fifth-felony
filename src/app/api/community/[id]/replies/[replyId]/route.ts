import { CommunityController } from "@/controllers/community.controller";
import { uuidParamSchema } from "@/lib/request-validation";
import { NextResponse } from "next/server";

type Ctx = { params: Promise<{ id: string; replyId: string }> };

// Authors can delete their own replies. Anyone else gets 404, as for posts.
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id, replyId } = await params;
  const postId = uuidParamSchema.safeParse(id);
  const parsedReplyId = uuidParamSchema.safeParse(replyId);
  if (!postId.success || !parsedReplyId.success) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  const result = await CommunityController.removeReply(postId.data, parsedReplyId.data);
  return result.ok ? NextResponse.json({ deleted: result.data.id }) : NextResponse.json({ error: result.error }, { status: result.status });
}
