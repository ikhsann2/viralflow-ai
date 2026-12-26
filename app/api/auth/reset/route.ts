import { z } from "zod";
import { ApiError, clientIp, open, rateLimit } from "@/lib/http";
import { hashPassword, sha256 } from "@/lib/crypto";
import { log, one, q } from "@/lib/db";
export const POST = open(async (req) => {
  rateLimit(`reset:${clientIp(req)}`, 10, 900);
  const b = z.object({ token: z.string().max(200), password: z.string().min(8, "Password minimal 8 karakter.").max(200) }).parse(await req.json());
  const r = await one<{ user_id: string }>("DELETE FROM password_resets WHERE token_hash=$1 AND expires_at>now() RETURNING user_id", [sha256(b.token)]);
  if (!r) throw new ApiError(400, "Tautan sudah dipakai atau kedaluwarsa. Minta tautan baru.");
  await q("UPDATE users SET password_hash=$1 WHERE id=$2", [await hashPassword(b.password), r.user_id]);
  await q("DELETE FROM sessions WHERE user_id=$1", [r.user_id]); await log(r.user_id, "Password diatur ulang");
});
