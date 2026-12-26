import { XMLParser } from "fast-xml-parser";
/** Berita dari RSS resmi media dan isi artikelnya. Tidak memerlukan API key. */
export type NewsItem = { title: string; url: string; site: string; date: string | null; summary: string };
const FEEDS = (process.env.NEWS_FEEDS || "https://www.antaranews.com/rss/terkini.xml,https://www.cnnindonesia.com/rss,https://www.cnbcindonesia.com/rss,https://news.detik.com/rss,https://hot.detik.com/rss,https://www.republika.co.id/rss").split(",");
const UA = "ViralFlowAI/0.1 (riset konten; membaca RSS)";
const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "-", hellip: "..." };
export const plain = (h: unknown) => String(h ?? "").replace(/<[^>]+>/g, " ").replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16) || 32)).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n || 32)).replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m).replace(/\s+/g, " ").trim();
const STOP = new Set("yang dan di ke dari untuk dengan ini itu atau pada cara tips para bagi agar adalah the of a in".split(" "));
const tokens = (t: string) => t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** Cocok bila sebagian besar kata tema muncul sebagai kata utuh. */
export function relevance(theme: string, text: string): number {
  const key = [...new Set(tokens(theme))].filter((w) => w.length > 1 && !STOP.has(w) && !/^20\d\d$/.test(w));
  if (!key.length) return 0;
  const have = new Set(tokens(text)), n = key.filter((w) => have.has(w)).length;
  return n >= Math.max(1, Math.ceil(key.length * 0.6)) ? n / key.length : 0;
}
const get = (url: string, ms = 10_000) => fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(ms), cache: "no-store" });

export async function fromFeeds(theme: string): Promise<{ items: NewsItem[]; feeds: number }> {
  let feeds = 0;
  const all = await Promise.all(FEEDS.map(async (f) => {
    try {
      const r = await get(f);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const x = new XMLParser({ parseTagValue: false }).parse(await r.text())?.rss?.channel?.item;
      feeds++;
      return (Array.isArray(x) ? x : x ? [x] : []).map((i: any): NewsItem => { const d = new Date(String(i.pubDate)); return { title: plain(i.title), url: String(i.link ?? "").trim(), site: new URL(f).hostname.replace(/^www\./, ""), date: isNaN(+d) ? null : d.toISOString(), summary: plain(i.description) }; });
    } catch (e) { console.error("RSS", f, String(e)); return []; }
  }));
  const seen = new Set<string>();
  const items = all.flat().map((i) => ({ i, s: relevance(theme, `${i.title} ${i.summary}`) })).filter(({ i, s }) => s > 0 && /^https?:\/\//.test(i.url) && !seen.has(i.url) && seen.add(i.url))
    .sort((a, b) => b.s - a.s || (b.i.date ?? "").localeCompare(a.i.date ?? "")).map((x) => x.i);
  return { items: items.slice(0, 12), feeds };
}

const robots = new Map<string, Promise<string[]>>();
async function allowed(u: URL) {
  if (!robots.has(u.origin)) robots.set(u.origin, get(`${u.origin}/robots.txt`, 6000).then(async (r) => {
    if (!r.ok) return [];
    const out: string[] = []; let mine = false, inRules = false;
    for (const l of (await r.text()).split("\n")) {
      const m = l.split("#")[0].match(/^\s*(user-agent|disallow)\s*:\s*(.*?)\s*$/i);
      if (!m) continue;
      if (m[1].toLowerCase() === "user-agent") { if (inRules) { mine = false; inRules = false; } if (m[2] === "*") mine = true; }
      else { inRules = true; if (mine && m[2]) out.push(m[2]); }
    }
    return out;
  }).catch(() => []));
  const path = u.pathname + u.search;
  return !(await robots.get(u.origin)!).some((p) => new RegExp("^" + p.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")).test(path));
}
export function articleText(html: string): string {
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const j = JSON.parse(m[1]); for (const x of [j].flat().flatMap((y: any) => y["@graph"] ?? y)) if (typeof x?.articleBody === "string" && x.articleBody.length > 300) return plain(x.articleBody).slice(0, 2500); } catch {}
  }
  const body = html.replace(/<(script|style|nav|footer|aside|header|form)[\s\S]*?<\/\1>/gi, " ");
  const p = [...body.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => plain(m[1])).filter((t) => t.length > 60 && !/baca juga|copyright|hak cipta/i.test(t)).join(" ");
  const d = html.match(/<meta[^>]+(?:property|name)=["'](?:og:)?description["'][^>]+content=["']([^"']+)/i)?.[1];
  return (p.length > 200 ? p : plain(d)).slice(0, 2500);
}
/** Membaca isi artikel. Hanya situs publik ber-HTTPS, dan aturan robots.txt dipatuhi. */
export async function readArticles(items: { title: string; url: string }[], max = 6) {
  const out: { url: string; text: string }[] = [];
  const local = !!process.env.NEWS_ALLOW_LOCAL;
  await Promise.all(items.slice(0, max + 3).map(async (i) => {
    try {
      const u = new URL(i.url);
      if (!local && (u.protocol !== "https:" || u.port || !/\.[a-z]{2,}$/i.test(u.hostname))) return;
      if (!(await allowed(u))) return;
      const r = await get(i.url);
      if (!r.ok || !/html/.test(r.headers.get("content-type") ?? "")) return;
      const text = articleText((await r.text()).slice(0, 2_000_000));
      if (text.length > 80) out.push({ url: i.url, text });
    } catch (e) { console.error("Artikel", i.url, String(e)); }
  }));
  return items.flatMap((i) => out.filter((o) => o.url === i.url)).slice(0, max);
}
