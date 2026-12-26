import { z } from "zod";
import { clientIp, open, rateLimit } from "@/lib/http";
import { APP_URL } from "@/lib/auth";
import { randomToken, sha256 } from "@/lib/crypto";
import { one, q } from "@/lib/db";
export const POST = open(async (req) => {
  rateLimit(`forgot:${clientIp(req)}`, 5, 900);
  const { email } = z.object({ email: z.email("Format email tidak valid.").transform((e) => e.toLowerCase()) }).parse(await req.json());
  const u = await one<{ id: string }>("SELECT id FROM users WHERE email=$1", [email]);
  if (!u) return;
  const token = randomToken();
  await q("DELETE FROM password_resets WHERE user_id=$1", [u.id]);
  await q("INSERT INTO password_resets VALUES($1,$2,now()+interval '1 hour')", [sha256(token), u.id]);
  const link = `${APP_URL()}/reset?token=${token}`;
  if (!process.env.SMTP_URL) { console.log(`\n[Reset password] ${email}\n${link}\n`); return; }
  const mail = (await import("nodemailer")).default.createTransport(process.env.SMTP_URL);
  // Tidak ditunggu, agar waktu respons sama untuk email yang tidak terdaftar.
  mail.sendMail({ from: process.env.MAIL_FROM || "ViralFlow AI <no-reply@localhost>", to: email, subject: "Atur ulang password ViralFlow AI", text: `Buka tautan ini untuk membuat password baru. Berlaku 1 jam.\n\n${link}\n\nAbaikan email ini bila bukan Anda yang memintanya.` }).catch((e) => console.error("SMTP:", e));
});
