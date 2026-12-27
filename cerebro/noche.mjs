// La noche: lo que hace el equipo mientras duermes. A la hora que digas (o en cuanto se encienda el PC, si estaba apagado)
// pasan los radares, se estudian cuatro vídeos, salen tres ideas y se prepara tu día. Al final, recepción compara lo que
// tenía que pasar con lo que ha pasado: si falta algo, te lo dice.
import { leer, guardar } from "./claude.mjs";
import * as radar from "./radar.mjs";
import { apuntar } from "./referencias.mjs";
import { ideas, revisarMio } from "./contenido.mjs";
import { limpiar } from "./taller.mjs";
import { queToca, enMarcha as hayLanzamiento } from "./lanzamientos.mjs";

const CADA_NOCHE = 4;
let n = { hora: "07:30", activo: false, ultimo: "", parte: null, ...leer("noche.json", {}) };
export const noche = () => ({ ...n, cada: CADA_NOCHE });
export function poner(cambios) {
  if (typeof cambios.activo === "boolean") n.activo = cambios.activo;
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(cambios.hora)) n.hora = cambios.hora;
  guardar("noche.json", n);
}
const DUERMEN = ["temas", "canales", "analitica", "contenido", "revision", "limpieza"], hoy = () => new Date().toLocaleDateString("sv"), ahora = () => new Date().toTimeString().slice(0, 5);
export const duerme = (agente) => (n.activo && (DUERMEN.includes(agente) || (agente === "lanzamientos" && hayLanzamiento())) ? `durmiendo hasta ${n.ultimo !== hoy() && ahora() < n.hora ? "hoy" : "mañana"} a las ${n.hora.replace(/^0/, "")}` : null);

const buscaPara = (origen) => async (h) => {
  const r = await radar.buscar(origen, h);
  return { titulo: `${r.total} ${r.total === 1 ? "vídeo nuevo" : "vídeos nuevos"}`, nota: r.mejor ? `El que más se sale: «${r.mejor.titulo}», de ${r.mejor.canal}, ${String(r.mejor.veces).replace(".", ",")} veces lo normal.${r.fallos.length ? ` No he podido mirar ${r.fallos.length} canales.` : ""}` : "Hoy no hay nada nuevo que se salga de lo normal.", datos: { total: r.total } };
};
export const pasarRadar = (equipo, origen, callada, para) => equipo.nueva(origen === "tema" ? "temas" : "canales", origen === "tema" ? "buscando vídeos de tus temas" : "mirando tus canales de referencia", buscaPara(origen), { clase: "radar", callada, para });

export const estudiarNoche = (equipo, callada, para) => equipo.nueva("analitica", `estudiando ${CADA_NOCHE} vídeos del radar`, async (h) => {
  const lista = radar.paraEstudiar(CADA_NOCHE), mal = []; let bien = 0;
  if (!lista.length) return { titulo: "nada nuevo que estudiar", nota: "Los vídeos del radar ya están todos estudiados." };
  for (const [i, v] of lista.entries()) {
    if (h.corta.aborted) throw new Error("Cancelado");
    try { radar.apuntarAnalisis(v.id, await apuntar(v, { ...h, paso: (q) => h.paso(`${q}, ${i + 1} de ${lista.length}`) })); bien++; }
    catch (e) { mal.push(`«${v.titulo.slice(0, 50)}»: ${e.message}`); }
  }
  if (!bien) throw new Error(`No he podido estudiar ninguno. ${mal[0]}`);
  return { titulo: `${bien} de ${lista.length} vídeos estudiados`, nota: mal.length ? "Se me ha quedado sin estudiar " + mal.join("; ") : "Están en el radar, con el porqué de cada uno.", datos: { bien, esperados: lista.length, mal } };
}, { clase: "estudio", callada, para });

export const proponer = (equipo, callada, para) => equipo.nueva("contenido", "buscando ideas para ti", ideas, { clase: "ideas", callada, para });

let enMarcha = false;
export async function vuelta({ equipo, anotar, agenda, taller }) {
  if (enMarcha) return false;
  enMarcha = true;
  n.ultimo = hoy(); guardar("noche.json", n);
  const empezo = Date.now(), r = radar.radar(), falta = [];
  const espera = async (quien, que, tarea) => { const t = await tarea.fin; if (t.estado === "fallo") falta.push({ quien, que: `${que}: ${t.nota}` }); return t; };
  try {
    const dia = agenda().catch((e) => falta.push({ quien: "jarvis", que: `No he podido mirar tu calendario: ${e.message}` }));
    if (r.canales.some((c) => c.origen === "tema")) await espera("temas", "El radar de temas no ha pasado", pasarRadar(equipo, "tema", true));
    if (r.canales.some((c) => c.origen === "referente")) await espera("canales", "El radar de canales no ha pasado", pasarRadar(equipo, "referente", true));
    const fallos = radar.radar().fallos;
    if (fallos.length > r.canales.length / 3) falta.push({ quien: "canales", que: `${fallos.length} de ${r.canales.length} canales no se han dejado mirar. ${fallos[0].que}` });
    if (r.canales.length) {
      const t = await espera("analitica", "No se ha estudiado ningún vídeo", estudiarNoche(equipo, true));
      if (t.datos.mal?.length) falta.push({ quien: "analitica", que: `Solo se han estudiado ${t.datos.bien} de ${t.datos.esperados} vídeos. ${t.datos.mal[0]}` });
      await espera("contenido", "Hoy no hay ideas", proponer(equipo, true));
      await anotar().catch((e) => falta.push({ quien: "temas", que: `La lista de Notion no se ha actualizado: ${e.message}` }));
    }
    for (const v of (await radar.misVideos().catch(() => [])).slice(0, 2)) await espera("revision", "No he podido revisar tu vídeo", equipo.nueva("revision", `mirando «${v.titulo.slice(0, 50)}»`, (h) => revisarMio(v, h), { clase: "revision" }));
    await dia; // lo que toca hoy depende de lo que ya tengas en el calendario
    if (hayLanzamiento()) await espera("lanzamientos", "No sé qué toca hoy del lanzamiento", queToca(equipo, true));
    await equipo.nueva("limpieza", "recogiendo", async () => { const l = limpiar(); return { titulo: l.n ? `${l.n} archivos de trabajo fuera` : "todo estaba recogido", nota: l.n ? `${l.peso} MB libres.` : "" }; }, { callada: true }).fin;
    await taller();
  } finally {
    n.parte = { cuando: empezo, tardo: Date.now() - empezo, falta };
    guardar("noche.json", n);
    alex(equipo);
    enMarcha = false;
  }
  return true;
}
// Recepción deja en el mostrador lo que no salió. Se quita solo cuando la noche siguiente sale bien.
export function alex(equipo) {
  for (const p of equipo.problemas) if (p.clave.startsWith("noche-")) equipo.problema(p.clave);
  for (const [i, f] of (n.parte?.falta || []).entries()) equipo.problema(`noche-${i}`, f.quien, f.que);
}
export const olvidarParte = (clave) => { const i = +clave.split("-")[1]; if (n.parte?.falta[i]) { n.parte.falta.splice(i, 1); guardar("noche.json", n); } };

export function programar(piezas) {
  setInterval(() => { if (n.activo && !enMarcha && n.ultimo !== hoy() && ahora() >= n.hora) vuelta(piezas).catch((e) => console.log("  noche ·", e.message)); }, 30000).unref();
}
