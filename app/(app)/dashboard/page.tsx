import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { one, q } from "@/lib/db";
import { getTrends } from "@/lib/research";
import { capabilities } from "@/lib/settings";
import { fdt, PLATFORM } from "@/lib/format";
import { AgentForm } from "@/components/client";
import { Jobs } from "@/components/jobs";
import { Empty, Score } from "@/components/ui";
export const metadata = { title: "Dashboard" };
export default async function P() {
  const u = await requireUser();
  const [n, c, t, ideas, next, logs] = await Promise.all([
    one<any>("SELECT (SELECT count(*)::int FROM videos WHERE user_id=$1 AND file IS NOT NULL) videos,(SELECT count(*)::int FROM plans WHERE user_id=$1 AND status='posted') posted,(SELECT count(*)::int FROM plans WHERE user_id=$1 AND status='review') review,(SELECT count(*)::int FROM ideas WHERE user_id=$1) ideas", [u.id]),
    capabilities(), getTrends("ID"), q<any>("SELECT id,title,score FROM ideas WHERE user_id=$1 AND score IS NOT NULL ORDER BY score DESC,created_at DESC LIMIT 5", [u.id]),
    q<any>("SELECT * FROM plans WHERE user_id=$1 AND status='scheduled' AND scheduled_at>now() ORDER BY scheduled_at LIMIT 4", [u.id]), q<any>("SELECT * FROM audit_logs WHERE user_id=$1 ORDER BY created_at DESC LIMIT 6", [u.id])]);
  const stats: [string, number, string][] = [["Video dibuat", n.videos, "/studio"], ["Ide tersimpan", n.ideas, "/ideas"], ["Menunggu persetujuan", n.review, "/planner"], ["Sudah diposting", n.posted, "/planner"]];
  return <><h1 className="sr-only">Dashboard</h1><section className="mb-6 rounded-2xl bg-navy p-6 sm:p-8"><AgentForm ready={c.ai} /><p className="mt-4 max-w-[70ch] text-sm text-[#a9b7dc]">Agent meriset tema, menulis lima ide, lalu membuat video animasi bernarasi dari ide terbaik. Hasilnya menunggu persetujuan Anda di Content Planner.</p></section>
    <Jobs userId={u.id} types={["agent", "research", "ideas", "clips", "render"]} />
    <dl className="panel mb-8 grid grid-cols-2 lg:grid-cols-4">{stats.map(([l, v, h], i) => <Link key={l} href={h} className={`block border-line px-5 py-4 hover:bg-wash ${i % 2 ? "border-l" : ""} ${i > 1 ? "max-lg:border-t" : ""} ${i === 2 ? "lg:border-l" : ""}`}><dt className="text-sm text-mute">{l}</dt><dd className="mt-0.5 text-2xl font-bold tabular-nums">{v}</dd></Link>)}</dl>
    <div className="grid gap-8 lg:grid-cols-2"><section><div className="mb-3 flex items-baseline justify-between"><h2 className="text-lg font-bold">Sedang tren di Indonesia</h2><Link href="/trends" className="text-sm font-semibold text-volt">Lihat semua</Link></div>{t.items.length ? <ul className="panel divide-y divide-line">{t.items.slice(0, 6).map((x) => <li key={x.title}><Link href={`/research?theme=${encodeURIComponent(x.title)}`} className="flex justify-between gap-3 px-4 py-3 hover:bg-wash"><span className="font-medium">{x.title}</span><span className="shrink-0 text-sm text-mute">{x.traffic ?? "data tidak tersedia"}</span></Link></li>)}</ul> : <Empty title="Tren belum bisa dimuat" text={t.error ?? ""} />}</section>
      <section><div className="mb-3 flex items-baseline justify-between"><h2 className="text-lg font-bold">Ide dengan potensi tertinggi</h2><Link href="/ideas" className="text-sm font-semibold text-volt">Lihat semua</Link></div>{ideas.length ? <ul className="panel divide-y divide-line">{ideas.map((i) => <li key={i.id}><Link href={`/ideas/${i.id}`} className="block px-4 py-3 hover:bg-wash"><span className="block font-medium">{i.title}</span><Score n={i.score} /></Link></li>)}</ul> : <Empty title="Belum ada ide yang dinilai" text="Jalankan agent atau buat ide dari hasil riset." href="/ideas" action="Buat ide" />}</section>
      <section><h2 className="mb-3 text-lg font-bold">Jadwal berikutnya</h2>{next.length ? <ul className="panel divide-y divide-line">{next.map((x) => <li key={x.id} className="px-4 py-3"><p className="font-medium">{x.title}</p><p className="text-sm text-mute">{fdt(x.scheduled_at)}, {PLATFORM[x.platform]}</p></li>)}</ul> : <Empty title="Belum ada jadwal" text="Setujui konten di planner untuk mengisinya." href="/planner" action="Buka planner" />}</section>
      <section><h2 className="mb-3 text-lg font-bold">Aktivitas</h2><ul className="panel divide-y divide-line">{logs.map((x) => <li key={x.id} className="flex justify-between gap-3 px-4 py-3 text-sm"><span><b className="font-semibold">{x.action}</b>{x.detail && <span className="text-mute"> {x.detail}</span>}</span><span className="shrink-0 text-mute">{fdt(x.created_at)}</span></li>)}</ul></section></div></>;
}
