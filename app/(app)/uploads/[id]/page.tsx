import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { capabilities } from "@/lib/settings";
import { dur } from "@/lib/format";
import { ClipMaker } from "@/components/editors";
import { Jobs } from "@/components/jobs";
import { Head } from "@/components/ui";
import { VideoGrid } from "@/components/videos";
export const metadata = { title: "Potong video" };
export default async function P({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(), id = (await params).id, r = await one<any>("SELECT * FROM uploads WHERE id=$1 AND user_id=$2", [id, u.id]);
  if (!r) notFound();
  const c = await capabilities(), v = await q<any>("SELECT * FROM videos WHERE upload_id=$1 ORDER BY created_at DESC", [id]);
  const why = !r.has_audio ? "Video ini tidak memiliki audio, jadi AI tidak bisa memilih bagiannya." : "Mode ini membutuhkan API key AI dan transkripsi di AI Settings.";
  return <><Head title={r.name} text={`Durasi ${dur(r.duration)}, ${r.width}x${r.height}`} /><Jobs userId={u.id} types={["clips", "render"]} /><ClipMaker id={id} duration={r.duration} aiReady={c.ai && r.has_audio && (c.stt || !!r.words)} aiWhy={why} />
    {v.length > 0 && <section className="mt-10"><h2 className="mb-4 text-xl font-bold">Hasil potongan</h2><VideoGrid videos={v} /></section>}
    {r.words && <details className="mt-10"><summary className="cursor-pointer text-lg font-bold">Transkrip</summary><p className="mt-3 max-w-[75ch] leading-relaxed">{r.words.map((w: any) => w.t).join(" ")}</p></details>}</>;
}
