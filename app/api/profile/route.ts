import { z } from "zod";
import { ApiError, authed, rateLimit } from "@/lib/http";
import { createSession } from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { log, one, q } from "@/lib/db";
export const PATCH = authed(async (user, req) => {
  const b = z.object({ name: z.string().trim().min(2, "Nama minimal 2 huruf.").max(80).optional(), current: z.string().max(200).optional(), password: z.string().min(8, "Password minimal 8 karakter.").max(200).optional() }).parse(await req.json());
  if (b.name) await q("UPDATE users SET name=$1 WHERE id=$2", [b.name, user.id]);
  if (b.password) {
    rateLimit(`pw:${user.id}`, 8, 900);
    const u = await one<{ password_hash: string | null }>("SELECT password_hash FROM users WHERE id=$1", [user.id]);
    if (u?.password_hash && !(await verifyPassword(b.current || "", u.password_hash))) throw new ApiError(400, "Password lama salah.");
    await q("UPDATE users SET password_hash=$1 WHERE id=$2", [await hashPassword(b.password), user.id]);
    await q("DELETE FROM sessions WHERE user_id=$1", [user.id]); await createSession(user.id); await log(user.id, "Password diganti");
  }
});
