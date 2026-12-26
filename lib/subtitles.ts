export type Word = { t: string; s: number; e: number };
type Seg = [number, number];

/** Membalik daftar jeda sunyi menjadi bagian yang dipertahankan, dengan sedikit ruang napas. */
export function keepSegments(silence: Seg[], len: number, pad = 0.12): Seg[] {
  const out: Seg[] = [];
  let at = 0;
  for (const [a, b] of silence) {
    const stop = Math.min(len, a + pad);
    if (stop - at > 0.15) out.push([at, stop]);
    at = Math.max(at, b - pad);
  }
  if (len - at > 0.15) out.push([at, len]);
  if (!out.length) return [[0, len]];
  // Batasi jumlah potongan agar filter FFmpeg tetap ringan: tutup celah terpendek lebih dulu.
  while (out.length > 80) {
    let k = 1;
    for (let i = 1; i < out.length; i++) if (out[i][0] - out[i - 1][1] < out[k][0] - out[k - 1][1]) k = i;
    out.splice(k - 1, 2, [out[k - 1][0], out[k][1]]);
  }
  return out;
}
/** Memindahkan waktu kata dari video asli ke waktu hasil edit. */
export function remap(words: Word[], start: number, segs: Seg[], speed: number): Word[] {
  const out: Word[] = [];
  let base = 0;
  for (const [a, b] of segs) {
    for (const w of words) {
      const s = w.s - start, e = w.e - start, mid = (s + e) / 2;
      if (mid >= a && mid < b) out.push({ t: w.t, s: (base + Math.max(s, a) - a) / speed, e: (base + Math.min(e, b) - a) / speed });
    }
    base += b - a;
  }
  return out;
}
const time = (t: number) => {
  const cs = Math.max(0, Math.round(t * 100));
  return `${Math.floor(cs / 360000)}:${String(Math.floor(cs / 6000) % 60).padStart(2, "0")}:${String(Math.floor(cs / 100) % 60).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`;
};
const color = (h: string) => `&H00${h.slice(5, 7)}${h.slice(3, 5)}${h.slice(1, 3)}`.toUpperCase();
const inline = (h: string) => `{\\c${color(h).replace("&H00", "&H")}&}`;
const esc = (t: string) => t.replace(/\\/g, "/").replace(/[{}]/g, "").replace(/\s+/g, " ").trim();
const head = (W: number, H: number, styles: string[]) => `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
${styles.join("\n")}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
const style = (name: string, size: number, col: string, o: { border: number; outline: number; back: string; align: number; mx: number; mv: number }) =>
  `Style: ${name},Plus Jakarta Sans,${Math.round(size)},${col},${col},${o.back},${o.back},-1,0,0,0,100,100,0,0,${o.border},${o.outline},0,${o.align},${Math.round(o.mx)},${Math.round(o.mx)},${Math.round(o.mv)},1`;
const line = (layer: number, s: number, e: number, st: string, text: string) => `Dialogue: ${layer},${time(s)},${time(e)},${st},,0,0,0,,${text}\n`;

export function groupWords(words: Word[], maxChars = 20, maxWords = 4) {
  const lines: Word[][] = [];
  for (const w of words) {
    const cur = lines.at(-1);
    const last = cur?.at(-1);
    if (!cur || !last || cur.length >= maxWords || w.s - last.e > 0.7 || /[.!?]$/.test(last.t) || cur.reduce((a, x) => a + x.t.length + 1, 0) + w.t.length > maxChars) lines.push([w]);
    else cur.push(w);
  }
  return lines;
}
/** Subtitle per frasa dengan kata aktif disorot, ditambah hook di awal. */
export function buildAss(words: Word[], hook: string, W: number, H: number, text: string, hi: string, duration: number) {
  const u = Math.min(W, H);
  let out = head(W, H, [
    style("Sub", u * 0.105, color(text), { border: 1, outline: u * 0.0065, back: "&H00100A06", align: 2, mx: W * 0.1, mv: H * (H > W ? 0.24 : 0.09) }),
    style("Hook", u * 0.088, "&H002A1409", { border: 3, outline: u * 0.022, back: "&H00FFFFFF", align: 8, mx: W * 0.11, mv: H * (H > W ? 0.14 : 0.07) }),
  ]);
  if (hook.trim()) out += line(2, 0, Math.min(3.5, duration), "Hook", `{\\fad(60,160)\\fscx72\\fscy72\\t(60,230,0.6,\\fscx106\\fscy106)\\t(230,340,\\fscx100\\fscy100)}${esc(hook)}`);
  const lines = groupWords(words);
  lines.forEach((l, li) => {
    const limit = lines[li + 1]?.[0].s ?? duration;
    l.forEach((w, i) => {
      const end = i < l.length - 1 ? l[i + 1].s : Math.min(limit, w.e + 0.35);
      if (end - w.s < 0.02) return;
      out += line(1, w.s, end, "Sub", l.map((x, j) => (j === i ? `${inline(hi)}${esc(x.t)}${inline(text)}` : esc(x.t))).join(" "));
    });
  });
  return out;
}
