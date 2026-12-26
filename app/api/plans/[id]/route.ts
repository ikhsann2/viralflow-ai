import { z } from "zod";
import { ApiError, authed } from "@/lib/http";
import { log, one, q } from "@/lib/db";
export const PATCH = authed(async (user, req, p) => {
  const b = z.object({ title: z.string().trim().min(1).max(200), caption: z.string().max(2200, "Caption maksimal 2.200 karakter."), platform: z.enum(["instagram", "tiktok", "both"]), scheduled_at: z.iso.datetime().nullable(), status: z.enum(["draft", "review", "scheduled", "posted"]) }).partial().parse(await req.json());
  const c = await one<any>("SELECT * FROM plans WHERE id=$1 AND user_id=$2", [p.id, user.id]);
  if (!c) throw new ApiError(404, "Rencana tidak ditemukan.");
  const n = { ...c, ...b };
  if (n.status === "scheduled" && !n.scheduled_at) throw new ApiError(400, "Isi tanggal dan jam posting dulu.");
  await q("UPDATE plans SET title=$1,caption=$2,platform=$3,scheduled_at=$4,status=$5 WHERE id=$6", [n.title, n.caption, n.platform, n.scheduled_at ? new Date(n.scheduled_at).toISOString() : null, n.status, c.id]);
  if (b.status && b.status !== c.status) await log(user.id, b.status === "posted" ? "Ditandai sudah diposting" : b.status === "scheduled" ? "Konten disetujui dan dijadwalkan" : "Status konten diubah", n.title);
});
export const DELETE = authed(async (user, _r, p) => { await q("DELETE FROM plans WHERE id=$1 AND user_id=$2", [p.id, user.id]); });
