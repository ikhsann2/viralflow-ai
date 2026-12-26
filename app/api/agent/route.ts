import { z } from "zod";
import { ApiError, authed } from "@/lib/http";
import { capabilities } from "@/lib/settings";
import { enqueue } from "@/lib/jobs";
import { log } from "@/lib/db";
export const POST = authed(async (user, req) => {
  const b = z.object({ theme: z.string().trim().min(3, "Tema minimal 3 huruf.").max(120), category: z.string().trim().min(2).max(80), videos: z.number().int().min(1).max(5), gaya: z.string().max(20).default("otomatis") }).parse(await req.json());
  if (!(await capabilities()).ai) throw new ApiError(409, "Hubungkan AI dulu di menu AI Settings.");
  const jobId = await enqueue(user, "agent", b, [["research", 1], ["idea", 5], ["video", b.videos]]);
  await log(user.id, "Agent dijalankan", b.theme); return { jobId };
});
