import { Shell } from "@/components/nav";
import { requireUser } from "@/lib/auth";
import { PLANS } from "@/lib/plans";
export const dynamic = "force-dynamic";
export default async function L({ children }: { children: React.ReactNode }) { const u = await requireUser(); return <Shell user={u.name} plan={u.role === "admin" ? "Pemilik aplikasi" : `Paket ${PLANS[u.plan].name}`}>{children}</Shell>; }
