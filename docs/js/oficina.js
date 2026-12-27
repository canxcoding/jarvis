// La oficina: la sala, la lista de departamentos y la mesa de cada uno. Tocas a alguien y ves en qué está y qué puedes pedirle.
import { pc } from "./pc.js";
import { pintar, punto, pies, ANCHO, ALTO, ZONAS, COLOR, LADO, PUESTOS } from "./pixel.js";

const $ = (id) => document.getElementById(id), G = localStorage;
export const crea = (que, clase, texto) => { const e = document.createElement(que); if (clase) e.className = clase; if (texto !== undefined && texto !== null) e.textContent = texto; return e; };
const mete = (e, ...h) => { e.append(...h.filter(Boolean)); return e; };
const boton = (texto, hacer, clase = "suave") => { const b = crea("button", clase, texto); b.type = "button"; b.onclick = async () => { b.disabled = true; try { await hacer(b); } catch (e) { avisa(e.message); } b.disabled = false; }; return b; };
const fuente = (pase) => (pase ? `${pc.base}/${pase}` : "");
const foto = (src, alt = "") => { const i = crea("img"); i.src = src; i.alt = alt; i.loading = "lazy"; i.onerror = () => i.remove(); return i; };
const pide = (ruta, cuerpo) => pc.json(ruta, cuerpo && { cuerpo });
const seg = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const veces = (v) => (v ? `${String(v).replace(".", ",")}×` : "");
const hace = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "ahora" : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : new Date(t).toLocaleDateString("es-ES", { day: "numeric", month: "short" }); };

let foto1 = null, quien = null, video = null, abierta = false, tic = 0, avisoReloj, alCerrar = () => {}, alHablar = () => {};
export const oficina = { get abierta() { return abierta; }, get datos() { return foto1; } };
function avisa(t) { const a = $("o-aviso"); a.textContent = t; a.hidden = false; clearTimeout(avisoReloj); avisoReloj = setTimeout(() => (a.hidden = true), 6000); }

// ── La sala ──
const chico = new OffscreenCanvas(ANCHO, ALTO), lapiz = chico.getContext("2d"), GRANO = 4, carteles = {};
const enSala = (x, y, z) => { const [a, b] = punto(x, y, z); return { left: `${a / ANCHO * 100}%`, top: `${b / ALTO * 100}%` }; };
function montarSala() {
  const l = $("o-lienzo"); l.width = ANCHO * GRANO; l.height = ALTO * GRANO;
  for (const [id, z] of Object.entries(ZONAS)) {
    const t = crea("button", "o-tag", foto1.salas[id]); t.type = "button"; t.style.setProperty("--c", COLOR[id]); Object.assign(t.style, enSala(z.tag[0], z.tag[1]));
    t.onclick = () => acercar(id); $("o-carteles").append(t);
  }
  for (const a of foto1.agentes.filter((x) => PUESTOS[x.id])) { // si el pc es más nuevo que la app, puede haber alguien sin mesa todavía
    const [x, y] = pies(a.id), b = crea("button", "o-persona"); b.type = "button"; b.dataset.id = a.id;
    b.append(crea("i"), crea("span", "", a.nombre)); Object.assign(b.style, a.id === "alex" ? enSala(103.5, 107.5) : enSala(x + .5, y + .5));
    b.onclick = () => (a.id === "jarvis" ? alHablar() : ver(a.id)); $("o-carteles").append(b); carteles[a.id] = b;
  }
}
let anterior = 0;
const quieta = matchMedia("(prefers-reduced-motion: reduce)");
function latir(t) {
  requestAnimationFrame(latir);
  if (!abierta || document.hidden || !foto1 || t - anterior < (quieta.matches ? 2000 : 125)) return; // ocho dibujos por segundo, como los juegos de entonces
  anterior = t; tic++;
  const gente = Object.fromEntries(foto1.agentes.map((a) => [a.id, { sala: a.sala, estado: a.trabaja ? "trabaja" : /^durmiendo/.test(a.estado) ? "duerme" : "libre", revisar: a.revisar, alerta: a.id === "alex" ? foto1.problemas.length > 0 : foto1.tareas.some((x) => x.agente === a.id && x.estado === "fallo" && !x.resuelto) }]));
  pintar(lapiz, gente, tic);
  const c = $("o-lienzo").getContext("2d"); c.imageSmoothingEnabled = false; c.clearRect(0, 0, ANCHO * GRANO, ALTO * GRANO); c.drawImage(chico, 0, 0, ANCHO * GRANO, ALTO * GRANO);
}
// La cámara: entera, o cerca de un departamento.
let zona = null;
function camara() {
  const m = $("o-marco"), s = $("o-sala"), w = m.clientWidth, h = m.clientHeight, base = Math.min(w / (ANCHO - 8), h / (ALTO - 8));
  if (!w) return;
  s.style.width = `${ANCHO * base}px`; s.style.height = `${ALTO * base}px`;
  let k = 1, x = (w - ANCHO * base) / 2, y = (h - ALTO * base) / 2;
  if (zona) {
    const z = ZONAS[zona], ancho = 2 * (z.w + z.d) * base, alto = (z.w + z.d + 46) * base, [cx, cy] = punto(z.x + z.w / 2, z.y + z.d / 2, 12);
    k = Math.max(1, Math.min(w / ancho * .98, h / alto, 3.2)); x = w / 2 - cx * base * k; y = h / 2 - cy * base * k;
  }
  s.style.transform = `translate(${x}px, ${y}px) scale(${k})`; s.style.setProperty("--k", 1 / k); s.style.setProperty("--pixel", `${base * k}px`);
  $("oficina").classList.toggle("cerca", Boolean(zona)); $("oficina").classList.toggle("chica", base * k < 1.25);
  $("o-entera").hidden = !zona && !quien;
}
export function acercar(id) { zona = id; camara(); if (!quien) $("o-panel").querySelector(`[data-sala="${id}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" }); }
export function vistaEntera() { zona = null; quien = null; video = null; camara(); pintarPanel(); }

// ── Lo que llega del PC ──
export async function refrescar() {
  if (!abierta && !foto1) return;
  foto1 = await pide("equipo");
  if (!$("o-carteles").childElementCount) montarSala();
  for (const a of foto1.agentes) { const b = carteles[a.id]; if (!b) continue; b.className = `o-persona ${clase(a)}`; b.setAttribute("aria-label", `${a.nombre}${a.puesto ? `, ${a.puesto}` : ""}: ${a.estado}`); }
  const n = foto1.agentes.find((a) => a.id === "alex").revisar; const quienEs = agente("alex").nombre.split(" ")[0]; $("b-alex").textContent = n ? `${quienEs} · ${n}` : quienEs; $("b-alex").classList.toggle("hay", n > 0);
  pintarPanel(true);
}
const clase = (a) => "e-" + (a.trabaja ? "trabaja" : a.revisar ? "espera" : /^durmiendo/.test(a.estado) ? "duerme" : "libre");
const agente = (id) => foto1.agentes.find((a) => a.id === id);

// ── El panel: la lista o la mesa de alguien ──
let firma = "", mesa = "";
const hechos = () => foto1.tareas.filter((t) => !["en cola", "trabajando"].includes(t.estado)).map((t) => t.id + t.estado).join(); // cuando alguien acaba algo, su mesa se pone al día
function pintarPanel(solo) {
  if (!foto1) return;
  const p = $("o-panel"), mias = quien && foto1.tareas.filter((t) => t.agente === quien), nueva = JSON.stringify(quien ? [quien, video, agente(quien), mias, quien === "alex" && [foto1.problemas, foto1.tareas.filter((t) => ["revisar", "fallo"].includes(t.estado))], foto1.noche, foto1.listo] : [foto1.agentes]);
  if (solo && nueva === firma) return;
  if (solo && quien) { // si estás escribiendo o viendo un vídeo, no te lo quito de las manos: solo cambio lo que está vivo
    const vivo = p.querySelector(".o-vivo"); if (vivo) { firma = nueva; vivo.replaceWith(tareas(quien)); const e = p.querySelector(".o-estado"); if (e) estado(e, agente(quien)); const h = hechos(); if (h !== mesa) { mesa = h; p.querySelectorAll("[data-refresca]").forEach((x) => x.dispatchEvent(new Event("refresca"))); } return; }
  }
  firma = nueva; mesa = hechos();
  const arriba = p.scrollTop; p.replaceChildren(...(quien ? mesaDe(quien) : lista())); p.scrollTop = solo ? arriba : 0;
}
const estado = (e, a) => { e.className = `o-estado ${clase(a)}`; e.textContent = a.estado; return e; };
function lista() {
  const sale = [crea("h2", "o-titulo", "Departamentos")];
  for (const [id, nombre] of Object.entries(foto1.salas)) {
    const d = crea("section", "o-dep"); d.dataset.sala = id; d.style.setProperty("--c", COLOR[id]);
    d.append(crea("h3", "", nombre));
    for (const a of foto1.agentes.filter((x) => x.sala === id)) { const b = crea("button", "o-fila"); b.type = "button"; b.onclick = () => ver(a.id); const n = crea("b", "", a.nombre); if (a.puesto) n.append(crea("small", "", a.puesto)); b.append(n, estado(crea("span"), a)); d.append(b); }
    sale.push(d);
  }
  return sale;
}
export function ver(id) {
  quien = id; video = null; zona = agente(id).sala; camara(); pintarPanel();
  if (matchMedia("(max-width: 899px)").matches) $("o-panel").scrollTop = 0;
}

function mesaDe(id) {
  const a = agente(id), cab = crea("div", "o-cab"), vuelve = boton("‹ departamentos", vistaEntera, "o-vuelve"); cab.style.setProperty("--c", COLOR[a.sala]);
  mete(cab, vuelve, crea("p", "o-sala-de", foto1.salas[a.sala]), crea("h2", "", a.nombre), crea("p", "o-oficio", a.oficio), estado(crea("p"), a));
  return [cab, tareas(id), MESAS[id]?.() || "", ...notas(id)];
}

// Si le has dado notas tuyas, se ve cuáles está usando.
const notas = (id) => { const l = foto1.metodo?.[id]; if (!l?.length) return []; const d = crea("details", "o-antes o-notas"); d.append(crea("summary", "", `trabaja con tus notas (${l.length})`), crea("p", "tenue", l.join(", "))); return [d]; };

// ── Las tareas: en marcha, por revisar y las últimas ──
function tareas(id) {
  const caja = crea("div", "o-vivo"), todas = foto1.tareas, suyas = id === "alex" ? [] : todas.filter((t) => t.agente === id);
  const revisar = (id === "alex" ? todas : suyas).filter((t) => t.estado === "revisar" || (t.estado === "fallo" && !t.resuelto));
  if (id === "alex") {
    for (const p of foto1.problemas) { const c = crea("article", "o-ficha falla"); mete(c, crea("p", "o-de", agente(p.agente)?.nombre), crea("h4", "", p.que), p.arreglo && crea("p", "", p.arreglo), boton("visto", () => pide("visto", { clave: p.clave }))); caja.append(c); }
    if (!revisar.length && !foto1.problemas.length) caja.append(crea("p", "o-nada", "Todo en orden. No tienes nada que revisar."));
  }
  for (const t of suyas.filter((x) => ["en cola", "trabajando"].includes(x.estado))) { const c = crea("article", "o-ficha"); mete(c, crea("h4", "", t.titulo), crea("p", "trabaja", t.paso || (t.estado === "en cola" ? "en cola" : "en ello")), boton("parar", () => pide("parar", { id: t.id }))); caja.append(c); }
  for (const t of revisar) caja.append(ficha(t, id === "alex"));
  const viejas = suyas.filter((t) => ["hecho", "fallo", "descartada"].includes(t.estado) && !revisar.includes(t)).slice(0, 5);
  if (viejas.length) { const d = crea("details", "o-antes"); d.append(crea("summary", "", "lo último")); for (const t of viejas) d.append(mete(crea("div"), crea("b", "", t.titulo), crea("small", "", hace(t.acabado || t.creado)), t.nota && crea("p", "", t.nota))); caja.append(d); }
  return caja;
}
const fichas = new Map(); // lo ya pintado se guarda: así no se corta el vídeo que estás viendo ni se borra lo que escribes
function ficha(t, deAlex) {
  const k = `${t.id}|${t.estado}|${deAlex}`;
  if (fichas.has(k)) return fichas.get(k);
  const c = crea("article", `o-ficha ${t.estado === "fallo" ? "falla" : ""}`), dentro = crea("div", "o-dentro");
  mete(c, deAlex && crea("p", "o-de", `${agente(t.agente)?.nombre} · ${hace(t.acabado || t.creado)}`), crea("h4", "", t.titulo), t.nota && crea("p", "o-nota", t.nota), dentro);
  const resuelve = (si, extra) => pide("resolver", { id: t.id, si, extra }), dos = (...b) => { const d = crea("div", "o-botones"); d.append(...b); return d; };
  if (t.estado === "fallo") dentro.append(dos(boton("visto", () => resuelve(false))));
  else (REVISAR[t.clase] || (async () => dentro.append(dos(boton("visto", () => resuelve(true), "lleno")))))({ t, dentro, resuelve, dos }).catch((e) => dentro.append(crea("p", "o-nada", e.message)));
  fichas.set(k, c); if (fichas.size > 60) fichas.delete(fichas.keys().next().value);
  return c;
}
const casillas = (lista, linea) => { const d = crea("div", "o-casillas"); lista.forEach((x, i) => { const l = crea("label"), k = crea("input"); k.type = "checkbox"; k.value = i; l.append(k, linea(x, i)); d.append(l); }); return { d, marcadas: () => [...d.querySelectorAll("input:checked")].map((x) => +x.value) }; };
const reproductor = (v) => { const e = crea("video"); e.controls = true; e.playsInline = true; e.preload = "metadata"; e.src = fuente(v.previa) + "#t=0.1"; return e; };
const quitado = (v) => { if (!v.quitadas?.length) return null; const d = crea("details", "o-antes"); d.append(crea("summary", "", `lo que ha quitado (${v.quitadas.length})`)); for (const q of v.quitadas) d.append(mete(crea("div"), crea("p", "", `«${q.texto}»`), crea("small", "", q.motivo))); return d; };
function pideCambio(id, alMandar) { const f = crea("form", "o-linea"), i = crea("input"), b = crea("button", "", "↑"); i.placeholder = "qué le cambias"; i.setAttribute("aria-label", "Qué cambias del montaje"); i.maxLength = 1500; b.setAttribute("aria-label", "Pedirlo"); f.append(i, b); f.onsubmit = async (e) => { e.preventDefault(); const t = i.value.trim(); if (!t) return; i.value = ""; try { await pide("pedir", { quien: "editor", texto: t, extra: { id } }); await alMandar?.(); } catch (x) { avisa(x.message); i.value = t; } }; return f; }

const REVISAR = {
  corte: async ({ t, dentro, resuelve, dos }) => {
    const { version: v } = await pide("tarea", { id: t.id }), id = t.datos.proyecto;
    if (v?.previa) dentro.append(reproductor(v));
    mete(dentro, v && quitado(v), pideCambio(id, () => resuelve(true)), dos(boton("no me vale", () => resuelve(false)), boton("me vale", () => resuelve(true), "lleno")));
  },
  recursos: async ({ t, dentro, resuelve, dos }) => {
    const { fotos } = await pide("tarea", { id: t.id }), c = casillas(t.datos.propuestas, (x, i) => { const d = crea("div"); mete(d, fotos[i] && foto(fuente(fotos[i])), crea("b", "", `«${x.texto}»`), crea("p", "", x.por_que)); return d; });
    dentro.append(c.d, dos(boton("ninguno", () => resuelve(false)), boton("coloca los marcados", () => { const m = c.marcadas(); if (!m.length) throw new Error("Marca alguno primero."); return resuelve(true, { cuales: m }); }, "lleno")));
  },
  ideas: async ({ t, dentro, resuelve, dos }) => {
    const c = casillas(t.datos.ideas, (x) => mete(crea("div"), crea("b", "", x.titulo), crea("small", "", [x.formato, x.tipo].filter(Boolean).join(" · ")), crea("p", "", x.gancho), crea("p", "", `Grabar: ${x.grabar}`), x.metodo && crea("p", "", x.metodo), crea("p", "tenue", x.por_que)));
    dentro.append(c.d, dos(boton("ninguna", () => resuelve(false)), boton("me las quedo", () => { const m = c.marcadas(); if (!m.length) throw new Error("Marca alguna primero."); return resuelve(true, { cuales: m }); }, "lleno")));
  },
  lanzamiento: async ({ t, dentro, resuelve, dos }) => {
    const d = t.datos, caja = crea("div", "o-estudio"), p = (n, x) => x && mete(crea("section"), crea("h5", "", n), crea("p", "", x));
    mete(caja, d.respuesta && crea("p", "", d.respuesta), mete(crea("section"), crea("h5", "", "hoy"), ...(d.hoy.length ? d.hoy.map((x) => mete(crea("div", "o-idea"), crea("b", "", x.que), crea("small", "", `${x.minutos} min`), crea("p", "tenue", x.por_que))) : [crea("p", "", "Hoy no toca nada. Descansa.")])), p("te toca decidir", d.decidir), p("cuidado con", d.cuidado), p("borrador, para que lo escribas a tu manera", d.borrador));
    mete(dentro, caja, dos(boton("visto", () => resuelve(true), "lleno")));
  },
  miniaturas: async ({ t, dentro, resuelve, dos }) => {
    const { fotos } = await pide("tarea", { id: t.id });
    t.datos.miniaturas.forEach((x, i) => { const d = crea("div", "o-mini"), f = crea("div", "o-mini-foto"); mete(f, fotos[i] && foto(fuente(fotos[i])), x.texto && crea("strong", "", x.texto)); mete(d, f, crea("b", "", x.titulo), crea("p", "", x.como)); dentro.append(d); });
    dentro.append(dos(boton("visto", () => resuelve(true), "lleno")));
  },
  referencia: async ({ t, dentro, resuelve, dos }) => { const { referencia: r } = await pide("tarea", { id: t.id }); mete(dentro, r?.titulo && estudio({ ...r, resumen: r.resumen === t.nota ? "" : r.resumen }), dos(boton("visto", () => resuelve(true), "lleno"))); },
  camara: async ({ t, dentro, resuelve, dos }) => {
    const { videos } = await pide("videos"), i = crea("input", "o-campo"), s = crea("select", "o-campo"); i.placeholder = "nombre del vídeo nuevo"; i.setAttribute("aria-label", "Nombre del vídeo nuevo");
    s.append(crea("option", "", "vídeo nuevo"), ...videos.map((v) => { const o = crea("option", "", v.id); o.value = v.id; return o; })); s.options[0].value = ""; s.setAttribute("aria-label", "De qué vídeo son"); s.onchange = () => (i.hidden = Boolean(s.value));
    mete(dentro, videos.length && s, i, dos(boton("ahora no", () => resuelve(false)), boton("guardar", () => resuelve(true, s.value ? { id: s.value } : { titulo: i.value.trim() }), "lleno")));
  },
};
function estudio(r) { // la ficha de una referencia
  const d = crea("div", "o-estudio"), p = (n, t) => t && mete(crea("section"), crea("h5", "", n), crea("p", "", t));
  mete(d, r.foto && foto(fuente(r.foto)), p("cómo funciona", r.resumen), p("gancho", r.gancho), p("ritmo", r.ritmo));
  for (const e of r.efectos || []) d.append(mete(crea("section"), crea("h5", "", `${e.nombre} · ${seg(e.segundo)}${e.seguro === "seguro" ? "" : ` · ${e.seguro}`}`), crea("p", "", e.se_ve), crea("p", "tenue", `Cómo se hace: ${e.como}`)));
  mete(d, p("sonido", r.sonido), p("texto", r.letra), p("color", r.color), p("para tus vídeos", r.para_ti), r.parecidos?.length && p("parecidos en tu catálogo", r.parecidos.join(", ")));
  if (/^https:\/\//.test(r.url || "")) { const a = crea("a", "", "ver el original"); a.href = r.url; a.target = "_blank"; a.rel = "noopener noreferrer"; d.append(a); }
  return d;
}

// ── La mesa de cada uno: lo que le puedes pedir ──
const seccion = (titulo, ...h) => mete(crea("section", "o-sec"), titulo && crea("h4", "", titulo), ...h);
const llenar = (cargar) => { const d = crea("div"); d.dataset.refresca = ""; const f = async () => { try { d.replaceChildren(...(await cargar(f)).filter(Boolean)); } catch (e) { d.replaceChildren(crea("p", "o-nada", e.message)); } }; d.addEventListener("refresca", () => { const e = document.activeElement; if (d.contains(e) && e.matches("input, select")) return; if (d.querySelector("details[open]") || [...d.querySelectorAll("video")].some((v) => !v.paused)) return; f(); }); f(); return d; };
function linea(placeholder, texto, hacer, { tipo = "text", valor = "" } = {}) { const f = crea("form", "o-linea"), i = crea("input"), b = crea("button", "", texto); i.type = tipo; i.placeholder = placeholder; i.setAttribute("aria-label", placeholder); i.value = valor; f.append(i, b); f.onsubmit = async (e) => { e.preventDefault(); if (!i.value.trim() && !valor) return; b.disabled = true; try { await hacer(i.value.trim(), i); } catch (x) { avisa(x.message); } b.disabled = false; }; return f; }
const pedir = (q, texto, extra) => pide("pedir", { quien: q, texto, extra });
function subir(texto, ruta, alAcabar) {
  const l = crea("label", "suave o-subir", texto), i = crea("input"); i.type = "file"; i.accept = "video/*,.mts,.insv"; i.multiple = !ruta().startsWith("a=referencia"); l.append(i);
  i.onchange = async () => { const fs = [...i.files]; i.value = ""; for (const [n, f] of fs.entries()) { l.firstChild.data = `subiendo ${n + 1} de ${fs.length}`; try { await pc.json(`subir?${ruta()}&nombre=${encodeURIComponent(f.name)}`, { crudo: f }); } catch (e) { avisa(e.message); } } l.firstChild.data = texto; alAcabar?.(); };
  return l;
}
function videos(lista, vacio) {
  if (!lista.length) return crea("p", "o-nada", vacio);
  const d = crea("div", "o-radar");
  for (const v of lista) {
    const a = crea("a"); a.href = `https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`; a.target = "_blank"; a.rel = "noopener noreferrer";
    mete(a, foto(`https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/mqdefault.jpg`), mete(crea("div"), crea("b", "", v.titulo), crea("small", "", v.canal), mete(crea("p"), v.veces && crea("strong", v.veces >= 2 ? "sube" : "", veces(v.veces)), ` ${v.visitas.toLocaleString("es-ES")} visitas${v.corto ? " · corto" : ""}`)));
    const c = mete(crea("article"), a);
    if (v.analisis) { const e = crea("details", "o-antes"); mete(e, crea("summary", "", "por qué funciona"), crea("p", "", v.analisis.por_que), crea("p", "tenue", `Para ti: ${v.analisis.idea}`)); c.append(e); }
    d.append(c);
  }
  return d;
}
const orden = (l) => [...l].sort((a, b) => (b.veces || 0) - (a.veces || 0));

export const nocheFila = (alCambiar) => {
  const l = crea("label", "fila"), s = crea("span", "", "que trabajen solos cada mañana"), k = crea("input"), h = crea("input", "o-hora"); s.append(crea("small", "", "si el pc estaba apagado, empiezan al encenderlo"));
  k.type = "checkbox"; k.setAttribute("role", "switch"); k.checked = foto1.noche.activo; h.type = "time"; h.value = foto1.noche.hora; h.setAttribute("aria-label", "A qué hora");
  const manda = async () => { await pide("noche", { activo: k.checked, hora: h.value }); alCambiar?.(); }; k.onchange = h.onchange = () => manda().catch((e) => avisa(e.message)); l.append(s, h, k); return l;
};
export const ciudadLinea = (alGuardar) => linea("tu ciudad", "guardar", async (t, i) => { const c = await pide("ciudad", { nombre: t }); i.value = c.nombre || ""; await refrescar(); alGuardar?.(); }, { valor: foto1.listo.ciudad || "" });
export const temasLinea = (temas, alGuardar) => linea("música, ropa, cine…", "guardar", async (t) => { await pide("radar", { temas: t.split(",") }); await refrescar(); alGuardar?.(); }, { valor: temas.join(", ") });
export const canalLinea = (alGuardar) => linea("@canal o su enlace", "añadir", async (t, i) => { await pide("radar", { canal: t }); i.value = ""; await refrescar(); alGuardar?.(); });

const MESAS = {
  jarvis: () => mete(crea("div"), boton("hablar con jarvis", () => alHablar(), "lleno"), seccion("tu equipo", nocheFila(), boton("que lo hagan ahora", async () => { await pide("noche", { ya: true }); })), seccion("el tiempo", crea("p", "tenue", "Para que sepa si llueve o a qué hora salir."), ciudadLinea()),
    seccion("notion", crea("p", "tenue", foto1.listo.notion ? "Cada vídeo que encuentra el radar se apunta en tu lista de Notion." : "Puede apuntar en tu Notion cada vídeo que encuentra el radar. Al crear la lista te pedirá permiso."), !foto1.listo.notion && boton("crear la lista", async () => { await pide("notion", {}); avisa("Ahora te pide permiso."); }))),
  contenido: () => mete(crea("div"), boton("dame ideas", () => pedir("contenido"), "lleno"), llenar(async (f) => { const l = await pide("ideas"); return [l.length ? seccion("las que te has quedado", ...l.map((x, i) => mete(crea("article", "o-idea"), crea("b", "", x.titulo), crea("p", "", x.gancho), crea("p", "tenue", `Grabar: ${x.grabar}`), boton("quitar", async () => { await pide("ideas", { quitar: i }); f(); }, "o-quita")))) : null]; })),
  editor: () => llenar(async (f) => {
    const { videos: l, carpeta, davinci } = await pide("videos");
    if (!video) return [l.length ? seccion("tus vídeos", ...l.map((v) => { const b = crea("button", "o-fila"); b.type = "button"; b.append(crea("b", "", v.id), crea("span", "o-estado", v.versiones ? `versión ${v.versiones} · ${seg(v.dura)}` : `${v.clips} clips, sin cortar`)); b.onclick = () => { video = v.id; pintarPanel(); }; return b; })) : crea("p", "o-nada", "Aún no hay ningún vídeo."), seccion("vídeo nuevo", linea("cómo se llama", "crear", async (t) => { video = (await pide("video", { titulo: t })).id; pintarPanel(); })), crea("p", "tenue o-ruta", carpeta)];
    const v = await pide("video", { id: video }), u = v.versiones.at(-1), haz = (q) => async () => { await pedir(q, "", { id: video }); };
    const da = davinci.vivo ? boton("llevar a davinci", haz("davinci")) : null;
    return [boton("‹ todos los vídeos", () => { video = null; pintarPanel(); }, "o-vuelve"), seccion(v.id, crea("p", "tenue", `${v.clips} clips${v.malos.length ? `. No se pueden abrir: ${v.malos.join(", ")}` : ""}`), u?.previa && reproductor(u), u && mete(crea("div"), crea("p", "", u.nota), quitado(u)), u && pideCambio(video)),
      mete(crea("div", "o-botones varios"), boton(u ? "volver a cortar" : "primer corte", async () => { await pedir("editor", "", { id: video }); }, u ? "suave" : "lleno"), u && boton("planos recurso", haz("recursos")), u && boton("miniatura", haz("miniaturas")), u && da, u && boton("exportar", haz("exportar"), "lleno")),
      seccion("clips", mete(crea("div", "o-botones varios"), subir("añadir clips", () => `a=brutos&id=${video}`, f), subir("planos sin voz", () => `a=broll&id=${video}`, f), boton("abrir carpeta", () => pide("video", { id: video, abrir: true })))),
      v.versiones.length > 1 && seccion("versiones", ...v.versiones.slice(0, -1).reverse().map((x) => mete(crea("details", "o-antes"), crea("summary", "", `versión ${x.n} · ${seg(x.dura)}`), crea("p", "tenue", x.pedido), x.previa && reproductor(x)))),
      davinci.posible && !davinci.vivo && u && conectarDavinci(davinci.linea)];
  }),
  referencias: () => mete(crea("div"), (() => { const f = crea("form", "o-forma"), u = crea("input", "o-campo"), n = crea("input", "o-campo"), b = crea("button", "lleno", "estudiarlo"); u.placeholder = "enlace de youtube, tiktok o instagram"; n.placeholder = "qué te ha gustado (si quieres)"; u.setAttribute("aria-label", u.placeholder); n.setAttribute("aria-label", n.placeholder); f.append(u, n, b); f.onsubmit = async (e) => { e.preventDefault(); if (!u.value.trim()) return; try { await pedir("referencias", n.value, { url: u.value.trim() }); u.value = n.value = ""; } catch (x) { avisa(x.message); } }; f.append(subir("o sube el vídeo", () => `a=referencia&nota=${encodeURIComponent(n.value)}`)); return f; })(),
    llenar(async (f) => { const l = await pide("referencias"); return [l.length ? seccion("catálogo", mete(crea("div", "o-catalogo"), ...l.map((r) => { const b = crea("button"); b.type = "button"; mete(b, r.foto && foto(fuente(r.foto)), crea("b", "", r.titulo), crea("small", "", r.efectos.join(", "))); b.onclick = async () => { const d = estudio(await pide("referencia", { id: r.id })), s = b.closest("section"); s.replaceChildren(boton("‹ catálogo", f, "o-vuelve"), crea("h4", "", r.titulo), d, boton("borrar", async () => { await pide("referencia", { id: r.id, borrar: true }); f(); })); }; return b; }))) : crea("p", "o-nada", "Pásale el primer vídeo que te haya gustado.")]; })),
  miniaturas: () => llenar(async () => { const l = (await pide("videos")).videos.filter((v) => v.versiones); return [l.length ? seccion("¿para qué vídeo?", ...l.map((v) => { const b = boton(v.id, () => pedir("miniaturas", "", { id: v.id }), "o-fila"); return b; })) : crea("p", "o-nada", "Necesita un vídeo con el primer corte hecho.")]; }),
  temas: () => llenar(async (f) => { const r = await pide("radar"), can = r.canales.filter((c) => c.origen === "tema"); return [seccion("tus temas", crea("p", "tenue", "Separados por comas."), temasLinea(r.temas, f), mete(crea("div", "o-botones varios"), r.temas.length && boton(can.length ? "buscar más canales" : "buscar canales de esto", () => pedir("descubrir"), can.length ? "suave" : "lleno"), can.length && boton("buscar vídeos ahora", () => pedir("temas"), "lleno"))), seccion("lo que ha encontrado", videos(orden(r.lista.filter((v) => v.origen !== "referente")).slice(0, 40), "Todavía nada.")), seccion("apuntar uno a mano", linea("enlace de youtube", "apuntar", async (t, i) => { await pide("radar", { video: t }); i.value = ""; f(); })), can.length && canales(can, f)]; }),
  canales: () => llenar(async (f) => { const r = await pide("radar"), can = r.canales.filter((c) => c.origen === "referente"); return [seccion("tus canales de referencia", canalLinea(f), can.length && boton("mirarlos ahora", () => pedir("canales"), "lleno")), can.length && canales(can, f), seccion("lo que ha encontrado", videos(orden(r.lista.filter((v) => v.origen === "referente")).slice(0, 40), "Todavía nada."))]; }),
  analitica: () => mete(crea("div"), boton("estudiar cuatro ahora", () => pedir("analitica"), "lleno"), llenar(async () => { const r = await pide("radar"); return [seccion("estudiados", videos(r.lista.filter((v) => v.analisis), "Todavía ninguno."))]; })),
  revision: () => llenar(async (f) => { const r = await pide("radar"); return [seccion("tu canal", r.mio ? crea("p", "", r.mio.nombre) : crea("p", "tenue", "Dile cuál es y mirará cada vídeo una semana después de publicarlo."), linea("@tucanal o su enlace", "guardar", async (t) => { await pide("radar", { mio: t }); await refrescar(); f(); }))]; }),
  lanzamientos: () => llenar(async (f) => {
    const x = await pide("lanzamiento"), hay = Boolean(x.que), campo = (e, nombre, valor, tipo) => { const c = crea(e, "o-campo"); if (tipo) c.type = tipo; c.value = valor || ""; c.placeholder = nombre; c.setAttribute("aria-label", nombre); return c; };
    const que = campo("input", "qué lanzas", x.que), dia = campo("input", "qué día", x.dia, "date"), hora = campo("input", "a qué hora", x.hora, "time"), cuenta = campo("textarea", "lo que deba saber (si quieres)", x.notas), b = crea("button", hay ? "suave" : "lleno", "guardar"), forma = crea("form", "o-forma");
    que.maxLength = 120; cuenta.maxLength = 1500; que.required = dia.required = true; forma.append(que, mete(crea("div", "o-par"), dia, hora), cuenta, b);
    forma.onsubmit = async (e) => { e.preventDefault(); b.disabled = true; try { await pide("lanzamiento", { que: que.value, dia: dia.value, hora: hora.value, notas: cuenta.value }); document.activeElement?.blur(); await refrescar(); f(); } catch (z) { avisa(z.message); } b.disabled = false; };
    if (!hay) return [seccion("¿qué vas a lanzar?", crea("p", "tenue", "Un vídeo, una web, una canción, un producto. Con el día puesto, cada mañana te dice qué toca."), forma)];
    const cambia = crea("details", "o-antes"); cambia.append(crea("summary", "", "cambiar"), forma, boton("ya no hay lanzamiento", async () => { await pide("lanzamiento", { quitar: true }); await refrescar(); f(); }, "o-quita"));
    return [seccion(x.que, crea("p", "tenue", `${new Date(`${x.dia}T12:00`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" })}${x.hora ? `, ${x.hora}` : ""} · ${foto1.listo.lanzamiento?.split(": ").at(-1) || ""}`), boton("qué toca hoy", () => pedir("lanzamientos"), "lleno")), seccion("pregúntale", linea("¿enseño la web antes del día?", "↑", async (t, i) => { i.value = ""; await pedir("lanzamientos", t); })), cambia];
  }),
  copias: () => crea("p", "tenue", "Enchufa la cámara o la tarjeta. Se da cuenta solo, te pregunta de qué vídeo son los clips y los copia. De la tarjeta no borra nada."),
  taller: () => llenar(async (f) => { const l = await pide("taller"), d = l.find((x) => x.linea); return [seccion("piezas", ...l.map((x) => mete(crea("div", "o-pieza"), crea("i", x.bien ? (x.apagado ? "apagado" : "bien") : "mal"), crea("b", "", x.nombre), crea("span", "", x.dato), !x.bien && crea("p", "tenue", x.arreglo)))), boton("comprobar otra vez", f), d && conectarDavinci(d.linea)]; }),
  limpieza: () => crea("p", "tenue", "Solo toca archivos que ha creado Jarvis. Tus vídeos, nunca."),
};
const canales = (l, f) => { const d = crea("details", "o-antes"); d.append(crea("summary", "", `${l.length} ${l.length === 1 ? "canal" : "canales"}`)); for (const c of l) d.append(mete(crea("div", "aparato"), crea("span", "", c.nombre), boton("quitar", async () => { await pide("radar", { quitar: c.id }); f(); }, "o-quita"))); return d; };
const conectarDavinci = (linea) => seccion("conectar davinci", crea("p", "tenue", "Cada vez que lo abras: Workspace, Console, pega esta línea y pulsa Intro."), crea("code", "", linea), boton("copiar", async (b) => { await navigator.clipboard.writeText(linea); b.textContent = "copiado"; setTimeout(() => (b.textContent = "copiar"), 1500); }));

// ── Abrir, cerrar y el bocadillo de Jarvis ──
export async function abrir(id) {
  abierta = true; document.body.classList.add("en-oficina"); G.setItem("jarvis.vista", "oficina"); $("oficina").inert = false;
  await refrescar(); camara();
  if (id) ver(id);
}
export function cerrar() { abierta = false; document.body.classList.remove("en-oficina"); G.setItem("jarvis.vista", "cara"); $("oficina").inert = true; alCerrar(); }
export function preparar({ cerrado, hablar }) {
  alCerrar = cerrado; alHablar = hablar;
  $("o-entera").onclick = vistaEntera; $("b-alex").onclick = () => (abierta ? ver("alex") : abrir("alex"));
  $("o-marco").addEventListener("click", (e) => { if (e.target.closest("button")) return; if (zona) vistaEntera(); });
  new ResizeObserver(camara).observe($("o-marco")); requestAnimationFrame(latir);
}
