import fsp from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { ApiError, authed } from "@/lib/http";
import { one, q } from "@/lib/db";
import { askJson } from "@/lib/ai";
import { enqueue } from "@/lib/jobs";
import { capabilities } from "@/lib/settings";
import { RenderSettings, STYLES, userDir } from "@/lib/video";
import { ICON_NAMES, MUSIC, THEMES, VOICES } from "@/lib/looks";
import { KATALOG } from "@/lib/rekomendasi";
const get = async (id: string, uid: string) => { const v = await one<any>("SELECT * FROM videos WHERE id=$1 AND user_id=$2", [id, uid]); if (!v) throw new ApiError(404, "Video tidak ditemukan."); return v; };
/** Simpan judul/caption, atau render ulang bila settings / instruction diisi. */
export const PATCH = authed(async (user, req, p) => {
  const v = await get(p.id, user.id);
  const b = z.object({ title: z.string().trim().min(1).max(200).optional(), caption: z.string().max(2200).optional(), hashtags: z.string().max(600).optional(), settings: z.record(z.string(), z.any()).optional(), instruction: z.string().trim().min(3).max(500).optional() }).parse(await req.json());
  let settings: any = null, explanation = "";
  if (b.settings || b.instruction) {
    if (["queued", "rendering"].includes(v.status)) throw new ApiError(409, "Video ini masih diproses. Tunggu sampai selesai.");
    settings = { ...v.settings, ...b.settings, kind: v.settings.kind };
  }
  if (b.instruction) {
    if (!(await capabilities()).ai) throw new ApiError(409, "Revisi lewat teks membutuhkan AI. Hubungkan di AI Settings.");
    const n = z.number().nullable(), s = z.string().nullable(), t = z.boolean().nullable(), l = z.array(z.string()).nullable();
    try {
      const r = await askJson(`Kamu Video Editor. Ubah instruksi pengguna menjadi perubahan setelan render. Isi null untuk setelan yang tidak berubah. Setelan yang ada: start/end (detik di video asli), scenes (khusus jenis text; text = tulisan di layar, say = narasi, layout, anim = animasi teks khusus adegan itu atau "auto", icon, value, items), theme, music, sfx (efek suara), voice (narasi, khusus jenis text: ${VOICES.map((x) => x.join(" = ")).join("; ")}), captions (teks narasi di bawah), aspect, framing (blur = video utuh dengan latar blur, crop = memenuhi layar), style, hook, subtitles, textColor dan highlight (#RRGGBB), removeSilence, enhanceVoice, speed 0.75-1.5. Bila instruksi butuh hal di luar itu, misalnya B-roll atau rekaman baru, jangan ubah apa pun untuk bagian itu dan jelaskan di explanation dalam bahasa Indonesia. Ikon yang tersedia: ${ICON_NAMES.join(", ")}.\nUntuk jenis text, gaya animasi diatur dengan ${KATALOG}`,
        `Judul: ${v.title}\nSetelan sekarang: ${JSON.stringify(settings)}\nInstruksi: ${b.instruction}`,
        z.object({ start: n, end: n, scenes: z.array(z.object({ text: z.string(), say: z.string(), seconds: z.number(), layout: z.enum(["auto", "teks", "ikon", "angka", "kartu", "daftar", "rute", "chat", "banding", "grafik", "ajakan"]), anim: z.string(), icon: z.string(), value: z.string(), items: z.array(z.object({ text: z.string(), icon: z.string() })) })).nullable(), theme: z.enum(THEMES).nullable(), music: z.enum(MUSIC).nullable(), sfx: t, voice: s, captions: t, gaya: s, anim: l, transisi: l, latar: l, sorot: l, font: s, energi: s, blur: t, aspect: z.enum(["9:16", "1:1", "16:9"]).nullable(), framing: z.enum(["blur", "crop"]).nullable(), style: z.enum(STYLES).nullable(), hook: s, subtitles: t, textColor: s, highlight: s, removeSilence: t, enhanceVoice: t, speed: n, explanation: z.string() }));
      const { explanation: ex, ...patch } = r; explanation = ex;
      const changed = Object.entries(patch).filter(([k, x]) => x !== null && JSON.stringify(x) !== JSON.stringify(settings[k]));
      if (!changed.length) return { changed: false, explanation };
      settings = { ...settings, ...Object.fromEntries(changed) };
    } catch (e) { throw new ApiError(502, e instanceof Error ? e.message : "AI gagal memproses instruksi."); }
  }
  if (settings) {
    settings = RenderSettings.parse(settings);
    if (settings.kind === "clip" && settings.end <= settings.start) throw new ApiError(400, "Waktu selesai harus setelah waktu mulai.");
    if (settings.kind === "text" && !settings.scenes.some((x: any) => x.text.trim())) throw new ApiError(400, "Isi minimal satu adegan.");
  }
  await q("UPDATE videos SET title=$1,caption=$2,hashtags=$3 WHERE id=$4", [b.title ?? v.title, b.caption ?? v.caption, b.hashtags ?? v.hashtags, v.id]);
  if (settings) { await enqueue(user, "render", { videoId: v.id }, [["video", 1]]); await q("UPDATE videos SET settings=$1::jsonb,status='queued' WHERE id=$2", [JSON.stringify(settings), v.id]); }
  return { changed: !!settings, explanation };
});
export const DELETE = authed(async (user, _r, p) => {
  const v = await get(p.id, user.id), dir = await userDir(user.id);
  await q("DELETE FROM videos WHERE id=$1", [v.id]);
  for (const f of await fsp.readdir(dir)) if (f.startsWith(v.id)) await fsp.rm(path.join(dir, f), { force: true });
});
