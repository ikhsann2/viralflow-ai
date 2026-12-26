import { z } from "zod";
import { ApiError, authed } from "@/lib/http";
import { one, q } from "@/lib/db";
import { IdeaData, regenerateHooks } from "@/lib/ideas";
import { capabilities } from "@/lib/settings";
import { refund, reserve } from "@/lib/usage";
import { newId } from "@/lib/db";
const get = async (id: string, uid: string) => { const i = await one<any>("SELECT * FROM ideas WHERE id=$1 AND user_id=$2", [id, uid]); if (!i) throw new ApiError(404, "Ide tidak ditemukan."); return i; };
export const PATCH = authed(async (user, req, p) => {
  const i = await get(p.id, user.id);
  const b = z.object({ title: z.string().trim().min(3, "Judul minimal 3 huruf.").max(200), data: z.record(z.string(), z.any()) }).parse(await req.json());
  const { scores: _s, ...rest } = b.data;
  await q("UPDATE ideas SET title=$1,data=$2::jsonb WHERE id=$3", [b.title, JSON.stringify(IdeaData.parse({ ...i.data, ...rest })), i.id]);
});
export const POST = authed(async (user, _req, p) => {
  const i = await get(p.id, user.id);
  if (!(await capabilities()).ai) throw new ApiError(409, "Hubungkan AI dulu di menu AI Settings.");
  const ref = newId();
  await reserve(user, "idea", 1, ref);
  try {
    const h = await regenerateHooks(i.title, i.theme, i.category, i.data);
    await q("UPDATE ideas SET data=$1::jsonb WHERE id=$2", [JSON.stringify({ ...i.data, ...h }), i.id]);
    return h;
  } catch (e) { await refund(ref); throw new ApiError(502, e instanceof Error ? e.message : "Gagal membuat hook."); }
});
export const DELETE = authed(async (user, _r, p) => { await q("DELETE FROM ideas WHERE id=$1 AND user_id=$2", [p.id, user.id]); });
