import { z } from "zod";
import { ApiError, authed } from "@/lib/http";
import { newId, one } from "@/lib/db";
export const POST = authed(async (user, req) => {
  const b = z.object({ videoId: z.string().optional(), ideaId: z.string().optional(), platform: z.enum(["instagram", "tiktok", "both"]).default("both") }).parse(await req.json());
  const id = newId();
  const r = b.videoId
    ? await one("INSERT INTO plans(id,user_id,video_id,idea_id,title,caption,platform) SELECT $1,user_id,id,idea_id,title,trim(caption||E'\\n\\n'||hashtags),$4 FROM videos WHERE id=$2 AND user_id=$3 RETURNING id", [id, b.videoId, user.id, b.platform])
    : await one("INSERT INTO plans(id,user_id,idea_id,title,caption,platform) SELECT $1,user_id,id,title,trim(coalesce(data->>'caption','')||E'\\n\\n'||coalesce(data->>'hashtags','')),$4 FROM ideas WHERE id=$2 AND user_id=$3 RETURNING id", [id, b.ideaId ?? "", user.id, b.platform]);
  if (!r) throw new ApiError(404, "Konten tidak ditemukan.");
  return { id };
});
