// Memasang, membangun, dan menjalankan ViralFlow AI. Dipanggil oleh mulai.bat.
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
fs.mkdirSync("data", { recursive: true });
const LOG = path.join("data", "log.txt");
const newest = (p) => { const s = fs.statSync(p, { throwIfNoEntry: false }); if (!s) return 0; return s.isDirectory() ? Math.max(0, ...fs.readdirSync(p).map((f) => newest(path.join(p, f)))) : s.mtimeMs; };
const RUN = path.join("data", "berjalan.json");
const openUrl = (u) => { if (process.platform === "win32" && !process.env.NO_OPEN) spawn("cmd", ["/c", "start", "", u], { stdio: "ignore", windowsHide: true }); };
// Dua proses tidak boleh memakai database tertanam yang sama, jadi peluncuran kedua cukup membuka browser.
try {
  const r = JSON.parse(fs.readFileSync(RUN, "utf8"));
  process.kill(r.pid, 0);
  const t = await (await fetch(`${r.url}/login`, { signal: AbortSignal.timeout(5000) })).text();
  if (t.includes("ViralFlow AI") && Math.max(...["app", "components", "lib", "scripts", "render", "assets", "package-lock.json"].map(newest)) > fs.statSync(RUN).mtimeMs) {
    console.log("Ada pembaruan. Menghentikan versi lama.");
    if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(r.pid), "/T", "/F"], { windowsHide: true }); else process.kill(r.pid);
    await new Promise((ok) => setTimeout(ok, 2500));
  } else if (t.includes("ViralFlow AI")) { console.log(`ViralFlow AI sudah berjalan di ${r.url}`); openUrl(r.url); await new Promise((ok) => setTimeout(ok, 1500)); process.exit(0); }
} catch {}
fs.writeFileSync(LOG, "");
const say = (m) => { console.log(m); fs.appendFileSync(LOG, m + "\n"); };
const stop = (m) => { say(`\nGAGAL: ${m}\nDetail ada di ${path.join(root, LOG)}`); process.exit(1); };
const win = process.platform === "win32";

let child;
function run(cmd, args, opt = {}) {
  return new Promise((ok) => {
    const p = (child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], ...opt }));
    for (const [s, out] of [[p.stdout, process.stdout], [p.stderr, process.stderr]]) s.on("data", (d) => { out.write(d); fs.appendFileSync(LOG, d); opt.onData?.(String(d)); });
    p.on("error", (e) => { say(String(e)); ok(1); });
    p.on("close", (c) => ok(c ?? 1));
  });
}
const next = (args, opt) => run(process.execPath, ["node_modules/next/dist/bin/next", ...args], opt);
const mtime = (p) => fs.statSync(p, { throwIfNoEntry: false })?.mtimeMs ?? 0;
const free = (port) => new Promise((ok) => { const s = net.createServer().once("error", () => ok(false)).once("listening", () => s.close(() => ok(true))).listen(port); });

const [maj, min] = process.versions.node.split(".").map(Number);
say(`ViralFlow AI, Node.js ${process.versions.node}`);
if (maj < 20 || (maj === 20 && min < 9)) stop("Node.js terlalu lama. Pasang versi LTS dari https://nodejs.org");

const stamp = path.join("node_modules", ".vf-terpasang");
if (mtime(stamp) < mtime("package-lock.json")) {
  say("\n[1/3] Memasang paket. Pertama kali bisa beberapa menit.");
  if (await run("npm install --no-audit --no-fund", [], { shell: true })) stop("Pemasangan paket gagal. Periksa koneksi internet lalu jalankan lagi.");
  fs.writeFileSync(stamp, "");
} else say("\n[1/3] Paket sudah terpasang.");

const ff = path.join("node_modules", "ffmpeg-static", win ? "ffmpeg.exe" : "ffmpeg");
const ffOk = () => fs.existsSync(ff) && spawnSync(path.resolve(ff), ["-version"], { windowsHide: true }).status === 0;
if (!process.env.FFMPEG_PATH && !ffOk()) {
  say("Mengunduh FFmpeg untuk edit video.");
  fs.rmSync(ff, { force: true });
  await run(process.execPath, ["node_modules/ffmpeg-static/install.js"]);
  if (!ffOk()) say("PERINGATAN: FFmpeg belum terpasang, jadi render video belum bisa. Jalankan mulai.bat lagi saat internet stabil.");
}

const src = Math.max(...["app", "components", "lib", "render/gaya.mjs", "package-lock.json", "next.config.ts", "instrumentation.ts"].map(newest));
if (mtime(".next/BUILD_ID") < src) {
  say("\n[2/3] Membangun aplikasi.");
  if (await next(["build"])) stop("Aplikasi gagal dibangun.");
} else say("[2/3] Aplikasi sudah dibangun.");

let port = Number(process.env.PORT) || 3700;
while (!(await free(port))) { say(`Port ${port} sedang dipakai program lain, mencoba ${port + 1}.`); if (++port > 3750) stop("Tidak ada port kosong."); }
const custom = fs.existsSync(".env") && /^APP_URL=\S/m.test(fs.readFileSync(".env", "utf8"));
const url = `http://localhost:${port}`;
say(`\n[3/3] Menjalankan di ${url}`);
let opened = false;
for (const sig of ["SIGTERM", "SIGINT"]) process.on(sig, () => { child?.kill(); process.exit(0); });
const code = await next(["start", "-H", process.env.HOST || "127.0.0.1", "-p", String(port)], {
  env: { ...process.env, ...(custom ? {} : { APP_URL: url }) },
  onData: (d) => {
    if (opened || !/Ready in/.test(d)) return;
    opened = true;
    say(`\nSIAP: ${url}\nJangan tutup jendela ini selama aplikasi dipakai.\n`);
    fs.writeFileSync(RUN, JSON.stringify({ pid: process.pid, url }));
    openUrl(url);
  },
});
stop(`Aplikasi berhenti (kode ${code}).`);
