import fsp from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { ApiError, authed } from "@/lib/http";
import { newId, one, q } from "@/lib/db";
import { enqueue } from "@/lib/jobs";
import { capabilities } from "@/lib/settings";
import { RenderSettings, userDir } from "@/lib/video";
const get = async (id: string, uid: string) => { const u = await one<any>("SELECT id,name,file,duration,has_audio,words IS NOT NULL has_words FROM uploads WHERE id=$1 AND user_id=$2", [id, uid]); if (!u) throw new ApiError(404, "Video tidak ditemukan."); return u; };
export const POST = authed(async (user, req, p) => {
  const u = await get(p.id, user.id);
  const b = z.object({ mode: z.enum(["ai", "manual"]), count: z.number().int().min(1).max(20, "Maksimal 20 video per proses.").default(1), title: z.string().max(200).default(""), settings: z.record(z.string(), z.any()) }).parse(await req.json());
  const settings = RenderSettings.parse({ ...b.settings, kind: "clip", scenes: [] });
  if (b.mode === "ai") {
    const c = await capabilities();
    if (!c.ai || (!c.stt && !u.has_words)) throw new ApiError(409, "Mode AI membutuhkan API key AI dan transkripsi di AI Settings.");
    if (!u.has_audio) throw new ApiError(409, "Video ini tidak memiliki audio. Pakai potongan manual.");
    return { jobId: await enqueue(user, "clips", { uploadId: u.id, count: b.count, settings }, [["video", b.count]]) };
  }
  if (settings.end <= settings.start || settings.start >= u.duration) throw new ApiError(400, "Waktu selesai harus setelah waktu mulai dan masih di dalam video.");
  const id = newId();
  await q("INSERT INTO videos(id,user_id,upload_id,title,settings) VALUES($1,$2,$3,$4,$5::jsonb)", [id, user.id, u.id, b.title || `Potongan ${u.name}`, JSON.stringify(settings)]);
  try { return { id, jobId: await enqueue(user, "render", { videoId: id }, [["video", 1]]) }; } catch (e) { await q("DELETE FROM videos WHERE id=$1", [id]); throw e; }
});
export const DELETE = authed(async (user, _r, p) => {
  const u = await get(p.id, user.id), dir = await userDir(user.id);
  for (const v of await q<any>("SELECT file,thumb FROM videos WHERE upload_id=$1", [u.id])) for (const f of [v.file, v.thumb]) if (f) await fsp.rm(path.join(dir, f), { force: true });
  await q("DELETE FROM uploads WHERE id=$1", [u.id]); await fsp.rm(path.join(dir, u.file), { force: true });
});
