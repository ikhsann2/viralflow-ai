"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, CalendarDays, Clapperboard, CreditCard, FolderUp, LayoutDashboard, Lightbulb, LogOut, Menu, Search, Send, Share2, SlidersHorizontal, TrendingUp, UserRound, X } from "lucide-react";
import { Logo } from "./ui";
import { api } from "./client";
const GROUPS: [string, [string, string, any, string?][]][] = [
  ["", [["/dashboard", "Dashboard", LayoutDashboard]]],
  ["Riset", [["/research", "AI Research", Search], ["/trends", "Viral Trend Finder", TrendingUp]]],
  ["Produksi", [["/ideas", "Content Generator", Lightbulb], ["/studio", "AI Video Studio", Clapperboard], ["/uploads", "My Video Uploads", FolderUp]]],
  ["Distribusi", [["/planner", "Content Planner", CalendarDays], ["/accounts", "Social Media Accounts", Share2, "Segera"], ["/publishing", "Publishing Center", Send, "Segera"], ["/analytics", "Analytics", BarChart3, "Segera"]]],
  ["Akun", [["/settings/ai", "AI Settings", SlidersHorizontal], ["/billing", "Paket & Pemakaian", CreditCard], ["/profile", "Profil", UserRound]]],
];
export function Shell({ user, plan, children }: { user: string; plan: string; children: React.ReactNode }) {
  const path = usePathname(), [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  return <div className="lg:pl-64">
    <div className="sticky top-0 z-30 flex items-center justify-between bg-navy px-4 py-3 lg:hidden"><Logo light /><button className="grid size-10 cursor-pointer place-items-center text-white" aria-label={open ? "Tutup menu" : "Buka menu"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button></div>
    <aside className={`fixed inset-y-0 left-0 z-20 flex w-64 flex-col overflow-y-auto bg-navy px-3 pb-4 pt-20 text-[#c6d0ea] lg:pt-6 ${open ? "" : "max-lg:hidden"}`}>
      <Link href="/dashboard" className="mb-5 hidden px-3 lg:block"><Logo light /></Link>
      <nav className="flex-1 space-y-4" aria-label="Menu utama">{GROUPS.map(([g, items]) => <div key={g}>{g && <p className="px-3 pb-1 text-xs font-medium text-[#8c9bc4]">{g}</p>}{items.map(([href, label, Icon, tag]) => { const on = path === href || path.startsWith(href + "/"); return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${on ? "bg-volt text-white" : "hover:bg-navy-2 hover:text-white"}`}><Icon className="size-[18px] shrink-0" strokeWidth={1.9} aria-hidden /><span className="flex-1">{label}</span>{tag && <span className="text-xs text-[#8c9bc4]">{tag}</span>}</Link>; })}</div>)}</nav>
      <div className="mt-4 flex items-center justify-between border-t border-navy-2 px-3 pt-4 text-sm"><div className="min-w-0"><p className="truncate font-semibold text-white">{user}</p><p className="text-[#8c9bc4]">{plan}</p></div><button className="grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-navy-2 hover:text-white" aria-label="Keluar" title="Keluar" onClick={async () => { await api("POST", "/api/auth/logout"); window.location.href = "/login"; }}><LogOut className="size-[18px]" /></button></div>
    </aside>
    {open && <div className="fixed inset-0 z-10 bg-navy/50 lg:hidden" onClick={() => setOpen(false)} />}
    <main className="mx-auto max-w-[1180px] px-4 py-8 sm:px-8">{children}</main></div>;
}
