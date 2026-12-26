"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
const LINES = [["Video", "panjang,"], ["dipotong", "jadi", "pendek."], ["Subtitle-nya", "ikut", "ucapan."], ["Tinggal", "Anda", "setujui."]];
/** Contoh gaya subtitle yang dihasilkan aplikasi, diputar di bingkai 9:16. */
export function HeroFrame() {
  const still = useReducedMotion();
  const flat = LINES.flatMap((l, i) => l.map((_, j) => [i, j]));
  const [n, setN] = useState(0);
  useEffect(() => { if (still) return; const t = setInterval(() => setN((x) => (x + 1) % flat.length), 480); return () => clearInterval(t); }, [still, flat.length]);
  const [li, wi] = flat[n];
  return <figure className="mx-auto w-[min(300px,78vw)]"><div className="relative aspect-[9/16] overflow-hidden rounded-[28px] bg-[linear-gradient(160deg,#1f6bff,#0b1b45_70%)] shadow-[0_30px_70px_-20px_rgba(11,27,69,.55)]" aria-hidden>
    <div className="absolute inset-x-5 top-8 rounded-lg bg-white px-3 py-2.5 text-center text-lg font-extrabold leading-tight text-navy">Rekaman 30 menitmu isinya 5 video</div>
    <div className="absolute inset-x-6 top-[40%] flex h-24 items-center justify-center gap-[5px]">{Array.from({ length: 19 }, (_, i) => <motion.span key={i} className="w-[5px] rounded-full bg-white/75" animate={{ height: 14 + Math.abs(Math.sin(i * 1.7 + n * 0.9)) * 62 }} transition={{ duration: 0.4 }} />)}</div>
    <div className="absolute inset-x-5 bottom-[20%] text-center text-[27px] font-extrabold leading-tight text-white">{LINES[li].map((w, j) => <span key={w} className={j === wi ? "text-mark" : ""}>{w} </span>)}</div>
    <div className="absolute inset-x-6 bottom-9 h-1 rounded-full bg-white/25"><motion.div className="h-full rounded-full bg-mark" animate={{ width: `${((n + 1) / flat.length) * 100}%` }} transition={{ duration: 0.4 }} /></div></div>
    <figcaption className="mt-4 text-center text-sm text-mute">Contoh gaya hook dan subtitle otomatis</figcaption></figure>;
}
