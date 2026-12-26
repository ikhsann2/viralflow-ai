import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { usage } from "@/lib/usage";
import { KIND_LABEL, planOf, PLANS, rupiah, type Kind } from "@/lib/plans";
import { capabilities } from "@/lib/settings";
import { fdate, fdt } from "@/lib/format";
import { ActBtn } from "@/components/client";
import { Pricing } from "@/components/pricing";
import { Head } from "@/components/ui";
export const metadata = { title: "Paket & Pemakaian" };
export default async function P() {
  const u = await requireUser(), [n, c, pay] = await Promise.all([usage(u.id), capabilities(), q<any>("SELECT * FROM payments WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20", [u.id])]);
  const pl = planOf(u), admin = u.role === "admin";
  return <><Head title="Paket & Pemakaian" text={admin ? "Sebagai pemilik aplikasi, Anda memakai semua fitur tanpa kuota bulanan." : u.plan === "free" ? "Anda memakai paket Gratis." : `Paket ${PLANS[u.plan].name} aktif sampai ${fdate(u.plan_until)}.`} />
    <section className="panel mb-8 grid gap-6 p-5 sm:grid-cols-3">{(Object.keys(KIND_LABEL) as Kind[]).map((k) => <div key={k}><div className="flex justify-between text-sm"><span>{KIND_LABEL[k]}</span><b className="tabular-nums">{n[k]}{!admin && ` / ${pl.limits[k]}`}</b></div>{!admin && <div className="mt-2 h-2 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-volt" style={{ width: `${Math.min(100, (n[k] / pl.limits[k]) * 100)}%` }} /></div>}</div>)}<p className="text-sm text-mute sm:col-span-3">Pemakaian bulan ini. Proses yang gagal tidak memotong kuota.</p></section>
    <Pricing current={admin ? undefined : u.plan} action={(p) => admin ? <p className="text-sm text-mute">{p.price ? "Dijual ke pengguna Anda" : "Otomatis untuk pengguna baru"}</p> : !p.price ? null : !c.payments ? <p className="text-sm text-mute">Pembayaran belum diaktifkan.</p> : <ActBtn url="/api/billing/checkout" body={{ plan: p.id }} className="btn btn-main">{u.plan === p.id ? "Perpanjang 30 hari" : `Pilih ${p.name}`}</ActBtn>} />
    <p className="mt-3 text-sm text-mute">Tidak ada perpanjangan otomatis. Mengganti ke paket lain langsung berlaku dan sisa hari paket lama tidak dipindahkan.</p>
    {pay.length > 0 && <section className="mt-8"><h2 className="mb-3 text-lg font-bold">Riwayat pembayaran</h2><ul className="panel divide-y divide-line">{pay.map((x) => <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-[15px]"><span>{PLANS[x.plan as "pro"].name}, {rupiah(x.amount)}<span className="block text-sm text-mute">{fdt(x.created_at)}</span></span>{x.status === "pending" ? <ActBtn url={`/api/billing/${x.id}`} done="Status diperbarui.">Cek status pembayaran</ActBtn> : <b className={x.status === "paid" ? "text-good" : "text-mute"}>{x.status === "paid" ? "Lunas" : "Tidak berhasil"}</b>}</li>)}</ul></section>}</>;
}
