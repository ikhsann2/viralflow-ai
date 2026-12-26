import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { fdate, fdt } from "@/lib/format";
import type { AnalysisT, Source, SourceReport } from "@/lib/research";
import { ActBtn } from "@/components/client";
import { Head } from "@/components/ui";
export const metadata = { title: "Hasil riset" };
export default async function P({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(), r = await one<any>("SELECT * FROM researches WHERE id=$1 AND user_id=$2", [(await params).id, u.id]);
  if (!r) notFound();
  const a = r.analysis as AnalysisT | null, items = r.sources.items as Source[], report = r.sources.report as SourceReport[];
  return <><Head title={r.theme} text={`${r.category}. Diriset ${fdt(r.created_at)}.`}><div className="flex gap-2"><Link className="btn btn-main" href={`/ideas?research=${r.id}`}>Buat ide dari riset ini</Link><ActBtn method="DELETE" url={`/api/research/${r.id}`} go="/research" className="btn btn-bad" confirm="Hapus riset?">Hapus</ActBtn></div></Head>
    <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]"><div className="space-y-8">{a ? <><section><p className="max-w-[68ch] text-lg leading-relaxed">{a.summary}</p><p className="mt-3 max-w-[68ch] text-mute"><b className="text-ink">Arah tren: {a.direction}.</b> {a.direction_reason}</p></section>
      <section><h2 className="mb-3 text-xl font-bold">Peluang konten</h2><ul className="space-y-3">{a.opportunities.map((o, i) => <li key={i} className="panel p-5"><h3 className="font-bold">{o.topic}</h3><p className="mt-1">{o.angle}</p><p className="mt-2 text-sm text-mute">{o.why}</p><p className="mt-1 text-sm text-mute">{(() => { const s = o.source_numbers.filter((x) => items[x - 1]); return s.length ? `Sumber ${s.join(", ")}` : ""; })()}</p></li>)}</ul></section>
      <div className="grid gap-6 sm:grid-cols-2"><section><h2 className="mb-2 text-lg font-bold">Yang membuatnya menarik</h2><ul className="list-disc space-y-1.5 pl-5">{a.patterns.map((x) => <li key={x}>{x}</li>)}</ul></section><section><h2 className="mb-2 text-lg font-bold">Yang belum banyak dibahas</h2><ul className="list-disc space-y-1.5 pl-5">{a.gaps.map((x) => <li key={x}>{x}</li>)}</ul></section></div></> : <p className="text-mute">Riset ini belum dianalisis AI. Sumber mentahnya ada di bawah.</p>}
      <section><h2 className="mb-3 text-xl font-bold">Sumber</h2>{items.length ? <ol className="panel divide-y divide-line">{items.map((s, i) => <li key={i} className="flex gap-3 px-4 py-3 text-[15px]"><span className="w-6 shrink-0 text-right tabular-nums text-mute">{i + 1}</span><div><a href={s.url} target="_blank" rel="noreferrer" className="font-medium hover:text-volt hover:underline">{s.title}</a><p className="text-sm text-mute">{s.type}, {s.publisher}, {fdate(s.date)}{s.stats && `, ${s.stats}`}</p></div></li>)}</ol> : <p className="text-mute">Tidak ada sumber yang bisa dikumpulkan.</p>}{r.sources.suggestions && <iframe title="Saran pencarian Google" sandbox="allow-popups allow-popups-to-escape-sandbox" srcDoc={`<base target="_blank">${r.sources.suggestions}`} className="mt-4 h-16 w-full" />}</section></div>
      <aside><h2 className="mb-3 text-lg font-bold">Status sumber data</h2><ul className="panel divide-y divide-line">{report.map((x) => <li key={x.name} className="px-4 py-3 text-sm"><b>{x.name}</b><p className={x.ok ? "text-good" : "text-mute"}>{x.note}</p></li>)}</ul></aside></div></>;
}
