import { ApplicationModel } from "@/models/application.model";
import { getSessionUser } from "@/lib/supabase-server";
import type { JobApplication, Result } from "@/types";

// Signed-in user; their profile row is created centrally in getCurrentUser().
const requireUser = getSessionUser;

export const ApplicationController = {
  async listMine(): Promise<Result<JobApplication[]>> {
    const user = await requireUser();
    if (!user) return { ok: false, error: "Sign in required", status: 401 };
    try { return { ok: true, data: await ApplicationModel.listForUser(user.id) }; }
    catch { return { ok: false, error: "Could not load applications.", status: 500 }; }
  },
  async countMine(): Promise<number> {
    const user = await requireUser();
    if (!user) return 0;
    try { return await ApplicationModel.countForUser(user.id); } catch { return 0; }
  },
  async create(jobId: string): Promise<Result<JobApplication>> {
    const user = await requireUser();
    if (!user) return { ok: false, error: "Sign in required", status: 401 };
    if (!jobId) return { ok: false, error: "job_id required", status: 400 };
    try { return { ok: true, data: await ApplicationModel.create(user.id, jobId) }; }
    catch (error) {
      if (error instanceof Error && "code" in error && error.code === "23505") {
        return { ok: false, error: "You have already applied to this job.", status: 409 };
      }
      return { ok: false, error: "Could not create application.", status: 500 };
    }
  },
  async updateStatus(id: string, status: JobApplication["status"]): Promise<Result<JobApplication>> {
    const user = await requireUser();
    if (!user) return { ok: false, error: "Sign in required", status: 401 };
    try {
      const row = await ApplicationModel.updateStatus(id, status, user.id);
      return row ? { ok: true, data: row } : { ok: false, error: "Application not found", status: 404 };
    }
    catch { return { ok: false, error: "Could not update application.", status: 500 }; }
  },
  async remove(id: string): Promise<Result<{ id: string }>> {
    const user = await requireUser();
    if (!user) return { ok: false, error: "Sign in required", status: 401 };
    try {
      return (await ApplicationModel.remove(id, user.id)) ? { ok: true, data: { id } } : { ok: false, error: "Application not found", status: 404 };
    }
    catch { return { ok: false, error: "Could not delete application.", status: 500 }; }
  },
};
