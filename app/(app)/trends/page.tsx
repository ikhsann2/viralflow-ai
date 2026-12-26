import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getTrends } from "@/lib/research";
import { fdt } from "@/lib/format";
import { Empty, Head } from "@/components/ui";
export const metadata = { title: "Viral Trend Finder" };
const GEO: Record<string, string> = { ID: "Indonesia", MY: "Malaysia", SG: "Singapura", US: "Amerika Serikat", JP: "Jepang" };
export default async function P({ searchParams }: { searchParams: Promise<{ geo?: string }> }) {
  await requireUser(); const g = (await searchParams).geo ?? "ID", geo = GEO[g] ? g : "ID", t = await getTrends(geo);
  return <><Head title="Viral Trend Finder" text={`Pencarian yang sedang naik menurut Google Trends.${t.fetchedAt ? ` Diperbarui ${fdt(t.fetchedAt)}.` : ""}`} /><nav className="mb-5 flex flex-wrap gap-2" aria-label="Negara">{Object.entries(GEO).map(([k, l]) => <Link key={k} href={`?geo=${k}`} aria-current={k === geo ? "page" : undefined} className={`btn ${k === geo ? "bg-navy text-white" : "btn-line"}`}>{l}</Link>)}</nav>{t.error && <p className="mb-4 text-sm text-bad">{t.error}</p>}
    {t.items.length ? <ul className="panel divide-y divide-line">{t.items.map((x) => <li key={x.title} className="grid gap-x-6 gap-y-2 px-5 py-4 md:grid-cols-[1fr_1.4fr_auto]"><div><p className="text-lg font-bold">{x.title}</p><p className="text-sm text-mute">{x.traffic ? `${x.traffic} pencarian` : "Volume tidak tersedia"}{x.startedAt && `, sejak ${fdt(x.startedAt)}`}</p></div><ul className="space-y-1 text-sm">{x.news.slice(0, 3).map((n) => <li key={n.url}><a className="hover:text-volt hover:underline" href={n.url} target="_blank" rel="noreferrer">{n.title}</a> <span className="text-mute">{n.source}</span></li>)}</ul><Link className="btn btn-line self-start" href={`/research?theme=${encodeURIComponent(x.title)}`}>Riset topik ini</Link></li>)}</ul> : <Empty title="Belum ada data tren" text="Periksa koneksi internet server lalu muat ulang halaman ini." />}</>;
}
