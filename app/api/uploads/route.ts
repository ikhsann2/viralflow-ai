import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { ApiError, authed } from "@/lib/http";
import { log, newId, q } from "@/lib/db";
import { planOf } from "@/lib/plans";
import { probe, userDir } from "@/lib/video";
export const PUT = authed(async (user, req) => {
  const name = (new URL(req.url).searchParams.get("name") || "video").slice(0, 200);
  const ext = path.extname(name).toLowerCase();
  if (![".mp4", ".mov", ".m4v", ".webm", ".mkv"].includes(ext)) throw new ApiError(415, "Format yang didukung: MP4, MOV, M4V, WebM, MKV.");
  if (!req.body) throw new ApiError(400, "Berkas kosong.");
  const plan = planOf(user), max = plan.uploadMB * 1024 * 1024;
  const tooBig = () => new ApiError(413, `Ukuran maksimal paket ${plan.name} adalah ${plan.uploadMB} MB.`);
  if (Number(req.headers.get("content-length")) > max) throw tooBig();
  const id = newId(), file = `src-${id}${ext}`, full = path.join(await userDir(user.id), file);
  let size = 0;
  try {
    await pipeline(Readable.fromWeb(req.body as any), new Transform({ transform(c, _e, cb) { size += c.length; size > max ? cb(tooBig()) : cb(null, c); } }), fs.createWriteStream(full));
    const m = await probe(full);
    if (!m || m.duration < 1) throw new ApiError(415, "Berkas ini bukan video yang bisa dibaca.");
    if (m.duration > plan.uploadMinutes * 60) throw new ApiError(413, `Durasi maksimal paket ${plan.name} adalah ${plan.uploadMinutes} menit.`);
    await q("INSERT INTO uploads(id,user_id,name,file,size,duration,width,height,has_audio) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)", [id, user.id, name, file, size, m.duration, m.width, m.height, m.hasAudio]);
    await log(user.id, "Video diunggah", name);
    return { id };
  } catch (e) { await fsp.rm(full, { force: true }); throw e; }
});
