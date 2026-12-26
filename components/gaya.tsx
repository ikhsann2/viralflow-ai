"use client";
import { useEffect, useRef, useState } from "react";
import { api, Msg } from "./client";
import { ANIM, ENERGI, FONT, GAYA, LATAR, SOROT, TRANSISI } from "@/lib/looks";
import type { RenderSettingsT } from "@/lib/video";
type Pilihan = Pick<RenderSettingsT, "gaya" | "anim" | "transisi" | "latar" | "sorot" | "font" | "energi" | "blur">;

/** Klip pratinjau yang hanya diputar saat terlihat. */
function Klip({ name }: { name: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { const v = ref.current; if (!v || matchMedia("(prefers-reduced-motion: reduce)").matches) return; const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.25 }); o.observe(v); return () => o.disconnect(); }, []);
  return <video ref={ref} src={`/gaya/${name}.mp4#t=0.9`} muted loop playsInline preload="metadata" aria-hidden className="aspect-[9/16] w-full rounded-lg bg-navy object-cover" />;
}
const Kartu = ({ on, klip, judul, ket, klik }: { on: boolean; klip: string; judul: string; ket?: string; klik: () => void }) => <button type="button" aria-pressed={on} onClick={klik} className={`flex min-w-0 cursor-pointer flex-col justify-start rounded-xl border-2 p-1.5 text-left transition-colors ${on ? "border-volt bg-volt-soft" : "border-transparent hover:border-line"}`}><Klip name={klip} /><span className="mt-1.5 block w-full break-words text-[13px] font-semibold leading-tight">{judul}</span>{ket && <span className="mt-0.5 block text-xs text-mute">{ket}</span>}</button>;

/** Pemilih paket gaya. */
export function PilihGaya({ value, onChange }: { value: string; onChange: (g: string) => void }) {
  return <div><button type="button" aria-pressed={value === "otomatis"} onClick={() => onChange("otomatis")} className={`btn mb-3 w-full ${value === "otomatis" ? "bg-navy text-white" : "btn-line"}`}>Biarkan AI memilih gaya</button><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{Object.entries(GAYA).map(([k, g]) => <Kartu key={k} on={value === k} klip={`gaya-${k}`} judul={g.nama} ket={g.untuk} klik={() => onChange(k)} />)}</div></div>;
}
function Banyak({ judul, ket, peta, awalan, value, onChange }: { judul: string; ket: string; peta: Record<string, string>; awalan: string; value: string[]; onChange: (v: string[]) => void }) {
  return <fieldset><legend className="font-semibold">{judul}</legend><p className="mb-2 text-sm text-mute">{value.length ? `${value.length} dipilih, dipakai bergantian.` : ket}</p><div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 xl:grid-cols-6">{Object.entries(peta).map(([k, l]) => <Kartu key={k} on={value.includes(k)} klip={`${awalan}-${k}`} judul={l} klik={() => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k])} />)}</div></fieldset>;
}
export function StudioGaya({ s, up, videoId, aiReady }: { s: RenderSettingsT; up: (p: Partial<RenderSettingsT>) => void; videoId: string; aiReady: boolean }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [alasan, setAlasan] = useState("");
  const sendiri = s.anim.length + s.transisi.length + s.latar.length + s.sorot.length > 0 || !!s.font || !!s.energi;
  const saran = async () => { setBusy(true); setError(""); try { const { alasan: a, ...r } = await api("POST", `/api/videos/${videoId}/rekomendasi`); up(r); setAlasan(a); } catch (e) { setError((e as Error).message); } setBusy(false); };
  const pilih = (id: string, label: string, peta: Record<string, string>, k: "font" | "energi") => <div><label className="label" htmlFor={id}>{label}</label><select id={id} className="field" value={s[k]} onChange={(e) => up({ [k]: e.target.value } as Partial<Pilihan>)}><option value="">Ikuti gaya</option>{Object.entries(peta).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>;
  return <section className="mb-6 border-b border-line pb-6"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-bold">Gaya animasi</h3><button type="button" className="btn btn-line" disabled={busy} onClick={saran}>{busy ? "AI sedang memilih..." : aiReady ? "Minta rekomendasi AI" : "Minta rekomendasi"}</button></div>
    {alasan && <p role="status" className="mb-3 rounded-lg bg-volt-soft px-3 py-2 text-[15px]">{alasan} <span className="text-mute">Klik Render ulang untuk memakainya.</span></p>}<Msg error={error} />
    <PilihGaya value={s.gaya} onChange={(gaya) => { up({ gaya, anim: [], transisi: [], latar: [], sorot: [], font: "", energi: "", music: "otomatis" }); setAlasan(""); }} />
    <details className="mt-4" open={sendiri || undefined}><summary className="cursor-pointer font-semibold text-volt">Atur animasi sendiri</summary><div className="mt-4 space-y-6">
      <Banyak judul="Animasi teks" ket="Belum dipilih, mengikuti gaya. Boleh lebih dari satu." peta={ANIM} awalan="anim" value={s.anim} onChange={(anim) => up({ anim })} />
      <Banyak judul="Transisi antar adegan" ket="Belum dipilih, mengikuti gaya." peta={TRANSISI} awalan="transisi" value={s.transisi} onChange={(transisi) => up({ transisi })} />
      <Banyak judul="Latar bergerak" ket="Belum dipilih, mengikuti gaya." peta={LATAR} awalan="latar" value={s.latar} onChange={(latar) => up({ latar })} />
      <div className="grid gap-4 sm:grid-cols-3">{pilih("fo", "Jenis huruf", FONT, "font")}{pilih("en", "Energi gerakan", ENERGI, "energi")}<div><label className="label" htmlFor="so">Penanda kata kunci</label><select id="so" className="field" value={s.sorot[0] ?? ""} onChange={(e) => up({ sorot: e.target.value ? [e.target.value] : [] })}><option value="">Ikuti gaya</option>{Object.entries(SOROT).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div></div>
      <label className="flex min-h-10 cursor-pointer items-center gap-2.5 text-[15px]"><input type="checkbox" className="size-4 accent-[#1f6bff]" checked={s.blur} onChange={(e) => up({ blur: e.target.checked })} />Motion blur, gerakan cepat terlihat halus seperti kamera sungguhan</label></div></details></section>;
}
