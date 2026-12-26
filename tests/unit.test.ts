import test from "node:test";
import assert from "node:assert/strict";
import { totalScore } from "../lib/score";
import { groupWords, keepSegments, remap } from "../lib/subtitles";
import { tidyClips } from "../lib/clips";
import { gdeltQuery, parseTrends } from "../lib/research";
import { articleText, relevance } from "../lib/news";
import { frame, parseProbe } from "../lib/video";

test("skor: faktor tanpa data tidak dihitung", () => {
  assert.equal(totalScore({ hook_strength: 80, trend_momentum: null }), 80);
  assert.equal(totalScore({ hook_strength: 100, trend_momentum: 50 }), 75);
  assert.equal(totalScore({}), null);
});
test("jeda sunyi dibuang dan waktu subtitle ikut bergeser", () => {
  const segs = keepSegments([[2, 4]], 6, 0);
  assert.deepEqual(segs, [[0, 2], [4, 6]]);
  const w = remap([{ t: "a", s: 11, e: 11.5 }, { t: "b", s: 14.5, e: 15 }], 10, segs, 1);
  assert.deepEqual(w.map((x) => [x.t, x.s]), [["a", 1], ["b", 2.5]]);
  assert.equal(remap([{ t: "b", s: 14.5, e: 15 }], 10, segs, 2)[0].s, 1.25);
});
test("potongan sebanyak apa pun dibatasi 80", () => {
  const s = keepSegments(Array.from({ length: 200 }, (_, i) => [i * 3 + 1, i * 3 + 2] as [number, number]), 600);
  assert.ok(s.length <= 80); assert.ok(s.every(([a, b]) => b > a));
});
test("subtitle terpisah di akhir kalimat", () => {
  assert.equal(groupWords([{ t: "Halo.", s: 0, e: 0.3 }, { t: "Kita", s: 0.4, e: 0.6 }]).length, 2);
});
test("klip AI tidak tumpang tindih dan ikut batas kata", () => {
  const words = Array.from({ length: 100 }, (_, i) => ({ t: "k", s: i, e: i + 0.5 }));
  const c = tidyClips([{ start: 0, end: 20, score: 90 }, { start: 10, end: 30, score: 95 }, { start: 40, end: 60, score: 50 }, { start: 500, end: 520, score: 99 }], words, 100, 5);
  assert.deepEqual(c.map((x) => x.score), [95, 50]);
});
test("feed Google Trends terbaca, tautan tidak aman dibuang", () => {
  const t = parseTrends(`<rss xmlns:ht="x"><channel><item><title>123</title><ht:approx_traffic>200+</ht:approx_traffic><pubDate>Thu, 24 Dec 2026 21:10:00 -0800</pubDate><ht:news_item><ht:news_item_title>A</ht:news_item_title><ht:news_item_url>javascript:alert(1)</ht:news_item_url></ht:news_item></item></channel></rss>`);
  assert.equal(t[0].title, "123"); assert.equal(t[0].traffic, "200+"); assert.equal(t[0].news.length, 0);
});
test("ukuran frame dan metadata video", () => {
  assert.deepEqual(frame("9:16", 720), [720, 1280]); assert.deepEqual(frame("16:9", 1080), [1920, 1080]);
  const p = parseProbe("Duration: 00:01:02.50, start\n Stream #0:0: Video: h264 (High), yuv420p, 1920x1080, 30 fps\n displaymatrix: rotation of -90.00 degrees\n Stream #0:1: Audio: aac");
  assert.deepEqual(p, { duration: 62.5, width: 1080, height: 1920, hasAudio: true });
});
test("kueri berita", () => {
  assert.equal(gdeltQuery("resep kopi susu"), "resep kopi susu"); assert.equal(gdeltQuery('belajar "AI"'), '"belajar AI"');
});
test("berita: kecocokan tema dan isi artikel", () => {
  assert.ok(relevance("konser BTS Jakarta 2026", "Sambut Konser BTS, MRT tambah jadwal") > 0);
  assert.equal(relevance("konser BTS Jakarta 2026", "Banjir di Jakarta"), 0);
  assert.equal(articleText(`<nav><p>${"menu ".repeat(30)}</p></nav><p>${"Fakta &amp; data penting. ".repeat(15)}</p>`).startsWith("Fakta & data"), true);
});
test("animasi: tata letak dipilih dari teks lama", async () => {
  // @ts-expect-error modul JavaScript tanpa tipe
  const { plan, alignVoice } = await import("../render/motion.mjs");
  const p = plan(["Hook", "26, 27, dan 29 Desember di GBK", "MRT jalan sampai jam 02.00", "Jam 14.00 sampai 01.00", "Simpan ya"].map((text) => ({ text, seconds: 3 })));
  assert.deepEqual(p.map((x: any) => x.layout), ["teks", "kartu", "angka", "ikon", "ajakan"]);
  assert.deepEqual(p[1].items.map((x: any) => x.text), ["26", "27", "29"]);
  const sr = 44100, v = new Float32Array(sr * 6); for (let i = 0; i < v.length; i++) { const t = i / sr; v[i] = t > 1.8 && t < 2.3 || t > 4 && t < 4.4 ? 0 : Math.sin(i * 0.04); }
  const a = alignVoice(v, [20, 20, 20]); assert.ok(Math.abs(a.cuts[0] - 2.05) < 0.06 && Math.abs(a.cuts[1] - 4.2) < 0.06);
});
test("gaya: paket, pilihan sendiri, dan variasi antar adegan", async () => {
  const { susun, GAYA, sarankan } = await import("../render/gaya.mjs");
  // @ts-expect-error modul JavaScript tanpa tipe
  const { direct } = await import("../render/motion.mjs");
  assert.equal(sarankan("belajar coding website dengan AI"), "teknologi"); assert.ok(GAYA[susun({}, "xyz").gaya]);
  const k = susun({ gaya: "elegan", anim: ["glitch", "takada"] }, "a"); assert.deepEqual(k.anim, ["glitch"]); assert.deepEqual(k.transisi, GAYA.elegan.transisi);
  const s = direct(Array.from({ length: 6 }, (_, i) => ({ text: "Teks " + i, anim: i === 2 ? "ketik" : "auto" })), susun({ gaya: "ceria" }, "b"));
  assert.equal(s[2].anim, "ketik"); assert.ok(new Set(s.map((x: any) => x.anim)).size >= 4); assert.ok(s.every((x: any, i: number) => !i || x.anim !== s[i - 1].anim));
});
test("adegan panjang dipecah dan teksnya mengikuti ucapan", async () => {
  // @ts-expect-error modul JavaScript tanpa tipe
  const { shots } = await import("../render/motion.mjs");
  const cap = Array.from({ length: 12 }, (_, i) => ({ t: "kata" + i, s: i * 0.5, e: i * 0.5 + 0.4, g: Math.floor(i / 3) }));
  const o = shots([{ layout: "ikon", text: "x", start: 10, dur: 6.5, items: [], cap }, { layout: "daftar", text: "y", start: 16.5, dur: 6, items: [1, 2, 3], cap }]);
  assert.deepEqual(o.map((x: any) => x.layout), ["ikon", "lirik", "daftar"]);
  assert.ok(Math.abs(o[0].dur + o[1].dur - 6.5) < 1e-9 && Math.abs(o[1].start - 10 - o[0].dur) < 1e-9);
  assert.equal(o[0].cap.length + o[1].cap.length, 12); assert.ok(o[1].cap[0].s >= 0 && o[1].cap[0].s < 0.2); assert.ok(o[2].step > 0.9);
});
