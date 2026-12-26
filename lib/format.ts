const TZ = "Asia/Jakarta";
export const fdate = (d: Date | string | null) => (d ? new Date(d).toLocaleDateString("id-ID", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }) : "tanggal tidak tersedia");
export const fdt = (d: Date | string) => new Date(d).toLocaleString("id-ID", { timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const dur = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export const PLATFORM: Record<string, string> = { instagram: "Instagram", tiktok: "TikTok", both: "Instagram & TikTok" };
export const PLAN_STATUS: Record<string, string> = { draft: "Draf", review: "Menunggu persetujuan", scheduled: "Dijadwalkan", posted: "Sudah diposting" };
