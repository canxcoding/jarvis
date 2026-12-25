// Copias: enchufas la cámara o la tarjeta y se da cuenta solo. Pregunta para qué vídeo es, copia lo nuevo y comprueba
// cada archivo (la huella del original y la de la copia tienen que ser idénticas). De la tarjeta no borra nunca nada.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { config, leer, guardar } from "./claude.mjs";
import { ficha } from "./ver.mjs";
import { ES_VIDEO, carpeta } from "./montaje.mjs";

const existe = (f) => fs.promises.access(f).then(() => true, () => false);
// Una cámara se reconoce por sus carpetas: casi todas usan DCIM; las Sony, además, PRIVATE/M4ROOT.
async function conectadas() {
  const raices = [...(config.tarjetas || [])];
  if (process.platform === "win32") for (let i = 68; i <= 90; i++) raices.push(String.fromCharCode(i) + ":\\");
  else for (const d of ["/Volumes", `/media/${process.env.USER}`, `/run/media/${process.env.USER}`]) try { raices.push(...fs.readdirSync(d).map((x) => path.join(d, x))); } catch { /* no hay */ }
  const sale = [];
  for (const r of raices) for (const d of ["DCIM", path.join("PRIVATE", "M4ROOT", "CLIP")]) if (await existe(path.join(r, d))) sale.push({ raiz: r, dir: path.join(r, d) });
  return sale;
}
async function clipsDe(dir, hondo = 3) {
  const sale = [];
  for (const x of await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const f = path.join(dir, x.name);
    if (x.name.startsWith(".")) continue;
    if (x.isDirectory()) { if (hondo) sale.push(...await clipsDe(f, hondo - 1)); }
    else if (ES_VIDEO.test(x.name)) { const s = await fs.promises.stat(f).catch(() => null); if (s?.size) sale.push({ f, nombre: x.name, peso: s.size, fecha: s.mtimeMs }); }
  }
  return sale;
}
const huellaDe = (c) => `${c.nombre}|${c.peso}|${Math.round(c.fecha / 2000)}`; // las tarjetas guardan la hora de dos en dos segundos
const gigas = (b) => (b > 1e9 ? `${(b / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(b / 1e6))} MB`);

export function vigilar(equipo, cada = 15000) {
  let ocupado = false;
  const mira = async () => {
    if (ocupado) return;
    ocupado = true;
    try {
      const hay = await conectadas(), hechos = new Set(leer("copiados.json", []));
      const abiertas = equipo.tareas.filter((t) => t.clase === "camara" && t.estado === "revisar");
      for (const t of abiertas) if (!hay.some((h) => h.dir === t.datos.dir)) equipo.retirar(t.id); // la has desenchufado
      for (const { dir } of hay) {
        const nuevos = (await clipsDe(dir)).filter((c) => !hechos.has(huellaDe(c)));
        if (!nuevos.length) for (const t of abiertas) if (t.datos.dir === dir) equipo.retirar(t.id); // ya están guardados
        if (!nuevos.length || equipo.ocupado("copias") || equipo.tareas.some((t) => t.clase === "camara" && t.datos.dir === dir && (t.estado === "revisar" || (t.estado === "descartada" && t.datos.cuantos === nuevos.length && Date.now() - t.creado < 12 * 3600e3)))) continue;
        const cam = await ficha(nuevos[0].f).then((k) => k.camara, () => "camara"), peso = nuevos.reduce((n, c) => n + c.peso, 0);
        equipo.pregunta("copias", `${nuevos.length} ${nuevos.length === 1 ? "clip nuevo" : "clips nuevos"} en la cámara`, `${cam}, ${gigas(peso)}. ¿De qué vídeo son?`, "camara", { dir, cuantos: nuevos.length, cam }, `Has enchufado ${cam === "camara" ? "una cámara" : `la ${cam}`} con ${nuevos.length === 1 ? "un clip nuevo" : `${nuevos.length} clips nuevos`}. ¿De qué vídeo son?`);
      }
    } catch (e) { console.log("  copias ·", e.message); }
    ocupado = false;
  };
  setInterval(mira, cada).unref(); mira();
  return mira;
}

// Copia un archivo sacando su huella mientras pasa, y luego lee la copia entera para ver que da la misma.
async function copiarBien(origen, destino, corta, alAvanzar) {
  const medio = destino + ".copiando", h = createHash("sha1");
  await new Promise((bien, mal) => {
    const a = fs.createReadStream(origen, { highWaterMark: 1 << 20, signal: corta }), b = fs.createWriteStream(medio);
    a.on("data", (d) => { h.update(d); alAvanzar(d.length); }).on("error", mal); b.on("error", mal).on("finish", bien); a.pipe(b);
  }).catch((e) => { fs.rmSync(medio, { force: true }); throw corta?.aborted ? new Error("Cancelado") : e; });
  const copia = createHash("sha1");
  for await (const d of fs.createReadStream(medio, { highWaterMark: 1 << 20 })) copia.update(d);
  if (copia.digest("hex") !== h.digest("hex")) { fs.rmSync(medio, { force: true }); throw new Error(`La copia de ${path.basename(origen)} no ha salido igual. No la he guardado.`); }
  const s = fs.statSync(origen); fs.utimesSync(medio, s.atime, s.mtime);
  fs.renameSync(medio, destino);
}
function sitioLibre(dir, nombre) { // nunca encima de otro
  const { name, ext } = path.parse(nombre);
  for (let n = 1; ; n++) { const f = path.join(dir, n === 1 ? nombre : `${name}-${n}${ext}`); if (!fs.existsSync(f)) return f; }
}
export async function copiar(dir, proyecto, { paso, corta }) {
  const hechos = new Set(leer("copiados.json", [])), clips = (await clipsDe(dir)).filter((c) => !hechos.has(huellaDe(c)));
  if (!clips.length) throw new Error("No hay clips nuevos, o has desenchufado la cámara.");
  const casas = [carpeta(proyecto), ...(config.respaldo ? [path.join(config.respaldo, proyecto)] : [])], total = clips.reduce((n, c) => n + c.peso, 0);
  for (const c of casas) { fs.mkdirSync(c, { recursive: true }); const s = fs.statfsSync(c); if (s.bavail * s.bsize < total * 1.05) throw new Error(`No caben: hacen falta ${gigas(total)} en ${path.parse(c).root}`); }
  const cams = {}; let llevo = 0, n = 0;
  for (const c of clips) {
    if (corta?.aborted) throw new Error("Cancelado");
    n++;
    const cam = await ficha(c.f).then((k) => k.camara, () => "camara");
    for (const casa of casas) {
      const d = path.join(casa, "brutos", cam);
      fs.mkdirSync(d, { recursive: true });
      await copiarBien(c.f, sitioLibre(d, c.nombre), corta, (b) => { llevo += b; paso(`copiando ${n} de ${clips.length}, ${Math.min(99, Math.round((llevo / total / casas.length) * 100))} %`); });
    }
    cams[cam] = (cams[cam] || 0) + 1;
    hechos.add(huellaDe(c)); guardar("copiados.json", [...hechos].slice(-6000));
  }
  return { cuantos: clips.length, cams, peso: gigas(total), respaldo: casas.length > 1 };
}
