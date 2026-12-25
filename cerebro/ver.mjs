// Los ojos del equipo: miran un vídeo con ffmpeg y sacan fotos y medidas. Claude no ve vídeos;
// ve hojas de contactos (muchos fotogramas juntos en una foto, cada uno con su segundo escrito).
import { spawn } from "node:child_process";
import path from "node:path";
import fs from "node:fs";
import { AQUI } from "./claude.mjs";

// Ejecuta un programa y devuelve lo que escribe. Nunca pasa por la consola: un nombre de archivo raro no puede colar órdenes.
export function correr(programa, args, { espera = 300000, alEscribir, corta } = {}) {
  return new Promise((bien, mal) => {
    const h = spawn(programa, args, { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
    let sale = "", queja = "";
    const reloj = setTimeout(() => { h.kill(); mal(new Error(`${path.basename(programa)} ha tardado demasiado`)); }, espera);
    corta?.addEventListener("abort", () => h.kill(), { once: true });
    h.stdout.setEncoding("utf8").on("data", (d) => { sale += d; alEscribir?.(d); });
    h.stderr.setEncoding("utf8").on("data", (d) => { queja = (queja + d).slice(-6000); alEscribir?.(d); });
    h.on("error", (e) => { clearTimeout(reloj); mal(new Error(e.code === "ENOENT" ? `Falta ${programa} en este PC` : e.message)); });
    h.on("close", (c) => { clearTimeout(reloj); corta?.aborted ? mal(new Error("Cancelado")) : c === 0 ? bien(sale) : mal(Object.assign(new Error(queja.trim().split("\n").pop()?.slice(0, 240) || `${programa} ha fallado`), { queja })); });
  });
}
const ff = (args, extra) => correr("ffmpeg", ["-hide_banner", "-nostdin", "-loglevel", "error", "-y", ...args], extra);

// Con qué se grabó: lo dice el propio archivo o, si no, su nombre.
function camara(nombre, etiquetas) {
  const t = Object.values(etiquetas || {}).join(" ") + " " + nombre;
  if (/luna|insta360/i.test(t)) return "insta360";
  if (/dji|osmo/i.test(t)) return "dji";
  if (/gopro|^G[XHP]\d{6}/i.test(t)) return "gopro";
  if (/apple|iphone/i.test(t)) return "iphone";
  if (/com\.android|android/i.test(Object.keys(etiquetas || {}).join(" ") + t) || /^\d{8}_\d{6}/.test(nombre)) return "movil";
  if (/sony|^C\d{4}\./i.test(t)) return "sony";
  if (/canon|^MVI_/i.test(t)) return "canon";
  return "camara";
}
export async function ficha(f) {
  const j = JSON.parse(await correr("ffprobe", ["-v", "error", "-show_entries", "format=duration:format_tags:stream=codec_type,width,height,r_frame_rate,channels,sample_rate:stream_side_data=rotation", "-of", "json", f], { espera: 30000 }));
  const v = j.streams?.find((s) => s.codec_type === "video"), a = j.streams?.find((s) => s.codec_type === "audio"), dur = +j.format?.duration;
  if (!v || !dur) throw new Error("no es un vídeo que se pueda abrir");
  const [n, d] = v.r_frame_rate.split("/").map(Number), gira = Math.abs(v.side_data_list?.find((x) => x.rotation)?.rotation || 0) % 180 === 90;
  return { duracion: dur, fps: n / (d || 1), fpsTexto: v.r_frame_rate, ancho: gira ? v.height : v.width, alto: gira ? v.width : v.height, audio: Boolean(a), canales: a?.channels || 0, camara: camara(path.basename(f), j.format.tags) };
}

const LETRA = process.platform === "win32" ? "fontfile='C\\:/Windows/Fonts/arialbd.ttf':" : "";
const RELOJ = `drawtext=${LETRA}text='%{pts\\:hms}':x=6:y=6:fontsize=17:fontcolor=white:box=1:boxcolor=black@0.65:boxborderw=4`;

// Hoja de contactos: `cuantos` fotogramas repartidos entre dos momentos.
export async function hoja(f, sale, { desde = 0, dura, cuantos = 16, columnas = 4, ancho = 320 }) {
  await ff(["-ss", String(desde), "-t", String(dura), "-copyts", "-i", f, "-an", "-vf", `fps=${cuantos / dura}:start_time=${desde},scale=${ancho}:-2,${RELOJ},tile=${columnas}x${Math.ceil(cuantos / columnas)}`, "-frames:v", "1", "-q:v", "4", sale]);
  return sale;
}
export const foto = (f, segundo, sale, ancho = 480) => ff(["-ss", String(segundo), "-i", f, "-frames:v", "1", "-vf", `scale=${ancho}:-2`, "-q:v", "4", sale]).then(() => sale);

// Cortes: los momentos en que la imagen cambia de golpe, con cuánto cambia (0 a 1).
export async function cortes(f) {
  const t = await correr("ffmpeg", ["-hide_banner", "-nostdin", "-i", f, "-an", "-vf", "scale=320:-2,select='gt(scene,0.22)',metadata=print:file=-", "-f", "null", "-"]);
  return [...t.matchAll(/pts_time:([\d.]+)[\s\S]*?scene_score=([\d.]+)/g)].map((m) => ({ t: +m[1], fuerza: +m[2] }));
}

// Volumen diez veces por segundo, y los golpes: donde el sonido sube de repente.
export async function sonido(f) {
  const t = await correr("ffmpeg", ["-hide_banner", "-nostdin", "-i", f, "-vn", "-af", "aresample=16000,asetnsamples=1600,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-", "-f", "null", "-"]);
  const db = [...t.matchAll(/RMS_level=(-?[\d.]+|-inf)/g)].map((m) => (m[1] === "-inf" ? -90 : +m[1]));
  const golpes = [];
  for (let i = 2; i < db.length; i++) if (db[i] - Math.min(db[i - 1], db[i - 2]) > 9 && db[i] > -32 && !(golpes.at(-1) > i / 10 - .25)) golpes.push(i / 10);
  return { db, golpes, silencio: db.length ? db.filter((x) => x < -45).length / db.length : 1 };
}

// Pasa a texto un archivo entero, con el segundo en que se dice cada palabra. Es otro oído aparte: así Jarvis te sigue oyendo.
export async function transcribir(f, carpeta, { idioma = "es", corta } = {}) {
  if (!(await ficha(f)).audio) return []; // un clip sin sonido no tiene nada que pasar a texto
  const wav = path.join(carpeta, `voz-${Math.random().toString(36).slice(2, 8)}.wav`);
  try {
    await ff(["-i", f, "-vn", "-ac", "1", "-ar", "16000", wav], { corta });
    const t = await correr(process.platform === "win32" ? "python" : "python3", [path.join(AQUI, "oido.py"), "--archivo", wav, idioma], { espera: 1800000, corta });
    return JSON.parse(t.trim().split("\n").pop()).frases;
  } finally { fs.rmSync(wav, { force: true }); }
}
export { ff };
