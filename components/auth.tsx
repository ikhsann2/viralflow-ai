"use client";
import Link from "next/link";
import { useState } from "react";
import { api, Msg } from "./client";
export function AuthForm({ mode, token, google, smtp, error: e0 }: { mode: "login" | "register" | "forgot" | "reset"; token?: string; google?: boolean; smtp?: boolean; error?: string }) {
  const [f, setF] = useState({ name: "", email: "", password: "" }), [busy, setBusy] = useState(false), [error, setError] = useState(e0 || ""), [done, setDone] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const cta = { login: "Masuk", register: "Buat akun", forgot: "Kirim tautan", reset: "Simpan password" }[mode];
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try { await api("POST", `/api/auth/${mode}`, mode === "reset" ? { token, password: f.password } : f); if (mode === "login" || mode === "register") window.location.href = "/dashboard"; else setDone(true); }
    catch (x) { setError((x as Error).message); } setBusy(false);
  }
  if (done) return <div><p className="text-lg font-semibold">{mode === "forgot" ? "Permintaan diterima" : "Password baru tersimpan"}</p><p className="mt-2 text-mute">{mode === "reset" ? "Masuk dengan password baru Anda." : smtp ? "Kalau email itu terdaftar, tautannya sudah dikirim dan berlaku 1 jam." : "Pengiriman email belum diatur, jadi tautan reset muncul di jendela terminal tempat aplikasi berjalan."}</p><Link href="/login" className="btn btn-main mt-5">Ke halaman masuk</Link></div>;
  return <form onSubmit={submit} className="space-y-4">
    {mode === "register" && <div><label className="label" htmlFor="n">Nama</label><input id="n" className="field" autoComplete="name" required value={f.name} onChange={set("name")} /></div>}
    {mode !== "reset" && <div><label className="label" htmlFor="e">Email</label><input id="e" type="email" className="field" autoComplete="email" required value={f.email} onChange={set("email")} /></div>}
    {mode !== "forgot" && <div><div className="flex justify-between"><label className="label" htmlFor="p">{mode === "reset" ? "Password baru" : "Password"}</label>{mode === "login" && <Link href="/forgot" className="text-sm font-semibold text-volt hover:underline">Lupa password?</Link>}</div><input id="p" type="password" className="field" minLength={mode === "login" ? 1 : 8} autoComplete={mode === "login" ? "current-password" : "new-password"} required value={f.password} onChange={set("password")} />{mode !== "login" && <p className="mt-1 text-sm text-mute">Minimal 8 karakter.</p>}</div>}
    <Msg error={error} /><button className="btn btn-main w-full" disabled={busy}>{busy ? "Memproses..." : cta}</button>
    {google && (mode === "login" || mode === "register") && <a href="/api/auth/google" className="btn btn-line w-full">Lanjutkan dengan Google</a>}
    <p className="pt-2 text-center text-sm text-mute">{mode === "login" ? <>Belum punya akun? <Link className="font-semibold text-volt" href="/register">Daftar gratis</Link></> : <>Sudah punya akun? <Link className="font-semibold text-volt" href="/login">Masuk</Link></>}</p></form>;
}
