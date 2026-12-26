export type PlanId = "free" | "creator" | "pro";
export type Kind = "research" | "idea" | "video";
export type Plan = { id: PlanId; name: string; price: number; limits: Record<Kind, number>; uploadMB: number; uploadMinutes: number; maxHeight: 720 | 1080; blurb: string };

/** Ubah harga dan batas paket di sini. Harga dalam rupiah per 30 hari. */
export const PLANS: Record<PlanId, Plan> = {
  free: { id: "free", name: "Gratis", price: 0, limits: { research: 10, idea: 30, video: 5 }, uploadMB: 200, uploadMinutes: 10, maxHeight: 720, blurb: "Untuk mencoba dan akun yang baru mulai." },
  creator: { id: "creator", name: "Creator", price: 99000, limits: { research: 60, idea: 300, video: 40 }, uploadMB: 1000, uploadMinutes: 60, maxHeight: 1080, blurb: "Untuk kreator yang posting hampir setiap hari." },
  pro: { id: "pro", name: "Pro", price: 249000, limits: { research: 300, idea: 1500, video: 200 }, uploadMB: 4000, uploadMinutes: 180, maxHeight: 1080, blurb: "Untuk tim dan agensi dengan banyak akun." },
};
export const KIND_LABEL: Record<Kind, string> = { research: "Riset", idea: "Ide konten", video: "Render video" };
export const rupiah = (n: number) => "Rp" + n.toLocaleString("id-ID");
/** Pemilik aplikasi memakai batas teknis paket Pro tanpa kuota bulanan. */
export const planOf = (u: { role: string; plan: PlanId }): Plan => (u.role === "admin" ? PLANS.pro : PLANS[u.plan]);
