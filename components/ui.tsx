import Link from "next/link";
import { scoreLabel } from "@/lib/score";
export function Logo({ light = false }: { light?: boolean }) {
  return <span className={`flex items-center gap-2.5 text-lg font-extrabold tracking-tight ${light ? "text-white" : "text-navy"}`}>
    <svg viewBox="0 0 22 22" className="size-6" aria-hidden><rect x="1" y="5" width="6" height="12" rx="2" fill="currentColor" /><rect x="9" y="1" width="4.5" height="20" rx="2" fill={light ? "#ffd60a" : "#1f6bff"} /><rect x="16" y="7" width="4.5" height="8" rx="2" fill="currentColor" opacity=".55" /></svg>ViralFlow AI</span>;
}
export function Head({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return <header className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-[28px] font-bold leading-tight">{title}</h1>{text && <p className="mt-1.5 max-w-[62ch] text-mute">{text}</p>}</div>{children}</header>;
}
export function Empty({ title, text, href, action }: { title: string; text: string; href?: string; action?: string }) {
  return <div className="rounded-2xl border border-dashed border-[#c3ccdd] px-6 py-10 text-center"><p className="font-semibold">{title}</p><p className="mx-auto mt-1 max-w-[52ch] text-sm text-mute">{text}</p>{href && <Link href={href} className="btn btn-line mt-4">{action}</Link>}</div>;
}
export function Score({ n }: { n: number | null }) {
  if (n === null) return <span className="text-sm text-mute">Belum dinilai</span>;
  return <span className="inline-flex items-center gap-2 text-sm" title="Estimasi AI, bukan jaminan viral"><span className="relative h-1.5 w-14 overflow-hidden rounded-full bg-line"><span className="absolute inset-y-0 left-0 rounded-full bg-volt" style={{ width: `${n}%` }} /></span><b className="tabular-nums">{n}</b><span className="text-mute">{scoreLabel(n)}</span></span>;
}
export function NeedAi({ what }: { what: string }) {
  return <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#fff6d6] px-5 py-4 text-[15px]"><p><b>AI belum terhubung.</b> {what}</p><Link href="/settings/ai" className="btn btn-line">Hubungkan AI</Link></div>;
}
