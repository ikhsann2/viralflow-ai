import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { planOf } from "@/lib/plans";
import { dur, fdt } from "@/lib/format";
import { ActBtn, Uploader } from "@/components/client";
import { Empty, Head } from "@/components/ui";
export const metadata = { title: "My Video Uploads" };
export default async function P() {
  const u = await requireUser(), pl = planOf(u), rows = await q<any>("SELECT id,name,size::float8 size,duration,width,height,has_audio,created_at,(SELECT count(*)::int FROM videos v WHERE v.upload_id=uploads.id) n FROM uploads WHERE user_id=$1 ORDER BY created_at DESC", [u.id]);
  return <><Head title="My Video Uploads" text="Unggah podcast, wawancara, tutorial, atau rekaman harian, lalu ubah menjadi video pendek." /><Uploader maxMB={pl.uploadMB} maxMin={pl.uploadMinutes} />{rows.length ? <ul className="panel divide-y divide-line">{rows.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"><div className="min-w-0"><Link href={`/uploads/${r.id}`} className="block break-words font-bold hover:text-volt">{r.name}</Link><p className="text-sm text-mute">{dur(r.duration)}, {r.width}x{r.height}, {(r.size / 1048576).toFixed(1)} MB{!r.has_audio && ", tanpa audio"}. {r.n} hasil potongan. {fdt(r.created_at)}</p></div><div className="flex items-center gap-2"><Link className="btn btn-line" href={`/uploads/${r.id}`}>Potong video</Link><ActBtn method="DELETE" url={`/api/uploads/${r.id}`} className="btn btn-bad" confirm="Hapus video dan semua potongannya?">Hapus</ActBtn></div></li>)}</ul> : <Empty title="Belum ada unggahan" text="Video Anda hanya bisa dibuka dari akun ini." />}</>;
}
