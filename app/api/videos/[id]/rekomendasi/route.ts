import { ApiError, authed, rateLimit } from "@/lib/http";
import { one } from "@/lib/db";
import { capabilities } from "@/lib/settings";
import { rekomendasi } from "@/lib/rekomendasi";
import { RenderSettings } from "@/lib/video";
/** Tidak memotong kuota video, tetapi dibatasi 20 kali per jam. */
export const POST = authed(async (user, _req, p) => {
  const v = await one<any>("SELECT title,settings FROM videos WHERE id=$1 AND user_id=$2", [p.id, user.id]);
  if (!v) throw new ApiError(404, "Video tidak ditemukan.");
  const s = RenderSettings.parse(v.settings);
  if (s.kind !== "text") throw new ApiError(400, "Rekomendasi gaya hanya untuk video animasi.");
  rateLimit(`saran:${user.id}`, 20, 3600);
  try { return await rekomendasi(v.title, s.scenes, (await capabilities()).ai, s.gaya); } catch (e) { throw new ApiError(502, e instanceof Error ? e.message : "Rekomendasi gagal dibuat."); }
});
