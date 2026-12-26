import { z } from "zod";
import { ApiError, authed } from "@/lib/http";
import { saveSetting, type SettingKey } from "@/lib/settings";
import { log } from "@/lib/db";
const key = z.string().trim().max(400).optional();
export const PATCH = authed(async (user, req) => {
  if (user.role !== "admin") throw new ApiError(403, "Hanya pemilik aplikasi yang bisa mengubah setelan ini.");
  const b = z.object({ ai_provider: z.enum(["gemini", "anthropic"]).optional(), gemini_key: key, anthropic_key: key, stt_key: key, youtube_key: key, midtrans_key: key, midtrans_mode: z.enum(["sandbox", "production"]).optional() }).strict().parse(await req.json());
  for (const [k, v] of Object.entries(b)) if (v !== undefined) await saveSetting(k as SettingKey, v);
  await log(user.id, "Setelan layanan diubah", Object.keys(b).join(", "));
});
