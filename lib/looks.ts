import { ANIM, ENERGI, FONT, GAYA, LATAR, sarankan, SOROT, TRANSISI } from "../render/gaya.mjs";
export { ANIM, ENERGI, FONT, GAYA, LATAR, sarankan, SOROT, TRANSISI };
/** Pilihan tampilan dan suara video. Dipakai oleh server dan antarmuka. */
export const THEMES = ["otomatis", "biru", "ungu", "merah", "hijau", "oranye", "gelap"] as const;
export const MUSIC = ["otomatis", "ceria", "santai", "energik", "sinematik", "jedag", "hiphop", "tanpa"] as const;
export const MUSIC_LABEL: Record<string, string> = { otomatis: "Ikuti gaya", ceria: "Ceria", santai: "Santai lo-fi", energik: "Energik", sinematik: "Sinematik", jedag: "Jedag-jedug", hiphop: "Hip-hop", tanpa: "Tanpa musik" };
export const LAYOUTS = ["auto", "teks", "ikon", "angka", "kartu", "daftar", "rute", "chat", "banding", "grafik", "ajakan"] as const;
export const LAYOUT_LABEL: Record<string, string> = { auto: "Otomatis", teks: "Teks besar", ikon: "Ikon dan teks", angka: "Angka atau jam", kartu: "Kartu (tanggal, nomor)", daftar: "Daftar poin", rute: "Langkah berurutan", chat: "Percakapan chat", banding: "Bandingkan dua hal", grafik: "Grafik batang", ajakan: "Ajakan" };
export const VOICES: [string, string][] = [["Achird", "Pria, ramah"], ["Zubenelgenubi", "Pria, santai"], ["Puck", "Pria, ceria"], ["Charon", "Pria, informatif"], ["Leda", "Wanita, muda"], ["Sulafat", "Wanita, hangat"], ["Aoede", "Wanita, ringan"], ["Kore", "Wanita, tegas"], ["tanpa", "Tanpa narasi"]];
export const ICON_NAMES = "bus train-front car plane footprints map-pin route parking-meter ticket calendar-days clock alarm-clock timer moon sun cloud-rain umbrella star heart sparkles flame zap trophy crown gift party-popper mic headphones film clapperboard camera video smartphone laptop bot brain code terminal database globe wifi lock shield-check key eye search lightbulb book-open graduation-cap pencil clipboard-check check circle-check x info message-circle send share-2 bookmark bell thumbs-up thumbs-down users handshake house store shopping-cart tag wallet banknote coins credit-card piggy-bank trending-up trending-down chart-column target rocket leaf dumbbell coffee utensils pizza shirt wrench settings refresh-cw download upload link megaphone newspaper mail phone backpack luggage door-open gamepad-2 palette scale".split(" ");
const byStyle: Record<string, [string, string]> = { Dinamis: ["", "ceria"], Sinematik: ["gelap", "sinematik"], Minimalis: ["hijau", "santai"], Dokumenter: ["oranye", "sinematik"], Edukasi: ["biru", "santai"], Hiburan: ["ungu", "energik"], Podcast: ["oranye", "santai"], Bisnis: ["biru", "ceria"] };
export function pickLook(style: string, theme: string, music: string, seed: string) {
  const [t] = byStyle[style] ?? ["", ""], all = THEMES.slice(1); let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { theme: theme !== "otomatis" ? theme : t || all[h % all.length], music };
}
