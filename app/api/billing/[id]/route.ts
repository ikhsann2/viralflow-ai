import { authed } from "@/lib/http";
import { refreshPayment } from "@/lib/billing";
export const POST = authed(async (user, _r, p) => ({ status: await refreshPayment(user.id, p.id) }));
