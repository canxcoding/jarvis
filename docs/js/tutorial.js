// El tutorial: va señalando cada sitio de la oficina y, de paso, deja puesto lo que el equipo necesita saber de ti.
import * as sala from "./oficina.js";
import { pc } from "./pc.js";

const crea = sala.crea, G = localStorage, HECHO = "jarvis.tutorial";
export const tutorialVisto = () => G.getItem(HECHO) === "hecho";
const persona = (id) => () => document.querySelector(`.o-persona[data-id="${id}"]`);
let abierto = null;

export async function tutorial({ siempre }) {
  if (abierto) return;
  const datos = sala.oficina.datos, radar = await pc.json("radar"), manos = matchMedia("(pointer: coarse)").matches, se = (id) => datos.agentes.find((a) => a.id === id)?.nombre;
  const PASOS = [
    { titulo: "Esta es tu oficina", texto: "Cada persona sabe hacer una cosa. Ellas trabajan y tú decides con qué te quedas." },
    { en: () => document.getElementById("b-voz"), titulo: "Háblale", texto: `${manos ? "Toca" : "Pulsa aquí, o la barra espaciadora,"} y habla. También puedes escribirle.`, pon: () => { const l = crea("label", "fila"), s = crea("span", "", "hey jarvis"), k = crea("input"); s.append(crea("small", "", "llámale por su nombre, sin tocar nada")); k.type = "checkbox"; k.setAttribute("role", "switch"); k.checked = G.getItem("jarvis.siempre") === "si"; k.onchange = async () => { siempre.checked = k.checked; await siempre.onchange({ target: siempre }); k.checked = siempre.checked; }; l.append(s, k); return l; } },
    { zona: "direccion", en: persona("jarvis"), titulo: "Jarvis", texto: "Tócalo y se abre su cara a toda pantalla. Pregúntale qué tienes hoy, que te recuerde algo en un rato o que le pida algo al equipo." },
    { zona: "radares", en: persona("temas"), titulo: "¿De qué haces vídeos?", texto: `${se("temas")} busca cada mañana lo que se sale de lo normal en tus temas. Escríbelos separados por comas.`, pon: () => sala.temasLinea(radar.temas, () => pc.json("pedir", { cuerpo: { quien: "descubrir" } }).then(sigue)) },
    { zona: "radares", en: persona("canales"), titulo: "¿A quién sigues?", texto: `${se("canales")} vigila a los creadores que te gustan. Añade los que quieras, de uno en uno.`, pon: () => { const d = crea("div"), l = crea("p", "o-puestos", radar.canales.filter((c) => c.origen === "referente").map((c) => c.nombre).join(", ")); d.append(sala.canalLinea(async () => { l.textContent = (await pc.json("radar")).canales.filter((c) => c.origen === "referente").map((c) => c.nombre).join(", "); }), l); return d; } },
    { zona: "contenido", en: persona("referencias"), titulo: "¿Cómo está hecho esto?", texto: `Pásale a ${se("referencias")} un vídeo que te haya gustado. Lo mira fotograma a fotograma, te explica cómo se hace y lo guarda en tu catálogo.` },
    { zona: "software", en: persona("copias"), titulo: "Enchufa la cámara", texto: `${se("copias")} se da cuenta, te pregunta de qué vídeo son los clips y los guarda comprobados. De la tarjeta no borra nada.` },
    { zona: "contenido", en: persona("editor"), titulo: "El primer corte", texto: `${se("editor")} quita errores y repeticiones. Luego le dices qué cambias con tus palabras, coloca planos recurso y lo lleva a DaVinci.` },
    { zona: "analisis", en: persona("analitica"), titulo: "Aprenden cada mañana", texto: `${se("analitica")} estudia cuatro de los vídeos que ha traído el radar, y con eso ${se("contenido")} te propone tres ideas para grabar.` },
    { zona: "direccion", en: persona("jarvis"), titulo: "¿Dónde vives?", texto: "Así sabe si llueve o a qué hora te conviene salir. Solo se usa para mirar el tiempo.", pon: () => sala.ciudadLinea(() => sigue()) },
    { zona: "software", en: persona("taller"), titulo: "¿Trabajan solos?", texto: "Con esto encendido, cada mañana te encuentras hecho el radar, los estudios, las ideas y tu día. Gasta parte de tu plan de Claude, y el pc tiene que estar encendido.", pon: () => sala.nocheFila() },
    { zona: "recepcion", en: persona("alex"), titulo: "Pasa por recepción", texto: `${se("alex")} te guarda todo lo que hay que revisar y te avisa si algo no ha salido.` },
  ];
  let n = 0, vivo = true;
  const capa = crea("div", "tuto"), foco = crea("div", "tuto-foco"), carta = crea("div", "tuto-carta");
  capa.setAttribute("role", "dialog"); capa.setAttribute("aria-modal", "true"); capa.setAttribute("aria-label", "Tutorial"); carta.tabIndex = -1;
  capa.append(foco, carta); document.body.append(capa);
  const fin = () => { vivo = false; abierto = null; capa.remove(); removeEventListener("keydown", tecla); G.setItem(HECHO, "hecho"); sala.vistaEntera(); };
  const tecla = (e) => { if (e.key === "Escape") fin(); };
  addEventListener("keydown", tecla); abierto = capa;
  function sigue() { n++; n < PASOS.length ? paso() : fin(); }
  function paso() {
    const p = PASOS[n], pie = crea("div", "tuto-pie"), b = crea("button", "lleno", n === PASOS.length - 1 ? "empezar" : "siguiente"), s = crea("button", "tuto-salta", n ? "atrás" : "saltar"), c = crea("span", "", `${n + 1} de ${PASOS.length}`);
    sala.vistaEntera(); if (p.zona) sala.acercar(p.zona);
    b.type = s.type = "button"; b.onclick = sigue; s.onclick = () => { if (!n) return fin(); n--; paso(); };
    const x = crea("button", "tuto-x", "×"); x.type = "button"; x.setAttribute("aria-label", "Cerrar el tutorial"); x.onclick = fin;
    pie.append(s, c, b); carta.replaceChildren(x, crea("h2", "", p.titulo), crea("p", "", p.texto), ...(p.pon ? [p.pon()] : []), pie);
    carta.classList.remove("entra"); void carta.offsetWidth; carta.classList.add("entra"); carta.focus({ preventScroll: true });
  }
  (function sigueAlSitio() { // la cámara se mueve: el foco va detrás
    if (!vivo) return;
    const e = PASOS[n].en?.();
    capa.classList.toggle("sin", !e);
    if (e) {
      const r = e.getBoundingClientRect(), alto = e.classList.contains("o-persona") ? (e.dataset.id === "alex" ? 43 : 25) * (parseFloat(getComputedStyle(e).getPropertyValue("--pixel")) || 1) : 0, m = 12;
      const w = Math.max(r.width, 56) + m * 2, h = r.height + alto + m * 2, x = r.left + r.width / 2 - w / 2, y = r.top - alto - m;
      Object.assign(foco.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
      if (innerWidth >= 900) { // al lado de lo que señala, sin taparlo
        const cw = carta.offsetWidth, ch = carta.offsetHeight, der = x + w + 22, izq = x - cw - 22;
        carta.style.left = `${der + cw < innerWidth - 16 ? der : Math.max(16, izq)}px`; carta.style.top = `${Math.max(16, Math.min(innerHeight - ch - 16, y + h / 2 - ch / 2))}px`; carta.style.bottom = "auto";
      }
    }
    if (!e || innerWidth < 900) carta.style.left = carta.style.top = carta.style.bottom = "";
    requestAnimationFrame(sigueAlSitio);
  })();
  paso();
}
