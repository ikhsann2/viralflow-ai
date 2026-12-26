import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { ApiError, authed } from "@/lib/http";
import { one } from "@/lib/db";
import { userDir } from "@/lib/video";
const MIME: Record<string, string> = { ".mp4": "video/mp4", ".m4v": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".mkv": "video/x-matroska", ".jpg": "image/jpeg" };
export const GET = authed(async (user, req, p) => {
  const sql = { upload: "SELECT file, name FROM uploads", video: "SELECT file, title AS name FROM videos", thumb: "SELECT thumb AS file, title AS name FROM videos" }[p.kind as string];
  const r = sql ? await one<{ file: string | null; name: string }>(`${sql} WHERE id=$1 AND user_id=$2`, [p.id, user.id]) : null;
  if (!r?.file) throw new ApiError(404, "Berkas tidak ditemukan.");
  const full = path.join(await userDir(user.id), r.file);
  const st = await fsp.stat(full).catch(() => { throw new ApiError(404, "Berkas tidak ditemukan."); });
  const h: Record<string, string> = { "content-type": MIME[path.extname(r.file)] || "application/octet-stream", "accept-ranges": "bytes", "cache-control": "private, no-cache" };
  if (new URL(req.url).searchParams.has("download")) h["content-disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(r.name.replace(/[^\p{L}\p{N} _-]/gu, "").trim().slice(0, 80) || "video")}${path.extname(r.file)}`;
  const m = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
  let a = 0, b = st.size - 1, status = 200;
  if (m && (m[1] || m[2])) {
    a = m[1] ? +m[1] : Math.max(0, st.size - +m[2]); if (m[1] && m[2]) b = Math.min(b, +m[2]);
    if (a > b) return new Response(null, { status: 416, headers: { "content-range": `bytes */${st.size}` } });
    status = 206; h["content-range"] = `bytes ${a}-${b}/${st.size}`;
  }
  h["content-length"] = String(b - a + 1);
  return new Response(Readable.toWeb(fs.createReadStream(full, { start: a, end: b })) as any, { status, headers: h });
});
