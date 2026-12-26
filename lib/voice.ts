import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { getSettings } from "./settings";

const STYLE = "a real young Indonesian content creator talking to a friend on camera: warm, relaxed, natural rhythm and intonation, light smile, clear Indonesian pronunciation, energetic but never like an announcer or advertisement";
/** Narasi lewat Gemini TTS. Hasil disimpan, jadi render ulang tanpa mengubah narasi tidak memakai kuota lagi. */
export async function narrate(lines: string[], voice: string, dir: string, prefix: string): Promise<string> {
  const { gemini_key } = await getSettings();
  if (!gemini_key) throw new Error("narasi membutuhkan Gemini API key di AI Settings");
  const text = lines.map((l) => l.trim().replace(/\s+/g, " ").replace(/[<>]/g, "").replace(/([^.!?])$/, "$1.")).join(" <short pause> ");
  const file = path.join(dir, `${prefix}-suara-${crypto.createHash("sha1").update(voice + STYLE + text).digest("hex").slice(0, 12)}.wav`);
  if (fs.existsSync(file)) return file;
  let why = "layanan suara tidak menjawab";
  for (const model of [process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"]) for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(`${process.env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com"}/v1beta/interactions`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": gemini_key }, signal: AbortSignal.timeout(120_000),
        body: JSON.stringify({ model, input: [{ type: "user_input", content: [{ type: "text", text, annotations: [{ type: "speech_metadata", style: STYLE }] }] }], response_format: { type: "audio" }, generation_config: { speech_config: [{ voice }] } }) });
      if (!r.ok) {
        console.error(`Gemini TTS ${model} ${r.status}: ${(await r.text()).slice(0, 700)}`);
        why = r.status === 429 ? "kuota suara gratis Gemini hari ini habis" : `layanan suara mengembalikan error ${r.status}`;
        if (r.status >= 500 && !i) { await new Promise((ok) => setTimeout(ok, 4000)); continue; }
        break;
      }
      const j = await r.json(), data = (j.steps ?? []).filter((s: any) => s.type === "model_output").flatMap((s: any) => s.content ?? []).filter((c: any) => c.type === "audio").at(-1)?.data;
      const wav = Buffer.from(String(data ?? ""), "base64");
      if (wav.length < 5000 || wav.toString("latin1", 0, 4) !== "RIFF") { why = "layanan suara mengirim audio yang tidak terbaca"; break; }
      for (const f of await fsp.readdir(dir)) if (f.startsWith(`${prefix}-suara-`)) await fsp.rm(path.join(dir, f), { force: true });
      await fsp.writeFile(file, wav);
      return file;
    } catch (e) { console.error("Gemini TTS:", String(e)); break; }
  }
  throw new Error(why);
}
