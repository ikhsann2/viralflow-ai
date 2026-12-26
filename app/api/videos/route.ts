import { z } from "zod";
import { ApiError, authed } from "@/lib/http";
import { q } from "@/lib/db";
import { enqueue, videoFromIdea } from "@/lib/jobs";
export const POST = authed(async (user, req) => {
  const { ideaId, gaya } = z.object({ ideaId: z.string(), gaya: z.string().max(20).optional() }).parse(await req.json());
  const id = await videoFromIdea(user.id, ideaId, gaya);
  if (!id) throw new ApiError(404, "Ide tidak ditemukan.");
  try { await enqueue(user, "render", { videoId: id }, [["video", 1]]); return { id }; } catch (e) { await q("DELETE FROM videos WHERE id=$1", [id]); throw e; }
});
