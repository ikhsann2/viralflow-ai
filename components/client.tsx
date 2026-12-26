"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CATEGORIES } from "@/lib/categories";
import { GAYA } from "@/lib/looks";

export async function api(method: string, url: string, body?: unknown) {
  let r: Response;
  try { r = await fetch(url, { method, headers: body === undefined ? undefined : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new Error("Server tidak bisa dihubungi. Pastikan aplikasinya masih berjalan."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Permintaan gagal.");
  return j;
}
export function useAct() {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [note, setNote] = useState("");
  async function act<T>(fn: () => Promise<T>, ok = ""): Promise<T | undefined> {
    setBusy(true); setError(""); setNote("");
    try { const r = await fn(); setNote(ok); router.refresh(); return r; } catch (e) { setError(e instanceof Error ? e.message : "Gagal."); } finally { setBusy(false); }
  }
  return { busy, error, note, setNote, act, router };
}
export function Msg({ error, note }: { error?: string; note?: string }) {
  if (!error && !note) return null;
  return <p role={error ? "alert" : "status"} className={`text-sm font-medium ${error ? "text-bad" : "text-good"}`}>{error || note}</p>;
}
/** Menyegarkan data halaman selama masih ada pekerjaan berjalan. */
export function Live({ on }: { on: boolean }) {
  const router = useRouter();
  useEffect(() => { if (!on) return; const t = setInterval(() => router.refresh(), 2500); return () => clearInterval(t); }, [on, router]);
  return null;
}
export function ActBtn({ method = "POST", url, body, children, className = "btn btn-line", confirm, go, done, disabled }: { method?: string; url: string; body?: unknown; children: React.ReactNode; className?: string; confirm?: string; go?: string; done?: string; disabled?: boolean }) {
  const { busy, error, note, act, router } = useAct();
  const [ask, setAsk] = useState(false);
  const run = async () => { setAsk(false); const r = await act(() => api(method, url, body), done); if (r?.url) window.location.href = r.url; else if (r && go) router.push(go.replace(":id", r.id)); };
  if (ask) return <span className="inline-flex flex-wrap items-center gap-2 text-sm"><span>{confirm}</span><button className="btn btn-bad" onClick={run}>Ya, hapus</button><button className="btn btn-bare" onClick={() => setAsk(false)}>Batal</button></span>;
  return <span className="inline-flex flex-wrap items-center gap-2"><button className={className} disabled={busy || disabled} onClick={() => (confirm ? setAsk(true) : run())}>{busy ? "Memproses..." : children}</button><Msg error={error} note={note} /></span>;
}
export function CopyBtn({ text, children }: { text: string; children: React.ReactNode }) {
  const [s, set] = useState("");
  return <button className="btn btn-line" onClick={async () => { try { await navigator.clipboard.writeText(text); set("Tersalin"); } catch { set("Browser menolak akses clipboard"); } setTimeout(() => set(""), 2000); }}>{s || children}</button>;
}
export function CategorySelect({ value, onChange, id }: { value: string; onChange: (v: string) => void; id: string }) {
  const known = Object.values(CATEGORIES).flat().includes(value);
  const [custom, setCustom] = useState(!known && value !== "");
  return <div className="space-y-2"><select id={id} className="field" value={custom ? "__c" : value} onChange={(e) => { if (e.target.value === "__c") { setCustom(true); onChange(""); } else { setCustom(false); onChange(e.target.value); } }}>
    {Object.entries(CATEGORIES).map(([g, l]) => <optgroup key={g} label={g}>{l.map((c) => <option key={c}>{c}</option>)}</optgroup>)}<option value="__c">Tulis kategori sendiri</option></select>
    {custom && <input className="field" aria-label="Kategori sendiri" placeholder="Contoh: Otomotif" value={value} onChange={(e) => onChange(e.target.value)} maxLength={80} />}</div>;
}
export function AgentForm({ ready }: { ready: boolean }) {
  const [theme, setTheme] = useState(""), [category, setCategory] = useState("Tips dan trik"), [videos, setVideos] = useState(1), [gaya, setGaya] = useState("otomatis");
  const { busy, error, note, act } = useAct();
  return <form onSubmit={(e) => { e.preventDefault(); act(() => api("POST", "/api/agent", { theme, category, videos, gaya }), "Agent mulai bekerja."); }}>
    <label htmlFor="theme" className="text-lg font-bold text-white">Mau bikin konten tentang apa?</label>
    <input id="theme" required minLength={3} maxLength={120} value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="Contoh: tools AI gratis untuk mahasiswa" className="mt-3 block w-full rounded-xl border-0 bg-white px-4 py-3.5 text-lg text-ink placeholder:text-[#7c879e] focus:outline-none focus:ring-4 focus:ring-volt/60" />
    <div className="mt-3 flex flex-wrap items-start gap-3"><div className="w-full sm:w-56"><label htmlFor="acat" className="sr-only">Kategori</label><CategorySelect id="acat" value={category} onChange={setCategory} /></div>
      <div><label htmlFor="avid" className="sr-only">Jumlah video</label><select id="avid" className="field" value={videos} onChange={(e) => setVideos(+e.target.value)}>{[1, 2, 3, 5].map((n) => <option key={n} value={n}>{n} video</option>)}</select></div>
      <div><label htmlFor="agaya" className="sr-only">Gaya animasi</label><select id="agaya" className="field" value={gaya} onChange={(e) => setGaya(e.target.value)}><option value="otomatis">Gaya dipilih AI</option>{Object.entries(GAYA).map(([k, g]) => <option key={k} value={k}>Gaya {g.nama}</option>)}</select></div>
      <button className="btn btn-main min-h-[42px] px-6" disabled={busy || !ready}>{busy ? "Memulai..." : "Jalankan agent"}</button></div>
    <div className="mt-3 [&_p]:text-mark"><Msg error={error || (ready ? "" : "Hubungkan AI di menu AI Settings untuk menjalankan agent.")} note={note} /></div></form>;
}
export function ResearchForm({ initial = "" }: { initial?: string }) {
  const [theme, setTheme] = useState(initial), [category, setCategory] = useState("Teknologi");
  const { busy, error, note, act } = useAct();
  return <form className="panel mb-8 grid gap-4 p-5 md:grid-cols-[1fr_240px_auto] md:items-start" onSubmit={(e) => { e.preventDefault(); act(() => api("POST", "/api/research", { theme, category }), "Riset dimulai."); }}>
    <div><label className="label" htmlFor="rt">Tema</label><input id="rt" className="field" required minLength={3} value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="Contoh: kecerdasan buatan" /></div>
    <div><label className="label" htmlFor="rc">Kategori</label><CategorySelect id="rc" value={category} onChange={setCategory} /></div>
    <button className="btn btn-main md:mt-[26px]" disabled={busy}>Mulai riset</button><div className="md:col-span-3 empty:hidden"><Msg error={error} note={note} /></div></form>;
}
export function IdeaForm({ ready, researches, initial }: { ready: boolean; researches: { id: string; theme: string; category: string }[]; initial?: string }) {
  const first = researches.find((r) => r.id === initial);
  const [rid, setRid] = useState(first?.id ?? ""), [theme, setTheme] = useState(first?.theme ?? ""), [category, setCategory] = useState(first?.category ?? "Tips dan trik");
  const [count, setCount] = useState(5), [custom, setCustom] = useState(false), [title, setTitle] = useState("");
  const { busy, error, note, act, router } = useAct();
  return <div className="panel mb-8 p-5"><form className="grid gap-4 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); act(() => api("POST", "/api/ideas", { theme, category, count, researchId: rid || null }), "Ide sedang ditulis."); }}>
    <div><label className="label" htmlFor="ir">Dasar riset</label><select id="ir" className="field" value={rid} onChange={(e) => { setRid(e.target.value); const r = researches.find((x) => x.id === e.target.value); if (r) { setTheme(r.theme); setCategory(r.category); } }}><option value="">Tanpa riset</option>{researches.map((r) => <option key={r.id} value={r.id}>{r.theme}</option>)}</select></div>
    <div><label className="label" htmlFor="it">Tema</label><input id="it" className="field" required minLength={3} value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="Contoh: belajar coding dari nol" /></div>
    <div><label className="label" htmlFor="ic">Kategori</label><CategorySelect key={rid} id="ic" value={category} onChange={setCategory} /></div>
    <fieldset><legend className="label">Jumlah ide</legend><div className="flex flex-wrap gap-2">{[5, 10, 15, 20].map((n) => <button type="button" key={n} aria-pressed={!custom && count === n} onClick={() => { setCustom(false); setCount(n); }} className={`btn ${!custom && count === n ? "bg-navy text-white" : "btn-line"}`}>{n}</button>)}
      <button type="button" aria-pressed={custom} onClick={() => setCustom(true)} className={`btn ${custom ? "bg-navy text-white" : "btn-line"}`}>Lainnya</button>{custom && <input className="field w-20" type="number" min={1} max={50} aria-label="Jumlah ide" value={count} onChange={(e) => setCount(+e.target.value)} />}</div></fieldset>
    <div className="flex flex-wrap items-center gap-3 md:col-span-2"><button className="btn btn-main" disabled={busy || !ready}>Buat ide</button><Msg error={error} note={note} /></div></form>
    <details className="mt-4 border-t border-line pt-4 text-sm"><summary className="cursor-pointer font-semibold text-volt">Tulis ide sendiri</summary><form className="mt-3 flex flex-wrap gap-2" onSubmit={async (e) => { e.preventDefault(); const r = await act(() => api("POST", "/api/ideas", { manual: true, title, theme: theme.length > 2 ? theme : title, category })); if (r) router.push(`/ideas/${r.id}`); }}><input className="field min-w-0 flex-1" required minLength={3} aria-label="Judul ide" placeholder="Judul ide Anda" value={title} onChange={(e) => setTitle(e.target.value)} /><button className="btn btn-line" disabled={busy}>Simpan ide</button></form></details></div>;
}
export function Uploader({ maxMB, maxMin }: { maxMB: number; maxMin: number }) {
  const [pct, setPct] = useState<number | null>(null), [err, setErr] = useState(""), [over, setOver] = useState(false);
  const router = useRouter();
  const send = (f?: File) => {
    if (!f) return; setErr("");
    if (f.size > maxMB * 1048576) return setErr(`Ukuran maksimal paket Anda ${maxMB} MB.`);
    const x = new XMLHttpRequest();
    x.open("PUT", `/api/uploads?name=${encodeURIComponent(f.name)}`);
    x.upload.onprogress = (e) => setPct(Math.round((e.loaded / e.total) * 100));
    x.onerror = () => { setPct(null); setErr("Unggahan terputus. Coba lagi."); };
    x.onload = () => { setPct(null); let r: any = {}; try { r = JSON.parse(x.responseText); } catch {} if (x.status === 200) router.push(`/uploads/${r.id}`); else setErr(r.error || "Unggahan gagal."); };
    setPct(0); x.send(f);
  };
  return <div className="mb-8"><label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); if (pct === null) send(e.dataTransfer.files[0]); }} className={`relative block cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors focus-within:border-volt ${over ? "border-volt bg-volt-soft" : "border-[#b9c4da] bg-white hover:border-volt"}`}>
    <input type="file" accept="video/mp4,video/quicktime,.mp4,.mov,.m4v,.webm,.mkv" className="sr-only" disabled={pct !== null} onChange={(e) => send(e.target.files?.[0])} />
    <span className="block text-lg font-bold">{pct === null ? "Tarik video ke sini, atau klik untuk memilih" : pct < 100 ? `Mengunggah ${pct}%` : "Memeriksa video"}</span><span className="mt-1 block text-sm text-mute">MP4, MOV, WebM, atau MKV. Maksimal {maxMB} MB dan {maxMin} menit.</span>
    {pct !== null && <span className="absolute inset-x-0 bottom-0 h-1.5 bg-line"><span className="block h-full bg-volt transition-[width]" style={{ width: `${pct}%` }} /></span>}</label><div className="mt-2"><Msg error={err} /></div></div>;
}
