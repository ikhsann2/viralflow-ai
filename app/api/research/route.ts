import { z } from "zod";
import { authed } from "@/lib/http";
import { enqueue } from "@/lib/jobs";
export const POST = authed(async (user, req) => {
  const b = z.object({ theme: z.string().trim().min(3, "Tema minimal 3 huruf.").max(120), category: z.string().trim().min(2, "Pilih kategori.").max(80) }).parse(await req.json());
  return { jobId: await enqueue(user, "research", b, [["research", 1]]) };
});
