import { z } from "zod";
import { getSettings } from "./settings";

const DROP = new Set(["$schema", "minimum", "maximum", "minItems", "maxItems", "minLength", "maxLength", "exclusiveMinimum", "exclusiveMaximum", "pattern", "format", "default"]);
function clean(s: any): any {
  if (Array.isArray(s)) return s.map(clean);
  if (!s || typeof s !== "object") return s;
  return Object.fromEntries(Object.entries(s).filter(([k, v]) => !(DROP.has(k) && typeof v !== "object")).map(([k, v]) => [k, clean(v)]));
}
class AiError extends Error { constructor(message: string, public status: number, public keyInvalid = false) { super(message); } }
async function post(url: string, headers: Record<string, string>, body: unknown, label: string, retries = 2, timeout = 180_000) {
  for (let i = 0; ; i++) {
    let r: Response;
    try { r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(timeout) }); }
    catch (e) { console.error(`${label}:`, String(e)); throw new AiError(`${label} terlalu lama menjawab atau tidak bisa dihubungi. Coba lagi sebentar lagi.`, 504); }
    if (r.ok) return r.json();
    const text = await r.text();
    console.error(`${label} ${r.status}: ${text.slice(0, 1200)}`);
    const keyInvalid = r.status === 401 || r.status === 403 || /API_KEY_INVALID|API key not valid/i.test(text);
    if ((r.status === 429 || r.status >= 500) && i < retries) { await new Promise((ok) => setTimeout(ok, 3000 * (i + 1) ** 2)); continue; }
    if (keyInvalid) throw new AiError(`${label} menolak API key. Periksa key di menu AI Settings.`, r.status, true);
    if (r.status === 429) throw new AiError(`Batas pemakaian ${label} tercapai. Coba lagi nanti.`, 429);
    throw new AiError(`${label} mengembalikan error ${r.status}. Detailnya ada di log server.`, r.status);
  }
}

export async function askJson<T extends z.ZodType>(system: string, prompt: string, schema: T): Promise<z.infer<T>> {
  const s = await getSettings();
  const json = clean(z.toJSONSchema(schema));
  let text: string | undefined;
  if (s.ai_provider === "anthropic") {
    if (!s.anthropic_key) throw new Error("Claude API key belum diisi di AI Settings.");
    const r = await post(`${process.env.ANTHROPIC_BASE_URL || "https://api.anthropic.com"}/v1/messages`,
      { "x-api-key": s.anthropic_key, "anthropic-version": "2026-10-21" },
      { model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-6", max_tokens: 16000, system, messages: [{ role: "user", content: prompt }], output_config: { format: { type: "json_schema", schema: json } } }, "Claude API");
    text = r.content?.find((c: any) => c.type === "text")?.text;
  } else {
    if (!s.gemini_key) throw new Error("Gemini API key belum diisi di AI Settings.");
    const base = `${process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com"}/v1beta/models`;
    const ask = (model: string, config: object, extra = "") => post(`${base}/${model}:generateContent`, { "x-goog-api-key": s.gemini_key! },
      { contents: [{ role: "user", parts: [{ text: `${system}\n\n${prompt}${extra}` }] }], generationConfig: { responseMimeType: "application/json", ...config } }, "Gemini API", 1, 80_000);
    const plain = `\n\nJawab hanya dengan JSON yang mengikuti JSON Schema ini:\n${JSON.stringify(json)}`;
    // Skema ditegakkan oleh Gemini bila didukung. Bila ditolak, skema dikirim lewat prompt dan tetap divalidasi di bawah.
    const run = async (model: string) => {
      try { return await ask(model, { responseJsonSchema: json, thinkingConfig: { thinkingLevel: "low" } }); }
      catch (e) { if (e instanceof AiError && e.status === 400 && !e.keyInvalid) return ask(model, {}, plain); throw e; }
    };
    // Model gratis sering penuh di jam sibuk, jadi disediakan model cadangan.
    const models = [...new Set([process.env.GEMINI_MODEL || "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"])];
    let r: any;
    for (const [i, m] of models.entries()) {
      try { r = await run(m); break; }
      catch (e) { if (i === models.length - 1 || !(e instanceof AiError) || e.keyInvalid || ![404, 429, 500, 502, 503, 504].includes(e.status)) throw e; }
    }
    text = r.candidates?.[0]?.content?.parts?.filter((p: any) => !p.thought).map((p: any) => p.text || "").join("");
  }
  if (!text) throw new Error("AI tidak memberi jawaban. Coba jalankan lagi.");
  try { return schema.parse(JSON.parse(text.replace(/^\s*```(?:json)?|```\s*$/g, ""))); }
  catch (e) { console.error(e); throw new Error("Jawaban AI tidak lengkap. Coba lagi, atau kurangi jumlah ide per permintaan."); }
}

export type Grounded = { text: string; items: { claim: string; site: string; url: string }[]; suggestions: string };
/** Fakta lewat Google Search. Hanya untuk akun Gemini berbayar; akun gratis ditolak dan dicoba lagi 6 jam kemudian. */
let searchOff = 0;
export async function searchFacts(question: string): Promise<Grounded | null> {
  const { gemini_key } = await getSettings();
  if (!gemini_key) return null;
  if (Date.now() < searchOff) throw new Error("Google Search tidak tersedia untuk akun Gemini ini");
  let last: unknown;
  for (const model of [process.env.GEMINI_SEARCH_MODEL || "gemini-3.8-flash"]) {
    try {
      const r = await post(`${process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com"}/v1beta/models/${model}:generateContent`, { "x-goog-api-key": gemini_key },
        { contents: [{ role: "user", parts: [{ text: question }] }], tools: [{ google_search: {} }] }, "Google Search (Gemini)", 0, 30_000);
      const c = r.candidates?.[0], g = c?.groundingMetadata, chunks: any[] = g?.groundingChunks ?? [];
      const text = (c?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text || "").join("");
      if (!text || !chunks.length) { last = new Error("Jawaban tanpa sumber"); continue; }
      const claims = new Map<number, string>();
      for (const s of g.groundingSupports ?? []) for (const i of s.groundingChunkIndices ?? []) if (!claims.has(i)) claims.set(i, String(s.segment?.text ?? "").replace(/[*#_]/g, "").replace(/\s+/g, " ").trim().slice(0, 180));
      return { text: text.slice(0, 8000), suggestions: String(g.searchEntryPoint?.renderedContent ?? ""),
        items: chunks.map((x, i) => ({ claim: claims.get(i) ?? "", site: String(x.web?.title ?? ""), url: String(x.web?.uri ?? "") })).filter((x) => x.claim && /^https:\/\//.test(x.url)) };
    } catch (e) { last = e; if (e instanceof AiError && e.keyInvalid) break; }
  }
  searchOff = Date.now() + 6 * 3600e3;
  throw last;
}
