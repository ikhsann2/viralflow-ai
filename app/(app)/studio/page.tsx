import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { Jobs } from "@/components/jobs";
import { Empty, Head } from "@/components/ui";
import { VideoGrid } from "@/components/videos";
export const metadata = { title: "AI Video Studio" };
export default async function P() {
  const u = await requireUser(), v = await q<any>("SELECT * FROM videos WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100", [u.id]);
  return <><Head title="AI Video Studio" text="Semua video hasil render. Buka satu untuk pratinjau, revisi, dan unduh."><div className="flex flex-wrap gap-2"><Link href="/uploads" className="btn btn-main">Edit video sendiri</Link><Link href="/ideas" className="btn btn-line">Buat dari ide</Link></div></Head><Jobs userId={u.id} types={["render", "clips", "agent"]} />{v.length ? <VideoGrid videos={v} /> : <Empty title="Belum ada video" text="Unggah rekaman untuk dipotong, atau buat video animasi dari salah satu ide." />}</>;
}
