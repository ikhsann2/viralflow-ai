import { spawn } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { z } from "zod";
import { DATA_DIR } from "./db";
import type { Word } from "./subtitles";
import { buildAss, keepSegments, remap } from "./subtitles";
import { ANIM, ENERGI, FONT, GAYA, LATAR, LAYOUTS, MUSIC, pickLook, SOROT, THEMES, TRANSISI, VOICES } from "./looks";

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Warna tidak valid.");
export const STYLES = ["Dinamis", "Sinematik", "Minimalis", "Dokumenter", "Edukasi", "Hiburan", "Podcast", "Bisnis"] as const;
const dari = (peta: Record<string, unknown>) => z.array(z.string()).max(12).catch([]).default([]).transform((a) => a.filter((x) => x in peta));
const salah = (peta: Record<string, unknown>, d: string) => z.string().catch(d).default(d).transform((x) => (x in peta ? x : d));
/** Gaya video. Daftar kosong berarti mengikuti paket gaya. */
export const Look = { gaya: salah(GAYA, "otomatis"), anim: dari(ANIM), transisi: dari(TRANSISI), latar: dari(LATAR), sorot: dari(SOROT), font: salah(FONT, ""), energi: salah(ENERGI, ""), blur: z.boolean().default(true) };
export const Scene = z.object({
  anim: salah(ANIM, "auto"),
  text: z.string().max(300), seconds: z.number().min(1).max(20), say: z.string().max(600).default(""), layout: z.enum(LAYOUTS).catch("auto").default("auto"),
  icon: z.string().max(40).default(""), value: z.string().max(12).default(""), items: z.array(z.object({ text: z.string().max(80), icon: z.string().max(40).default("") })).max(4).default([]),
});
export type SceneT = z.infer<typeof Scene>;
export const RenderSettings = z.object({
  kind: z.enum(["clip", "text"]), start: z.number().min(0).default(0), end: z.number().min(0).default(0),
  scenes: z.array(Scene).max(30).default([]), theme: z.enum(THEMES).default("otomatis"), music: z.enum(MUSIC).default("otomatis"), sfx: z.boolean().default(true), ...Look,
  voice: z.string().refine((x) => VOICES.some(([k]) => k === x), "Suara tidak dikenal.").default("Achird"), captions: z.boolean().default(true),
  aspect: z.enum(["9:16", "1:1", "16:9"]).default("9:16"), framing: z.enum(["blur", "crop"]).default("blur"), style: z.enum(STYLES).default("Dinamis"),
  hook: z.string().max(300).default(""), subtitles: z.boolean().default(true), textColor: hex.default("#FFFFFF"), highlight: hex.default("#FFD60A"),
  removeSilence: z.boolean().default(true), enhanceVoice: z.boolean().default(true), speed: z.number().min(0.75).max(1.5).default(1), punchIn: z.boolean().default(true),
});
export type RenderSettingsT = z.infer<typeof RenderSettings>;

const GRADE: Partial<Record<string, string>> = { Dinamis: "eq=contrast=1.06:saturation=1.15", Sinematik: "eq=contrast=1.1:saturation=0.9:gamma=0.96", Minimalis: "eq=saturation=0.92", Dokumenter: "eq=contrast=1.04:saturation=0.85", Hiburan: "eq=saturation=1.25:brightness=0.02" };

let bin: string | undefined;
async function ffmpegPath() {
  if (bin) return bin;
  if (process.env.FFMPEG_PATH) return (bin = process.env.FFMPEG_PATH);
  const p = (await import("ffmpeg-static")).default as unknown as string | null;
  return (bin = p && fs.existsSync(p) ? p : "ffmpeg");
}
export async function ffmpeg(args: string[], cwd?: string): Promise<string> {
  const cmd = await ffmpegPath();
  return new Promise((ok, fail) => {
    const p = spawn(cmd, ["-hide_banner", "-nostdin", ...args], { cwd, windowsHide: true });
    let err = "";
    p.stderr.on("data", (d) => { err = (err + d).slice(-400_000); });
    p.on("error", () => fail(new Error("FFmpeg tidak ditemukan. Jalankan ulang npm install atau isi FFMPEG_PATH.")));
    p.on("close", (code) => {
      if (code === 0) return ok(err);
      console.error("ffmpeg:", err.slice(-1500));
      fail(Object.assign(new Error("Pemrosesan video gagal. Detailnya ada di log server."), { stderr: err }));
    });
  });
}
export function parseProbe(text: string) {
  const d = text.match(/Duration: (\d+):(\d+):([\d.]+)/);
  const v = text.match(/Stream #.*Video: .*?[ ,](\d{2,5})x(\d{2,5})/);
  if (!d || !v) return null;
  let [w, h] = [+v[1], +v[2]];
  if (/rotation of -?90\.|rotation of -?270\./.test(text)) [w, h] = [h, w];
  return { duration: +d[1] * 3600 + +d[2] * 60 + +d[3], width: w, height: h, hasAudio: /Stream #.*Audio:/.test(text) };
}
export async function probe(file: string) {
  // Hanya wadah MP4/MOV/WebM/MKV dan berkas lokal, supaya daftar putar tidak bisa membaca berkas atau alamat lain.
  try { return parseProbe(await ffmpeg(["-protocol_whitelist", "file", "-format_whitelist", "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm", "-i", file, "-t", "0.1", "-map", "0:v:0", "-f", "null", "-"])); }
  catch { return null; }
}
export const userDir = async (userId: string) => { const d = path.join(DATA_DIR, "files", userId); await fsp.mkdir(d, { recursive: true }); return d; };

export function frame(aspect: RenderSettingsT["aspect"], short: number): [number, number] {
  const long = Math.round((short * 16) / 9 / 2) * 2;
  return aspect === "9:16" ? [short, long] : aspect === "16:9" ? [long, short] : [short, short];
}
async function silences(file: string, start: number, end: number) {
  const out = await ffmpeg(["-ss", String(start), "-t", String(end - start), "-i", file, "-vn", "-af", "silencedetect=noise=-35dB:d=0.6", "-f", "null", "-"]);
  const s = [...out.matchAll(/silence_start: (-?[\d.]+)/g)].map((m) => Math.max(0, +m[1]));
  const e = [...out.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  return s.map((a, i) => [a, e[i] ?? end - start] as [number, number]);
}

/** Menjalankan mesin motion graphic di proses terpisah supaya halaman web tetap lancar. */
async function motion(spec: object, dir: string, onProgress?: (p: number) => unknown) {
  const file = path.join(dir, "spec.json");
  await fsp.writeFile(file, JSON.stringify(spec));
  await new Promise<void>((ok, fail) => {
    const p = spawn(process.execPath, [path.join(/*turbopackIgnore: true*/ process.cwd(), "render", "motion.mjs"), file], { windowsHide: true, env: { ...process.env, NODE_OPTIONS: "" } });
    let err = "", last = 0;
    p.stdout.on("data", (d) => { const m = [...String(d).matchAll(/P (\d+)/g)].at(-1); if (m && +m[1] >= last + 10) { last = +m[1]; onProgress?.(last); } });
    p.stderr.on("data", (d) => { err = (err + d).slice(-4000); });
    p.on("error", fail);
    p.on("close", (c) => { if (c === 0) return ok(); console.error("motion:", err); fail(new Error("Animasi gagal dirender. Detailnya ada di log server.")); });
  });
}
const audioFile = (n: string) => path.join(/*turbopackIgnore: true*/ process.cwd(), "assets", "audio", `${n}.ogg`);

/** Merender satu video dan mengembalikan durasinya. */
export async function render(o: { settings: RenderSettingsT; input?: { file: string; duration: number; width: number; height: number; hasAudio: boolean; words: Word[] | null }; out: string; thumb: string; short: number; voice?: string | null; onProgress?: (p: number) => unknown }) {
  const s = o.settings;
  const [W, H] = frame(s.aspect, o.short);
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), "vf-"));
  try {
    await fsp.cp(path.join(/*turbopackIgnore: true*/ process.cwd(), "assets", "fonts"), path.join(tmp, "fonts"), { recursive: true });
    const enc = ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-r", "30", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-movflags", "+faststart", "-y", o.out];
    let duration: number;
    if (s.kind === "text") {
      const scenes = s.scenes.filter((x) => x.text.trim());
      if (!scenes.length) throw new Error("Video animasi membutuhkan minimal satu adegan.");
      const look = pickLook(s.style, s.theme, s.music, scenes.map((x) => x.text).join(""));
      await motion({ W, H, ...look, gaya: s.gaya, anim: s.anim, transisi: s.transisi, latar: s.latar, sorot: s.sorot, font: s.font, energi: s.energi, blur: s.blur, scenes, sfx: s.sfx, captions: s.captions, voice: o.voice ?? null, ffmpeg: await ffmpegPath(), out: o.out, thumb: o.thumb }, tmp, o.onProgress);
      return (await probe(o.out))?.duration ?? scenes.reduce((x, y) => x + y.seconds, 0);
    } else {
      const inp = o.input;
      if (!inp) throw new Error("Video sumber tidak ditemukan.");
      const start = Math.min(s.start, inp.duration), end = Math.min(s.end || inp.duration, inp.duration);
      if (end - start < 1) throw new Error("Potongan video minimal 1 detik.");
      const len = end - start;
      const segs = s.removeSilence && inp.hasAudio ? keepSegments(await silences(inp.file, start, end), len) : [[0, len] as [number, number]];
      duration = segs.reduce((a, [x, y]) => a + y - x, 0) / s.speed;
      const words = s.subtitles && inp.words ? remap(inp.words, start, segs, s.speed) : [];
      await fsp.writeFile(path.join(tmp, "s.ass"), buildAss(words, s.hook, W, H, s.textColor, s.highlight, duration));
      const f: string[] = [];
      const n = segs.length;
      f.push(`[0:v]fps=30,setpts=PTS-STARTPTS,split=${n}${segs.map((_, i) => `[a${i}]`).join("")}`);
      segs.forEach(([x, y], i) => f.push(`[a${i}]trim=${x.toFixed(3)}:${y.toFixed(3)},setpts=PTS-STARTPTS${i % 2 && s.punchIn ? `,crop=trunc(iw/2.16)*2:trunc(ih/2.16)*2,scale=${inp.width}:${inp.height}` : ""},setsar=1[v${i}]`));
      if (inp.hasAudio) {
        f.push(`[0:a]asetpts=PTS-STARTPTS,asplit=${n}${segs.map((_, i) => `[b${i}]`).join("")}`);
        segs.forEach(([x, y], i) => f.push(`[b${i}]atrim=${x.toFixed(3)}:${y.toFixed(3)},asetpts=PTS-STARTPTS[u${i}]`));
      }
      f.push(`${segs.map((_, i) => `[v${i}]${inp.hasAudio ? `[u${i}]` : ""}`).join("")}concat=n=${n}:v=1:a=${inp.hasAudio ? 1 : 0}[cv]${inp.hasAudio ? "[ca]" : ""}`);
      const pre = `[cv]setpts=PTS/${s.speed}`;
      if (s.framing === "crop") f.push(`${pre},scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}[fr]`);
      else {
        const bw = Math.round(W / 8) * 2, bh = Math.round(H / 8) * 2;
        f.push(`${pre},split[bg][fg]`, `[bg]scale=${bw}:${bh}:force_original_aspect_ratio=increase,crop=${bw}:${bh},boxblur=12:2,eq=brightness=-0.12,scale=${W}:${H}[bb]`,
          `[fg]scale=${W}:${H}:force_original_aspect_ratio=decrease:force_divisible_by=2[ff]`, "[bb][ff]overlay=(W-w)/2:(H-h)/2[fr]");
      }
      f.push(`[fr]${GRADE[s.style] ? GRADE[s.style] + "," : ""}setsar=1,ass=s.ass:fontsdir=fonts[ov]`);
      if (inp.hasAudio) f.push(`[ca]atempo=${s.speed}${s.enhanceVoice ? ",highpass=f=80,afftdn=nf=-25,loudnorm=I=-14:TP=-1.5:LRA=11" : ""}[oa]`);
      // Musik mengecil otomatis saat ada yang berbicara.
      const extra: string[] = [], music = s.music === "tanpa" || s.music === "otomatis" ? null : s.music, buses: string[] = [];
      let n1 = 1;
      if (inp.hasAudio) { f.push(`[oa]aresample=44100,aformat=channel_layouts=stereo${music ? ",asplit[vo][sc]" : "[vo]"}`); buses.push("[vo]"); }
      if (music) {
        extra.push("-stream_loop", "-1", "-i", audioFile(`musik-${music}`));
        f.push(`[${n1++}:a]atrim=0:${duration.toFixed(3)},asetpts=PTS-STARTPTS,volume=${inp.hasAudio ? 0.24 : 0.7},afade=t=in:d=0.3,afade=t=out:st=${Math.max(0, duration - 1.2).toFixed(3)}:d=1.2[mu]`);
        if (inp.hasAudio) f.push("[mu][sc]sidechaincompress=threshold=0.04:ratio=5:attack=40:release=500[md]");
        buses.push(inp.hasAudio ? "[md]" : "[mu]");
      }
      if (s.sfx && s.hook.trim() && buses.length) { extra.push("-i", audioFile("whoosh2"), "-i", audioFile("pop")); f.push(`[${n1++}:a]volume=0.35[s1]`, `[${n1++}:a]adelay=180:all=1,volume=0.4[s2]`); buses.push("[s1]", "[s2]"); }
      if (buses.length) f.push(`${buses.join("")}amix=inputs=${buses.length}:normalize=0:duration=longest,atrim=0:${duration.toFixed(3)},loudnorm=I=-14:TP=-1.5:LRA=11[au]`);
      await fsp.writeFile(path.join(tmp, "f.txt"), f.join(";\n"));
      await ffmpeg(["-ss", String(start), "-t", String(len), "-i", inp.file, ...extra, "-filter_complex_script", "f.txt", "-map", "[ov]", ...(buses.length ? ["-map", "[au]"] : ["-an"]), ...enc], tmp);
    }
    await ffmpeg(["-ss", String(Math.min(1.2, duration / 2)), "-i", o.out, "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "4", "-y", o.thumb]);
    return (await probe(o.out))?.duration ?? duration;
  } finally { await fsp.rm(tmp, { recursive: true, force: true }); }
}

/** Transkripsi melalui endpoint yang kompatibel dengan OpenAI (default: Groq Whisper). */
export async function transcribe(file: string, duration: number, key: string, onProgress: (m: string) => Promise<unknown>): Promise<Word[]> {
  const base = process.env.STT_BASE_URL || "https://api.groq.com/openai/v1";
  const tmp = await fsp.mkdtemp(path.join(os.tmpdir(), "vf-stt-"));
  const words: Word[] = [];
  const CH = 600;
  try {
    const total = Math.max(1, Math.ceil(duration / CH));
    for (let i = 0; i < total; i++) {
      await onProgress(`Mentranskripsi audio, bagian ${i + 1} dari ${total}`);
      const mp3 = path.join(tmp, `${i}.mp3`);
      await ffmpeg(["-ss", String(i * CH), "-t", String(CH), "-i", file, "-vn", "-ac", "1", "-ar", "16000", "-b:a", "48k", "-y", mp3]);
      const fd = new FormData();
      fd.set("file", new Blob([await fsp.readFile(mp3)], { type: "audio/mpeg" }), "audio.mp3");
      fd.set("model", process.env.STT_MODEL || "whisper-large-v3-turbo");
      fd.set("response_format", "verbose_json");
      fd.append("timestamp_granularities[]", "word");
      const r = await fetch(`${base}/audio/transcriptions`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: fd, signal: AbortSignal.timeout(300_000) });
      if (!r.ok) { console.error("STT", r.status, (await r.text()).slice(0, 300)); throw new Error(r.status === 401 ? "Layanan transkripsi menolak API key. Periksa AI Settings." : r.status === 429 ? "Batas transkripsi tercapai. Coba lagi nanti." : `Layanan transkripsi mengembalikan error ${r.status}.`); }
      for (const w of (await r.json()).words ?? []) words.push({ t: String(w.word).trim(), s: w.start + i * CH, e: w.end + i * CH });
    }
    return words.filter((w) => w.t);
  } finally { await fsp.rm(tmp, { recursive: true, force: true }); }
}
