import { q } from "@/lib/db";
import { Live } from "./client";
/** Menampilkan pekerjaan berjalan dan kegagalan 15 menit terakhir untuk jenis tertentu. */
export async function Jobs({ userId, types }: { userId: string; types: string[] }) {
  const jobs = await q<any>("SELECT * FROM jobs WHERE user_id=$1 AND type=ANY($2::text[]) AND (status IN('queued','running') OR updated_at>now()-interval '15 minutes') ORDER BY created_at DESC LIMIT 6", [userId, types]);
  const active = jobs.some((j) => ["queued", "running"].includes(j.status));
  if (!jobs.length) return null;
  const NAME: Record<string, string> = { research: "Riset", ideas: "Ide konten", clips: "Potong video", render: "Render video", agent: "Agent" };
  return <section className="mb-8 space-y-2" aria-label="Aktivitas AI Agent" aria-live="polite"><Live on={active} />{jobs.map((j) => <div key={j.id} className="panel relative flex flex-wrap items-baseline gap-x-3 overflow-hidden px-4 py-3 text-sm"><b>{NAME[j.type]}{j.payload.theme ? `: ${j.payload.theme}` : ""}</b><span className={j.status === "failed" ? "text-bad" : j.status === "done" ? "text-good" : "text-mute"}>{j.status === "failed" ? j.error : j.message}</span>{j.status === "running" && <span className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-volt-soft"><span className="sweep block h-full w-1/3 bg-volt" /></span>}</div>)}</section>;
}
