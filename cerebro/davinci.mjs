// Hablar con DaVinci Resolve. La versión gratis no se deja manejar desde fuera: por eso hay un puente dentro (davinci/puente.lua).
// Jarvis deja un archivo en una carpeta, el puente lo hace, y la respuesta vuelve por las preferencias de Fusion.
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
  const h = leerPrefs().Heartbeat || {}, vivo = Boolean(h.alive) && Date.now() / 1000 - (h.time || 0) < 8;
  return { posible: WIN && fs.existsSync(SOPORTE), vivo, programa: h.product, sesion: h.session, toca: h.next, linea: vivo || !WIN ? null : linea() };
}
// La línea que hay que pegar en DaVinci (Workspace > Console). Si el puente aún no está en su sitio, lo copia.
function linea() {
  const sitio = path.join(SOPORTE, "Scripts", "Utility"), mio = path.join(sitio, "jarvis_puente.lua"), otro = path.join(sitio, "canx_bridge.lua");
  try { if (!fs.existsSync(otro) && fs.existsSync(sitio)) fs.copyFileSync(path.join(AQUI, "davinci", "puente.lua"), mio); } catch { /* se usa el de la carpeta */ }
  const f = [otro, mio].find((x) => fs.existsSync(x)) || path.join(AQUI, "davinci", "puente.lua");
  return `resolve:Fusion():RunScript([[${f}]])`;
}

export async function enDaVinci(codigo, espera = 180000) {
  const p = puente();
  if (!p.vivo) throw new Error(p.posible ? "DaVinci no me está escuchando. Ábrelo y pega la línea que tienes en el panel de Taller." : "En este PC no puedo entrar en DaVinci. Importa el archivo .fcpxml que hay en la carpeta claude del vídeo.");
  fs.mkdirSync(BUZON, { recursive: true });
  const f = path.join(BUZON, `${p.sesion}_${p.toca}.lua`);
  fs.writeFileSync(f + ".part", codigo); fs.renameSync(f + ".part", f);
  try {
    for (const t0 = Date.now(); Date.now() - t0 < espera;) {
      const r = leerPrefs().Reply;
      if (r && String(r.session) === String(p.sesion) && r.id === p.toca) { if (r.ok) return r.result || {}; throw new Error(String(r.error).slice(0, 240)); }
      await new Promise((ya) => setTimeout(ya, 200));
    }
    throw new Error("DaVinci no ha contestado. Mira si tiene una ventana abierta esperándote.");
  } finally { fs.rmSync(f, { force: true }); }
}

// DaVinci solo acepta tablas de color que estén en su carpeta. Devuelve el nombre con el que la conoce.
export function instalarLook(cubo) {
  if (!cubo || !WIN) return null;
  const casa = path.join(process.env.PROGRAMDATA || "C:\\ProgramData", "Blackmagic Design", "DaVinci Resolve", "Support", "LUT"), nombre = path.basename(cubo);
  try { fs.mkdirSync(path.join(casa, "jarvis"), { recursive: true }); fs.copyFileSync(cubo, path.join(casa, "jarvis", nombre)); return `jarvis/${nombre}`; } catch { return null; }
}
