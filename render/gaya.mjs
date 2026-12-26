// Katalog gaya video. Dipakai bersama oleh mesin render, server, dan antarmuka.
export const ANIM = { naik: "Naik dari garis", pop: "Memantul", jatuh: "Jatuh berputar", gelombang: "Bergelombang", ketik: "Mesin ketik", putar: "Berputar 3D", fokus: "Fokus lensa", hantam: "Hantaman besar", karet: "Karet elastis", acak: "Huruf teracak", glitch: "Glitch", geser: "Meluncur cepat" };
export const TRANSISI = { lingkaran: "Lingkaran", geser: "Dorong", panel: "Panel warna", zoom: "Zoom tembus", putar: "Putar kamera", cairan: "Gelombang cair", kilat: "Kilatan", glitch: "Glitch", tirai: "Tirai garis" };
export const LATAR = { bentuk: "Bentuk geometris", cairan: "Warna mengalir", konfeti: "Konfeti", garis: "Garis ombak", grid: "Grid 3D", sinar: "Sinar berputar", titik: "Titik berdenyut", kertas: "Kertas dan coretan" };
export const FONT = { modern: "Modern", tegas: "Tegas", rapi: "Editorial", tangan: "Tulisan tangan", retro: "Retro" };
export const SOROT = { stabilo: "Stabilo", lingkar: "Lingkaran spidol", garis: "Garis spidol", warna: "Ganti warna" };
export const ENERGI = { santai: "Santai", seimbang: "Seimbang", heboh: "Heboh" };
export const GAYA = {
  kinetik: { nama: "Kinetik", untuk: "Hook kuat, motivasi, opini", anim: ["hantam", "geser", "naik"], transisi: ["zoom", "geser", "panel"], latar: ["bentuk", "titik"], font: "tegas", sorot: ["stabilo", "warna"], energi: "heboh", musik: "energik" },
  ceria: { nama: "Ceria", untuk: "Tips ringan, makanan, hiburan", anim: ["pop", "karet", "gelombang", "jatuh"], transisi: ["cairan", "lingkaran", "putar"], latar: ["konfeti", "bentuk", "sinar"], font: "modern", sorot: ["stabilo", "lingkar"], energi: "seimbang", musik: "ceria" },
  elegan: { nama: "Elegan", untuk: "Bisnis, fashion, personal branding", anim: ["fokus", "naik", "geser"], transisi: ["geser", "tirai", "lingkaran"], latar: ["cairan", "garis"], font: "rapi", sorot: ["garis", "warna"], energi: "santai", musik: "sinematik" },
  cerita: { nama: "Cerita", untuk: "Storytelling, pengalaman, pendidikan", anim: ["ketik", "naik", "karet"], transisi: ["tirai", "geser", "lingkaran"], latar: ["kertas", "garis"], font: "tangan", sorot: ["lingkar", "garis", "stabilo"], energi: "santai", musik: "santai" },
  teknologi: { nama: "Teknologi", untuk: "AI, coding, gadget", anim: ["acak", "ketik", "glitch", "putar"], transisi: ["glitch", "panel", "zoom"], latar: ["grid", "garis", "titik"], font: "modern", sorot: ["warna", "stabilo"], energi: "seimbang", musik: "energik" },
  retro: { nama: "Retro", untuk: "Musik, nostalgia, kuliner", anim: ["jatuh", "putar", "karet"], transisi: ["putar", "panel", "cairan"], latar: ["sinar", "titik"], font: "retro", sorot: ["warna", "garis"], energi: "seimbang", musik: "hiphop" },
  jedag: { nama: "Jedag-jedug", untuk: "Tren TikTok, fandom, challenge", anim: ["hantam", "pop", "glitch", "geser"], transisi: ["kilat", "zoom", "putar", "glitch"], latar: ["titik", "sinar", "cairan"], font: "tegas", sorot: ["stabilo", "warna"], energi: "heboh", musik: "jedag" },
  kabar: { nama: "Kabar", untuk: "Berita, info publik, panduan", anim: ["naik", "geser", "pop"], transisi: ["panel", "geser", "tirai"], latar: ["bentuk", "garis"], font: "modern", sorot: ["stabilo", "garis"], energi: "seimbang", musik: "ceria" },
};
const KATA = [["jedag", /\b(bts|kpop|k-pop|konser|army|fandom|challenge|viral|fyp|dance|jedag)\b/i], ["teknologi", /\b(ai|teknologi|coding|kode|aplikasi|gadget|robot|chatgpt|gemini|internet|website|server|jaringan|software)\b/i], ["cerita", /\b(cerita|kisah|pengalaman|dulu|ibu|ayah|keluarga|perjuangan|sekolah|guru|mahasiswa|belajar)\b/i], ["elegan", /\b(bisnis|brand|fashion|investasi|klien|profesional|karier|properti|skincare|mewah)\b/i], ["retro", /\b(kopi|kuliner|resep|makanan|musik|jadul|nostalgia|vintage|film)\b/i], ["kabar", /\b(berita|info|jadwal|harga|aturan|pemerintah|transportasi|cuaca|banjir|tiket|panduan)\b/i], ["ceria", /\b(tips|trik|lucu|liburan|hobi|anak|kucing|game)\b/i], ["kinetik", /\b(motivasi|sukses|jangan|rahasia|mental|disiplin|fakta|salah)\b/i]];
const hash = (t) => { let h = 7; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
/** Rekomendasi tanpa AI: dicocokkan dari kata-kata di naskah. */
export function sarankan(text) {
  const n = KATA.map(([k, r]) => [k, (String(text).match(new RegExp(r.source, "gi")) || []).length]).sort((a, b) => b[1] - a[1])[0];
  return n[1] ? n[0] : Object.keys(GAYA)[hash(text) % 8];
}
/** Menggabungkan paket gaya dengan pilihan sendiri. Pilihan kosong memakai isi paket. */
export function susun(s, text) {
  const k = GAYA[s.gaya] ? s.gaya : sarankan(text), g = GAYA[k], pick = (v, cat, d) => { const x = [v].flat().filter((y) => cat[y]); return x.length ? x : [d].flat(); };
  return { gaya: k, anim: pick(s.anim, ANIM, g.anim), transisi: pick(s.transisi, TRANSISI, g.transisi), latar: pick(s.latar, LATAR, g.latar), font: pick(s.font, FONT, g.font)[0], sorot: pick(s.sorot, SOROT, g.sorot), energi: pick(s.energi, ENERGI, g.energi)[0], musik: g.musik, seed: hash(text) };
}
