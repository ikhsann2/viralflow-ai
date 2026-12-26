import { z } from "zod";
import { ApiError, clientIp, open, rateLimit } from "@/lib/http";
import { createSession, createUser } from "@/lib/auth";
import { hashPassword } from "@/lib/crypto";
import { log } from "@/lib/db";
const Body = z.object({ name: z.string().trim().min(2, "Nama minimal 2 huruf.").max(80), email: z.email("Format email tidak valid.").max(200).transform((e) => e.toLowerCase()), password: z.string().min(8, "Password minimal 8 karakter.").max(200) });
export const POST = open(async (req) => {
  rateLimit(`reg:${clientIp(req)}`, 10, 3600);
  const b = Body.parse(await req.json());
  const u = await createUser(b.email, b.name, await hashPassword(b.password));
  if (!u) throw new ApiError(409, "Email ini sudah terdaftar. Silakan masuk.");
  await createSession(u.id); await log(u.id, "Akun dibuat");
});
