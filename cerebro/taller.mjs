// Taller: comprueba que todas las piezas funcionan. Lo que esté mal se lo pasa a recepción, con cómo se arregla.
// Limpieza: quita archivos de trabajo que ha creado Jarvis. Nunca un vídeo tuyo.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { config, DATOS } from "./claude.mjs";
import { correr } from "./ver.mjs";
import { VIDEOS, proyectos, carpeta, leerPlan } from "./montaje.mjs";
import { puente } from "./davinci.mjs";
import { repaso, conMetodo } from "./metodo.mjs";

const dias = (v) => { const m = v.match(/(\d{4})\.(\d{2})\.(\d{2})/); return m ? Math.round((Date.now() - new Date(+m[1], m[2] - 1, +m[3])) / 86400e3) : 0; };
const prueba = async (nombre, hacer, arreglo) => { try { return { nombre, bien: true, dato: await hacer() }; } catch (e) { return { nombre, bien: false, dato: e.message, arreglo }; } };

export async function revisar(equipo, { oido, movil }) {
  const piezas = await Promise.all([
    prueba("oído", async () => { if (!oido()) throw new Error("no me ha llegado a arrancar"); return "te oigo"; }, "Abre «Preparar Jarvis.cmd»: te dice qué falta."),
    prueba("ffmpeg", async () => (await correr("ffmpeg", ["-version"], { espera: 8000 })).match(/version (\S+)/)[1].slice(0, 20), "Sin ffmpeg no puedo ver ni montar vídeos. Instálalo con: winget install Gyan.FFmpeg"),
    prueba("yt-dlp", async () => { const v = (await correr("yt-dlp", ["--version"], { espera: 20000 })).trim(), d = dias(v); if (d > 120) throw new Error(`tiene ${d} días`); return v; }, "Sirve para traer las referencias. Se pone al día con: yt-dlp -U"),
    prueba("disco", async () => { let c = VIDEOS; while (!fs.existsSync(c)) c = path.dirname(c); const s = fs.statfsSync(c), g = s.bavail * s.bsize / 1e9; if (g < 40) throw new Error(`quedan ${Math.round(g)} GB`); return `${Math.round(g)} GB libres`; }, "Haz sitio antes de copiar otra cámara."),
  ]);
  if (conMetodo().length) piezas.push(await prueba("tu método", async () => repaso(), "Mira en datos/config.json, en «metodo», si has cambiado esa nota de sitio o de nombre."));
  const p = puente();
  if (p.posible) piezas.push({ nombre: "davinci", bien: true, apagado: !p.vivo, dato: p.vivo ? "conectado" : "se abre solo cuando hace falta" });
  piezas.push({ nombre: "móvil", bien: true, apagado: !movil(), dato: movil() ? "conectado" : "sin conectar" });
  for (const x of piezas) equipo.problema("pieza-" + x.nombre, "taller", x.bien ? null : `${x.nombre}: ${x.dato}`, x.arreglo);
  return piezas;
}

export function limpiar() {
  let n = 0, peso = 0;
  const quita = (f) => { try { const s = fs.statSync(f); fs.rmSync(f, { recursive: true }); n++; peso += s.size; } catch { /* estará en uso */ } };
  const trabajo = path.join(DATOS, "trabajo");
  for (const x of fs.existsSync(trabajo) ? fs.readdirSync(trabajo) : []) { const f = path.join(trabajo, x); if (Date.now() - fs.statSync(f).mtimeMs > 86400e3) quita(f); }
  for (const { id } of proyectos()) { // de cada vídeo se quedan las tres últimas vistas previas; el corte de las demás sigue apuntado
    const viejas = leerPlan(id).versiones.slice(0, -3);
    for (const v of viejas) { const f = path.join(carpeta(id), "claude", `v${v.n}.mp4`); if (fs.existsSync(f)) quita(f); }
  }
  return { n, peso: Math.round(peso / 1e6) };
}

// Trabajar de noche necesita el PC despierto. Esto se lo pide a Windows solo mientras Jarvis está encendido: no cambia ningún ajuste.
let vela = null;
export function despierto(si) {
  if (!si || vela || process.platform !== "win32") { if (!si) { vela?.kill(); vela = null; } return; }
  vela = spawn("powershell", ["-NoProfile", "-WindowStyle", "Hidden", "-Command", `Add-Type -Name P -Namespace J -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint e);'; while (Get-Process -Id ${process.pid} -ErrorAction SilentlyContinue) { [void][J.P]::SetThreadExecutionState([uint32]"0x80000001"); Start-Sleep 50 }`], { windowsHide: true, stdio: "ignore" });
  vela.on("error", () => (vela = null)).on("close", () => (vela = null));
}
if (config.despierto) despierto(true);
