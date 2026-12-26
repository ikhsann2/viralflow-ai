import { z } from "zod";
import { ApiError, authed } from "@/lib/http";
import { capabilities } from "@/lib/settings";
import { enqueue } from "@/lib/jobs";
import { newId, one, q } from "@/lib/db";
import { IdeaData } from "@/lib/ideas";
const base = { theme: z.string().trim().min(3, "Tema minimal 3 huruf.").max(120), category: z.string().trim().min(2, "Pilih kategori.").max(80) };
export const POST = authed(async (user, req) => {
  const raw = await req.json();
  if (raw.manual) {
    const b = z.object({ ...base, title: z.string().trim().min(3, "Judul minimal 3 huruf.").max(200) }).parse(raw);
    const id = newId();
    await q("INSERT INTO ideas(id,user_id,title,theme,category,data) VALUES($1,$2,$3,$4,$5,$6::jsonb)", [id, user.id, b.title, b.theme, b.category, JSON.stringify(IdeaData.parse({ hook: b.title }))]);
    return { id };
  }
  const b = z.object({ ...base, count: z.number().int().min(1).max(50, "Maksimal 50 ide per permintaan."), researchId: z.string().nullish() }).parse(raw);
  if (!(await capabilities()).ai) throw new ApiError(409, "Hubungkan AI dulu di menu AI Settings.");
  if (b.researchId && !(await one("SELECT id FROM researches WHERE id=$1 AND user_id=$2", [b.researchId, user.id]))) throw new ApiError(404, "Riset tidak ditemukan.");
  return { jobId: await enqueue(user, "ideas", b, [["idea", b.count]]) };
});
