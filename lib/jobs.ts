import path from "node:path";
import { log, newId, one, q } from "./db";
import { refund, reserve } from "./usage";
import { getSettings, capabilities } from "./settings";
import { analyze, collect } from "./research";
import { generateIdeas, type IdeaDataT } from "./ideas";
import { findClips } from "./clips";
import { render, RenderSettings, Scene, transcribe, userDir, type RenderSettingsT, type SceneT } from "./video";
import { narrate } from "./voice";
import { PLANS, type Kind, type PlanId } from "./plans";
import type { Word } from "./subtitles";

type Job = { id: string; user_id: string; type: JobType; payload: any; attempts: number };
type JobType = "research" | "ideas" | "clips" | "render" | "agent";
type Owner = { id: string; role: "admin" | "user"; plan: PlanId };
type Say = (m: string) => Promise<unknown>;

export async function enqueue(user: Owner, type: JobType, payload: object, use: [Kind, number][] = []) {
  const id = newId();
  try { for (const [k, n] of use) await reserve(user, k, n, id); } catch (e) { await refund(id); throw e; }
  await q("INSERT INTO jobs(id,user_id,type,payload) VALUES($1,$2,$3,$4::jsonb)", [id, user.id, type, JSON.stringify(payload)]);
  return id;
}
const owner = (id: string) => one<Owner>("SELECT id,role,CASE WHEN plan_until>now() THEN plan ELSE 'free' END plan FROM users WHERE id=$1", [id]) as Promise<Owner>;

async function doResearch(userId: string, p: { theme: string; category: string }, say: Say) {
  await say("Mencari fakta dan tren terbaru");
  const { sources, report, brief, suggestions } = await collect(p.theme);
  const id = newId();
  await q("INSERT INTO researches(id,user_id,theme,category,sources) VALUES($1,$2,$3,$4,$5::jsonb)", [id, userId, p.theme, p.category, JSON.stringify({ items: sources, report, brief, suggestions })]);
  if ((await capabilities()).ai) {
    await say("Menganalisis hasil riset");
    const a = await analyze(p.theme, p.category, sources, brief);
    await q("UPDATE researches SET analysis=$1::jsonb WHERE id=$2", [JSON.stringify(a), id]);
  }
  await log(userId, "Riset selesai", p.theme);
  return id;
}
export function ideaScenes(title: string, d: IdeaDataT): RenderSettingsT["scenes"] {
  const s = d.storyboard.filter((x) => x.text.trim()).map((x): SceneT => Scene.parse({ ...x, seconds: Math.min(20, Math.max(1, x.seconds)) }));
  const hook = d.hook || title;
  if (hook && s[0]?.text.trim().toLowerCase() !== hook.trim().toLowerCase()) s.unshift(Scene.parse({ text: hook.slice(0, 300), seconds: 3, layout: "teks" }));
  if (d.cta && s.at(-1)?.text.trim().toLowerCase() !== d.cta.trim().toLowerCase()) s.push(Scene.parse({ text: d.cta, seconds: 3, layout: "ajakan" }));
  return s.slice(0, 30);
}
export async function videoFromIdea(userId: string, ideaId: string, gaya?: string) {
  const i = await one<{ title: string; data: IdeaDataT; score: number | null }>("SELECT * FROM ideas WHERE id=$1 AND user_id=$2", [ideaId, userId]);
  if (!i) return null;
  const id = newId();
  await q("INSERT INTO videos(id,user_id,idea_id,title,caption,hashtags,score,settings) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb)",
    [id, userId, ideaId, i.title, i.data.caption, i.data.hashtags, i.score, JSON.stringify(RenderSettings.parse({ kind: "text", scenes: ideaScenes(i.title, i.data), theme: i.data.theme || "otomatis", music: i.data.music || "otomatis", gaya: gaya && gaya !== "otomatis" ? gaya : i.data.gaya || "otomatis" }))]);
  return id;
}
async function doRender(userId: string, videoId: string, say: Say) {
  const v = await one<any>("SELECT v.*,u.file ufile,u.duration uduration,u.width uwidth,u.height uheight,u.has_audio,u.words FROM videos v LEFT JOIN uploads u ON u.id=v.upload_id WHERE v.id=$1 AND v.user_id=$2", [videoId, userId]);
  if (!v) throw new Error("Video sudah dihapus.");
  await q("UPDATE videos SET status='rendering' WHERE id=$1", [videoId]);
  await say(`Merender ${v.title}`);
  const u = await owner(userId);
  const dir = await userDir(userId);
  const ver = v.version + 1, file = `${videoId}-${ver}.mp4`, thumb = `${videoId}-${ver}.jpg`;
  const settings = RenderSettings.parse(v.settings);
  let voice: string | null = null, note = v.idea_id && !v.upload_id ? "" : v.note;
  if (settings.kind === "text" && settings.voice !== "tanpa") {
    await say(`Merekam narasi ${v.title}`);
    try { voice = await narrate(settings.scenes.filter((x) => x.text.trim()).map((x) => x.say.trim() || x.text), settings.voice, dir, videoId); }
    catch (e) { note = `Video ini tanpa narasi: ${(e as Error).message}. Render ulang nanti untuk mencoba lagi.`; }
    await say(`Merender ${v.title}`);
  }
  const duration = await render({ settings, voice, onProgress: (n) => say(`Merender ${v.title}, ${n}%`), out: path.join(dir, file), thumb: path.join(dir, thumb), short: u.role === "admin" ? 1080 : PLANS[u.plan].maxHeight,
    input: v.ufile ? { file: path.join(dir, v.ufile), duration: v.uduration, width: v.uwidth, height: v.uheight, hasAudio: v.has_audio, words: v.words } : undefined });
  await q("UPDATE videos SET status='ready',file=$1,thumb=$2,duration=$3,version=$4,note=$5 WHERE id=$6", [file, thumb, duration, ver, note, videoId]);
  await log(userId, "Video selesai dirender", v.title);
}
async function doClips(userId: string, p: { uploadId: string; count: number; settings: object }, say: Say) {
  const u = await one<any>("SELECT * FROM uploads WHERE id=$1 AND user_id=$2", [p.uploadId, userId]);
  if (!u) throw new Error("Video sudah dihapus.");
  if (!u.has_audio) throw new Error("Video ini tidak memiliki audio, jadi tidak bisa ditranskripsi. Pakai potongan manual.");
  let words = u.words as Word[] | null;
  if (!words) {
    const key = (await getSettings()).stt_key;
    if (!key) throw new Error("API key transkripsi belum diisi di AI Settings.");
    words = await transcribe(path.join(await userDir(userId), u.file), u.duration, key, say);
    if (!words.length) throw new Error("Tidak ada ucapan yang terdeteksi di video ini.");
    await q("UPDATE uploads SET words=$1::jsonb WHERE id=$2", [JSON.stringify(words), u.id]);
  }
  await say("Mencari bagian paling menarik");
  const clips = await findClips(words, u.duration, p.count);
  if (!clips.length) throw new Error("AI tidak menemukan potongan yang utuh. Coba potongan manual.");
  const ids: string[] = [];
  for (const c of clips) {
    const id = newId();
    await q("INSERT INTO videos(id,user_id,upload_id,title,caption,hashtags,score,note,settings) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb)",
      [id, userId, u.id, c.title, c.caption, c.hashtags, c.score, c.reason, JSON.stringify(RenderSettings.parse({ ...p.settings, kind: "clip", start: c.start, end: c.end, hook: c.hook.slice(0, 300) }))]);
    ids.push(id);
  }
  for (const [i, id] of ids.entries()) await doRender(userId, id, (m) => say(`${m} (${i + 1} dari ${ids.length})`));
  return ids.length;
}

async function run(job: Job) {
  const say: Say = (m) => q("UPDATE jobs SET message=$1, updated_at=now() WHERE id=$2", [m, job.id]);
  const p = job.payload, uid = job.user_id;
  let done = "Selesai";
  if (job.type === "research") await doResearch(uid, p, say);
  else if (job.type === "ideas") {
    const ids = await generateIdeas({ ...p, userId: uid, onProgress: say });
    await log(uid, "Ide konten dibuat", `${ids.length} ide untuk ${p.theme}`);
    done = `${ids.length} ide siap`;
  } else if (job.type === "render") await doRender(uid, p.videoId, say);
  else if (job.type === "clips") {
    const n = await doClips(uid, p, say);
    done = n < p.count ? `${n} dari ${p.count} video dibuat. Hanya ${n} bagian yang utuh dan tidak berulang.` : `${n} video siap`;
    if (n < p.count) await q("UPDATE usage_events SET amount=$1 WHERE job_id=$2 AND kind='video'", [n, job.id]);
  } else if (job.type === "agent") {
    // Supervisor: riset → strategi → video → rencana posting yang menunggu persetujuan pengguna.
    const researchId = await doResearch(uid, p, (m) => say(`Riset: ${m}`));
    const ids = await generateIdeas({ userId: uid, theme: p.theme, category: p.category, count: 5, researchId, onProgress: (m) => say(`Strategi: ${m}`) });
    const best = await q<{ id: string; title: string }>("SELECT id,title FROM ideas WHERE id=ANY($1::text[]) ORDER BY score DESC NULLS LAST LIMIT $2::int", [ids, p.videos]);
    for (const b of best) {
      const vid = (await videoFromIdea(uid, b.id, p.gaya))!;
      await doRender(uid, vid, (m) => say(`Video: ${m}`));
      await q("INSERT INTO plans(id,user_id,video_id,idea_id,title,caption,platform,status) SELECT $1,user_id,id,idea_id,title,caption||E'\\n\\n'||hashtags,'both','review' FROM videos WHERE id=$2", [newId(), vid]);
    }
    await log(uid, "Agent selesai", `${best.length} video menunggu persetujuan`);
    done = `${best.length} video menunggu persetujuan di Content Planner`;
  }
  await q("UPDATE jobs SET status='done',message=$1,updated_at=now() WHERE id=$2", [done, job.id]);
}

const g = globalThis as unknown as { __vfworker?: boolean };
/** Antrean memakai tabel jobs di Postgres. Jalankan satu proses worker. */
export async function startWorker() {
  if (g.__vfworker) return;
  g.__vfworker = true;
  await q("UPDATE jobs SET status='queued' WHERE status='running'");
  const tick = async () => {
    let wait = 1000;
    try {
      const job = await one<Job>(`UPDATE jobs SET status='running',attempts=attempts+1,updated_at=now() WHERE id=(SELECT id FROM jobs WHERE status='queued' ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`);
      if (job) {
        wait = 0;
        try {
          if (job.attempts > 2) throw new Error("Pekerjaan terhenti dua kali. Silakan jalankan ulang.");
          await run(job);
        } catch (e) {
          console.error(`Job ${job.type} gagal:`, e);
          const msg = e instanceof Error ? e.message : "Gagal";
          await q("UPDATE jobs SET status='failed',error=$1,message='Gagal',updated_at=now() WHERE id=$2", [msg.slice(0, 400), job.id]);
          await q("UPDATE videos SET status=CASE WHEN file IS NULL THEN 'failed' ELSE 'ready' END WHERE user_id=$1 AND status='rendering'", [job.user_id]);
          if (job.type === "clips") await q("UPDATE videos SET status='failed' WHERE user_id=$1 AND status='queued' AND upload_id=$2 AND NOT EXISTS(SELECT 1 FROM jobs WHERE status='queued' AND payload->>'videoId'=videos.id)", [job.user_id, job.payload.uploadId]);
          await refund(job.id);
        }
      }
    } catch (e) { console.error("Worker:", e); wait = 5000; }
    setTimeout(tick, wait);
  };
  tick();
}
