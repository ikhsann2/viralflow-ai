import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { capabilities } from "@/lib/settings";
import { dur } from "@/lib/format";
import { VideoEditor } from "@/components/editors";
import { CopyBtn, Live } from "@/components/client";
import { Head, Score } from "@/components/ui";
import { VSTATUS } from "@/components/videos";
import { RenderSettings } from "@/lib/video";
export const metadata = { title: "Edit video" };
export default async function P({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(), v = await one<any>("SELECT v.*,u.duration sd,u.name source,u.words IS NOT NULL has_words FROM videos v LEFT JOIN uploads u ON u.id=v.upload_id WHERE v.id=$1 AND v.user_id=$2", [(await params).id, u.id]);
  if (!v) notFound();
  const busy = ["queued", "rendering"].includes(v.status);
  const fail = v.status === "failed" ? await one<any>("SELECT error FROM jobs WHERE user_id=$1 AND status='failed' AND (payload->>'videoId'=$2 OR payload->>'uploadId'=$3) ORDER BY updated_at DESC LIMIT 1", [u.id, v.id, v.upload_id ?? ""]) : null;
  return <><Live on={busy} /><Head title={v.title} text={v.source ? `Dari ${v.source}` : "Video animasi"} /><div className="grid gap-8 lg:grid-cols-[360px_1fr]"><div className="space-y-4 self-start lg:sticky lg:top-6">{v.file ? <video key={v.version} src={`/api/files/video/${v.id}?v=${v.version}`} poster={`/api/files/thumb/${v.id}?v=${v.version}`} controls playsInline className="max-h-[75vh] w-full rounded-2xl bg-black" /> : <div className="grid aspect-[9/16] w-full place-items-center rounded-2xl bg-navy p-6 text-center text-white">{fail?.error ?? VSTATUS[v.status]}</div>}
    {busy && v.file && <p className="text-sm font-medium text-brand">Versi baru: {VSTATUS[v.status].toLowerCase()}. Yang tampil masih versi lama.</p>}{v.file && <div className="flex flex-wrap items-center gap-2"><a className="btn btn-main" href={`/api/files/video/${v.id}?download`}>Unduh video</a><a className="btn btn-line" href={`/api/files/thumb/${v.id}?download`}>Unduh thumbnail</a><CopyBtn text={`${v.caption}\n\n${v.hashtags}`.trim()}>Salin caption</CopyBtn></div>}
    <div className="text-sm text-mute">{v.duration && <p>Durasi {dur(v.duration)}</p>}{v.score !== null && <Score n={v.score} />}{v.note && <p className="mt-2">{v.note}</p>}{v.settings.kind === "clip" && v.settings.subtitles && !v.has_words && <p className="mt-2">Tanpa subtitle karena video asli belum ditranskripsi. Jalankan mode AI pada video sumber untuk membuat transkripnya.</p>}</div></div>
    <VideoEditor key={v.version} v={{ id: v.id, title: v.title, caption: v.caption, hashtags: v.hashtags, settings: RenderSettings.parse(v.settings), busy }} aiReady={(await capabilities()).ai} sourceDuration={v.sd} /></div></>;
}
