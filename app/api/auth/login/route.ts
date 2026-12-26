import { z } from "zod";
import { ApiError, clientIp, open, rateLimit } from "@/lib/http";
import { createSession } from "@/lib/auth";
import { verifyPassword } from "@/lib/crypto";
import { log, one } from "@/lib/db";
export const POST = open(async (req) => {
  const b = z.object({ email: z.string().max(200).transform((e) => e.trim().toLowerCase()), password: z.string().max(200) }).parse(await req.json());
  rateLimit(`login:${clientIp(req)}`, 30, 900); rateLimit(`login:${b.email}`, 10, 900);
  const u = await one<{ id: string; password_hash: string | null }>("SELECT id,password_hash FROM users WHERE email=$1", [b.email]);
  if (!(await verifyPassword(b.password, u?.password_hash ?? null)) || !u) throw new ApiError(401, "Email atau password salah.");
  await createSession(u.id); await log(u.id, "Masuk");
});
