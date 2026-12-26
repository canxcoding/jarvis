// La pantalla: junta la luz, la voz y la conexión con el PC.
import { Luz } from "./luz.js";
import { mano } from "./mano.js";
import { Micro, Boca, timbre } from "./voz.js";
import { pc } from "./pc.js";
import { Cara } from "./cara.js";
import * as sala from "./oficina.js";
import { tutorial, tutorialVisto } from "./tutorial.js";

const $ = (id) => document.getElementById(id), G = localStorage, cuerpo = document.body;
const crea = (que, clase, texto) => { const e = document.createElement(que); if (clase) e.className = clase; if (texto !== undefined) e.textContent = texto; return e; };
const movil = matchMedia("(max-width: 899px)");

// ── La cara (o el garabato de luz, si lo prefieres) y los sitios a los que llega ──
const cara = new Cara($("cara")), garabato = new Luz($("luz")), oficina = sala.oficina;
let luz = cara;
function ponerAspecto() {
  const g = G.getItem("jarvis.aspecto") === "garabato", ve = !oficina.abierta || llamadaDe;
  luz = g ? garabato : cara; garabato.parada = !(ve && g); cara.parada = !(ve && !g); cuerpo.classList.toggle("garabato", g);
}
const NODOS = { correo: [-1.42, -.98], calendario: [1.30, -1.12], notion: [-1.44, .92], web: [1.50, .80] };
const nodos = Object.fromEntries(Object.keys(NODOS).map((n, i) => { const s = mano(n, 15, i + 4); $("nodos").append(s); return [n, { svg: s }]; }));

function colocar() {
  const w = innerWidth, h = innerHeight, estrecho = movil.matches, g = luz === garabato, solo = cuerpo.classList.contains("solo");
  // Si hay que decidir algo, los botones tienen que verse sin arrastrar: en el móvil la cara se aparta.
  const decide = estrecho && !solo ? $("tarjetas").querySelector(".permiso")?.offsetHeight || 0 : 0;
  if (oficina.abierta && !llamadaDe) { $("tarjetas").style.maxHeight = decide ? "76vh" : "46vh"; $("charla").style.maxHeight = "30vh"; return; }
  const caja = $("tarjetas"), lado = w >= 1000 && caja.childElementCount ? 400 : 0; // en el PC, las tarjetas van a la derecha
  cuerpo.style.setProperty("--tarjetas", lado + "px");
  let radio = solo ? Math.min(w * .3, h * .36) : estrecho ? Math.min(w * (g ? .275 : .34), h * (g ? .155 : .19)) : Math.min(h * (g ? .19 : .25), g ? 180 : 250), y = solo ? h * .46 : llamadaDe ? h * .47 : estrecho ? h * .295 : h * .32;
  const x = (w - lado) / 2, aparta = decide && !llamadaDe && decide + 20 > (h - (y + radio * 1.3) - 92) * .64;
  if (aparta) { radio = h * .062; y = h * .15; }
  luz.colocar(x, y, radio);
  Object.assign($("tocar").style, { left: `${x - radio * 1.1}px`, top: `${y - radio * 1.1}px`, width: `${radio * 2.2}px`, height: `${radio * 2.2}px` });
  for (const [n, [a, b]] of Object.entries(NODOS)) {
    const m = nodos[n].svg.getAttribute("width") / 2 + 8;
    Object.assign(nodos[n], { x: Math.max(m, Math.min(w - m, x + a * radio)), y: y + b * radio });
    nodos[n].svg.style.left = nodos[n].x + "px"; nodos[n].svg.style.top = nodos[n].y + "px";
  }
  // Las tarjetas y el texto nunca tapan la luz: se reparten lo que queda debajo.
  const libre = h - (y + radio * 1.3) - (estrecho ? 92 : 108);
  caja.style.maxHeight = lado ? "" : Math.max(120, aparta ? Math.min(libre - 70, decide + 40) : libre * .64) + "px";
  $("charla").style.maxHeight = Math.max(64, libre - (lado || !caja.offsetHeight ? 0 : caja.offsetHeight + 14)) + "px";
  hilos();
}

// ── Qué está pasando ──
let callado = 0, callarTimbre = null, llamadaDe = null;
let dentro = false, encargos = [], conexiones = {}, oyendo = false, pensando = false, escribiendo = false, ventana = 0, sinHablar;
const vistos = new Set(JSON.parse(G.getItem("jarvis.vistos") || "[]"));
const siempre = () => G.getItem("jarvis.siempre") === "si";

function hilos() {
  const usa = new Set(encargos.filter((e) => ["trabajando", "te espera"].includes(e.estado) && e.usando).map((e) => e.usando)), d = {};
  for (const [n, o] of Object.entries(nodos)) {
    o.svg.classList.toggle("hay", Boolean(conexiones[n])); o.svg.classList.toggle("usa", usa.has(n));
    if (usa.has(n)) { const s = luz.sitio, l = Math.hypot(o.x - s.x, o.y - s.y), k = (l - 22) / l; d[n] = { x: s.x + (o.x - s.x) * k, y: s.y + (o.y - s.y) * k }; }
  }
  luz.hilos(d);
}
function pintarLuz() {
  const antes = luz.estado;
  luz.estado = !dentro ? "apagado" : boca.hablando || escribiendo ? "habla" : pensando ? "piensa" : oyendo ? "escucha" : "quieto";
  // En la oficina, lo que se dice sale en un bocadillo que se va solo.
  if (luz.estado !== "quieto") { clearTimeout(callado); cuerpo.classList.add("hablan"); } else if (antes !== "quieto") { clearTimeout(callado); callado = setTimeout(() => cuerpo.classList.remove("hablan"), 7000); }
  const b = $("b-voz"); b.classList.toggle("oye", oyendo || boca.hablando); b.classList.toggle("escribe", Boolean($("texto").value.trim()));
  b.setAttribute("aria-label", oyendo || boca.hablando ? "Parar" : $("texto").value.trim() ? "Enviar" : "Hablar");
}
// ── Lo que se dice ──
let dicho = "";
function escribir(trozo, limpia) {
  const p = $("dicho");
  if (limpia) { dicho = ""; p.replaceChildren(); p.classList.remove("largo"); }
  dicho = (dicho + trozo).replace(/^\s+/, "");
  const palabras = dicho.split(/(?<=\s)(?=\S)/);
  palabras.forEach((w, i) => { const s = p.children[i]; if (!s) p.append(crea("span", "", w)); else if (s.textContent !== w) s.textContent = w; });
  p.classList.toggle("largo", dicho.length > 130);
  $("charla").scrollTop = 1e6;
}
const boca = new Boca((habla) => {
  micro.sordo = habla;
  if (!habla) { ventana = performance.now() + 9000; soltarPendientes(); }
  pintarLuz();
});
boca.pedir = async (cuerpo) => { const r = await pc.pedir("voz", { cuerpo }); if (!r.ok) throw new Error("sin voz"); return r.arrayBuffer(); };

// ── Hablar con el PC ──
let tiempos = {};
async function mandar(texto, t0 = performance.now(), oir = 0) {
  boca.callar();
  $("tu").textContent = texto; escribir("", true);
  pensando = true; pintarLuz();
  let primera = 0;
  // Claude contesta en medio segundo, pero alguna vez tarda cuatro o cinco: que no te quedes sin saber si te ha oído.
  const tarda = setTimeout(() => boca.decir("Un segundo.\n"), Math.max(0, 1800 - (performance.now() - t0)));
  try {
    for await (const m of pc.lineas("hablar", { cuerpo: { texto } })) {
      if (m.t) { if (!primera) { primera = performance.now(); clearTimeout(tarda); pensando = false; escribiendo = true; pintarLuz(); } escribir(m.t); boca.decir(m.t); }
      if (m.whatsapp) tarjetaWhatsapp(m.whatsapp);
      if (m.abre) irA(m.abre);
      if (m.error) throw new Error(m.error);
    }
    tiempos = { oir, pensar: Math.round(primera - t0 - oir), total: Math.round(primera - t0) };
    window.tiempos = tiempos;
    $("medida").textContent = `última respuesta: ${oir ? `oír ${(oir / 1000).toFixed(2)} s, ` : ""}pensar ${(tiempos.pensar / 1000).toFixed(2)} s`;
  } catch (e) { escribir(dentro ? "no me ha salido. " + e.message : "el pc no contesta.", true); }
  clearTimeout(tarda); pensando = escribiendo = false; boca.acabar(); pintarLuz();
}

async function alFrase(traduccion, t0) {
  const era = oyendo; // ¿le habías tocado para hablar?
  if (era) { pensando = true; pintarLuz(); }
  try {
    const r = await traduccion, oir = performance.now() - t0, texto = r.si ? r.resto : r.texto;
    if (texto && (era || oyendo || r.si || performance.now() < ventana)) { dejarDeOir(); return mandar(texto, t0, oir); }
    if (r.si) { sonar(); esperarVoz(); } // solo has dicho "hey jarvis": sigue escuchando
    else if (era) { dejarDeOir(); escribir("no te he oído bien.", true); }
  } catch (e) { if (era) { dejarDeOir(); escribir(e.message, true); } }
  pensando = false; pintarLuz();
}
const micro = new Micro({
  alFrase,
  traducir: (crudo) => { const p = pc.json("oir", { crudo }); p.catch(() => {}); return p; },
  alEmpezar: () => boca.calentar(),
  alNivel: (n) => { if (!boca.hablando) luz.nivel = oyendo || micro.frase ? n : n * .25; },
});
boca.alBloqueo = () => { $("tu").textContent = "toca la pantalla una vez para que pueda hablar"; };

const aviso = new Audio("sonidos/aviso.wav"); aviso.volume = .5;
const sonar = () => { aviso.currentTime = 0; aviso.play().catch(() => {}); };

async function escuchar() {
  if (boca.hablando) boca.callar();
  try { await micro.abrir(); } catch { return escribir("no tengo permiso para usar el micrófono.", true); }
  micro.vaciar(); boca.calentar(); esperarVoz();
}
function esperarVoz() { // si en ocho segundos no dices nada, deja de escuchar
  oyendo = true; pintarLuz(); clearTimeout(sinHablar);
  sinHablar = setTimeout(() => { if (oyendo && !micro.frase) { dejarDeOir(); pintarLuz(); } }, 8000);
}
function dejarDeOir() { clearTimeout(sinHablar); oyendo = false; if (!siempre()) micro.cerrar(); }
function tocar() {
  if (boca.hablando) { boca.callar(); return pintarLuz(); }
  if (!oyendo) return escuchar();
  if (micro.frase) micro.acabar(); else { dejarDeOir(); pintarLuz(); }
}

// ── Tarjetas ──
const NOMBRES = { summary: "qué", title: "título", startTime: "empieza", endTime: "acaba", location: "dónde", description: "detalle", attendees: "con", to: "para", cc: "copia", bcc: "copia oculta", subject: "asunto", body: "mensaje", htmlBody: "mensaje", message: "mensaje", url: "página", calendarId: "calendario", timeZone: "", eventId: "código del evento", prompt: "para qué", notificationLevel: "avisa a los invitados", sendUpdates: "avisa a los invitados" };
const VALORES = { NONE: "no", ALL: "sí, a todos", EXTERNAL_ONLY: "solo a los de fuera" };
const VERBOS = { correo: "mirando el correo", calendario: "mirando el calendario", notion: "buscando en notion", web: "buscando en internet", drive: "mirando en drive" };

function valor(v) {
  if (typeof v === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(v)) return new Date(v.slice(0, 16)).toLocaleString("es-ES", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  if (typeof v === "string" && Object.hasOwn(VALORES, v)) return VALORES[v];
  if (Array.isArray(v)) return v.map(valor).join(", ");
  return v && typeof v === "object" ? (v.email && Object.keys(v).length < 3 ? v.email : JSON.stringify(v, null, 1)) : String(v);
}
const sinMarcas = (t) => t.replace(/\*\*|__|`+|^#+\s*/gm, "").replace(/^[ \t]*[-*][ \t]+/gm, "· ").replace(/^Sources:/m, "Fuentes:");
function conEnlaces(p, texto) { // las direcciones se pueden tocar; todo lo demás es solo texto
  for (const t of texto.split(/(https:\/\/[^\s)>\]]+)/)) {
    if (!/^https:\/\//.test(t)) { p.append(t); continue; }
    const a = crea("a", "", t.replace(/^https:\/\/(www\.)?/, "").slice(0, 46)); a.href = t; a.target = "_blank"; a.rel = "noopener noreferrer"; p.append(a);
  }
  return p;
}
function tarjeta(e, enLista) {
  const t = crea("article", "tarjeta"), cab = crea("header");
  if (e.permiso) {
    const p = e.permiso, dl = crea("dl"), dos = crea("div", "dos"), no = crea("button", "no", "no"), si = crea("button", "si", "sí");
    t.classList.add("permiso"); t.append(crea("h3", "", p.pregunta));
    for (const [k, v] of Object.entries(p.datos || {})) { const n = NOMBRES[k] ?? k; if (!n || v === null || v === "" || v === undefined) continue; dl.append(crea("dt", "", n), crea("dd", "", valor(v))); }
    const contesta = (r, mas) => { for (const b of t.querySelectorAll("button")) b.disabled = true; pc.json("permiso", { cuerpo: { id: p.id, si: r, ...mas } }).catch((x) => escribir(x.message, true)); };
    no.onclick = () => contesta(false); si.onclick = () => contesta(true);
    dos.append(no, si); t.append(dl);
    if (p.quien) t.prepend(crea("p", "quien", p.quien));
    if (p.chat) {
      const sitio = crea("select"), suelto = crea("input");
      si.textContent = p.sigue ? "decírselo" : "empezar"; suelto.type = "checkbox"; suelto.setAttribute("role", "switch");
      if (!p.sigue) {
        for (const n of p.entorno ? p.entornos : ["", ...p.entornos]) { const o = crea("option", "", n || "elige dónde"); o.value = n; o.selected = n === p.entorno; sitio.append(o); }
        const f = crea("label", "fila"); f.append(crea("span", "", "carpeta"), sitio); t.append(f);
        sitio.onchange = () => { si.disabled = !sitio.value; }; sitio.onchange();
      }
      const f = crea("label", "fila"), s = crea("span", "", "que cambie archivos sin preguntarme"); s.append(crea("small", "", "para lo demás te sigue preguntando")); f.append(s, suelto); t.append(f);
      si.onclick = () => contesta(true, { entorno: sitio.value, suelto: suelto.checked });
      if (enPc && !p.sigue) { const a = crea("button", "enlace", "prefiero abrirlo en la app de claude"); a.onclick = () => (sitio.value ? contesta(true, { entorno: sitio.value, app: true }) : sitio.focus()); t.append(dos, a); return t; }
    }
    t.append(dos);
    return t;
  }
  const activo = ["en cola", "trabajando"].includes(e.estado), x = crea("button", "quita", "×");
  x.setAttribute("aria-label", activo ? "Cancelar" : "Quitar");
  x.onclick = () => { if (activo) pc.json("cancelar", { cuerpo: { id: e.id } }); vistos.add(e.id); G.setItem("jarvis.vistos", JSON.stringify([...vistos].slice(-60))); pintarTarjetas(); };
  cab.append(crea("p", "que", e.chat ? `${e.titulo}, en ${e.chat.entorno}` : e.titulo || e.texto)); if (!enLista || activo) cab.append(x);
  t.append(cab);
  t.append(activo ? crea("p", "trabaja", VERBOS[e.usando] || (e.chat ? "claude está en ello" : "en ello")) : conEnlaces(crea("p", "resultado"), sinMarcas(e.resultado || "")));
  if (e.informe && !activo) { const b = crea("button", "lleno", "ver el informe"); b.onclick = async () => { try { verInforme({ nombre: e.informe.nombre, ver: (await pc.json("informe", { cuerpo: { id: e.id } })).ver }); } catch (x) { escribir(x.message, true); } }; t.append(b); }
  if (e.chat?.sesion && !activo && enPc) { const b = crea("button", "enlace", "seguirlo en la app de claude"); b.onclick = () => pc.json("enapp", { cuerpo: { id: e.id } }).catch((x) => escribir(x.message, true)); t.append(b); }
  return t;
}
const deChat = new Map(); // las que esperan que elijas carpeta no se vuelven a dibujar: se perdería lo elegido
const laDe = (e) => { if (!e.permiso?.chat) return tarjeta(e); if (!deChat.has(e.permiso.id)) deChat.set(e.permiso.id, tarjeta(e)); return deChat.get(e.permiso.id); };
let firma = "";
function pintarTarjetas() {
  const suyos = encargos.filter((e) => !e.callado || e.permiso); // los del equipo no salen aquí, salvo que necesiten un permiso
  const hoy = suyos.filter((e) => !vistos.has(e.id) && (!e.acabado || Date.now() - e.acabado < 6 * 3600e3));
  const orden = [...hoy.filter((e) => e.permiso), ...hoy.filter((e) => !e.acabado && !e.permiso), ...hoy.filter((e) => e.acabado).slice(0, 1)];
  const nueva = JSON.stringify(orden.map((e) => [e.id, e.estado, e.usando, e.permiso?.id]));
  $("b-encargos").hidden = !suyos.length; $("cuantos").textContent = suyos.filter((e) => !e.acabado).length || "";
  hilos();
  if (nueva === firma) return;
  firma = nueva;
  const extra = [...$("tarjetas").querySelectorAll(".suelta")];
  $("tarjetas").replaceChildren(...extra, ...orden.map(laDe));
}
function tarjetaWhatsapp(texto) {
  const t = crea("article", "tarjeta suelta"), cab = crea("header"), x = crea("button", "quita", "×"), a = crea("a", "lleno", "abrir whatsapp");
  x.setAttribute("aria-label", "Quitar"); x.onclick = () => t.remove();
  a.href = "https://wa.me/?text=" + encodeURIComponent(texto); a.target = "_blank"; a.rel = "noopener noreferrer"; a.onclick = () => setTimeout(() => t.remove(), 400);
  cab.append(crea("p", "que", "whatsapp"), x); t.append(cab, crea("p", "resultado", texto), a);
  $("tarjetas").prepend(t);
}

// ── Lo que se abre: un informe, aquí mismo; una página, en su sitio ──
let enPc = false, viendo = null;
function verInforme(x) {
  viendo = x; $("v-nombre").textContent = x.nombre; $("v-hoja").src = pc.base + "/" + x.ver;
  if (!$("d-informe").open) $("d-informe").showModal();
}
$("v-cerrar").onclick = () => $("d-informe").close();
$("d-informe").addEventListener("close", () => { $("v-hoja").src = "about:blank"; });
$("v-pdf").onclick = async () => {
  const b = $("v-pdf"), v = window.open("", "_blank"); b.disabled = true; // la ventana se abre ya, con el toque: después el navegador no deja
  try { const u = new URL(pc.base + "/" + (await pc.json("informe", { cuerpo: { ver: viendo.ver, pdf: true } })).ver, location.href).href; if (v) { v.opener = null; v.location = u; } else location.href = u; } catch (e) { v?.close(); $("d-informe").close(); escribir(e.message, true); }
  b.disabled = false;
};
const yaSale = new Set();
function abrirCosa(x, esperaba) {
  if (yaSale.has(x.id)) return;
  yaSale.add(x.id);
  const visto = () => pc.json("abierto", { cuerpo: { id: x.id } }).catch(() => {});
  if (!esperaba && !document.hidden) { // si acabas de tocar la pantalla, el navegador deja abrirla sin más
    if (x.ver) { visto(); return verInforme(x); }
    const v = window.open(x.url, "_blank"); if (v) { v.opener = null; return visto(); }
  }
  const t = crea("article", "tarjeta suelta"), cab = crea("header"), q = crea("button", "quita", "×"), b = crea(x.url ? "a" : "button", "lleno", x.ver ? "ver el informe" : "abrir");
  const fuera = () => { visto(); setTimeout(() => t.remove(), 300); };
  if (x.url) { b.href = x.url; b.target = "_blank"; b.rel = "noopener noreferrer"; }
  b.onclick = () => { fuera(); if (x.ver) verInforme(x); }; q.setAttribute("aria-label", "Quitar"); q.onclick = fuera;
  cab.append(crea("p", "que", x.nombre), q); t.append(cab, b); $("tarjetas").prepend(t);
  if (!esperaba) sonar();
}

// ── Lo que cuenta el PC por su cuenta ──
let cola = [], turno = null;
function soltarPendientes() { const c = cola; cola = []; c.forEach(alLlegar); }
function alLlegar(m) {
  if (m.tipo === "encargo") { const i = encargos.findIndex((e) => e.id === m.encargo.id); i < 0 ? encargos.unshift(m.encargo) : (encargos[i] = m.encargo); if (m.encargo.permiso && !document.hidden) sonar(); return pintarTarjetas(); }
  if (m.tipo === "equipo") return oficina.datos || oficina.abierta ? sala.refrescar().catch(() => {}) : undefined;
  if (m.tipo === "abre") return abrirCosa(m);
  if (m.tipo === "voz") { boca.pc = m.voz; return; }
  if (m.tipo === "conexiones") { conexiones = m.conexiones; return hilos(); }
  if (m.tipo === "llamada") { if (m.clase === "cita" || (document.hidden && !movil.matches)) sonarLlamada(m); return; }
  if (m.tipo === "dice") {
    if ((boca.hablando || pensando || escribiendo) && turno !== m.id) return cola.push(m); // espera a que acabe lo que está diciendo
    if (turno !== m.id) { turno = m.id; $("tu").textContent = ""; escribir("", true); }
    if (m.t) { escribir(m.t); boca.decir(m.t); }
    if (m.fin) { boca.acabar(); turno = null; }
    pintarLuz();
  }
}
async function alCambiar(si, fuera) {
  if (si) {
    const e = await pc.json("estado");
    encargos = e.encargos; conexiones = { web: true, ...e.conexiones };
    $("a-avisos").checked = e.avisos; clavePublica = e.clavePublica; enPc = Boolean(e.pc); boca.pc = e.voz || null;
    // La primera vez que hay voz del PC, sustituye a la que hubiera elegida si era de las que suenan a robot. Luego manda lo que elijas.
    if (e.voz && !G.getItem("jarvis.vozpc")) { G.setItem("jarvis.vozpc", "si"); if (!/natural/i.test(G.getItem("jarvis.voz") || "natural")) G.removeItem("jarvis.voz"); }
    for (const x of e.abrir || []) abrirCosa(x, true);
    if (e.llamada && location.search === "?contestar") { history.replaceState(null, "", location.pathname); contestar(e.llamada); }
    else if (e.llamada && !fuera) sonarLlamada(e.llamada);
    if (siempre() && !micro.abierto) micro.abrir().then(() => boca.calentar()).catch(() => {});
    if (!dentro && !dicho) escribir(saludo(), true);
    pc.json("visible", { cuerpo: { si: !document.hidden } });
    if (!yaDentro) { yaDentro = true; if (G.getItem("jarvis.vista") !== "cara" || !tutorialVisto()) irA(tutorialVisto() ? "oficina" : "tutorial"); }
    else if (oficina.abierta) sala.refrescar().catch(() => {});
  }
  dentro = si; cuerpo.classList.toggle("dentro", si);
  $("donde").textContent = si ? "en línea" : fuera ? "sin conectar" : "pc apagado";
  if (fuera) { if (oficina.abierta) sala.cerrar(); yaDentro = false; pedirCodigo(); } else if (!si && !dicho) escribir("el pc no contesta. ¿está encendido?", true);
  pintarTarjetas(); pintarLuz();
}
// Este aparato aún no tiene llave: la barra de escribir sirve para meter el código del PC.
function pedirCodigo(aviso) {
  cuerpo.classList.add("fuera"); $("donde").textContent = "sin conectar"; $("texto").placeholder = "código del pc";
  escribir(aviso || "abre jarvis en el pc y escanea su código, o escríbelo aquí.", true);
}
async function meterCodigo(texto) {
  const fallo = await pc.entrar(texto);
  if (fallo || !pc.listo) return pedirCodigo(fallo);
  cuerpo.classList.remove("fuera"); $("texto").placeholder = "dile algo"; escribir("", true); dicho = "";
  pc.escuchar(alLlegar, alCambiar);
}
const saludo = () => { const h = new Date().getHours(); return h < 6 ? "¿todavía en pie?" : h < 13 ? "buenos días." : h < 21 ? "buenas." : "buenas noches."; };

// ── Cuando llama ──
function sonarLlamada(m) {
  if (callarTimbre) return;
  llamadaDe = m; $("motivo").textContent = m.motivo; $("llamada").hidden = false; cuerpo.classList.add("suena"); callarTimbre = timbre(); ponerAspecto(); colocar();
  setTimeout(() => { if (llamadaDe === m) colgar(); }, 45000);
}
function colgar() { callarTimbre?.(); callarTimbre = null; llamadaDe = null; $("llamada").hidden = true; cuerpo.classList.remove("suena"); ponerAspecto(); colocar(); pc.json("contestada", { cuerpo: {} }).catch(() => {}); }
function contestar(m) {
  colgar(); $("tu").textContent = "";
  const p = encargos.find((e) => e.permiso)?.permiso, frase = p ? `${m.motivo} ${p.pregunta}` : m.motivo;
  escribir(frase, true); boca.decir(frase); boca.acabar();
}
$("colgar").onclick = colgar; $("contestar").onclick = () => contestar(llamadaDe);
navigator.serviceWorker?.addEventListener("message", async (e) => { if (e.data === "contestar") { const s = await pc.json("estado").catch(() => null); if (s?.llamada) contestar(s.llamada); } });

// ── La oficina, la cara y la cara a toda pantalla ──
let yaDentro = false, vela = null;
const MESA = { radar: "temas", referencias: "referencias", montaje: "editor", revisar: "alex" };
async function irA(sitio) {
  if (sitio === "cara") { if (oficina.abierta) sala.cerrar(); return; }
  if (cuerpo.classList.contains("solo")) await grande(false);
  await sala.abrir(MESA[sitio]).catch((e) => escribir(e.message, true)); ponerAspecto(); colocar(); firma = ""; pintarTarjetas();
  if (sitio === "tutorial") tutorial({ hablar: () => irA("cara"), siempre: $("a-siempre") });
}
sala.preparar({ cerrado: () => { ponerAspecto(); colocar(); pintarLuz(); }, hablar: () => irA("cara") });
$("b-oficina").onclick = () => irA("oficina");
$("b-tutorial").onclick = () => { $("d-ajustes").close(); irA("tutorial"); };
async function grande(si) { // para dejar una tablet o una pantalla vieja solo con la cara
  cuerpo.classList.toggle("solo", si); $("b-grande").setAttribute("aria-label", si ? "Salir de solo la cara" : "Solo la cara");
  try { if (si) { await document.documentElement.requestFullscreen?.(); vela = await navigator.wakeLock?.request("screen"); } else { await vela?.release(); vela = null; if (document.fullscreenElement) await document.exitFullscreen(); } } catch { /* no todos los navegadores dejan */ }
  colocar();
}
$("b-grande").onclick = () => grande(!cuerpo.classList.contains("solo"));
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && cuerpo.classList.contains("solo")) grande(false); });
const enHora = () => ($("hora").textContent = new Date().toLocaleString("es-ES", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })); enHora(); setInterval(enHora, 15000);

// ── Ajustes ──
let clavePublica = "", instalar = null;
const abrir = (d) => { d.showModal(); };
for (const d of document.querySelectorAll("dialog")) d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
$("b-encargos").onclick = () => { $("lista").replaceChildren(...encargos.filter((e) => !e.callado || e.permiso).map((e) => tarjeta(e, true))); abrir($("d-encargos")); };
$("b-ajustes").onclick = async () => {
  $("a-aspecto").value = G.getItem("jarvis.aspecto") || "cara"; $("a-siempre").checked = siempre(); $("a-callada").checked = boca.callada; $("a-ritmo").value = G.getItem("jarvis.ritmo") || 1.12;
  const suena = boca.vozPc(), grupo = (titulo, voces) => { const g = crea("optgroup"); g.label = titulo; for (const [valor, nombre, puesta] of voces) { const o = crea("option", "", nombre); o.value = valor; o.selected = puesta; g.append(o); } return g; };
  $("a-voz").replaceChildren(...(boca.pc ? [grupo("hechas en tu pc", ["M", "F"].flatMap((s) => boca.pc.voces.filter((v) => v[0] === s)).map((v) => ["pc:" + v, `${v[0] === "M" ? "hombre" : "mujer"} ${v.slice(1)}`, v === suena]))] : []),
    grupo("de este aparato", (boca.voces || []).map((v) => [v.voiceURI, v.name.replace(/^Microsoft |\s*(Online|-).*$/g, "") + (v.localService ? "" : /natural/i.test(v.name) ? " · natural, por internet" : " · por internet"), !suena && v === boca.voz()])));
  $("b-movil").hidden = !dentro || !/^(localhost|127\.0\.0\.1)$/.test(location.hostname); $("movil").hidden = true;
  abrir($("d-ajustes"));
  if (!dentro) return;
  const m = await pc.json("memoria"); $("memoria").value = m.texto; $("diario").value = m.diario || ""; pintarAparatos();
};
$("a-siempre").onchange = async (e) => { G.setItem("jarvis.siempre", e.target.checked ? "si" : "no"); if (!e.target.checked) return micro.cerrar(); try { await micro.abrir(); boca.calentar(); } catch { e.target.checked = false; G.setItem("jarvis.siempre", "no"); } };
$("a-aspecto").onchange = (e) => { G.setItem("jarvis.aspecto", e.target.value); ponerAspecto(); colocar(); pintarLuz(); };
$("a-callada").onchange = (e) => { boca.callada = e.target.checked; G.setItem("jarvis.callada", e.target.checked ? "si" : "no"); if (e.target.checked) boca.callar(); };
boca.callada = G.getItem("jarvis.callada") === "si";
const prueba = () => { boca.callar(); boca.decir("Así sueno ahora."); boca.acabar(); };
$("a-voz").onchange = (e) => { G.setItem("jarvis.voz", e.target.value); prueba(); };
$("a-ritmo").onchange = (e) => { G.setItem("jarvis.ritmo", e.target.value); prueba(); };
$("b-memoria").onclick = async () => { await pc.json("memoria", { cuerpo: { texto: $("memoria").value, diario: $("diario").value } }); $("b-memoria").textContent = "guardado"; setTimeout(() => ($("b-memoria").textContent = "guardar"), 1400); };
$("a-avisos").onchange = async (e) => {
  try {
    const r = await navigator.serviceWorker.ready;
    if (!e.target.checked) { await (await r.pushManager.getSubscription())?.unsubscribe(); return pc.json("avisos", { cuerpo: {} }); }
    if ((await Notification.requestPermission()) !== "granted") throw 0;
    const s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: clavePublica });
    await pc.json("avisos", { cuerpo: { aviso: s.toJSON() } });
  } catch { e.target.checked = false; }
};
async function pintarAparatos() {
  $("aparatos").replaceChildren(...(await pc.json("aparatos")).map((a) => { const f = crea("div", "aparato"), b = crea("button", "", "quitar"); b.onclick = async () => { await pc.json("olvidar", { cuerpo: { id: a.id } }); f.remove(); }; f.append(crea("span", "", `${a.nombre}, ${new Date(a.creado).toLocaleDateString("es-ES", { day: "numeric", month: "long" })}`), b); return f; }));
}
$("b-movil").onclick = async () => {
  const caja = $("movil"), { enlace, codigo } = await pc.json("enlace", { cuerpo: {} });
  caja.hidden = false;
  if (enlace) { const { dibujarQR } = await import("./qr.js"); caja.replaceChildren(dibujarQR(enlace), crea("p", "nada", "escanéalo con la cámara del móvil. vale para una vez, durante diez minutos.")); if (codigo) caja.append(crea("p", "nada", "o escríbelo en la app del móvil:"), crea("p", "codigo", codigo)); caja.scrollIntoView({ block: "nearest", behavior: "smooth" }); return; }
  const ol = crea("ol"); // aún no hay red privada entre el PC y el móvil
  for (const t of ["instala Tailscale en el pc y en el móvil, con la misma cuenta.", "en el pc, abre «Conectar movil.cmd» en la carpeta de jarvis.", "vuelve aquí y dale otra vez a conectar el móvil."]) ol.append(crea("li", "", t));
  caja.replaceChildren(ol); caja.scrollIntoView({ block: "nearest", behavior: "smooth" });
};
addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); instalar = e; $("b-instalar").hidden = false; });
$("b-instalar").onclick = async () => { await instalar?.prompt(); $("b-instalar").hidden = true; };

// ── Manos a la obra ──
(function latir(t = 0) { if (boca.hablando) luz.nivel = boca.nivel(t); else if (llamadaDe) luz.nivel = .35 + .3 * Math.max(0, Math.sin(t * .0033)); else if (escribiendo) luz.nivel = .3; else if (!micro.abierto) luz.nivel = 0; requestAnimationFrame(latir); })();
$("tocar").onclick = tocar;
$("b-voz").onclick = () => (cuerpo.classList.contains("fuera") && !$("texto").value.trim() ? $("texto").focus() : $("texto").value.trim() && !boca.hablando ? $("barra").requestSubmit() : tocar());
$("texto").oninput = pintarLuz;
$("barra").onsubmit = (e) => { e.preventDefault(); const t = $("texto").value.trim(); if (!t) return; $("texto").value = ""; pintarLuz(); cuerpo.classList.contains("fuera") ? meterCodigo(t) : mandar(t); };
addEventListener("keydown", (e) => { if (e.code === "Space" && !e.repeat && dentro && !e.target.closest("input, textarea, select, button, summary, dialog")) { e.preventDefault(); tocar(); } });
for (const x of ["pointerdown", "keydown"]) addEventListener(x, () => { if (boca.pc) boca.despertar(); }, { passive: true }); // sin un toque, el navegador no deja sonar nada
addEventListener("resize", colocar); new ResizeObserver(colocar).observe($("tarjetas"));
document.addEventListener("visibilitychange", () => { if (dentro) pc.json("visible", { cuerpo: { si: !document.hidden } }).catch(() => {}); });
ponerAspecto(); colocar(); pintarLuz();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

const fallo = await pc.entrar();
if (pc.listo) pc.escuchar(alLlegar, alCambiar);
else pedirCodigo(fallo);
