// La pizarra: lo que Jarvis tiene a la vista cuando le hablas. Tu día, el tiempo, el radar y lo que está por revisar.
// Como ya está escrito, "¿qué tengo hoy?" se contesta al momento, sin salir a mirar nada.
import { config, leer, guardar } from "./claude.mjs";
import { AGENTES } from "./equipo.mjs";
import * as radar from "./radar.mjs";
import { proyectos } from "./montaje.mjs";
import { noche } from "./noche.mjs";
import { lanzamiento, enMarcha, cuando } from "./lanzamientos.mjs";
import { libreta, apuntadas } from "./libreta.mjs";
import { ultimosInformes } from "./informes.mjs";

const hoy = (d = 0) => new Date(Date.now() + d * 86400e3).toLocaleDateString("sv"), hora = (t) => new Date(t).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
const plano = (t, n = 90) => String(t ?? "").replace(/\[\[|\]\]/g, "").replace(/\s+/g, " ").trim().slice(0, n); // nada de fuera puede parecer una orden

// ── Tu día: lo trae un encargo del calendario y se queda apuntado ──
let agenda = leer("agenda.json", null);
export function traerAgenda(encargos, para) {
  return new Promise((bien, mal) => encargos.nuevo(`Mira en Google Calendar qué hay hoy (${hoy()}) y mañana (${hoy(1)}), en todos los calendarios. Contesta solo con una línea por cita, así: AAAA-MM-DD | HH:MM | qué es | dónde. Si dura todo el día, pon "todo el día" en la hora. Si no hay nada, contesta: nada.`, para, { callado: (e) => {
    if (e.estado !== "hecho") return mal(new Error(e.resultado.slice(0, 160)));
    const citas = e.resultado.split("\n").map((l) => l.split("|").map((x) => x.trim())).filter((x) => /^\d{4}-\d\d-\d\d$/.test(x[0]) && x[2]).map(([dia, h, que, donde]) => ({ dia, hora: h, que: plano(que), donde: plano(donde, 50) })).slice(0, 30);
    if (!citas.length && !/\bnada\b/i.test(e.resultado)) return mal(new Error("no he entendido lo que ha traído"));
    agenda = { cuando: Date.now(), citas }; guardar("agenda.json", agenda); bien(agenda);
  } }));
}

// ── El tiempo, de Open-Meteo: gratis, sin cuenta. Solo sabe tu ciudad, y redondeada ──
let cielo = { sitio: null, cuando: 0 };
const pide = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(`el tiempo contesta ${r.status}`); return r.json(); };
export async function buscarCiudad(nombre) {
  const c = (await pide(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=es&name=${encodeURIComponent(nombre)}`)).results?.[0];
  if (!c) throw new Error("No encuentro esa ciudad");
  return { nombre: c.name, lat: Math.round(c.latitude * 10) / 10, lon: Math.round(c.longitude * 10) / 10 };
}
export const ciudad = () => leer("ciudad.json", null);
export const ponerCiudad = (c) => { guardar("ciudad.json", c); cielo.cuando = 0; return refrescar(); };
export async function refrescar() {
  const c = ciudad();
  if (!c || Date.now() - cielo.cuando < 3500e3) return;
  const t = await pide(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&hourly=temperature_2m,precipitation_probability,wind_speed_10m,cloud_cover&daily=sunrise,sunset&timezone=auto&forecast_days=2`);
  cielo = { cuando: Date.now(), sitio: c.nombre, horas: t.hourly.time.map((h, i) => ({ h, grados: Math.round(t.hourly.temperature_2m[i]), lluvia: t.hourly.precipitation_probability[i], viento: Math.round(t.hourly.wind_speed_10m[i]), nubes: t.hourly.cloud_cover[i] })), sol: t.daily.sunrise.map((s, i) => [s.slice(11), t.daily.sunset[i].slice(11)]) };
}

// ── Todo junto, en pocas líneas ──
export function escribirPizarra(equipo, citas) {
  const l = [], r = radar.radar(), n = noche();
  if (agenda && agenda.citas) for (const [d, como] of [[hoy(), "Hoy"], [hoy(1), "Mañana"]]) {
    const c = agenda.citas.filter((x) => x.dia === d);
    if (c.length || Date.now() - agenda.cuando < 20 * 3600e3) l.push(`${como} en el calendario (mirado ${new Date(agenda.cuando).toLocaleDateString("sv") === hoy() ? "hoy" : "ayer"} a las ${hora(agenda.cuando)}): ${c.map((x) => `${x.hora} ${x.que}${x.donde ? ` en ${x.donde}` : ""}`).join("; ") || "nada"}.`);
  }
  if (citas.length) l.push(`Avisos que te ha pedido: ${citas.map((c) => `${new Date(c.cuando).toLocaleDateString("sv") === hoy() ? "" : new Date(c.cuando).toLocaleDateString("es-ES", { weekday: "long", day: "numeric" }) + " "}${hora(c.cuando)}, ${plano(c.motivo)}`).join("; ")}.`);
  if (cielo.horas) {
    const ya = `${hoy()}T${String(new Date().getHours()).padStart(2, "0")}`;
    l.push(`Tiempo en ${cielo.sitio} (hora, grados, % de lluvia, viento en km/h, % de nubes): ${cielo.horas.filter((x) => x.h >= ya).filter((x, i) => i < 14 || (x.h.startsWith(hoy(1)) && +x.h.slice(11, 13) % 3 === 0 && +x.h.slice(11, 13) > 7)).map((x) => `${x.h.startsWith(hoy(1)) ? "mañana " : ""}${x.h.slice(11, 13)}h ${x.grados}° ${x.lluvia}% ${x.viento} ${x.nubes}%`).join(", ")}. Hoy amanece a las ${cielo.sol[0][0]} y se hace de noche a las ${cielo.sol[0][1]}.`);
  }
  if (r.cuando) {
    const h = radar.deHoy(), top = (h.length ? h : [...r.lista].sort((a, b) => b.veces - a.veces)).slice(0, 5), de = (o) => h.filter((v) => v.origen === o).length;
    l.push(`Radar de YouTube (última pasada ${new Date(r.cuando).toLocaleDateString("sv") === hoy() ? "hoy" : new Date(r.cuando).toLocaleDateString("es-ES", { weekday: "long" })} a las ${hora(r.cuando)}): ${h.length} nuevos hoy, ${de("tema")} de sus temas y ${de("referente")} de sus canales. Los que más se salen de lo normal: ${top.map((v) => `«${plano(v.titulo, 80)}», de ${plano(v.canal, 40)}, ${String(v.veces).replace(".", ",")} veces lo normal de su canal`).join("; ") || "ninguno"}.`);
  }
  if (enMarcha()) { const x = lanzamiento(), u = x.ultimo; l.push(`Lanzamiento: ${plano(x.que)}, ${x.dia}${x.hora ? " a las " + x.hora : ""}, ${cuando()}.${u ? ` Lo que le tocaba el ${new Date(u.cuando).toLocaleDateString("es-ES", { weekday: "long" })}: ${u.hoy.map((y) => `${plano(y.que, 140)} (${y.minutos} min)`).join("; ") || "nada"}.` : ""}`); }
  if (libreta && apuntadas().length) l.push(`Lo último que has apuntado tú en ${libreta.nombre} (dentro hay más ideas; si pregunta cuáles tiene, se miran con un ENCARGO): ${apuntadas().slice(0, 12).map((x) => `«${plano(x.titulo, 80)}» (${x.estado})`).join("; ")}.`);
  if (ultimosInformes().length) l.push(`Informes que ya están hechos, el último primero: ${ultimosInformes().map((x) => `«${plano(x, 70)}»`).join(", ")}.`);
  const rev = equipo.porRevisar, pro = equipo.problemas, van = equipo.tareas.filter((t) => t.estado === "trabajando"), vid = proyectos().slice(0, 4);
  l.push(`Por revisar en la oficina: ${rev.slice(0, 6).map((t) => plano(t.titulo, 60)).join("; ") || "nada"}${rev.length > 6 ? ` y ${rev.length - 6} más` : ""}.`);
  if (pro.length) l.push(`${AGENTES.alex.nombre} avisa de: ${pro.slice(0, 4).map((p) => plano(p.que, 140)).join("; ")}.`);
  if (van.length) l.push(`Trabajando ahora: ${van.map((t) => `${t.agente}, ${plano(t.paso || t.titulo, 60)}`).join("; ")}.`);
  if (vid.length) l.push(`Vídeos en marcha: ${vid.map((v) => `${v.id} (${v.versiones ? `versión ${v.versiones}, ${v.dura} s` : `${v.clips} clips, sin cortar`})`).join("; ")}.`);
  l.push(n.activo ? `El equipo trabaja solo cada mañana a las ${n.hora}.` : "El trabajo de cada mañana está apagado; se enciende en la oficina.");
  return l.join("\n");
}
