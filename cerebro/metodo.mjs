// El método: cómo trabaja la persona de esta oficina. Son sus notas (lo que ha aprendido, su perfil, lo que ha corregido) y viven en su PC.
// Aquí no hay ninguna: en datos/config.json se dice qué lee cada puesto, y se lee en el momento, así que si cambias una nota, cambia el trabajo.
//   "metodo": { "carpeta": "C:\\mis notas", "contenido": ["perfil.md", "ideas.md#Elegir una idea"] }
// Con # se coge solo ese apartado, o los párrafos que empiezan con esa palabra (por ejemplo, #VIGENTE): cuanto menos lee cada uno, menos gasta de tu plan.
import fs from "node:fs";
import path from "node:path";
import { config, NOMBRE } from "./claude.mjs";

const TOPE = 60000; // letras por puesto; más sería pagar por leer cosas que no vienen a cuento
const llano = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function apartado(texto, titulo) { // desde su título hasta el siguiente del mismo nivel
  const l = texto.split(/\r?\n/), busco = llano(titulo), tit = (x) => /^#{1,6} /.test(x) && llano(x.replace(/^#+ /, ""));
  let i = l.findIndex((x) => tit(x) && tit(x).startsWith(busco)); // mejor el que empieza así; si no, el que lo lleva dentro
  if (i < 0) i = l.findIndex((x) => tit(x) && tit(x).includes(busco));
  if (i < 0) return texto.split(/\r?\n\s*\r?\n/).filter((x) => llano(x.split("\n")[0]).includes(llano(titulo))).join("\n\n") || null; // sin título: los párrafos que empiezan nombrándolo
  const nivel = l[i].match(/^#+/)[0].length;
  let j = i + 1;
  while (j < l.length && !(l[j].match(/^(#{1,6}) /)?.[1].length <= nivel)) j++;
  return l.slice(i, j).join("\n");
}

export function notas(agente) {
  const m = config.metodo || {}, van = [], falta = [];
  for (const cual of Array.isArray(m[agente]) ? m[agente] : []) {
    const [archivo, titulo] = String(cual).split("#"), f = path.resolve(m.carpeta || ".", archivo);
    let t = null;
    try { t = fs.readFileSync(f, "utf8"); } catch { /* se apunta abajo */ }
    if (t !== null && titulo) t = apartado(t, titulo);
    if (t === null) falta.push(cual); else van.push({ nombre: titulo || path.basename(archivo, ".md"), texto: t.trim() });
  }
  return { van, falta };
}
export const nombres = (agente) => notas(agente).van.map((x) => x.nombre);
export const conMetodo = () => Object.keys(config.metodo || {}).filter((k) => k !== "carpeta");

// Va al principio del mensaje. Si no hay notas, no se añade nada y el puesto trabaja con lo suyo.
export function metodo(agente) {
  const { van } = notas(agente);
  if (!van.length) return "";
  let quedan = TOPE;
  const texto = van.map((x) => { const t = x.texto.slice(0, Math.max(0, quedan)); quedan -= t.length; return t && `### ${x.nombre}\n${t}`; }).filter(Boolean).join("\n\n");
  return `EL MÉTODO DE ${NOMBRE.toUpperCase()}
Son sus notas. Decide con ellas:
- Aplícalas a este caso. No las resumas ni cites cursos, autores, lecciones o minutos.
- Si dos notas chocan, gana lo que ${NOMBRE} haya decidido o corregido, y de eso, lo más reciente. Lo marcado como sustituido, propuesta o sin decidir no está decidido.
- Hablan de otros archivos y programas que aquí no puedes abrir. No digas que los has mirado.
- Si una nota no viene a cuento, no la fuerces.

${texto}

FIN DEL MÉTODO. Ahora, tu trabajo:

`;
}

// Para el Taller: si has movido una nota de sitio, el puesto seguiría trabajando sin ella y no te enterarías.
export function repaso() {
  const quien = conMetodo();
  if (!quien.length) return null;
  const falta = quien.flatMap((a) => notas(a).falta), largos = quien.filter((a) => notas(a).van.reduce((n, x) => n + x.texto.length, 0) > TOPE);
  if (falta.length) throw new Error(`no encuentro ${[...new Set(falta)].slice(0, 3).join(", ")}`);
  if (largos.length) throw new Error(`${largos.join(", ")}: son demasiadas notas y se queda a medias`);
  return `${quien.length} puestos trabajan con tus notas`;
}
