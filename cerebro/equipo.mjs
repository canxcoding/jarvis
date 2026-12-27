// El equipo: quién trabaja en la oficina, qué está haciendo cada uno y qué te queda por revisar.
// Cada persona hace sus tareas de una en una. Lo que acaba espera en la bandeja a que tú digas sí o no.
import { config, leer, guardar } from "./claude.mjs";

export const SALAS = { direccion: "dirección", contenido: "creación de contenido", radares: "radares", analisis: "análisis y marketing", software: "software y sistemas", recepcion: "recepción" };
// Cada puesto lo lleva un personaje que pega con lo que hace. Se cambian en datos/config.json: "equipo": { "editor": { "nombre": "…" } }
export const AGENTES = {
  jarvis: { nombre: "Jarvis", sala: "direccion", puesto: "habla contigo", oficio: "Habla contigo, lleva tu día y reparte el trabajo." },
  contenido: { nombre: "Luffy", sala: "direccion", puesto: "ideas", oficio: "Cada mañana te propone tres ideas con lo que han visto los demás. El rumbo lo pones tú." },
  editor: { nombre: "Zoro", sala: "contenido", puesto: "primer corte", oficio: "Corta: hace el primer corte, coloca los planos recurso y lo lleva a DaVinci." },
  referencias: { nombre: "Quentin", sala: "contenido", puesto: "referencias", oficio: "Mira fotograma a fotograma lo que te gusta y apunta cómo se hace." },
  miniaturas: { nombre: "Basquiat", sala: "contenido", puesto: "miniaturas", oficio: "Saca los mejores fotogramas de tu vídeo y propone la miniatura." },
  temas: { nombre: "Nami", sala: "radares", puesto: "radar de temas", oficio: "Cada mañana busca vídeos de tus temas que se salen de lo normal." },
  canales: { nombre: "Usopp", sala: "radares", puesto: "radar de canales", oficio: "Vigila los canales que tienes de referencia." },
  analitica: { nombre: "Robin", sala: "analisis", puesto: "estudios", oficio: "Estudia cada mañana cuatro de esos vídeos para aprender de ellos." },
  revision: { nombre: "Chopper", sala: "analisis", puesto: "revisión a 7 días", oficio: "Una semana después de publicar, mira cómo ha ido tu vídeo." },
  lanzamientos: { nombre: "Virgil Abloh", sala: "analisis", puesto: "lanzamientos", oficio: "Sabe qué vas a sacar y qué día, y te dice qué toca hoy." },
  copias: { nombre: "Franky", sala: "software", puesto: "copias de la cámara", oficio: "Enchufas la cámara y guarda los clips nuevos, comprobados." },
  taller: { nombre: "Tony Stark", sala: "software", puesto: "taller", oficio: "Comprueba que todas las piezas funcionan." },
  limpieza: { nombre: "Sanji", sala: "software", puesto: "limpieza", oficio: "Quita los archivos de trabajo que ya no hacen falta." },
  alex: { nombre: "Pepper Potts", sala: "recepcion", puesto: "recepción", oficio: "Te enseña lo que hay que revisar y te avisa si algo falla." },
};
for (const [id, cambios] of Object.entries(config.equipo || {})) if (AGENTES[id]) Object.assign(AGENTES[id], cambios);

// Para pedirle algo a alguien por su nombre: «dile a Zoro que…» es para el puesto de editor
export const llano = (x) => String(x).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
export const puestoDe = (x) => { const n = llano(x); return Object.keys(AGENTES).find((id) => llano(AGENTES[id].nombre) === n || llano(AGENTES[id].nombre).split(" ")[0] === n) || n; };

const ABIERTAS = ["en cola", "trabajando"];

export class Equipo {
  #colas = {}; #cortes = new Map(); #problemas = new Map();
  tareas = leer("equipo.json", []).map((t) => (ABIERTAS.includes(t.estado) ? { ...t, estado: "fallo", nota: "Se apagó Jarvis antes de acabar.", paso: null } : t));
  enChat = null; duerme = null; // los rellena el servidor: si su chat de Claude Code está en marcha y hasta cuándo duerme
  alResolver = {}; // qué pasa cuando dices sí o no a cada clase de tarea

  constructor(avisar, alAcabar) { this.avisar = avisar; this.alAcabar = alAcabar; }

  #cambio() { guardar("equipo.json", this.tareas); this.avisar(); }

  // `hacer` recibe cómo ir contando por dónde va y devuelve { nota, datos, revisar }.
  nueva(agente, titulo, hacer, { clase = "tarea", datos = {}, para, callada = false } = {}) {
    const t = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), agente, clase, titulo, datos, para, estado: "en cola", paso: null, nota: "", creado: Date.now() };
    this.tareas.unshift(t);
    const viejas = this.tareas.filter((x) => !ABIERTAS.includes(x.estado) && x.estado !== "revisar").slice(60);
    this.tareas = this.tareas.filter((x) => !viejas.includes(x));
    const corte = new AbortController();
    this.#cortes.set(t.id, corte);
    const trabaja = async () => {
      if (t.estado !== "en cola") return t;
      t.estado = "trabajando"; t.empezado = Date.now(); this.#cambio();
      try {
        const r = (await hacer({ paso: (que) => { if (t.paso !== que) { t.paso = que; this.#cambio(); } }, corta: corte.signal, tarea: t })) || {};
        if (t.estado === "trabajando") Object.assign(t, { estado: r.revisar ? "revisar" : "hecho", nota: r.nota || "", titulo: r.titulo || t.titulo, datos: { ...t.datos, ...r.datos }, dice: r.dice });
      } catch (error) { if (t.estado === "trabajando") Object.assign(t, { estado: "fallo", nota: error.message.slice(0, 300) }); console.log(`  ${agente} ·`, error.message); }
      Object.assign(t, { paso: null, acabado: Date.now() });
      this.#cortes.delete(t.id); this.#cambio();
      if (!callada && t.estado !== "cancelado") this.alAcabar(t);
      return t;
    };
    t.fin = (this.#colas[agente] = (this.#colas[agente] || Promise.resolve()).then(trabaja));
    Object.defineProperty(t, "fin", { enumerable: false }); // la promesa no se guarda en el archivo
    this.#cambio();
    return t;
  }

  // Algo que nadie ha tenido que hacer pero que necesita tu decisión (por ejemplo, "has enchufado una cámara").
  pregunta(agente, titulo, nota, clase, datos = {}, dice) {
    const t = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), agente, clase, titulo, nota, datos, dice, estado: "revisar", creado: Date.now(), acabado: Date.now() };
    this.tareas.unshift(t); this.#cambio(); this.alAcabar(t);
    return t;
  }

  async resolver(id, si, extra) {
    const t = this.tareas.find((x) => x.id === id);
    if (!t || !["revisar", "fallo"].includes(t.estado)) return null;
    const antes = t.estado;
    t.estado = si ? "hecho" : "descartada"; t.resuelto = Date.now();
    try { return (await this.alResolver[t.clase]?.(t, si, extra)) || {}; }
    catch (error) { t.estado = antes; throw error; }
    finally { this.#cambio(); }
  }
  retirar(id) { this.tareas = this.tareas.filter((t) => t.id !== id); this.#cambio(); } // ya no hace falta que contestes
  cancelar(id) {
    const t = this.tareas.find((x) => x.id === id);
    if (!t || !ABIERTAS.includes(t.estado)) return false;
    Object.assign(t, { estado: "cancelado", nota: "Cancelado.", acabado: Date.now() });
    this.#cortes.get(id)?.abort(); this.#cambio();
    return true;
  }

  // Recepción compara lo que tenía que pasar con lo que ha pasado. Cada problema tiene un nombre: si se arregla, se quita.
  problema(clave, agente, que, arreglo) {
    if (!que) { if (this.#problemas.delete(clave)) this.avisar(); return; }
    const antes = this.#problemas.get(clave);
    this.#problemas.set(clave, { clave, agente, que, arreglo, desde: antes?.desde || Date.now() });
    if (antes?.que !== que) this.avisar();
  }
  get problemas() { return [...this.#problemas.values()]; }
  get porRevisar() { return this.tareas.filter((t) => t.estado === "revisar" || (t.estado === "fallo" && !t.resuelto && Date.now() - t.creado < 3 * 86400e3)); }
  ocupado(agente) { return this.tareas.some((t) => t.agente === agente && t.estado === "trabajando"); }

  foto() {
    return {
      agentes: Object.entries(AGENTES).map(([id, a]) => {
        const t = this.tareas.find((x) => x.agente === id && x.estado === "trabajando");
        const revisar = id === "alex" ? this.porRevisar.length + this.problemas.length : this.porRevisar.filter((x) => x.agente === id).length;
        const chat = !t && this.enChat?.(id);
        return { id, ...a, trabaja: Boolean(t || chat), revisar, estado: t ? t.paso || t.titulo : chat ? `trabajando en el chat «${chat}»` : revisar ? `esperando a ${config.nombre || "que lo veas"}` : this.duerme?.(id) || "libre" };
      }),
      salas: SALAS, tareas: this.tareas.slice(0, 40), problemas: this.problemas,
    };
  }
}
