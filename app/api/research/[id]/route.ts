import { authed } from "@/lib/http";
import { q } from "@/lib/db";
export const DELETE = authed(async (user, _r, p) => { await q("DELETE FROM researches WHERE id=$1 AND user_id=$2", [p.id, user.id]); });
