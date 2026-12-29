// Hablar con DaVinci Resolve. La versión gratis no se deja manejar desde fuera: por eso hay un puente dentro (davinci/puente.lua).
// Jarvis deja un archivo en una carpeta, el puente lo hace, y la respuesta vuelve por las preferencias de Fusion.
// Si tienes DaVinci abierto, se trabaja en el tuyo y lo ves pasar. Si no, se abre uno sin ventana, trabaja, guarda y se cierra.
import { execFile, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { AQUI } from "./claude.mjs";

const BUZON = path.join(os.homedir(), ".canx-resolve", "inbox"), WIN = process.platform === "win32";
const SOPORTE = path.join(process.env.APPDATA || "", "Blackmagic Design", "DaVinci Resolve", "Support", "Fusion");
const PREFS = path.join(SOPORTE, "Profiles", "Default", "Fusion.prefs");

// Las preferencias son un archivo de Lua; el puente guarda ahí un texto en JSON.
function sinEscapar(t) {
  const sale = [], b = Buffer.from(t, "utf8"), fijo = { n: 10, t: 9, r: 13, a: 7, b: 8, f: 12, v: 11, '"': 34, "'": 39, "\\": 92, "\n": 10 };
  for (let i = 0; i < b.length; i++) {
    if (b[i] !== 92 || i + 1 >= b.length) { sale.push(b[i]); continue; }
    const c = String.fromCharCode(b[i + 1]), num = b.subarray(i + 1, i + 4).toString("latin1").match(/^\d{1,3}/)?.[0];
    if (c in fijo) { sale.push(fijo[c]); i++; } else if (num) { sale.push(+num & 255); i += num.length; } else sale.push(b[i]);
  }
  return Buffer.from(sale).toString("utf8");
}
function leerPrefs() {
  let t; try { t = fs.readFileSync(PREFS, "utf8"); } catch { return {}; }
  const a = t.indexOf("Canx = {");
  if (a < 0) return {};
  const trozo = t.slice(a, a + 200000), sale = {};
  for (const k of ["Heartbeat", "Reply"]) { const m = trozo.match(new RegExp(`\\b${k}\\s*=\\s*"((?:[^"\\\\]|\\\\[\\s\\S])*)"`)); try { if (m) sale[k] = JSON.parse(sinEscapar(m[1])); } catch { /* a medio escribir */ } }
  return sale;
}

export function puente() {
  const h = leerPrefs().Heartbeat || {}, vivo = Boolean(h.alive) && Date.now() / 1000 - (h.time || 0) < 8 && String(h.session) !== cerrada();
  return { posible: WIN && fs.existsSync(SOPORTE), vivo, programa: h.product, sesion: h.session, toca: h.next, oculto: vivo && Boolean(mio()) };
}

// ── Instalar: el puente, quien lo enciende al abrir DaVinci, y las letras de canx ──
const igual = (a, b) => { try { return fs.readFileSync(a).equals(fs.readFileSync(b)); } catch { return false; } };
export function instalar(letras) {
  if (!WIN || !fs.existsSync(SOPORTE)) return false; let nuevo = false;
  const pon = (de, a) => { if (igual(de, a)) return; fs.mkdirSync(path.dirname(a), { recursive: true }); fs.copyFileSync(de, a); nuevo = true; };
  pon(path.join(AQUI, "davinci", "puente.lua"), path.join(SOPORTE, "Scripts", "Utility", "canx_bridge.lua")); pon(path.join(AQUI, "davinci", "canx.scriptlib"), path.join(SOPORTE, "Scripts", "canx.scriptlib"));
  const casa = path.join(process.env.LOCALAPPDATA || "", "Microsoft", "Windows", "Fonts"); // Fusion mira esta carpeta: no hace falta ser administrador
  if (letras && fs.existsSync(letras)) for (const f of fs.readdirSync(letras).filter((x) => /\.(ttf|otf)$/i.test(x))) try { pon(path.join(letras, f), path.join(casa, f)); } catch { /* DaVinci la está usando: ya está puesta */ }
  return nuevo;
}

// ── Encender y apagar ──
const EXE = path.join(process.env.ProgramFiles || "C:\\Program Files", "Blackmagic Design", "DaVinci Resolve", "Resolve.exe"), NOTA = path.join(BUZON, "..", "oculto.json");
const TUMBA = path.join(BUZON, "..", "cerrada.txt"), cerrada = () => { try { return fs.readFileSync(TUMBA, "utf8"); } catch { return ""; } }; // la última sesión que he cerrado: su latido aún parece vivo unos segundos
const espera = (ms) => new Promise((ya) => setTimeout(ya, ms)), corre = (f, a) => new Promise((ya) => execFile(f, a, { windowsHide: true }, (e, t) => ya(String(t || ""))));
export const abiertos = async () => (WIN ? [...(await corre("tasklist", ["/FI", "IMAGENAME eq Resolve.exe", "/FO", "CSV", "/NH"])).matchAll(/"Resolve\.exe","(\d+)"/gi)].map((m) => +m[1]) : []);
const mio = () => { try { const x = JSON.parse(fs.readFileSync(NOTA, "utf8")); process.kill(x.pid, 0); return x.pid; } catch { return null; } }; // el que he abierto yo sin ventana (kill con 0 solo pregunta si existe)
async function hastaQue(si, ms) { for (const t0 = Date.now(); Date.now() - t0 < ms; await espera(400)) if (await si()) return true; return false; }
let encendiendo = null;
export function encender(ventana = false) { return (encendiendo ||= arranca(ventana).finally(() => { encendiendo = null; })); }
async function arranca(ventana) {
  if (puente().vivo) return;
  if (!puente().posible || !fs.existsSync(EXE)) throw new Error("No encuentro DaVinci Resolve en este ordenador.");
  const ya = await abiertos();
  if (!ya.length) { instalar(); const h = spawn(EXE, ventana ? [] : ["-nogui"], { detached: true, stdio: "ignore", windowsHide: !ventana }); h.on("error", () => {}); h.unref(); if (!ventana) { fs.mkdirSync(path.dirname(NOTA), { recursive: true }); fs.writeFileSync(NOTA, JSON.stringify({ pid: h.pid, cuando: Date.now() })); } }
  if (!await hastaQue(() => puente().vivo, ya.length ? 45000 : 150000)) throw new Error(ya.length ? "DaVinci está abierto pero no me oye. Ciérralo y vuelve a abrirlo: el puente se enciende solo al arrancar." : "DaVinci se ha abierto, pero el puente no se ha encendido. Prueba otra vez.");
}
export async function apagar(sinGuardar) { // solo cierra el que he abierto yo. El tuyo no se toca nunca
  const pid = mio(); if (!pid) return false;
  if (puente().vivo && !sinGuardar) await manda("resolve:GetProjectManager():SaveProject() result = 1", 60000).catch(() => {});
  const ultima = puente().sesion; await corre("taskkill", ["/PID", String(pid), "/F"]); if (ultima) fs.writeFileSync(TUMBA, String(ultima)); await hastaQue(async () => !(await abiertos()).includes(pid), 15000); fs.rmSync(NOTA, { force: true }); return true;
}
let usos = 0, dormir = null;
const descansa = () => { clearTimeout(dormir); if (!usos && mio()) { dormir = setTimeout(() => { if (!usos) apagar().catch(() => {}); }, 60000); dormir.unref?.(); } }; // un minuto sin encargos y se cierra: así puedes abrir el tuyo
export const vigila = descansa;

const MUDO = "DaVinci no ha contestado. Mira si tiene un aviso abierto esperándote; si no, guarda, ciérralo y vuelve a abrirlo.";
export const TAPADO = "DaVinci tiene un aviso delante que no le deja abrir tu proyecto. Si es «Software Update», ciérralo con la X, sin actualizar.";
let cola = Promise.resolve(); // las órdenes, de una en una
export function enDaVinci(codigo, espera = 180000) {
  usos++; clearTimeout(dormir);
  const r = cola.then(async () => {
    await encender(); try { return await manda(codigo, espera); }
    catch (e) { if (e.message !== MUDO || !mio()) throw e; await apagar(true); await encender(); return manda(codigo, espera); } // el escondido se ha atascado: otro nuevo y se repite
  });
  cola = r.catch(() => {}); return r.finally(() => { usos--; descansa(); });
}
async function manda(codigo, espera) {
  const p = puente(); if (!p.vivo) throw new Error("DaVinci no me está escuchando.");
  fs.mkdirSync(BUZON, { recursive: true });
  const f = path.join(BUZON, `${p.sesion}_${p.toca}.lua`);
  fs.writeFileSync(f + ".part", codigo); fs.renameSync(f + ".part", f);
  try {
    for (let t0 = Date.now(), mira = t0; Date.now() - t0 < espera;) {
      if (Date.now() - mira > 6000) { mira = Date.now(); if (!(await abiertos()).length) throw new Error("DaVinci se ha cerrado a medias. Vuelve a pedírmelo y sigo."); }
      const r = leerPrefs().Reply;
      if (r && String(r.session) === String(p.sesion) && r.id === p.toca) { await hastaQue(() => puente().toca !== p.toca, 3000); if (r.ok) return r.result ?? {}; throw new Error(/AVISO$/.test(String(r.error).trim()) ? TAPADO : String(r.error).slice(0, 240)); }
      await new Promise((ya) => setTimeout(ya, 120));
    }
    throw new Error(MUDO);
  } finally { fs.rmSync(f, { force: true }); }
}
// Abrir DaVinci de verdad, con ventana, en el proyecto que toca. Si hay uno trabajando escondido, primero guarda y se cierra.
export async function abrir(proyecto, linea, pagina = "edit", avisa) {
  if (mio()) { clearTimeout(dormir); await cola; await apagar(); }
  await encender(true); const s = aLua;
  for (const t0 = Date.now(); ;) try { // si sale el aviso de actualizar, se espera a que lo cierres
    return await enDaVinci(`local pm = resolve:GetProjectManager() local pr = pm:GetCurrentProject()
if not pr or pr:GetName() ~= ${s(proyecto)} then
  if pr and pr:GetName() ~= "Untitled Project" then pm:SaveProject() end
  pr = pm:LoadProject(${s(proyecto)}) if not pr then error("AVISO", 0) end
end
for i = 1, pr:GetTimelineCount() do local t = pr:GetTimelineByIndex(i) if t:GetName() == ${s(linea || "")} then pr:SetCurrentTimeline(t) end end
resolve:OpenPage(${s(pagina)}) result = { proyecto = pr:GetName() }`);
  } catch (e) { if (e.message !== TAPADO || Date.now() - t0 > 90000) throw e; avisa?.(TAPADO); await espera(1500); }
}
// Un dato de JavaScript escrito como lo entiende Lua. Las tildes van con su número para que no se rompan por el camino.
export function aLua(x) {
  if (x === null || x === undefined) return "nil"; if (typeof x === "number") return String(+x.toFixed(6)); if (typeof x === "boolean") return String(x);
  if (typeof x === "string") return `"${[...Buffer.from(x, "utf8")].map((b) => (b < 32 || b > 126 || b === 34 || b === 92 ? "\\" + String(b).padStart(3, "0") : String.fromCharCode(b))).join("")}"`;
  if (Array.isArray(x)) return `{${x.map(aLua).join(",")}}`;
  return `{${Object.entries(x).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => `[${aLua(k)}]=${aLua(v)}`).join(",")}}`;
}

// DaVinci solo acepta tablas de color que estén en su carpeta. Devuelve el nombre con el que la conoce.
export function instalarLook(cubo, como) {
  if (!cubo || !WIN) return null;
  const casa = path.join(process.env.PROGRAMDATA || "C:\\ProgramData", "Blackmagic Design", "DaVinci Resolve", "Support", "LUT"), nombre = como || path.basename(cubo);
  try { fs.mkdirSync(path.join(casa, "jarvis"), { recursive: true }); fs.copyFileSync(cubo, path.join(casa, "jarvis", nombre)); return `jarvis/${nombre}`; } catch { return null; }
}
