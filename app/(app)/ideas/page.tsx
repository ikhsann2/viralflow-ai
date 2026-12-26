import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { capabilities } from "@/lib/settings";
import { IdeaForm } from "@/components/client";
import { Jobs } from "@/components/jobs";
import { Empty, Head, NeedAi, Score } from "@/components/ui";
export const metadata = { title: "Content Generator" };
export default async function P({ searchParams }: { searchParams: Promise<{ research?: string }> }) {
  const u = await requireUser(), s = await searchParams, c = await capabilities();
  const [r, ideas] = await Promise.all([q<any>("SELECT id,theme,category FROM researches WHERE user_id=$1 ORDER BY created_at DESC LIMIT 30", [u.id]), q<any>("SELECT id,title,theme,category,score,data->>'hook' hook,data->>'duration' duration FROM ideas WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100", [u.id])]);
  return <><Head title="Content Generator" text="Setiap ide berisi hook, script, storyboard, caption, dan skor potensi." />{!c.ai && <NeedAi what="Anda tetap bisa menulis ide sendiri dan membuat videonya." />}<IdeaForm key={s.research} ready={c.ai} researches={r} initial={s.research} /><Jobs userId={u.id} types={["ideas"]} />
    {ideas.length ? <ul className="panel divide-y divide-line">{ideas.map((i) => <li key={i.id}><Link href={`/ideas/${i.id}`} className="grid gap-x-6 gap-y-2 px-5 py-4 hover:bg-wash md:grid-cols-[1fr_auto] md:items-center"><div><p className="text-lg font-bold leading-snug">{i.title}</p>{i.hook && i.hook !== i.title && <p className="mt-0.5">“{i.hook}”</p>}<p className="mt-1 text-sm text-mute">{i.theme}, {i.category}, sekitar {Math.round(i.duration)} detik</p></div><Score n={i.score} /></Link></li>)}</ul> : <Empty title="Belum ada ide" text="Pilih riset atau tulis tema, lalu tentukan jumlah ide yang Anda butuhkan." />}</>;
}
