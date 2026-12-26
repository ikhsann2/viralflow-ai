import { newId, one, q } from "./db";
import { ApiError } from "./http";
import { KIND_LABEL, planOf, type Kind } from "./plans";
import type { User } from "./auth";

const MONTH = `created_at >= date_trunc('month', now() AT TIME ZONE 'Asia/Jakarta') AT TIME ZONE 'Asia/Jakarta'`;

export async function usage(userId: string) {
  const rows = await q<{ kind: Kind; n: number }>(`SELECT kind, sum(amount)::int n FROM usage_events WHERE user_id=$1 AND ${MONTH} GROUP BY kind`, [userId]);
  const out: Record<Kind, number> = { research: 0, idea: 0, video: 0 };
  for (const r of rows) out[r.kind] = r.n;
  return out;
}
export async function reserve(user: Pick<User, "id" | "role" | "plan">, kind: Kind, amount: number, jobId: string) {
  const limit = user.role === "admin" ? 2_000_000_000 : planOf(user).limits[kind];
  const ok = await one(
    `INSERT INTO usage_events(id,user_id,kind,amount,job_id)
     SELECT $1,$2,$3,$4::int,$5 WHERE (SELECT coalesce(sum(amount),0) FROM usage_events WHERE user_id=$2 AND kind=$3 AND ${MONTH}) + $4::int <= $6::int
     RETURNING id`, [newId(), user.id, kind, amount, jobId, limit]);
  if (!ok) throw new ApiError(402, `Kuota ${KIND_LABEL[kind].toLowerCase()} bulan ini tidak cukup untuk permintaan ini. Tingkatkan paket atau tunggu bulan depan.`);
}
/** Pekerjaan yang gagal tidak memotong kuota. */
export const refund = (jobId: string) => q("DELETE FROM usage_events WHERE job_id=$1", [jobId]);
