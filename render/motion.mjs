// Mesin motion graphic ViralFlow. Dijalankan sebagai proses terpisah: node render/motion.mjs spec.json
import fs from "node:fs";
import path from "node:path";
import { once } from "node:events";
import os from "node:os";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createCanvas, GlobalFonts, Path2D } from "@napi-rs/canvas";
import { susun } from "./gaya.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ICONS = JSON.parse(fs.readFileSync(path.join(ROOT, "assets", "icons.json"), "utf8"));
for (const f of fs.readdirSync(path.join(ROOT, "assets", "fonts"))) if (f.endsWith(".ttf")) GlobalFonts.registerFromPath(path.join(ROOT, "assets", "fonts", f), "VF" + f.match(/_(\d+)/)[1]);
for (const k of ["tegas", "tangan", "retro", "rapi"]) GlobalFonts.registerFromPath(path.join(ROOT, "assets", "fonts-video", k + ".ttf"), "VF" + k);

/* ---------- gerak ---------- */
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, s, d) => cl((t - s) / d);
const outExpo = (x) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
const outCubic = (x) => 1 - (1 - x) ** 3;
const inOut = (x) => (x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2);
const spring = (t, f = 2.1, z = 0.55) => { if (t <= 0) return 0; const w = 2 * Math.PI * f, d = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + ((z * w) / d) * Math.sin(d * t)); };
const mix = (a, b, p) => a + (b - a) * p;

export const THEMES = {
  biru: { deep: "#0B1B45", paper: "#F2F5FF", accent: "#1F6BFF", pop: "#FFD23F" }, ungu: { deep: "#2A0E4F", paper: "#F7F1FF", accent: "#8B3DFF", pop: "#FFD23F" },
  merah: { deep: "#3B0A14", paper: "#FFF3EE", accent: "#EE3B2B", pop: "#FFCB47" }, hijau: { deep: "#06291F", paper: "#EFFAF3", accent: "#0C9B5F", pop: "#FFE45C" },
  oranye: { deep: "#2E1503", paper: "#FFF5E8", accent: "#F56312", pop: "#FFE066" }, gelap: { deep: "#14151B", paper: "#F3F3F6", accent: "#4450F0", pop: "#FFD23F" },
};
export const BPM = { ceria: 112, santai: 84, energik: 124, sinematik: 76, jedag: 130, hiphop: 94 };
const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const bounce = (x) => { x = cl(x); const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375; return n * (x -= 2.625 / d) * x + 0.984375; };

/* ---------- memilih tata letak ---------- */
const WORDS = [["bus", /\b(bus|transjakarta|shuttle|halte)\b/i], ["train-front", /\b(mrt|lrt|krl|kereta|stasiun)\b/i], ["clock", /\b(jam|pukul|menit|waktu|durasi)\b/i], ["ticket", /\b(tiket|konser|nonton)\b/i], ["banknote", /\b(rp|rupiah|harga|biaya|uang|bayar|murah|mahal)\b/i], ["map-pin", /\b(gate|pintu|lokasi|alamat|tempat|di gbk)\b/i], ["route", /\b(rute|jalan|arah|pulang)\b/i], ["calendar-days", /\b(tanggal|januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember|senin|selasa|rabu|kamis|jumat|sabtu|minggu)\b/i], ["bookmark", /\b(simpan|save)\b/i], ["send", /\b(kirim|bagikan|share|tag)\b/i], ["bot", /\b(ai|chatgpt|gemini|claude|robot)\b/i], ["code", /\b(coding|kode|program|website)\b/i], ["lightbulb", /\b(ide|tips|trik|cara|rahasia)\b/i], ["triangle", /\b(salah|jangan|awas|bahaya|hati-hati)\b/i], ["graduation-cap", /\b(kuliah|mahasiswa|sekolah|belajar|kampus)\b/i], ["trending-up", /\b(naik|viral|tren|tumbuh)\b/i], ["smartphone", /\b(hp|aplikasi|ponsel)\b/i], ["search", /\b(cek|cari|periksa)\b/i], ["check", /\b(benar|pasti|beres|selesai)\b/i], ["users", /\b(teman|orang|komunitas|fans|army)\b/i], ["heart", /\b(suka|cinta|sayang)\b/i], ["message-circle", /\b(komentar|tanya|jawab|chat)\b/i]];
const iconFor = (t) => WORDS.find(([k, r]) => ICONS[k] && r.test(t))?.[0] ?? "";
const TIME = /\b([01]?\d|2[0-3])[.:]([0-5]\d)\b/;
/** Melengkapi adegan yang tidak menyebut tata letaknya. */
export function plan(scenes) {
  return scenes.map((s, i) => {
    const text = String(s.text || "").trim(), items = (s.items || []).map((x) => (typeof x === "string" ? { text: x, icon: "" } : { text: String(x.text || ""), icon: x.icon || "", head: x.head || "" })).filter((x) => x.text.trim()).slice(0, 4);
    const icon = ICONS[s.icon] ? s.icon : iconFor(text);
    let layout = s.layout && s.layout !== "auto" ? s.layout : "", value = String(s.value || "").trim(), rest = text, its = items;
    const dates = text.match(/^((?:\d{1,2}(?:\s*,\s*dan\s+|\s*,\s*|\s+dan\s+|\s*&\s*|\s+)){2,4})(\D.*)$/i);
    if (!layout && !its.length && dates) { its = dates[1].match(/\d+/g).map((text) => ({ text, icon: "" })); rest = dates[2]; layout = "kartu"; }
    const nums = text.match(/^(.*?)\b(Gate|Pintu|Langkah|Tahap)\s+(\d+)\s*(?:dan|,|&)\s*(?:Gate|Pintu|Langkah|Tahap)?\s*(\d+)\s*$/i);
    if (!layout && !its.length && nums) { its = [nums[3], nums[4]].map((n) => ({ text: n, icon: "", head: nums[2] })); rest = text; layout = "kartu"; }
    if (["kartu", "daftar", "rute", "chat", "banding", "grafik"].includes(layout) && its.length < 2) layout = "";
    if (layout === "grafik" && its.some((x) => !/\d/.test(x.text))) layout = "daftar";
    if (layout === "kartu" && its.some((x) => x.text.length > 5)) layout = "daftar";
    if (layout === "angka" && !value) layout = "";
    if (!layout) {
      const tm = text.match(TIME);
      if (i === scenes.length - 1 && i > 0 && !value) layout = "ajakan";
      else if (i === 0) layout = "teks";
      else if (value) layout = "angka";
      else if (tm && !/\d[.:]\d\d.*\d[.:]\d\d/.test(text)) { layout = "angka"; value = tm[0]; }
      else layout = its.length >= 2 ? "daftar" : icon ? "ikon" : "teks";
    }
    return { ...s, text, rest: rest.trim() || text, layout, icon, value, items: its };
  });
}

/** Membagi animasi, transisi, latar, dan sorotan ke tiap adegan supaya tidak berulang. */
export function direct(scenes, look) {
  const turn = (list, n, off) => list[(n + (look.seed >>> off)) % list.length]; let last = "";
  scenes.forEach((s, i) => { const cepat = s.layout === "lirik" ? look.anim.filter((x) => !["ketik", "jatuh", "acak"].includes(x)) : look.anim, pool = cepat.length ? cepat : ["pop"]; let a = look.anim.includes(s.anim) || (s.anim && s.anim !== "auto") ? s.anim : turn(pool, i, 0); if (a === last && pool.length > 1 && (!s.anim || s.anim === "auto")) a = pool[(pool.indexOf(a) + 1) % pool.length]; if (s.layout !== "lirik" && s.text.length > 70 && (a === "hantam" || a === "jatuh")) a = "naik"; s.anim = last = a; s.masuk = turn(look.transisi, i, 3); s.latar = turn(look.latar, i, 5); s.sorot = turn(look.sorot, i, 2); });
  return scenes;
}

/* ---------- menggambar ---------- */
class Stage {
  constructor(W, H, theme, caps = false, look = susun({ gaya: "kabar" }, "")) {
    this.W = W; this.H = H; this.c = createCanvas(W, H); this.x = this.c.getContext("2d"); this.th = THEMES[theme] || THEMES.biru; this.u = Math.min(W, H) / 1080;
    const tall = H > W * 1.3, u = this.u; this.look = look; this.e = { santai: 0.45, seimbang: 1, heboh: 1.7 }[look.energi] ?? 1; this.T = 0; this.beat = 60 / 100; this.beat0 = 0; this.glyphs = new Map(); this.caps = {};
    // Area aman: tidak tertutup tombol dan caption TikTok atau Reels.
    this.box = tall ? { x: 84 * u, y: 230 * u, w: W - 204 * u, h: H - (caps ? 740 : 610) * u } : { x: W * 0.08, y: H * 0.09, w: W * 0.84, h: H * (W > H ? 0.72 : 0.7) };
    this.capY = tall ? H - 430 * u : H * 0.9; this.paths = new Map();
  }
  /** Denyut 0-1 yang jatuh tepat di ketukan musik. */
  get pulse() { const p = (((this.T - this.beat0) % this.beat) + this.beat) % this.beat; return Math.exp(-p / 0.11); }
  /** Ukuran semua font disamakan menurut tinggi huruf kapital. */
  font(size, w = 800) {
    const f = this.look.font, fam = f !== "modern" && w >= 800 ? "VF" + f : "VF" + w;
    if (!this.caps[fam]) { this.x.font = `100px ${fam}`; const h = this.x.measureText("H").actualBoundingBoxAscent || 71; this.caps[fam] = (71 / h) * (f === "tegas" && w >= 800 ? 1.12 : f === "retro" && w >= 800 ? 0.86 : 1); }
    this.x.font = `${size * this.caps[fam]}px ${fam}`; return fam;
  }
  fit(text, w, h, max, min = 44 * this.u, w8 = 800) {
    const words = text.split(/\s+/);
    for (let s = max; ; s *= 0.94) {
      this.font(s, w8); const sp = s * 0.25, lines = [[]]; let x = 0, ok = true;
      for (const t of words) { const ww = this.x.measureText(t).width; if (ww > w) ok = false; if (x && x + ww > w) { lines.push([]); x = 0; } lines.at(-1).push({ t, x, w: ww }); x += ww + sp; }
      if (ok && lines.length * s * 1.12 <= h) {
        // Hindari satu kata pendek tersisa di baris terakhir.
        const last = lines.at(-1), prev = lines.at(-2);
        if (prev && last.length === 1 && prev.length > 2) { const m = prev.pop(); const l = last[0]; if (m.w + sp + l.w <= w) { l.x = m.w + sp; last.unshift({ ...m, x: 0 }); } else prev.push(m); }
        return { s, lines, h: lines.length * s * 1.12 };
      }
      if (s <= min) return { s, lines, h: lines.length * s * 1.12 };
    }
  }
  /** Posisi tiap huruf dalam kata, disimpan supaya tidak dihitung ulang tiap bingkai. */
  letters(word, size, w8) {
    const k = `${word}|${size.toFixed(2)}|${w8}`; let g = this.glyphs.get(k);
    if (!g) { this.font(size, w8); g = []; let x = 0; const ch = [...word]; ch.forEach((c, i) => { const e = this.x.measureText(ch.slice(0, i + 1).join("")).width; g.push({ c, x, w: e - x }); x = e; }); this.glyphs.set(k, g); }
    return g;
  }
  /** Coretan pada kata kunci: stabilo, lingkaran spidol, garis spidol, atau warna. */
  mark(kind, x, y, w, s, p, col) {
    if (p <= 0) return; const c = this.x; c.save(); c.fillStyle = c.strokeStyle = col; c.lineCap = c.lineJoin = "round";
    if (kind === "stabilo") { c.translate(x - s * 0.1, y + s * 0.1); c.rotate(-0.012); c.beginPath(); c.roundRect(0, 0, (w + s * 0.2) * p, s, s * 0.1); c.fill(); }
    else if (kind === "lingkar") { c.lineWidth = s * 0.055; c.beginPath(); const n = Math.ceil(70 * p), cx = x + w / 2, cy = y + s * 0.6; for (let i = 0; i <= n; i++) { const a = -2.2 + (i / 70) * 7.1, r = 1 + 0.05 * Math.sin(i * 0.21) + i * 0.0009; const px = cx + Math.cos(a) * (w / 2 + s * 0.28) * r, py = cy + Math.sin(a) * s * 0.72 * r; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); }
    else if (kind === "garis") { c.lineWidth = s * 0.075; c.beginPath(); const n = Math.ceil(40 * p); for (let i = 0; i <= n; i++) { const q = i / 40, px = x + w * q, py = y + s * 1.05 + Math.sin(q * 11) * s * 0.035 - q * s * 0.03; i ? c.lineTo(px, py) : c.moveTo(px, py); } c.stroke(); }
    c.restore();
  }
  /** Teks kinetik. Tiap huruf atau kata punya gerakannya sendiri menurut gaya animasi. */
  words(f, x, y, t, col, o = {}) {
    const c = this.x, { s, lines } = f, lh = s * 1.12, w8 = o.weight || 800, E = this.e, at = o.at || 0, anim = o.anim || "naik", all = lines.flat().map((w) => w.t), key = o.key ?? keyword(all), nL = all.join("").length;
    const perWord = ["naik", "hantam", "karet", "fokus", "geser"].includes(anim), ws = Math.min(anim === "hantam" ? 0.13 : 0.06, 0.95 / all.length), ls = Math.min(anim === "ketik" ? 0.042 : 0.024, 1.05 / nL), kind = o.mark === false ? "" : o.sorot || "stabilo";
    let n = 0, li0 = 0, cur = null;
    lines.forEach((l, li) => l.forEach((w) => {
      const wx = x + w.x, wy = y + li * lh, hit = n === key && kind, t0 = o.times ? o.times[n] ?? 0 : at + (perWord ? n * ws : li0 * ls), mk = inOut(seg(t, t0 + 0.3, 0.42)), base = s * 0.93, pul = hit ? 1 + 0.035 * E * this.pulse * seg(t, t0 + 0.8, 0.3) : 1;
      let ink = col; if (hit && kind === "stabilo" && mk > 0.02) ink = o.markInk || this.th.deep; if (hit && kind === "warna") ink = o.warna || o.markCol;
      c.save(); if (pul !== 1) { const mx = wx + w.w / 2, my = wy + s * 0.55; c.translate(mx, my); c.scale(pul, pul); c.translate(-mx, -my); }
      if (hit && kind === "stabilo") this.mark("stabilo", wx, wy, w.w, s, mk, o.markCol || this.th.pop);
      this.font(s, w8); c.textBaseline = "alphabetic"; c.textAlign = "center"; c.fillStyle = ink;
      const put = (txt, cx, wid, q) => { if (!q || q.a <= 0) return; c.save(); c.translate(cx + (q.x || 0), wy + base - s * 0.36 + (q.y || 0)); if (q.r) c.rotate(q.r); if (q.sx !== undefined || q.sy !== undefined) c.scale(q.sx ?? 1, q.sy ?? 1); c.globalAlpha *= q.a ?? 1; c.fillText(txt, 0, s * 0.36); c.restore(); };
      if (perWord) {
        const p = seg(t, t0, 0.6), mid = wx + w.w / 2;
        if (p > 0) {
          if (anim === "naik") { const q = outExpo(p); c.save(); if (q < 0.97) { c.beginPath(); c.rect(wx - s * 0.14, wy - s * 0.06, w.w + s * 0.34, s * 1.24); c.clip(); } put(w.t, mid, w.w, { y: (1 - q) * s * 1.3, r: (1 - q) * 0.07 * E }); c.restore(); }
          if (anim === "hantam") { const q = outExpo(seg(t, t0, 0.3)); put(w.t, mid, w.w, { sx: mix(1 + 1.7 * E, 1, q), sy: mix(1 + 1.7 * E, 1, q), a: cl(p * 9), r: (1 - q) * (rnd(n) - 0.5) * 0.5 }); }
          if (anim === "karet") { const q = spring(t - t0, 2.3, 0.32); put(w.t, mid, w.w, { sx: Math.max(0.05, mix(1.55, 1, q)), sy: Math.max(0.02, q), y: (1 - q) * s * 0.35, a: cl(p * 8) }); }
          if (anim === "fokus") { const q = outExpo(seg(t, t0, 0.85)); for (let g = 4; g >= 0; g--) { const k = (1 - q) * g; if (g && k < 0.02) continue; put(w.t, mid, w.w, { sx: 1 + (1 - q) * 0.22 + k * 0.05, sy: 1 + (1 - q) * 0.22 + k * 0.05, x: k * s * 0.035 * (g % 2 ? 1 : -1), a: g ? 0.16 * cl(p * 3) : q }); } }
          if (anim === "geser") { const q = outExpo(p), dir = li % 2 ? -1 : 1; put(w.t, mid, w.w, { x: (1 - q) * this.W * 0.9 * dir, a: cl(p * 5), r: 0, sx: 1 + (1 - q) * 0.5 }); }
        }
      } else this.letters(w.t, s, w8).forEach((g, gi) => {
        const id = li0 + gi, u0 = o.times ? t0 + gi * Math.min(ls, 0.02) : at + id * ls, d = t - u0, cx = wx + g.x + g.w / 2; if (d <= 0) return; let q = null, txt = g.c;
        if (anim === "ketik") { q = { a: 1, y: -s * 0.1 * (1 - seg(d, 0, 0.09)) }; cur = [wx + g.x + g.w, wy]; }
        if (anim === "pop") { const v = spring(d, 2.4, 0.4); q = { sx: Math.max(0, v), sy: Math.max(0, v), r: (1 - Math.min(1, v)) * (rnd(id) - 0.5) * 1.6 * E, a: 1 }; }
        if (anim === "jatuh") { const v = bounce(seg(d, 0, 0.75)); q = { y: -(1 - v) * (this.H * 0.22 + s), r: (1 - v) * (rnd(id) - 0.5) * 3.2 * E, a: cl(d * 14) }; }
        if (anim === "gelombang") { const v = outCubic(seg(d, 0, 0.55)); q = { y: (1 - v) * s * 0.9 + Math.sin(t * 4.2 - id * 0.45) * s * 0.035 * E, r: Math.sin(t * 4.2 - id * 0.45 + 1) * 0.03 * E, a: v }; }
        if (anim === "putar") { const v = outExpo(seg(d, 0, 0.8)); q = { sx: Math.max(0.03, Math.abs(Math.cos((1 - v) * Math.PI * 1.5))), sy: 1 + (1 - v) * 0.15, y: (1 - v) * s * 0.25, a: cl(d * 9) }; }
        if (anim === "acak") { const stop = 0.16 + rnd(id) * 0.42; if (d < stop && /[\p{L}\p{N}]/u.test(txt)) { txt = "ABCDEFGHKLMNPRSTUVXYZ0123456789#%&@"[Math.floor(rnd(id * 13 + Math.floor(t * 24)) * 35)]; q = { a: 0.55 }; } else q = { a: 1, y: -s * 0.06 * Math.exp(-(d - stop) / 0.06) }; }
        if (anim === "glitch") { const on = d < 0.38 || (hit && ((t + 0.3) % 1.7) < 0.12), k = on ? (rnd(id + Math.floor(t * 28)) - 0.5) * s * 0.3 * E : 0; if (on) { const old = c.fillStyle; c.fillStyle = "#FF2E63"; put(txt, cx, g.w, { x: k + s * 0.05, a: 0.8 }); c.fillStyle = "#21E6FF"; put(txt, cx, g.w, { x: -k - s * 0.05, a: 0.8 }); c.fillStyle = old; } q = { a: d < 0.1 ? 0.5 : 1, x: k * 0.35, y: on ? (rnd(id * 3 + Math.floor(t * 20)) - 0.5) * s * 0.12 : 0 }; }
        put(txt, cx, g.w, q);
      });
      if (hit && (kind === "lingkar" || kind === "garis")) this.mark(kind, wx, wy, w.w, s, mk, o.markCol || this.th.pop);
      c.restore(); n++; li0 += [...w.t].length;
    }));
    c.textAlign = "left";
    if (anim === "ketik") { if (!cur) cur = [x, y]; if (t < at + nL * ls + 0.1 || (t * 2) % 1 < 0.55) { c.fillStyle = o.markCol || this.th.pop; c.fillRect(cur[0] + s * 0.07, cur[1] + s * 0.14, s * 0.075, s * 0.88); } }
  }
  icon(name, cx, cy, size, col, p, lw = 2) {
    const c = this.x, ic = ICONS[name]; if (!ic || p <= 0) return;
    if (!this.paths.has(name)) this.paths.set(name, ic.map(([tag, a]) => {
      const P = new Path2D(tag === "path" ? a.d : undefined), v = (k) => Number(a[k] || 0); let len = 34;
      if (tag === "circle") { P.arc(v("cx"), v("cy"), v("r"), -Math.PI / 2, Math.PI * 1.5); len = 6.3 * v("r"); }
      if (tag === "ellipse") P.ellipse(v("cx"), v("cy"), v("rx"), v("ry"), 0, 0, Math.PI * 2);
      if (tag === "line") { P.moveTo(v("x1"), v("y1")); P.lineTo(v("x2"), v("y2")); len = Math.hypot(v("x2") - v("x1"), v("y2") - v("y1")); }
      if (tag === "rect") { P.roundRect(v("x"), v("y"), v("width"), v("height"), v("rx") || v("ry")); len = 2 * (v("width") + v("height")); }
      if (tag === "path") len = Math.min(80, 8 + a.d.length * 0.7);
      return { P, len };
    }));
    c.save(); c.translate(cx - size / 2, cy - size / 2); c.scale(size / 24, size / 24); c.lineCap = c.lineJoin = "round"; c.lineWidth = lw; c.strokeStyle = col;
    const list = this.paths.get(name);
    list.forEach(({ P, len }, i) => { const q = outCubic(seg(p, (i / list.length) * 0.45, 0.55)); if (q <= 0) return; if (q < 1) c.setLineDash([len * q, len * 1.5]); else c.setLineDash([]); c.stroke(P); });
    c.restore();
  }
  badge(name, cx, cy, r, t, bg, fg, at = 0) {
    const c = this.x, s = spring(t - at, 1.9, 0.5); if (s <= 0) return;
    const drive = /^(bus|train-front|tram-front|car|plane|ship)$/.test(name), wob = Math.sin((t - at) * 2.2) * 0.035;
    c.save(); c.translate(cx, cy); c.scale(s, s);
    c.fillStyle = bg; c.save(); c.rotate(wob); c.beginPath(); c.roundRect(-r, -r, 2 * r, 2 * r, r * 0.5); c.fill(); c.restore();
    c.beginPath(); c.roundRect(-r, -r, 2 * r, 2 * r, r * 0.5); c.clip();
    if (drive) {
      const e = outExpo(seg(t, at + 0.1, 0.9)), bob = Math.sin((t - at) * 13) * r * 0.012;
      c.strokeStyle = fg; c.lineCap = "round"; c.lineWidth = r * 0.045; c.globalAlpha = 0.55;
      for (let i = 0; i < 4; i++) { const sp = ((t * (1.3 + i * 0.25) + i * 0.37) % 1.4) / 1.4, lx = mix(r * 1.3, -r * 1.7, sp); c.beginPath(); c.moveTo(lx, r * [-0.62, -0.38, 0.7, 0.8][i]); c.lineTo(lx + r * [0.3, 0.18, 0.42, 0.24][i], r * [-0.62, -0.38, 0.7, 0.8][i]); c.stroke(); }
      c.globalAlpha = 1; this.icon(name, mix(-r * 2.4, 0, e), bob, r * 1.2, fg, 1);
    } else this.icon(name, 0, 0, r * 1.15, fg, seg(t, at + 0.12, 0.85));
    c.restore();
  }
  clock(cx, cy, r, t, hh, mm, fg, hand, face) {
    const c = this.x, s = spring(t, 1.9, 0.55), p = inOut(seg(t, 0.15, 1.25)); if (s <= 0) return;
    c.save(); c.translate(cx, cy); c.scale(s, s); c.fillStyle = face; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); c.strokeStyle = fg; c.lineCap = "round"; c.lineWidth = r * 0.07; c.stroke();
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; c.lineWidth = r * (i % 3 ? 0.03 : 0.06); c.beginPath(); c.moveTo(Math.sin(a) * r * 0.82, -Math.cos(a) * r * 0.82); c.lineTo(Math.sin(a) * r * (i % 3 ? 0.76 : 0.7), -Math.cos(a) * r * (i % 3 ? 0.76 : 0.7)); c.stroke(); }
    const target = (hh % 12) + mm / 60, h = mix(target - 5, target, p), H = (h * Math.PI) / 6, M = h * Math.PI * 2;
    c.lineWidth = r * 0.085; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(H) * r * 0.46, -Math.cos(H) * r * 0.46); c.stroke();
    c.lineWidth = r * 0.055; c.strokeStyle = hand; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.sin(M) * r * 0.68, -Math.cos(M) * r * 0.68); c.stroke(); c.fillStyle = hand; c.beginPath(); c.arc(0, 0, r * 0.075, 0, 7); c.fill(); c.restore();
  }
  /** Angka berputar seperti papan stasiun. */
  roll(value, x, y, size, t, col) {
    const c = this.x; this.font(size, 800); c.textBaseline = "alphabetic"; const dw = c.measureText("0").width; let cx = x, i = 0;
    for (const ch of value) {
      const digit = /\d/.test(ch), w = digit ? dw : c.measureText(ch).width, a = 0.12 + i * 0.07;
      c.save(); c.beginPath(); c.rect(cx - size * 0.05, y - size * 0.02, w + size * 0.1, size * 1.06); c.clip(); c.fillStyle = col;
      if (digit) { const n = +ch, pos = (n + 10) * outExpo(seg(t, a, 1.15)), k = Math.floor(pos), fr = pos - k; for (const [d, off] of [[k % 10, -fr], [(k + 1) % 10, 1 - fr]]) { const g = String(d); c.fillText(g, cx + (w - c.measureText(g).width) / 2, y + size * 0.88 + off * size * 1.1); } }
      else c.fillText(ch, cx, y + size * 0.88 + (1 - outExpo(seg(t, a, 0.6))) * size * 1.1);
      c.restore(); cx += w + (digit ? 0 : 0); i++;
    }
    return cx - x;
  }
  backdrop(i, t, d, pal, kind) {
    const c = this.x, { W, H, u, T } = this, E = this.e, k = Math.max(W, H), p = outExpo(seg(t, 0, 1.4)), dr = t / d, pu = this.pulse * E; c.fillStyle = pal.bg; c.fillRect(0, 0, W, H); c.save();
    c.fillStyle = c.strokeStyle = pal.shape;
    if (kind === "cairan") { [[0.2, 0.15, 0.62, 0], [0.9, 0.35, 0.55, 2], [0.15, 0.85, 0.6, 4], [0.85, 0.95, 0.5, 5.2]].forEach(([x, y, r, f], n) => { const cx = W * (x + 0.16 * Math.sin(T * 0.55 * (0.6 + E * 0.4) + f)), cy = H * (y + 0.09 * Math.cos(T * 0.47 + f * 1.7)), R = k * r * (0.8 + 0.05 * pu), g = c.createRadialGradient(cx, cy, 0, cx, cy, R), co = pal.blob[n % 3]; g.addColorStop(0, co + "B8"); g.addColorStop(0.55, co + "42"); g.addColorStop(1, co + "00"); c.fillStyle = g; c.fillRect(0, 0, W, H); }); }
    else if (kind === "konfeti") { for (let n = 0; n < 46; n++) { const sp = 0.05 + rnd(n) * 0.09, y = ((rnd(n + 50) + T * sp * (0.7 + E * 0.4)) % 1.15) - 0.08, x = rnd(n + 99) + Math.sin(T * 1.3 + n) * 0.02, z = (11 + rnd(n + 7) * 20) * u * p; c.save(); c.translate(x * W, y * H); c.rotate(T * (1 + rnd(n) * 2) + n); c.scale(1, Math.cos(T * 3 + n)); c.fillStyle = pal.blob[n % 3] + "8C"; n % 3 ? c.fillRect(-z / 2, -z / 4, z, z / 2) : (c.beginPath(), c.arc(0, 0, z / 2.4, 0, 7), c.fill()); c.restore(); } }
    else if (kind === "garis") { c.lineWidth = 5 * u; for (let n = 0; n < 15; n++) { c.globalAlpha = 0.35 + 0.65 * (n / 15); c.beginPath(); for (let x = 0; x <= W * p + 1; x += W / 34) { const y = H * (0.56 + n * 0.027) + Math.sin(x / W * 5 + T * 0.9 + n * 0.22) * H * 0.045 * (1 + 0.35 * pu) + Math.sin(x / W * 11 - T * 1.3) * H * 0.012; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); } }
    else if (kind === "grid") { const hz = H * 0.56; c.lineWidth = 3 * u; for (let n = -12; n <= 12; n++) { c.beginPath(); c.moveTo(W / 2 + n * W * 0.045, hz); c.lineTo(W / 2 + n * W * 0.36, H); c.stroke(); } for (let n = 0; n < 13; n++) { const z = ((n + (T * 0.9 * (0.5 + E * 0.5)) % 1) / 13) ** 2.4; c.globalAlpha = 0.25 + z; c.beginPath(); c.moveTo(0, hz + (H - hz) * z); c.lineTo(W, hz + (H - hz) * z); c.stroke(); } c.globalAlpha = 1; const g = c.createLinearGradient(0, hz - H * 0.1, 0, hz + H * 0.12); g.addColorStop(0, pal.bg + "00"); g.addColorStop(0.45, pal.blob[0] + "59"); g.addColorStop(1, pal.bg + "00"); c.fillStyle = g; c.fillRect(0, hz - H * 0.1, W, H * 0.22); for (let n = 0; n < 26; n++) { c.fillStyle = pal.shape; const q = 0.5 + 0.5 * Math.sin(T * 2 + n * 2.4); c.beginPath(); c.arc(rnd(n) * W, rnd(n + 31) * hz, (3 + 5 * q) * u, 0, 7); c.fill(); } }
    else if (kind === "sinar") { c.translate(W * 0.5, H * 0.42); c.rotate(T * 0.12 * (0.5 + E * 0.5)); const R = k * (0.2 + 0.95 * p); for (let n = 0; n < 14; n++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R * (1 + 0.03 * pu), (n / 14) * Math.PI * 2, ((n + 0.5) / 14) * Math.PI * 2); c.fill(); } }
    else if (kind === "titik") { const g = 78 * u; for (let y = 0; y * g < H + g; y++) for (let x = 0; x * g < W + g; x++) { const px = (x + (y % 2) / 2) * g, py = y * g, w = Math.sin(px / W * 4 + py / H * 6 - T * 2.2), r = (4 + 15 * cl((w + 0.55) / 1.5) * (1 + 0.45 * pu)) * u * p; c.beginPath(); c.arc(px, py, r, 0, 7); c.fill(); } }
    else if (kind === "kertas") { c.lineWidth = 2.5 * u; c.globalAlpha = 0.7; for (let y = H * 0.06; y < H; y += 74 * u) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.globalAlpha = 1; c.lineCap = "round"; c.strokeStyle = pal.blob[0] + "80"; c.lineWidth = 11 * u; const q = inOut(seg(t, 0.2, 1.2)), wob = Math.floor(T * 6) % 3; c.beginPath(); for (let n = 0; n <= 60 * q; n++) { const a = n * 0.42, x = W * (0.74 + n * 0.0038) + Math.cos(a) * 58 * u + wob, y = H * 0.055 + Math.sin(a) * 44 * u + wob * 1.5 + n * 0.8 * u; n ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.beginPath(); for (let n = 0; n <= 50 * q; n++) { const x = W * 0.06 + n * W * 0.0165, y = H * 0.955 + Math.sin(n * 0.75 + wob * 0.2) * 20 * u; n ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
    else {
      if (i % 4 === 0) { c.beginPath(); c.arc(W * 1.02, H * 0.08, k * (0.2 + 0.08 * p + 0.02 * dr), 0, 7); c.fill(); c.lineWidth = 26 * u; c.beginPath(); c.arc(W * 0.04, H * 0.97, k * (0.1 + 0.06 * p + 0.02 * dr), 0, 7); c.stroke(); }
      if (i % 4 === 1) { const g = 62 * u; for (let y = 0; y < 9; y++) for (let x = 0; x < 7; x++) { const q = outCubic(seg(t, 0.1 + (x + y) * 0.03, 0.5)); c.beginPath(); c.arc(W - (x + 0.8) * g - dr * 24 * u, H - (y + 0.8) * g, 8 * u * q, 0, 7); c.fill(); } c.beginPath(); c.arc(-k * 0.02, H * 0.02, k * 0.15 * p, 0, 7); c.fill(); }
      if (i % 4 === 2) { c.translate(W * 0.5, H * 0.5); c.rotate(-0.42); for (let j = 0; j < 3; j++) { const q = outExpo(seg(t, 0.05 + j * 0.09, 1)); c.fillRect(-k, k * (0.3 + j * 0.075) - dr * 18 * u, 2 * k * q, k * 0.038); } }
      if (i % 4 === 3) { c.lineWidth = 20 * u; for (let j = 0; j < 4; j++) { const q = outExpo(seg(t, j * 0.08, 1.1)); c.beginPath(); c.arc(W, H, k * (0.12 + j * 0.055) + dr * 14 * u, Math.PI, Math.PI + (Math.PI / 2) * q); c.stroke(); } }
    }
    c.restore();
  }
}
const keyword = (ws) => { let b = 0, bs = -1; ws.forEach((w, i) => { const n = w.replace(/[^\p{L}\p{N}]/gu, ""), s = n.length + (/\d/.test(n) ? 6 : 0) + (/gratis|penting|rahasia|baru|terbaik|jangan/i.test(n) ? 7 : 0) + (/^[A-Z]{2,}$/.test(n) ? 3 : 0) - (n.length > 13 ? 6 : 0); if (s > bs) { bs = s; b = i; } }); return ws.length > 2 ? b : -1; };

function palette(th, i, layout) { const p = pal0(th, i, layout); p.blob = p.bg === th.deep ? [th.accent, th.pop, "#FF5C8A"] : p.bg === th.paper ? [th.accent, th.pop, "#FF7A59"] : [th.pop, th.deep, "#FF5C8A"]; return p; }
function pal0(th, i, layout) {
  const k = i === 0 ? 2 : layout === "ajakan" ? 2 : [1, 0][i % 2];
  if (k === 0) return { bg: th.deep, ink: "#FFFFFF", shape: "#FFFFFF14", card: th.accent, cardInk: "#FFFFFF", mark: th.pop, markInk: th.deep, sub: "#FFFFFFCC" };
  if (k === 1) return { bg: th.paper, ink: th.deep, shape: th.accent + "1F", card: th.accent, cardInk: "#FFFFFF", mark: th.pop, markInk: th.deep, sub: th.deep + "CC" };
  return { bg: th.accent, ink: "#FFFFFF", shape: "#FFFFFF1F", card: th.pop, cardInk: th.deep, mark: th.pop, markInk: th.deep, sub: "#FFFFFFE0" };
}
/** Menggambar satu adegan pada waktu t (detik sejak adegan mulai). */
export function draw(S, s, i, t) {
  const { box: b, u, x: c } = S, P = palette(S.th, i, s.layout), wide = S.W > S.H; S.backdrop(i, t, s.dur, P, s.latar);
  // Kamera: mendekat pelan, bergoyang halus, dan bergetar saat ada hantaman.
  const E = S.e; let shake = 0; if (s.anim === "hantam") s.text.split(/\s+/).slice(0, 7).forEach((_, n) => { const h = t - (0.2 + n * 0.13); if (h > 0) shake += Math.exp(-h / 0.07) * Math.sin(h * 90 + n); });
  c.save(); const z = 1 + 0.03 * E * cl(t / s.dur) + 0.012 * (E > 0.9 ? E * S.pulse : 0); c.translate(S.W / 2 + Math.sin(S.T * 0.8 + i) * 7 * u * E + shake * 13 * u * E, S.H / 2 + Math.cos(S.T * 0.65 + i) * 8 * u * E + shake * 9 * u * E); c.rotate(Math.sin(S.T * 0.55 + i * 2) * 0.006 * E); c.scale(z, z); c.translate(-S.W / 2, -S.H / 2);
  const o = { markCol: P.mark, markInk: P.markInk, warna: P.bg === S.th.paper ? S.th.accent : P.mark, anim: s.anim, sorot: s.sorot };
  if (s.layout === "lirik") {
    // Teks besar yang mengikuti ucapan: tiap potongan kalimat mengisi layar tepat saat diucapkan.
    const tt = t - TR / 2, gs = [...new Set(s.cap.map((w) => w.g))]; let g = gs[0]; for (const k of gs) if (s.cap.find((w) => w.g === k).s - 0.07 <= tt) g = k;
    const ws = s.cap.filter((w) => w.g === g), f = S.fit(ws.map((w) => w.t.replace(/[.,;:]+$/, "")).join(" "), b.w, b.h * 0.8, 225 * u), n = gs.indexOf(g), dir = n % 2 ? 1 : -1, life = tt - ws[0].s;
    c.translate(S.W / 2, S.H / 2); c.rotate(dir * 0.022 * E); const gr = 1 + 0.035 * cl(life / 1.6); c.scale(gr, gr); c.translate(-S.W / 2, -S.H / 2);
    S.words(f, b.x, b.y + (b.h - f.h) / 2, tt, P.ink, { ...o, times: ws.map((w) => w.s - 0.06) });
  } else if (s.layout === "teks") { if (s.icon) { const q = seg(t, 0.25, 1.5), z3 = Math.min(S.W, S.H) * 0.82; c.save(); c.globalAlpha = 0.2; c.translate(S.W * 0.8, S.H * (wide ? 0.62 : 0.8)); c.rotate(-0.22 + 0.05 * Math.sin(t * 0.9)); c.scale(1 + 0.03 * E * S.pulse, 1 + 0.03 * E * S.pulse); S.icon(s.icon, 0, 0, z3, P.ink, q, 1.3); c.restore(); } const f = S.fit(s.text, b.w, b.h * 0.86, 168 * u); S.words(f, b.x, b.y + (b.h - f.h) / 2, t, P.ink, o); }
  else if (s.layout === "ikon" || s.layout === "ajakan") {
    const r = (wide ? 150 : 165) * u, gap = 70 * u, cta = s.layout === "ajakan", f = S.fit(s.text, wide ? b.w - 2 * r - gap : b.w, wide ? b.h : b.h - 2 * r - gap, 138 * u);
    const tot = wide ? Math.max(f.h, 2 * r) : 2 * r + gap + f.h, y = b.y + (b.h - tot) / 2, name = s.icon || (cta ? "bookmark" : "sparkles"), tap = cta ? 1 - 0.12 * Math.sin(Math.PI * seg(t, 1.05, 0.3)) : 1;
    const cx = b.x + r, cy = wide ? b.y + b.h / 2 : y + r;
    if (cta) { const q = seg(t, 1.15, 0.7); if (q > 0 && q < 1) { c.strokeStyle = P.mark; c.lineCap = "round"; c.lineWidth = 12 * u * (1 - q); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5, r1 = r * (1.25 + 0.5 * outCubic(q)), r2 = r1 + r * 0.28 * (1 - q); c.beginPath(); c.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); c.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); c.stroke(); } } }
    c.save(); c.translate(cx, cy - 12 * u * E * S.pulse); c.scale(tap, tap); c.translate(-cx, -cy); S.badge(name, cx, cy, r, t, P.card, P.cardInk); c.restore();
    S.words(f, wide ? b.x + 2 * r + gap : b.x, wide ? b.y + (b.h - f.h) / 2 : y + 2 * r + gap, t, P.ink, { ...o, at: 0.18 });
  } else if (s.layout === "angka") {
    const tm = s.value.match(TIME), r = 175 * u; let label = s.label || s.text.replace(s.value, "").replace(/\b(jam|pukul|sampai|hingga)\s*$/i, "").replace(/\s+/g, " ").trim() || s.text;
    if (tm && /\b(sampai|hingga)\b/i.test(s.text) && !/sampai|hingga/i.test(label)) label += " sampai";
    let vs = 330 * u; S.font(vs); const lim = wide ? b.w * 0.5 : b.w; while (c.measureText(s.value).width > lim) { vs *= 0.94; S.font(vs); }
    const f = S.fit(label, wide ? b.w * 0.44 : b.w, b.h * 0.34, 104 * u), head = tm ? 2 * r + 60 * u : s.icon ? 250 * u : 0, tot = wide ? Math.max(vs * 1.1, f.h) : head + f.h + 26 * u + vs * 1.05;
    let y = b.y + (b.h - tot) / 2;
    if (!wide) { if (tm) S.clock(b.x + r, y + r, r, t, +tm[1], +tm[2], P.ink, P.card, P.bg); else if (s.icon) S.badge(s.icon, b.x + 100 * u, y + 100 * u, 100 * u, t, P.card, P.cardInk); y += head; S.words(f, b.x, y, t, P.ink, { ...o, at: 0.1, mark: false, anim: o.anim === "hantam" ? "geser" : o.anim }); y += f.h + 26 * u; S.roll(s.value, b.x, y, vs, t, P.bg === S.th.paper ? S.th.accent : P.mark); }
    else { S.words(f, b.x, b.y + (b.h - f.h) / 2, t, P.ink, { ...o, mark: false }); S.roll(s.value, b.x + b.w * 0.5, b.y + (b.h - vs) / 2, vs, t, P.bg === S.th.paper ? S.th.accent : P.mark); }
    const vw = c.measureText(s.value).width; if (!wide) { const q = inOut(seg(t, 1.0, 0.5)); c.fillStyle = P.mark === P.ink ? P.card : P.bg === S.th.paper ? P.mark : P.card; c.beginPath(); c.roundRect(b.x, y + vs * 1.08, Math.min(b.w, vw || b.w * 0.6) * q, 16 * u, 8 * u); c.fill(); }
  } else if (s.layout === "kartu") {
    const n = s.items.length, g = 26 * u, cw = Math.min((b.w - g * (n - 1)) / n, 360 * u), ch = cw * 1.22, f = S.fit(s.rest, b.w, b.h * 0.42, 122 * u), tot = ch + 56 * u + f.h, y = b.y + (b.h - tot) / 2;
    s.items.forEach((it, k) => {
      const q = spring(t - 0.08 - k * 0.14, 1.8, 0.5), a = outExpo(seg(t, 0.08 + k * 0.14, 0.5)); if (a <= 0) return;
      c.save(); c.translate(b.x + k * (cw + g) + cw / 2, y + ch / 2 + (1 - q) * 260 * u); c.rotate((1 - q) * 0.35 + Math.sin(t * 1.6 + k) * 0.012); c.scale(0.6 + 0.4 * q, 0.6 + 0.4 * q);
      c.fillStyle = "#00000026"; c.beginPath(); c.roundRect(-cw / 2 + 10 * u, -ch / 2 + 14 * u, cw, ch, 34 * u); c.fill(); c.fillStyle = P.bg === S.th.paper ? "#FFFFFF" : S.th.paper; c.beginPath(); c.roundRect(-cw / 2, -ch / 2, cw, ch, 34 * u); c.fill();
      c.save(); c.beginPath(); c.roundRect(-cw / 2, -ch / 2, cw, ch, 34 * u); c.clip(); c.fillStyle = S.th.accent; c.fillRect(-cw / 2, -ch / 2, cw, ch * 0.24); c.restore();
      if (it.head) { S.font(cw * 0.15, 700); c.fillStyle = "#FFFFFF"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(it.head, 0, -ch * 0.375); }
      else for (const sx of [-0.22, 0.22]) { c.fillStyle = "#FFFFFFD9"; c.beginPath(); c.arc(cw * sx, -ch * 0.38, cw * 0.045, 0, 7); c.fill(); }
      let z2 = cw * 0.62; S.font(z2); while (c.measureText(it.text).width > cw * 0.82) { z2 *= 0.93; S.font(z2); } c.fillStyle = S.th.deep; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(it.text, 0, ch * 0.13); c.restore();
    });
    S.words(f, b.x, y + ch + 56 * u, t, P.ink, { ...o, at: 0.3 });
  } else if (s.layout === "chat") {
    const n = s.items.length, f = S.fit(s.text, b.w, b.h * 0.3, 92 * u), y0 = b.y + f.h + 70 * u, gap = 26 * u, hs = s.items.map((it) => S.fit(it.text, b.w * 0.66, 260 * u, 60 * u, 34 * u, 700).h + 57 * u + gap).reduce((p, q) => p + q, 0), top = Math.max(0, (b.h - f.h - 70 * u - hs) / 2); S.words(f, b.x, b.y + top, t, P.ink, o); let y = y0 + top;
    s.items.forEach((it, k) => { const at = 0.45 + k * Math.min(0.85, (s.dur - 1.6) / n), me = k % 2, ff = S.fit(it.text, b.w * 0.66, 260 * u, 60 * u, 34 * u, 700), pad = 38 * u, bw = Math.max(...ff.lines.map((l) => l.at(-1).x + l.at(-1).w)) + 2 * pad, bh = ff.h + 2 * pad * 0.75, q = spring(t - at, 2.2, 0.55); if (t < at) return; const typing = t < at + 0.38 && !me, w = typing ? 170 * u : bw, x = me ? b.x + b.w - w : b.x;
      c.save(); c.translate(me ? x + w : x, y + bh); c.scale(q, q); c.translate(me ? -w : 0, -bh); c.fillStyle = me ? P.card : P.bg === S.th.paper ? "#FFFFFF" : S.th.paper; c.beginPath(); c.roundRect(0, 0, w, bh, me ? [40 * u, 40 * u, 8 * u, 40 * u] : [40 * u, 40 * u, 40 * u, 8 * u]); c.fill(); c.fillStyle = me ? P.cardInk : S.th.deep;
      if (typing) for (let d = 0; d < 3; d++) { c.beginPath(); c.arc(w / 2 + (d - 1) * 34 * u, bh / 2 - Math.max(0, Math.sin(t * 13 - d)) * 12 * u, 10 * u, 0, 7); c.fill(); } else { S.font(ff.s, 700); c.textBaseline = "alphabetic"; c.textAlign = "left"; ff.lines.forEach((l, li) => c.fillText(l.map((w2) => w2.t).join(" "), pad, pad * 0.75 + ff.s * 0.93 + li * ff.s * 1.12)); } c.restore(); y += bh + gap; });
  } else if (s.layout === "banding") {
    const f = S.fit(s.text, b.w, b.h * 0.3, 100 * u), y0 = b.y + f.h + 60 * u, h = b.y + b.h - y0, g = 30 * u, side = wide || h < 620 * u, cw = side ? (b.w - g) / 2 : b.w, ch = side ? h : (h - g) / 2; S.words(f, b.x, b.y, t, P.ink, o);
    s.items.slice(0, 2).forEach((it, k) => { const q = outExpo(seg(t, 0.35 + k * 0.28, 0.7)), x = b.x + (side ? k * (cw + g) : 0), y = y0 + (side ? 0 : k * (ch + g)); if (q <= 0) return; c.save(); c.translate((k ? 1 : -1) * (1 - q) * S.W, 0); c.fillStyle = k ? P.card : P.bg === S.th.paper ? "#FFFFFF" : "#FFFFFF26"; c.beginPath(); c.roundRect(x, y, cw, ch, 44 * u); c.fill(); const ink = k ? P.cardInk : P.ink, r = Math.min(74 * u, ch * 0.22), ic = ICONS[it.icon] ? it.icon : iconFor(it.text) || (k ? "sparkles" : "arrow-right"), ff = S.fit(it.text, cw - (side ? 70 : 250) * u, ch * (side ? 0.5 : 0.8), 78 * u, 34 * u, 700);
      if (side) { S.icon(ic, x + 35 * u + r, y + 40 * u + r, 2 * r, ink, seg(t, 0.6 + k * 0.28, 0.7), 2.2); } else S.icon(ic, x + 45 * u + r, y + ch / 2, 2 * r, ink, seg(t, 0.6 + k * 0.28, 0.7), 2.2); S.font(ff.s, 700); c.fillStyle = ink; c.textBaseline = "alphabetic"; const tx = side ? x + 35 * u : x + 2 * r + 85 * u, ty = side ? y + ch - ff.h - 40 * u : y + (ch - ff.h) / 2; ff.lines.forEach((l, li) => c.fillText(l.map((w) => w.t).join(" "), tx, ty + ff.s * 0.93 + li * ff.s * 1.12)); c.restore(); });
    const v = spring(t - 0.95, 2, 0.45); if (v > 0) { c.save(); c.translate(side ? b.x + b.w / 2 : b.x + b.w * 0.86, y0 + (side ? ch / 2 : ch + g / 2)); c.rotate(-0.12 + 0.04 * Math.sin(S.T * 3)); c.scale(v * (1 + 0.05 * E * S.pulse), v * (1 + 0.05 * E * S.pulse)); c.fillStyle = S.th.pop; c.beginPath(); c.arc(0, 0, 66 * u, 0, 7); c.fill(); S.font(54 * u); c.fillStyle = S.th.deep; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("VS", 0, 4 * u); c.restore(); }
  } else if (s.layout === "grafik") {
    const it = s.items.map((x) => { const m = x.text.match(/^(.*?)[\s:]*([\d.,]+)\s*(%|rb|jt|juta|ribu|x)?\s*$/i); return m ? { l: m[1].trim(), v: parseFloat(m[2].replace(/\.(?=\d{3})/g, "").replace(",", ".")), t: m[2] + (m[3] ? (m[3].length > 2 ? " " : "") + m[3] : "") } : { l: x.text, v: 0, t: "" }; }), mx = Math.max(...it.map((x) => x.v), 1), f = S.fit(s.text, b.w, b.h * 0.32, 100 * u), y0 = b.y + f.h + 60 * u, rh = Math.min(210 * u, (b.y + b.h - y0) / it.length); S.words(f, b.x, b.y, t, P.ink, o);
    it.forEach((x, k) => { const q = outExpo(seg(t, 0.4 + k * 0.2, 1.1)), y = y0 + k * rh, h = rh * 0.42, w = b.w * 0.78 * (x.v / mx) * q; S.font(46 * u, 700); c.globalAlpha = cl(q * 2); c.textBaseline = "alphabetic"; c.textAlign = "left"; c.fillStyle = P.ink; c.fillText(x.l, b.x, y + rh * 0.3); c.fillStyle = P.shape; c.beginPath(); c.roundRect(b.x, y + rh * 0.4, b.w, h, h / 2); c.fill(); c.fillStyle = x.v === mx ? P.mark : P.card; c.beginPath(); c.roundRect(b.x, y + rh * 0.4, Math.max(h, w), h, h / 2); c.fill(); S.font(50 * u); c.fillStyle = P.ink; const tw = c.measureText(x.t).width; c.fillText(x.t, Math.min(b.x + b.w - tw, b.x + Math.max(h, w) + 18 * u), y + rh * 0.4 + h * 0.76); c.globalAlpha = 1; });
  } else {
    const n = s.items.length, route = s.layout === "rute", f = S.fit(s.text, b.w, b.h * 0.34, 104 * u), rh = Math.min(176 * u, (b.h - f.h - 60 * u) / n), tot = f.h + 60 * u + rh * n, y = b.y + (b.h - tot) / 2, y0 = y + f.h + 60 * u, R = rh * 0.3;
    S.words(f, b.x, y, t, P.ink, o);
    const lx = b.x + R + 4 * u;
    if (route) { const q = inOut(seg(t, 0.35, 0.5 + n * (s.step || 0.32))); c.strokeStyle = P.bg === S.th.paper ? S.th.accent : P.mark; c.lineWidth = 14 * u; c.lineCap = "round"; c.beginPath(); c.moveTo(lx, y0 + rh / 2); c.lineTo(lx, y0 + rh / 2 + rh * (n - 1) * q); c.stroke(); }
    s.items.forEach((it, k) => {
      const at = 0.35 + k * (s.step || (route ? 0.34 : 0.22)), q = outExpo(seg(t, at, 0.6)); if (q <= 0) return; const cy = y0 + rh * k + rh / 2;
      c.save(); c.globalAlpha = cl(q * 1.6); c.translate((1 - q) * 160 * u, 0);
      if (!route) { c.fillStyle = P.bg === S.th.paper ? "#FFFFFF" : "#FFFFFF1C"; c.beginPath(); c.roundRect(b.x, cy - rh * 0.43, b.w, rh * 0.86, 30 * u); c.fill(); }
      const ix = route ? lx : b.x + rh * 0.46, name = ICONS[it.icon] ? it.icon : iconFor(it.text) || "check"; c.fillStyle = P.card; const sp = spring(t - at - 0.06, 2.2, 0.5); c.save(); c.translate(ix, cy); c.scale(sp, sp); c.beginPath(); route ? c.arc(0, 0, R, 0, 7) : c.roundRect(-R, -R, 2 * R, 2 * R, R * 0.5); c.fill(); c.restore(); S.icon(name, ix, cy, R * 1.15, P.cardInk, seg(t, at + 0.12, 0.6), 2.3);
      const tx = ix + R + 30 * u, tw = b.x + b.w - tx - 24 * u, ff = S.fit(it.text, tw, rh * 0.84, 62 * u, 30 * u, 700); S.font(ff.s, 700); c.fillStyle = P.ink; c.textBaseline = "alphabetic"; ff.lines.forEach((l, li) => c.fillText(l.map((w) => w.t).join(" "), tx, cy - ff.h / 2 + ff.s * 0.93 + li * ff.s * 1.12)); c.restore();
    });
  }
  c.restore();
}
function caption(S, s, t) {
  if (!s.cap || !s.showCap || s.layout === "lirik") return; const at = s.cap.findLastIndex((w) => w.s - 0.06 <= t); if (at < 0 || t > s.cap.at(-1).e + 0.4) return;
  const g = s.cap[at].g, ws = s.cap.filter((w) => w.g === g), c = S.x, u = S.u; let z = 50 * u; S.font(z, 700); const wid = () => ws.reduce((a, w) => a + c.measureText(w.t).width, 0) + (ws.length - 1) * z * 0.27; while (wid() > S.W * 0.76) { z *= 0.94; S.font(z, 700); }
  const W = wid(), p = outExpo(seg(t, ws[0].s - 0.06, 0.25)), y = S.capY; let x = (S.W - W) / 2;
  c.save(); c.globalAlpha = p; c.translate(0, (1 - p) * 18 * u); c.fillStyle = "#0B0D14E6"; c.beginPath(); c.roundRect(x - 34 * u, y - z * 0.92, W + 68 * u, z * 1.84, 26 * u); c.fill(); c.textBaseline = "middle"; c.textAlign = "left";
  for (const w of ws) { c.fillStyle = t >= w.s - 0.04 && t < w.e ? S.th.pop : "#FFFFFF"; c.fillText(w.t, x, y + z * 0.03); x += c.measureText(w.t).width + z * 0.27; } c.restore();
}
export const TR = 0.46;
export function frameAt(S, scenes, T) { S.T = T;
  let i = scenes.findIndex((s) => T < s.start + s.dur); if (i < 0) i = scenes.length - 1; const s = scenes[i], c = S.x, local = T - s.start, end = s.start + s.dur;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; const next = scenes[i + 1], prev = scenes[i - 1];
  // Transisi berpusat di batas adegan; adegan baru mulai bergerak di awal transisi.
  let a = null, b2 = null, q = 0, k = 0;
  if (next && T > end - TR / 2) { a = i; b2 = i + 1; q = (T - end + TR / 2) / TR; k = i; } else if (prev && local < TR / 2) { a = i - 1; b2 = i; q = (local + TR / 2) / TR; k = i - 1; }
  const D = (n) => draw(S, scenes[n], n, T - scenes[n].start + (n ? TR / 2 : 0));
  if (a === null) D(i);
  else {
    const e = inOut(q), { W, H, u } = S, kind = scenes[k + 1].masuk, half = q < 0.5, cols = [S.th.pop, S.th.accent, S.th.deep], at = (f, n) => { c.save(); f(); D(n); c.restore(); }, mid = (sc, r = 0) => { c.translate(W / 2, H / 2); c.rotate(r); c.scale(sc, sc); c.translate(-W / 2, -H / 2); };
    if (kind === "geser") { const v = k % 2; at(() => (v ? c.translate(-W * e, 0) : c.translate(0, -H * e)), a); at(() => { v ? c.translate(W * (1 - e), 0) : c.translate(0, H * (1 - e)); c.beginPath(); c.rect(0, 0, W, H); c.clip(); }, b2); }
    else if (kind === "panel") { D(half ? a : b2); for (let j = 0; j < 5; j++) { const v = inOut(cl(q * 1.4 - j * 0.09)), x = mix(-1.15, 1.15, v); c.fillStyle = cols[j % 3]; c.fillRect(W * x, (H / 5) * j - 1, W * 1.15, H / 5 + 2); } }
    else if (kind === "zoom") { if (half) at(() => mid(1 + 3.2 * (q * 2) ** 3), a); else at(() => mid(mix(0.55, 1, outExpo(q * 2 - 1)) ), b2); if (!half && q < 0.9) { const m = mix(0.55, 1, outExpo(q * 2 - 1)); c.strokeStyle = S.th.pop; c.lineWidth = 40 * u * (1 - m); c.strokeRect((W * (1 - m)) / 2, (H * (1 - m)) / 2, W * m, H * m); } const fl = 1 - Math.abs(q - 0.5) * 7; if (fl > 0) { c.globalAlpha = fl * 0.55; c.fillStyle = S.th.pop; c.fillRect(0, 0, W, H); c.globalAlpha = 1; } }
    else if (kind === "putar") { c.fillStyle = S.th.deep; c.fillRect(0, 0, W, H); if (half) { const v = (q * 2) ** 2.6; at(() => mid(1 + v * 0.9, v * 1.15), a); } else { const v = 1 - outExpo(q * 2 - 1); at(() => mid(1 + v * 0.9, -v * 1.15), b2); } }
    else if (kind === "cairan") { D(a); for (let j = 0; j < 3; j++) { const v = inOut(cl(q * 1.3 - j * 0.12)), y = mix(H * 1.18, -H * 0.18, v); c.save(); c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= 24; x++) c.lineTo((W * x) / 24, y + Math.sin(x * 0.55 + q * 7 + j * 1.4) * H * 0.045); c.lineTo(W, H); c.closePath(); if (j === 2) { c.clip(); D(b2); } else { c.fillStyle = cols[j]; c.fill(); } c.restore(); } }
    else if (kind === "kilat") { at(() => mid(half ? 1 + 0.18 * (q * 2) ** 2 : mix(1.22, 1, outExpo(q * 2 - 1))), half ? a : b2); const fl = half ? cl((q - 0.32) / 0.18) : 1 - outCubic((q - 0.5) * 2); c.globalAlpha = fl; c.fillStyle = "#FFFFFF"; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
    else if (kind === "glitch") { D(half ? a : b2); const g = 1 - Math.abs(q - 0.5) * 2, st = Math.floor(q * 9); for (let j = 0; j < 14; j++) { const y = rnd(j + st * 31) * H, h = (0.015 + rnd(j * 7 + st) * 0.07) * H, dx = (rnd(j * 3 + st * 5) - 0.5) * W * 0.6 * g; c.drawImage(S.c, 0, y, W, h, dx, y, W, h); if (j % 4 === 0) { c.globalAlpha = 0.75 * g; c.fillStyle = ["#FF2E63", "#21E6FF", S.th.pop][j % 3]; c.fillRect(dx, y, W * rnd(j + st), h * 0.35); c.globalAlpha = 1; } } }
    else if (kind === "tirai") { D(a); c.save(); c.beginPath(); for (let j = 0; j < 9; j++) { const v = inOut(cl(q * 1.5 - j * 0.055)); c.rect((W / 9) * j, 0, (W / 9) * v + 1, H); } c.clip(); D(b2); c.restore(); }
    else { D(a); c.save(); const R = Math.hypot(W, H) * e, X = S.box.x + 165 * u, Y = H * 0.42; c.lineWidth = 60 * u; c.strokeStyle = S.th.pop; c.beginPath(); c.arc(X, Y, R + 30 * u, 0, 7); if (R > 2) c.stroke(); c.beginPath(); c.arc(X, Y, R, 0, 7); c.clip(); D(b2); c.restore(); }
  }
  caption(S, s, local);
}

/* ---------- suara ---------- */
const SR = 44100;
function decode(ff, file, ch = 2) { const r = spawnSync(ff, ["-v", "error", "-i", file, "-f", "f32le", "-ar", String(SR), "-ac", String(ch), "-"], { maxBuffer: 1 << 30, windowsHide: true }); if (r.status) throw new Error("Gagal membaca audio " + path.basename(file)); return new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + (r.stdout.length & ~3))); }
/** Bagian sunyi (termasuk tarikan napas) dalam detik, beserta batas awal dan akhir ucapan. */
export function pauses(v) {
  const F = Math.round(SR * 0.01), n = Math.floor(v.length / F), rms = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = i * F; j < (i + 1) * F; j++) s += v[j] * v[j]; rms[i] = Math.sqrt(s / F); }
  const th = [...rms].sort((a, b) => a - b)[Math.floor(n * 0.95)] * 0.1, quiet = (i) => rms[i] < th; let first = 0, last = n - 1;
  while (first < n && quiet(first)) first++; while (last > first && quiet(last)) last--;
  const gaps = []; for (let i = first; i < last; i++) if (quiet(i)) { let j = i; while (j < last && quiet(j)) j++; if (j - i >= 13) gaps.push({ a: i / 100, b: j / 100, m: (i + j) / 200, l: (j - i) / 100 }); i = j; }
  return { gaps, from: first / 100, to: (last + 1) / 100 };
}
/** Memilih jeda yang paling cocok dengan panjang tiap bagian teks. */
function choose(gaps, a, z, weights) {
  const tot = weights.reduce((x, y) => x + y, 0), want = []; let acc = 0; for (const w of weights.slice(0, -1)) { acc += w; want.push(a + ((z - a) * acc) / tot); }
  const K = want.length; if (!K) return []; if (gaps.length < K) return null;
  const cost = (k, g) => Math.abs(gaps[g].m - want[k]) - Math.min(gaps[g].l, 0.9) * 1.6, D = want.map(() => new Float64Array(gaps.length).fill(1e9)), B = want.map(() => new Int32Array(gaps.length));
  for (let g = 0; g < gaps.length; g++) D[0][g] = cost(0, g);
  for (let k = 1; k < K; k++) { let bv = 1e9, bi = 0; for (let g = k; g < gaps.length; g++) { if (D[k - 1][g - 1] < bv) { bv = D[k - 1][g - 1]; bi = g - 1; } D[k][g] = bv + cost(k, g); B[k][g] = bi; } }
  let g = D[K - 1].indexOf(Math.min(...D[K - 1])); const out = []; for (let k = K - 1; k >= 0; k--) { out.unshift(gaps[g]); g = B[k][g]; } return out;
}
export function alignVoice(v, weights) {
  const { gaps, from, to } = pauses(v), tot = weights.reduce((x, y) => x + y, 0), hit = choose(gaps, from, to, weights); let acc = 0;
  return { from, to, gaps, cuts: hit ? hit.map((g) => g.m) : weights.slice(0, -1).map((w) => { acc += w; return from + ((to - from) * acc) / tot; }) };
}
/** Waktu tiap kata: jeda di tengah kalimat dicocokkan dengan tanda baca, sisanya dibagi menurut panjang kata. */
export function timeWords(text, gaps, a, z) {
  const words = text.split(/\s+/).filter(Boolean), W = (x) => x.replace(/[^\p{L}\p{N}]/gu, "").length + 1.5, parts = [[]]; words.forEach((w, i) => { parts.at(-1).push(w); if (/[.,!?;:]$/.test(w) && i < words.length - 1) parts.push([]); });
  const inside = gaps.filter((g) => g.a > a + 0.05 && g.b < z - 0.05); let hit = choose(inside, a, z, parts.map((p) => p.reduce((s, w) => s + W(w), 0))), groups = parts;
  if (!hit) {
    // Jeda lebih sedikit dari tanda baca: tiap jeda dipasangkan ke tanda baca terdekat, sisanya digabung.
    const len = parts.map((p) => p.reduce((s, w) => s + W(w), 0)), tot = len.reduce((x, y) => x + y, 0), ends = []; let acc = 0; for (const l of len.slice(0, -1)) { acc += l; ends.push(a + ((z - a) * acc) / tot); }
    hit = []; groups = []; let from = 0; for (const g of inside) { let bi = -1; for (let k = from; k < ends.length; k++) if (Math.abs(ends[k] - g.m) < 0.9 && (bi < 0 || Math.abs(ends[k] - g.m) < Math.abs(ends[bi] - g.m))) bi = k; if (bi < 0) continue; groups.push(parts.slice(from, bi + 1).flat()); hit.push(g); from = bi + 1; }
    groups.push(parts.slice(from).flat());
  }
  const out = []; let t = a; groups.forEach((p, i) => { const e = hit[i] ? hit[i].a : z, sum = p.reduce((s, w) => s + W(w), 0); for (const w of p) { const d = ((e - t) * W(w)) / sum; out.push({ t: w, s: t, e: t + d }); t += d; } if (hit[i]) t = hit[i].b; });
  return out;
}
export function sfxFor(s) {
  const e = []; const a = (t, n, g = 1) => e.push([t, n, g]), L = s.text.replace(/\s/g, "").length, W = s.text.split(/\s+/).length;
  if (s.layout === "lirik") { [...new Set(s.cap.map((w) => w.g))].forEach((g, k) => a(s.cap.find((w) => w.g === g).s + TR / 2 - 0.08, k % 2 ? "pop" : "whoosh2", k % 2 ? 0.5 : 0.3)); return e; }
  if (s.anim === "ketik") for (let k = 0; k < Math.min(L, 34); k += 2) a(0.02 + k * Math.min(0.042, 1.05 / L), "ketik" + (1 + ((k * 7) % 3)), 0.55);
  if (s.anim === "hantam") for (let k = 0; k < Math.min(W, 5); k++) a(0.14 + k * Math.min(0.13, 0.95 / W), "hantam", 0.55 - k * 0.06);
  if (s.anim === "glitch" || s.anim === "acak") a(0.03, "glitch", 0.5); if (s.anim === "fokus" || s.anim === "gelombang") a(0.1, "kilau", 0.45); if (s.anim === "geser") a(0.02, "whoosh2", 0.4); if (["pop", "karet", "jatuh"].includes(s.anim)) for (let k = 0; k < 3; k++) a(0.08 + k * 0.11, "pop", 0.45);
  if (s.layout === "ikon") a(0.05, "pop", 0.7); if (s.layout === "ajakan") { a(0.05, "pop", 0.7); a(1.12, "ding", 0.8); }
  if (s.layout === "angka") { for (let k = 0; k < 9; k++) a(0.16 + k * 0.075 + k * k * 0.006, "tik", 0.5 - k * 0.03); a(1.15, "ding", 0.55); }
  if (s.layout === "grafik") { a(0.4, "naik", 0.35); a(1.4, "ding", 0.5); } if (s.layout === "banding") { a(0.37, "whoosh1", 0.5); a(0.65, "whoosh2", 0.5); a(0.98, "hantam", 0.6); }
  if (s.layout === "chat") s.items.forEach((_, k) => a(0.45 + k * Math.min(0.85, (s.dur - 1.6) / s.items.length), "pop", 0.9)); if (s.layout === "kartu") s.items.forEach((_, k) => a(0.14 + k * 0.14, "pop", 0.85)); if (s.layout === "daftar" || s.layout === "rute") s.items.forEach((_, k) => a(0.4 + k * (s.step || (s.layout === "rute" ? 0.34 : 0.22)), "pop", 0.7)); return e;
}
const TSFX = { lingkaran: "whoosh1", geser: "whoosh2", panel: "whoosh3", zoom: "whoosh2", putar: "whoosh1", cairan: "whoosh3", kilat: "kilat", glitch: "glitch", tirai: "whoosh1" };
function mixAudio(spec, scenes, total, voice, vOff) {
  const N = Math.ceil(total * SR), out = new Float32Array(N * 2), env = new Float32Array(N), A = (n) => path.join(ROOT, "assets", "audio", n + ".ogg");
  if (voice) { let s = 0, c = 0; for (const x of voice) if (Math.abs(x) > 0.01) { s += x * x; c++; } const g = 0.16 / Math.sqrt(s / Math.max(1, c)); const o = Math.round(vOff * SR); let lv = 0; for (let i = 0; i < N; i++) { const x = (voice[i - o] || 0) * g; out[2 * i] += x; out[2 * i + 1] += x; lv = Math.max(Math.abs(x), lv * 0.99985); env[i] = lv; }
    // Musik turun sedikit sebelum suara masuk dan naik lagi perlahan.
    for (let i = N - 1, h = 0; i >= 0; i--) { h = Math.max(env[i], h * 0.9997); env[i] = h; } }
  if (spec.music && spec.music !== "tanpa") { const m = decode(spec.ffmpeg, A("musik-" + spec.music)), L = m.length / 2, base = voice ? 0.3 : 0.5; let s = 0; for (const x of m) s += x * x; const g = (base * 0.24) / Math.sqrt(s / m.length); let k = 1, lo = [0, 0]; const cut = scenes[1] ? Math.round(scenes[1].start * SR) : 0, build = spec.look.energi !== "santai" && cut > 0, bar = (60 / BPM[spec.music]) * 4 * SR, sh = Math.round((((-cut) % bar) + bar) % bar);
    // Ketukan pertama birama jatuh di pergantian adegan pertama. Sebelum itu musik diredam, lalu "drop".
    for (let i = 0; i < N; i++) { const target = voice ? 1 - 0.55 * cl(env[i] / 0.12) : 1; k += (target - k) * 0.0004; const f = Math.min(1, i / (0.05 * SR)) * cl((N - i) / (1.1 * SR)), j = (i + sh) % L; let l = m[2 * j], r = m[2 * j + 1]; if (build && i < cut) { const fc = 0.045 + 0.4 * (i / cut) ** 4; lo[0] += (l - lo[0]) * fc; lo[1] += (r - lo[1]) * fc; l = lo[0] * 1.1; r = lo[1] * 1.1; } out[2 * i] += l * g * k * f; out[2 * i + 1] += r * g * k * f; } }
  if (spec.sfx !== false) { const cache = {}, put = (t, n, g) => { const d = (cache[n] ??= decode(spec.ffmpeg, A(n))), o = Math.round(t * SR), v = g * (voice ? 0.3 : 0.42); if (o < 0) return; for (let i = 0; i < d.length / 2 && i + o < N; i++) { out[2 * (i + o)] += d[2 * i] * v; out[2 * (i + o) + 1] += d[2 * i + 1] * v; } };
    put(0, "hantam", 0.6); if (scenes[1] && spec.look.energi !== "santai") { put(scenes[1].start - 1.02, "naik", 0.5); put(scenes[1].start - 0.02, "drop", spec.look.energi === "heboh" ? 0.95 : 0.6); }
    scenes.forEach((s, i) => { if (i) put(s.start - TR / 2 - 0.02, TSFX[s.masuk], 0.75); if (i && s.masuk === "zoom") put(s.start, "hantam", 0.45); for (const [t, n, g] of sfxFor(s)) put(s.start - (i ? TR / 2 : 0) + t, n, g); }); }
  const buf = Buffer.alloc(N * 8); for (let i = 0; i < N * 2; i++) buf.writeFloatLE(Math.tanh(out[i]), i * 4); return buf;
}
/** Menentukan waktu tiap adegan: mengikuti narasi, atau ketukan musik bila tanpa narasi. */
export function timeline(scenes, spec, voice) {
  const lead = 0.25; let vOff = 0;
  if (voice) { const w = scenes.map((s) => Math.max(4, (s.say || s.text).length)), al = alignVoice(voice, w); vOff = lead - al.from; const cuts = [al.from - lead, ...al.cuts, al.to + 1.1];
    scenes.forEach((s, i) => { s.start = cuts[i] + vOff; s.dur = cuts[i + 1] - cuts[i]; s.showCap = spec.captions !== false;
      const near = (t, d) => al.gaps.find((g) => Math.abs(g.m - t) < 0.02) || { a: t - d, b: t + d }, v0 = i ? near(cuts[i], 0.06).b : al.from, v1 = i === scenes.length - 1 ? al.to : near(cuts[i + 1], 0.06).a; const tw = timeWords(s.say || s.text, al.gaps, v0, v1); let g = 0, st = 0;
      s.cap = tw.map((w) => ({ t: w.t, s: w.s - cuts[i], e: w.e - cuts[i], g: 0 }));
      // Baris 2-4 kata yang seimbang; anak kalimat satu kata ikut baris berikutnya.
      for (let k = 0; k < tw.length; k++) if (k === tw.length - 1 || (/[.,!?;:]$/.test(tw[k].t) && k - st >= 1 && k < tw.length - 2)) { const n = k - st + 1, rows = Math.ceil(n / 4); for (let j = 0; j < n; j++) s.cap[st + j].g = g + Math.floor((j * rows) / n); g += rows; st = k + 1; }
    }); }
  else { const beat = 60 / (BPM[spec.music] || 100); let t = 0; for (const s of scenes) { const need = Math.max(s.seconds || 3, 1.3 + s.text.split(/\s+/).length * 0.24 + s.items.length * 0.3); s.start = t; s.dur = Math.max(2, Math.round(need / beat)) * beat; t += s.dur; } }
  return { vOff, total: scenes.at(-1).start + scenes.at(-1).dur };
}
/** Adegan panjang dipecah supaya gambar berganti setiap 2-4 detik, dan daftar muncul mengikuti narasi. */
export function shots(scenes) {
  const out = [];
  scenes.forEach((s, i) => {
    if (s.cap && ["daftar", "rute"].includes(s.layout) && s.dur > 3.4) s.step = Math.min(1.5, (s.dur * 0.6) / s.items.length);
    const starts = s.cap ? [...new Set(s.cap.map((w) => w.g))].map((g) => s.cap.find((w) => w.g === g).s) : [], want = Math.max(2.1, s.dur * 0.4), cut = starts.filter((x) => x > 1.7 && s.dur - x > 1.3).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0];
    if (!["ikon", "teks", "angka", "kartu"].includes(s.layout) || s.dur < 4.2 || !cut) return out.push(s);
    const c = cut - 0.1, rest = s.cap.filter((w) => w.s >= cut - 0.001).map((w) => ({ ...w, s: w.s - c, e: w.e - c }));
    out.push({ ...s, dur: c, cap: s.cap.filter((w) => w.s < cut - 0.001) }, { ...s, layout: "lirik", anim: "auto", items: [], value: "", text: rest.map((w) => w.t).join(" "), start: s.start + c, dur: s.dur - c, cap: rest });
  });
  return out;
}
/** Bingkai yang gerakannya cepat digambar beberapa kali lalu dirata-rata, seperti rana kamera. */
class Shutter {
  constructor(S) { this.S = S; this.a = createCanvas(S.W, S.H); this.x = this.a.getContext("2d"); }
  level(scenes, T) { const i = scenes.findIndex((s) => T < s.start + s.dur), s = scenes[i < 0 ? scenes.length - 1 : i], d = T - s.start, end = s.start + s.dur - T; return (i >= 0 && i < scenes.length - 1 && end < TR / 2) || (i !== 0 && d < TR / 2) ? 11 : d < (s.anim === "ketik" || s.anim === "acak" ? 0.3 : 0.75) ? 7 : 1; }
  shot(scenes, T, fps, on) {
    const S = this.S, K = on ? this.level(scenes, T) : 1; if (K === 1) { frameAt(S, scenes, T); return S.c; }
    const open = (0.5 + 0.2 * Math.min(1, S.e)) / fps; for (let k = 0; k < K; k++) { frameAt(S, scenes, Math.max(0, T + (k / (K - 1) - 0.5) * open)); this.x.globalAlpha = 1 / (k + 1); this.x.drawImage(S.c, 0, 0); } return this.a;
  }
}
const FPS = 30;
function prepare(file) {
  const spec = JSON.parse(fs.readFileSync(file, "utf8")); spec.look = susun(spec, spec.scenes.map((s) => s.text).join(" ")); if (!spec.music || spec.music === "otomatis") spec.music = spec.look.musik;
  const voice = spec.voice ? decode(spec.ffmpeg, spec.voice, 1) : null, base = plan(spec.scenes), tl = timeline(base, spec, voice), scenes = direct(shots(base), spec.look), S = new Stage(spec.W, spec.H, spec.theme, !!voice && spec.captions !== false, spec.look);
  S.beat = 60 / (BPM[spec.music] || 100); S.beat0 = scenes[1]?.start ?? 0; return { spec, scenes, voice, S, ...tl };
}
/** Proses pembantu: menggambar bingkai a sampai b. */
async function part(file, a, b, out) {
  const { spec, scenes, S } = prepare(file), sh = new Shutter(S);
  const p = spawn(spec.ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${spec.W}x${spec.H}`, "-r", String(FPS), "-i", "-", "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-bf", "0", "-threads", "2", "-pix_fmt", "yuv420p", out], { stdio: ["pipe", "ignore", "inherit"], windowsHide: true });
  let dead = null; p.on("error", (e) => (dead = e)); p.stdin.on("error", (e) => (dead ??= e)); const done = once(p, "close");
  for (let i = a; i < b && !dead; i++) { const c = sh.shot(scenes, i / FPS, FPS, spec.blur !== false); if (!p.stdin.write(Buffer.from(c.data()))) await Promise.race([once(p.stdin, "drain"), done]); if (p.exitCode !== null) break; if ((i - a) % 10 === 9) console.log("F 10"); }
  p.stdin.end(); const [code] = await done; if (code || dead) throw new Error("FFmpeg gagal menyusun bagian video. " + (dead || ""));
}
async function main(file) {
  const { spec, scenes, voice, S, vOff, total } = prepare(file), dir = path.dirname(file), N = Math.round(total * FPS), pcm = path.join(dir, "mix.f32");
  if (spec.stills) { const sh = new Shutter(S); for (const t of spec.stills) fs.writeFileSync(path.join(dir, `f${String(t).padStart(6, "0")}.png`), sh.shot(scenes, t, FPS, spec.blur !== false).toBuffer("image/png")); console.log(JSON.stringify({ total, look: spec.look, scenes: scenes.map((s) => [s.layout, s.anim, s.masuk, s.latar, s.sorot, +s.start.toFixed(2), +s.dur.toFixed(2)]) })); return; }
  if (!spec.mute) fs.writeFileSync(pcm, mixAudio(spec, scenes, total, voice, vOff));
  // Video dibagi ke beberapa proses. Dibatasi oleh inti prosesor dan memori supaya komputer tetap bisa dipakai.
  const n = Math.max(1, Math.min(spec.workers || 6, Math.floor((os.availableParallelism?.() ?? os.cpus().length) * 0.6), Math.floor(os.freemem() / 6e8), Math.ceil(N / 60))), me = fileURLToPath(import.meta.url); let f = 0, last = -1; const kids = [];
  const jobs = Array.from({ length: n }, (_, k) => { const seg = path.join(dir, `b${k}.mp4`); return new Promise((ok, no) => { const p = spawn(process.execPath, [me, file, String(Math.round((N * k) / n)), String(Math.round((N * (k + 1)) / n)), seg], { stdio: ["ignore", "pipe", "inherit"], windowsHide: true }); kids.push(p); p.stdout.on("data", (d) => { f += 10 * (String(d).match(/F 10/g) || []).length; const q = Math.min(99, Math.round((f / N) * 100)); if (q > last) { last = q; console.log("P " + q); } }); p.on("error", no); p.on("close", (c) => (c ? no(new Error("Bagian " + k + " gagal")) : ok(seg))); }); });
  let segs; try { segs = await Promise.all(jobs); } catch (e) { for (const p of kids) p.kill(); throw e; }
  const list = path.join(dir, "daftar.txt"); fs.writeFileSync(list, segs.map((x) => `file '${path.basename(x)}'`).join("\n"));
  const r = spawnSync(spec.ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, ...(spec.mute ? ["-an"] : ["-f", "f32le", "-ar", String(SR), "-ac", "2", "-i", pcm, "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "192k", "-ar", "48000"]), "-c:v", "copy", "-movflags", "+faststart", "-t", total.toFixed(3), spec.out], { windowsHide: true, encoding: "utf8" }); if (r.status) throw new Error(r.stderr || "FFmpeg gagal menggabungkan video.");
  // Sampul memakai bingkai saat teks pembuka sudah lengkap.
  if (spec.thumb) { scenes[0].showCap = false; frameAt(S, scenes, Math.min(scenes[0].dur * 0.7, 1.7)); const k = 540 / spec.W, th = createCanvas(540, Math.round(spec.H * k)); th.getContext("2d").drawImage(S.c, 0, 0, th.width, th.height); fs.writeFileSync(spec.thumb, th.toBuffer("image/jpeg", 88)); }
  console.log("OK " + total.toFixed(2) + " " + n + " proses");
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) (process.argv[3] ? part(process.argv[2], +process.argv[3], +process.argv[4], process.argv[5]) : main(process.argv[2])).catch((e) => { console.error(e); process.exit(1); });
