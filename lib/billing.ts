import crypto from "node:crypto";
import { log, newId, one, q } from "./db";
import { ApiError } from "./http";
import { APP_URL, type User } from "./auth";
import { getSettings } from "./settings";
import { PLANS, type PlanId } from "./plans";

const conf = async () => {
  const s = await getSettings();
  if (!s.midtrans_key) throw new ApiError(503, "Pembayaran belum diaktifkan oleh pemilik aplikasi.");
  const prod = s.midtrans_mode === "production";
  return { key: s.midtrans_key, auth: "Basic " + Buffer.from(s.midtrans_key + ":").toString("base64"),
    snap: process.env.MIDTRANS_SNAP_URL || (prod ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com"),
    api: process.env.MIDTRANS_API_URL || (prod ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com") };
};
export async function checkout(user: User, planId: PlanId) {
  const plan = PLANS[planId], c = await conf();
  if (!plan?.price) throw new ApiError(400, "Pilih paket berbayar.");
  const id = `VF-${newId()}`;
  await q("INSERT INTO payments(id,user_id,plan,amount) VALUES($1,$2,$3,$4)", [id, user.id, planId, plan.price]);
  const r = await fetch(`${c.snap}/snap/v1/transactions`, { method: "POST", headers: { accept: "application/json", "content-type": "application/json", authorization: c.auth }, signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({ transaction_details: { order_id: id, gross_amount: plan.price }, credit_card: { secure: true }, item_details: [{ id: planId, price: plan.price, quantity: 1, name: `ViralFlow AI ${plan.name} 30 hari` }], customer_details: { first_name: user.name.slice(0, 50), email: user.email }, callbacks: { finish: `${APP_URL()}/billing` } }) });
  if (!r.ok) { console.error("Midtrans", r.status, (await r.text()).slice(0, 300)); await q("UPDATE payments SET status='failed' WHERE id=$1", [id]); throw new ApiError(502, "Midtrans menolak permintaan. Periksa server key dan modenya."); }
  return (await r.json()).redirect_url as string;
}
type Notice = { order_id: string; status_code: string; gross_amount: string; signature_key?: string; transaction_status: string; fraud_status?: string };
export const signature = (n: Notice, key: string) => crypto.createHash("sha512").update(`${n.order_id}${n.status_code}${n.gross_amount}${key}`).digest("hex");

/** Aman dipanggil berulang: paket hanya aktif saat status berubah menjadi lunas untuk pertama kali. */
async function apply(n: Notice) {
  const p = await one<{ id: string; user_id: string; plan: PlanId; amount: number }>("SELECT * FROM payments WHERE id=$1", [n.order_id]);
  if (!p) return "tidak dikenal";
  if (["settlement", "capture"].includes(n.transaction_status) && (!n.fraud_status || n.fraud_status === "accept")) {
    if (Number(n.gross_amount) !== p.amount) throw new ApiError(400, "Nominal tidak cocok.");
    // Satu pernyataan, supaya pembayaran tidak bisa tercatat lunas tanpa paketnya aktif.
    const won = await one(`WITH paid AS (UPDATE payments SET status='paid',paid_at=now() WHERE id=$1 AND status<>'paid' RETURNING user_id,plan)
      UPDATE users u SET plan_until=(CASE WHEN u.plan=paid.plan AND u.plan_until>now() THEN u.plan_until ELSE now() END)+interval '30 days', plan=paid.plan FROM paid WHERE u.id=paid.user_id RETURNING u.id`, [p.id]);
    if (won) await log(p.user_id, "Pembayaran diterima", `Paket ${PLANS[p.plan].name}`);
    return "paid";
  }
  const status = ["deny", "cancel", "expire", "failure"].includes(n.transaction_status) ? "failed" : "pending";
  await q("UPDATE payments SET status=$1 WHERE id=$2 AND status<>'paid'", [status, p.id]);
  return status;
}
export async function notify(n: Notice) {
  const { key } = await conf();
  const want = Buffer.from(signature(n, key)), got = Buffer.from(String(n.signature_key || ""));
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) throw new ApiError(403, "Tanda tangan tidak valid.");
  return apply(n);
}
export async function refreshPayment(userId: string, id: string) {
  const p = await one("SELECT id FROM payments WHERE id=$1 AND user_id=$2", [id, userId]);
  if (!p) throw new ApiError(404, "Pembayaran tidak ditemukan.");
  const c = await conf();
  const r = await fetch(`${c.api}/v2/${encodeURIComponent(id)}/status`, { headers: { accept: "application/json", authorization: c.auth }, signal: AbortSignal.timeout(20_000) });
  const j = (await r.json()) as Notice;
  if (j.order_id !== id) return "pending"; // Pengguna belum memilih metode pembayaran.
  return apply(j);
}
