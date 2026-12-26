import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { capabilities } from "@/lib/settings";
import { fdt } from "@/lib/format";
import { ResearchForm } from "@/components/client";
import { Jobs } from "@/components/jobs";
import { Empty, Head, NeedAi } from "@/components/ui";
export const metadata = { title: "AI Research" };
export default async function P({ searchParams }: { searchParams: Promise<{ theme?: string }> }) {
  const u = await requireUser(), s = await searchParams, c = await capabilities();
  const rows = await q<any>("SELECT id,theme,category,created_at,analysis->>'summary' summary,analysis->>'direction' direction,jsonb_array_length(sources->'items') n FROM researches WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50", [u.id]);
  return <><Head title="AI Research" text="Masukkan tema, lalu lihat apa yang sedang dibicarakan beserta sumbernya." />{!c.ai && <NeedAi what="Riset tetap mengumpulkan sumber, tetapi tanpa analisis." />}<ResearchForm key={s.theme} initial={s.theme} /><Jobs userId={u.id} types={["research"]} />
    {rows.length ? <ul className="panel divide-y divide-line">{rows.map((r) => <li key={r.id}><Link href={`/research/${r.id}`} className="block px-5 py-4 hover:bg-wash"><div className="flex flex-wrap items-baseline justify-between gap-2"><b className="text-lg">{r.theme}</b><span className="text-sm text-mute">{fdt(r.created_at)}</span></div><p className="mt-1 text-[15px] text-mute">{r.summary ?? `${r.n} sumber terkumpul, belum dianalisis.`}</p>{r.direction && <p className="mt-1 text-sm">Arah tren: <b>{r.direction}</b></p>}</Link></li>)}</ul> : <Empty title="Belum ada riset" text="Mulai dari satu tema yang ingin Anda bahas minggu ini." />}</>;
}
