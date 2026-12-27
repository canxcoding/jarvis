// El enchufe con el estudio de montaje (canx.montaje): otro programa, con su propia oficina y su propia gente.
// Si no lo tienes no pasa nada: los vídeos los corta el editor de aquí, como siempre. En datos/config.json: "estudio": "../canx-montaje"
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { AQUI, config } from "./claude.mjs";

const CARPETA = config.estudio ? path.resolve(AQUI, "..", config.estudio) : "", LANZA = "Encender Montaje.cmd";
export const hay = Boolean(CARPETA) && fs.existsSync(path.join(CARPETA, "cerebro", "config.json"));
const casa = () => `http://127.0.0.1:${process.env.MONTAJE_PUERTO || JSON.parse(fs.readFileSync(path.join(CARPETA, "cerebro", "config.json"), "utf8")).puerto}`;
const foto = () => fetch(`${casa()}/api/foto`, { signal: AbortSignal.timeout(1500) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

export const vive = async () => hay && Boolean(await foto());
// Lo mismo que hacer doble clic en su icono: sale su ventana, y cerrándola se apaga. Si ya estaba encendido, solo abre la oficina.
export function abrir() {
  if (process.env.JARVIS_NO_ABRE) return console.log("  abre  ·", LANZA); // para las pruebas
  spawn("cmd", ["/c", "start", "canx.montaje", "/min", LANZA], { cwd: CARPETA, detached: true, stdio: "ignore", windowsHide: true }).unref();
}
// Le pasa un encargo y espera a que lo acaben, contando por dónde van.
export async function encarga(que, datos, h) {
  const r = await fetch(`${casa()}/api/pedir`, { method: "POST", headers: { "x-canx": "1", "content-type": "application/json" }, body: JSON.stringify({ que, ...datos }) }).then((x) => x.json());
  if (r.error) throw new Error(r.error);
  for (let fallos = 0; fallos < 5;) {
    await new Promise((f) => setTimeout(f, 1500));
    const t = (await foto())?.tareas.find((x) => x.id === r.tarea);
    if (!t) { fallos++; continue; }
    if (["en cola", "trabajando"].includes(t.estado)) { h.paso(t.paso || "en el estudio de montaje"); continue; }
    if (["fallo", "cancelada"].includes(t.estado)) throw new Error(t.nota || "En el estudio lo han parado");
    return { titulo: t.titulo, nota: t.nota, datos: { proyecto: datos.id }, dice: `${t.dice || "Hecho."} Lo tienes en el estudio de montaje.` };
  }
  throw new Error("El estudio de montaje se ha apagado a medias");
}
