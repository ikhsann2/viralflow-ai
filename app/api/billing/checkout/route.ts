import { z } from "zod";
import { authed } from "@/lib/http";
import { checkout } from "@/lib/billing";
export const POST = authed(async (user, req) => ({ url: await checkout(user, z.object({ plan: z.enum(["creator", "pro"]) }).parse(await req.json()).plan) }));
