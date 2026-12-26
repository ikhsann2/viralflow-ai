// Server tiruan untuk pengujian. Aplikasi hanya memakainya bila alamat layanan dialihkan lewat environment variable.
import http from "node:http";
const S = (n) => ({ trend_momentum: 80, audience_relevance: 85, hook_strength: n, originality: 70, engagement_signals: null, competition: 60, storytelling: 75, platform_fit: 90 });
const TIPS = ["Tulis perintah yang spesifik", "Minta AI bertanya balik", "Beri satu contoh hasil", "Pecah tugas besar", "Selalu cek ulang faktanya"];
export function answer(schema) {
  const p = schema.properties;
  if (p.summary) return { summary: "Ringkasan uji.", direction: "naik", direction_reason: "Tiga artikel baru.", patterns: ["Contoh nyata"], gaps: ["Batasan alat gratis"], opportunities: [{ topic: "Alat gratis", angle: "Uji langsung", why: "Banyak dibahas", source_numbers: [1, 2, 99] }] };
  if (p.ideas) return { ideas: TIPS.map((t, i) => ({ title: `${t} saat memakai AI`, reason: "Relevan dengan sumber.", audience: "Mahasiswa", concept: "Tips singkat", duration_seconds: 20, hooks: ["Question", "Curiosity", "Educational", "Emotional", "Unexpected"].map((type, j) => ({ type, text: j ? `Hook ${j} untuk ide ${i + 1}` : "Kenapa jawaban AI-mu selalu generik?" })), best_hook_index: 0, script: "Naskah uji.", theme: "hijau", gaya: "teknologi", storyboard: [{ seconds: 3, text: "Masalahnya ada di perintahmu", say: "Masalahnya sering ada di perintah yang kamu tulis.", layout: "ikon", icon: "bot", value: "", items: [] }, { seconds: 3, text: t, say: t + " ya.", layout: "teks", icon: "", value: "", items: [] }, { seconds: 3, text: "Sebutkan tiga hal", say: "Sebutkan peran, tujuan, dan format jawabannya.", layout: "daftar", icon: "", value: "", items: ["Peran", "Tujuan", "Format"].map((text) => ({ text, icon: "check" })) }], caption: "Caption uji", hashtags: ["AI", "#belajar AI"], cta: "Simpan untuk dicoba nanti", scores: S(60 + i * 8) })) };
  if (p.clips) return { clips: [{ start: 0, end: 9, title: "Bagian satu", hook: "Ini kesalahan paling umum", caption: "Satu", hashtags: ["a"], score: 88, reason: "Utuh" }, { start: 5, end: 14, title: "Tumpang tindih", hook: "x", caption: "", hashtags: [], score: 40, reason: "" }, { start: 14, end: 24, title: "Bagian dua", hook: "Coba cara ini", caption: "Dua", hashtags: ["b"], score: 77, reason: "Utuh" }] };
  if (p.best_index) return { hooks: Array.from({ length: 7 }, (_, i) => ({ type: "Question", text: `Hook baru ${i}` })), best_index: 2 };
  if (p.alasan) return { gaya: "jedag", anim: ["hantam", "pop"], transisi: ["kilat"], latar: ["titik"], sorot: ["warna"], font: "tegas", energi: "heboh", theme: "merah", music: "jedag", alasan: "Temponya cocok." };
  if (p.explanation) return { start: null, end: null, scenes: null, theme: null, music: "energik", sfx: null, voice: null, captions: null, gaya: "retro", anim: ["pop", "ngawur"], transisi: null, latar: null, sorot: null, font: null, energi: null, blur: null, aspect: "1:1", framing: null, style: null, hook: null, subtitles: null, textColor: null, highlight: null, removeSilence: null, enhanceVoice: null, speed: 1.25, explanation: "Dipercepat dan dijadikan persegi." };
}
http.createServer(async (q, r) => {
  const chunks = []; for await (const c of q) chunks.push(c);
  const raw = Buffer.concat(chunks), send = (o, s = 200) => { r.writeHead(s, { "content-type": "application/json" }); r.end(typeof o === "string" ? o : JSON.stringify(o)); };
  const u = q.url;
  if (u.includes("trending/rss")) return send(`<rss xmlns:ht="h"><channel>${["one piece 1203", "timnas indonesia", "harga emas"].map((t) => `<item><title>${t}</title><ht:approx_traffic>200+</ht:approx_traffic><pubDate>Thu, 24 Dec 2026 21:10:00 -0800</pubDate><ht:news_item><ht:news_item_title>Berita ${t}</ht:news_item_title><ht:news_item_url>https://example.com/a</ht:news_item_url><ht:news_item_source>Contoh</ht:news_item_source></ht:news_item></item>`).join("")}</channel></rss>`);
  if (u.includes("/rss1")) return send(`<rss><channel><item><title><![CDATA[Belajar AI makin diminati]]></title><link>http://localhost:4010/artikel</link><pubDate>Fri, 25 Dec 2026 12:00:23 +0700</pubDate><description><![CDATA[<img src="x"/>Ringkas]]></description></item><item><title>Harga cabai</title><link>http://localhost:4010/x</link></item></channel></rss>`);
  if (u.includes("/artikel")) { r.writeHead(200, { "content-type": "text/html" }); return r.end(`<nav><p>${"menu ".repeat(40)}</p></nav><p>${"Isi artikel uji yang panjang. ".repeat(12)}</p>`); }
  if (u.includes("/gdelt")) return send({ articles: [{ title: "Artikel AI", url: "https://example.com/b", domain: "example.com", seendate: "20261224T101500Z" }] });
  if (u.includes(":generateContent")) { const all = JSON.parse(raw);
    if (all.tools) return !process.env.BUSY ? send({ candidates: [{ content: { parts: [{ text: "Fakta uji satu. Fakta uji dua." }] }, groundingMetadata: { groundingChunks: [{ web: { uri: "https://example.com/g1", title: "contoh.com" } }, { web: { uri: "https://example.com/g2", title: "uji.com" } }], groundingSupports: [{ segment: { text: "**Fakta uji satu.**" }, groundingChunkIndices: [0] }, { segment: { text: "Fakta uji dua." }, groundingChunkIndices: [1] }], searchEntryPoint: { renderedContent: "<a href='https://google.com'>uji</a>" } } }] }) : send({}, 429);
    if (u.includes("gemini-3.8-flash:") && process.env.BUSY) return send({}, 503);
    const c = all.generationConfig; if (c.responseFormat) return send({ error: { code: 400, message: "Invalid value at 'generation_config.response_format.text.mime_type'" } }, 400);
    if (process.env.NO_SCHEMA && c.responseJsonSchema) return send({ error: { code: 400, message: "schema" } }, 400);
    const s = c.responseJsonSchema ?? JSON.parse(JSON.parse(raw).contents[0].parts[0].text.split("JSON Schema ini:\n")[1]); return q.headers["x-goog-api-key"] === "bad" ? send({}, 401) : send({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer(s)) }] } }] }); }
  if (u.includes("/interactions")) {
    const q2 = JSON.parse(raw); if (process.env.BUSY) return send({}, 429); if (!q2.input[0].content[0].annotations || !q2.generation_config.speech_config[0].voice) return send({}, 400);
    const n = q2.input[0].content[0].text.split("<short pause>"), sr = 24000, parts = n.map((t) => { const L = Math.round(t.length * 0.06 * sr), a = new Int16Array(L + sr * 0.5); for (let i = 0; i < L; i++) a[i] = Math.sin(i * 0.05) * 9000; return Buffer.from(a.buffer); });
    const d = Buffer.concat(parts), h = Buffer.alloc(44); h.write("RIFF"); h.writeUInt32LE(36 + d.length, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(d.length, 40);
    return send({ steps: [{ type: "model_output", content: [{ type: "audio", data: Buffer.concat([h, d]).toString("base64") }] }] });
  }
  if (u.includes("/v1/messages")) return send({ content: [{ type: "text", text: JSON.stringify(answer(JSON.parse(raw).output_config.format.schema)) }] });
  if (u.includes("/audio/transcriptions")) { const w = "Banyak orang memakai AI dengan cara yang salah. Mereka menulis perintah terlalu pendek. Coba jelaskan tujuan dan formatnya.".split(" "); const words = []; for (let i = 0, t = 0; t < 24; i++, t += 0.5) if (t % 12 < 9) words.push({ word: w[i % w.length], start: t, end: t + 0.42 }); return send({ words }); }
  if (u.includes("/snap/v1")) return send({ token: "t", redirect_url: "https://example.com/bayar" }, 201);
  if (u.includes("/status")) return send({ order_id: u.split("/")[2], status_code: "200", gross_amount: "99000.00", transaction_status: "pending" });
  send({}, 404);
}).listen(4010, () => console.log("mock 4010"));
