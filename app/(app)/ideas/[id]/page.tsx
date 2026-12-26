import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { capabilities } from "@/lib/settings";
import { FACTORS, type Factor } from "@/lib/score";
import { IdeaData } from "@/lib/ideas";
import { IdeaEditor } from "@/components/editors";
import { ActBtn } from "@/components/client";
import { Head, Score } from "@/components/ui";
export const metadata = { title: "Ide konten" };
export default async function P({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(), i = await one<any>("SELECT * FROM ideas WHERE id=$1 AND user_id=$2", [(await params).id, u.id]);
  if (!i) notFound();
  return <><Head title="Ide konten" text={`${i.theme}, ${i.category}`}><ActBtn method="DELETE" url={`/api/ideas/${i.id}`} go="/ideas" className="btn btn-bad" confirm="Hapus ide ini?">Hapus ide</ActBtn></Head>
    {i.score !== null && <section className="panel mb-6 p-5"><div className="mb-3 flex flex-wrap items-center gap-3"><h2 className="font-bold">Skor potensi</h2><Score n={i.score} /><span className="text-sm text-mute">Estimasi AI, bukan jaminan viral.</span></div><p className="mb-4 max-w-[75ch]">{i.data.reason}</p><dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm lg:grid-cols-4">{(Object.keys(FACTORS) as Factor[]).map((k) => <div key={k} className="flex justify-between gap-2 border-b border-line pb-1.5"><dt className="text-mute">{FACTORS[k][0]}</dt><dd className="font-semibold tabular-nums">{i.data.scores[k] ?? "tidak ada data"}</dd></div>)}</dl></section>}
    <IdeaEditor id={i.id} title={i.title} data={IdeaData.parse(i.data)} aiReady={(await capabilities()).ai} /></>;
}
