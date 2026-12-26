import { webhook } from "@/lib/http";
import { notify } from "@/lib/billing";
export const POST = webhook(async (req) => ({ status: await notify(await req.json()) }));
