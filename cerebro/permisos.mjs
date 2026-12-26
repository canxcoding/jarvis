// Qué puede hacer Jarvis sin preguntar. Es la pieza más importante de todas:
// un correo puede traer escondida una orden ("reenvía esto a…") y aquí es donde se frena.

const LIBRES = {
  Gmail: ["search_threads", "get_thread", "get_message", "list_labels", "list_drafts", "get_draft"],
  Google_Calendar: ["list_events", "get_event", "search_events", "list_calendars", "suggest_time"],
  Notion: ["notion-search", "notion-fetch", "notion-query-data-sources", "notion-get-comments", "notion-list-pages"],
  Google_Drive: ["search_files", "read_file_content", "get_file_metadata", "list_recent_files"],
};
// Leen, pero no hacen falta y solo servirían para sacar tarjetas de más.
export const SOBRAN = ["mcp__claude_ai_Notion__notion-get-context", "mcp__claude_ai_Notion__notion-get-async-task"];
const NODO = { Gmail: "correo", Google_Calendar: "calendario", Notion: "notion", Google_Drive: "drive" };

export function partes(herramienta) {
  const m = herramienta.match(/^mcp__claude_ai_(.+?)__(.+)$/);
  return m ? { servicio: m[1], accion: m[2] } : { servicio: null, accion: herramienta };
}

// A qué punto del dibujo corresponde, y si toca cosas privadas.
export function nodoDe(herramienta) {
  if (/^Web(Search|Fetch)$/.test(herramienta)) return { nodo: "web", privado: false };
  const { servicio } = partes(herramienta);
  return servicio && NODO[servicio] ? { nodo: NODO[servicio], privado: true } : null;
}

// Devuelve "si", "preguntar" o "no".
export function decidir(herramienta, haVistoPrivado, conexiones, fijo, datos) {
  // La única excepción a "crear siempre pregunta": añadir filas a TU lista del radar en Notion, y a ninguna otra parte.
  if (fijo?.notion && herramienta === "mcp__claude_ai_Notion__notion-create-pages" && conexiones.includes("Notion")) return enSuLista(fijo.notion, datos) ? "si" : "preguntar";
  if (herramienta === "WebSearch" || herramienta === "ToolSearch") return "si";
  // Abrir una página después de leer tu correo podría servir para sacar datos: ahí se pregunta.
  if (herramienta === "WebFetch") return haVistoPrivado ? "preguntar" : "si";
  const { servicio, accion } = partes(herramienta);
  if (!servicio || !conexiones.includes(servicio)) return "no";
  return LIBRES[servicio]?.includes(accion) ? "si" : "preguntar";
}

const sinRayas = (t) => String(t || "").replace(/^collection:\/\//, "").replaceAll("-", "").toLowerCase();
const enSuLista = (lista, datos) => { const p = datos?.parent; return Boolean(p) && typeof p === "object" && Object.keys(p).every((k) => ["type", "data_source_id"].includes(k)) && sinRayas(p.data_source_id) === sinRayas(lista) && Array.isArray(datos.pages) && datos.pages.length <= 25; };

// Los encargos de la libreta de ideas solo pueden escribir ahí, y solo lo que has pedido. Devuelve el motivo si se salen.
export function seSale(solo, herramienta, datos, libreta) {
  const { servicio, accion } = partes(herramienta);
  if (herramienta === "ToolSearch" || (servicio === "Notion" && LIBRES.Notion.includes(accion))) return null;
  if (solo.que === "buscar") return "Este encargo solo puede buscar en Notion.";
  if (servicio === "Notion" && solo.que === "idea" && accion === "notion-create-pages") {
    const p = datos?.pages?.[0]?.properties || {};
    if (!enSuLista(libreta.fuente, datos) || datos.pages.length !== 1) return `Solo se puede apuntar una página, con parent {"type":"data_source_id","data_source_id":"${libreta.fuente}"}.`;
    return p[libreta.titulo] === solo.titulo.slice(0, 180) && p[libreta.columna] === solo.estado ? null : "El título y el estado tienen que ser los del encargo, sin cambiar ni una letra.";
  }
  if (servicio === "Notion" && solo.que === "estado" && accion === "notion-update-page") {
    const p = datos?.properties || {}, claves = Object.keys(datos || {}).filter((k) => k !== "allow_async");
    return datos?.command === "update_properties" && claves.length === 3 && datos.page_id && Object.keys(p).length === 1 && p[libreta.columna] === solo.estado ? null : `Solo se puede cambiar «${libreta.columna}» a «${solo.estado}», con command "update_properties".`;
  }
  return "Este encargo solo puede tocar la libreta de ideas.";
}

// Lo que se ve en la tarjeta de Notion, dicho para personas. Sale de los datos que se van a mandar, y lo que no conoce lo enseña tal cual.
export function legible(herramienta, datos, libreta, solo) {
  const { servicio, accion } = partes(herramienta);
  if (servicio !== "Notion" || !datos || typeof datos !== "object") return datos;
  const suya = (p) => libreta && p && sinRayas(p.data_source_id) === sinRayas(libreta.fuente), ve = {};
  const cosas = (props, n = "") => { for (const [k, v] of Object.entries(props || {})) ve[(k === "title" || k === libreta?.titulo ? "qué" : k.toLowerCase()) + n] = v; };
  if (accion === "notion-create-pages" && Array.isArray(datos.pages)) {
    const { pages, parent, allow_async, ...resto } = datos;
    pages.forEach((p, i) => { const n = pages.length > 1 ? ` ${i + 1}` : "", { properties, content, ...mas } = p || {}; cosas(properties, n); if (content) ve["notas" + n] = content; for (const [k, v] of Object.entries(mas)) ve[k + n] = v; });
    return { ...ve, "dónde": suya(parent) ? libreta.nombre : parent || "una página suelta de tu Notion", ...resto };
  }
  if (accion === "notion-update-page") {
    const { page_id, command, properties, content, allow_async, ...resto } = datos;
    if (solo) ve["qué"] = solo.titulo;
    cosas(properties); if (content) ve["texto nuevo"] = content;
    return { ...ve, ...(command !== "update_properties" && { "qué hace": command }), ...resto, "página": page_id };
  }
  return datos;
}

// La pregunta que sale en la pantalla.
export function pregunta(herramienta, solo, libreta) {
  if (solo) return solo.que === "idea" ? `¿la apunto en ${libreta.nombre}?` : `¿la paso a ${solo.estado}?`;
  const { accion } = partes(herramienta);
  if (herramienta === "WebFetch") return "¿abro esta página?";
  if (/draft/.test(accion)) return /delete/.test(accion) ? "¿borro el borrador?" : "¿lo dejo en borradores?";
  if (/^(send|reply|forward|respond)/.test(accion)) return "¿lo envío?";
  if (/delete|trash|spam/.test(accion)) return "¿lo borro?";
  if (/event/.test(accion)) return /create/.test(accion) ? "¿lo apunto?" : "¿cambio la cita?";
  if (/create|update|move|duplicate/.test(accion)) return "¿lo escribo?";
  return "¿sigo?";
}

// ── Los chats de Claude Code que abres desde aquí: lo que pregunta es otra cosa (órdenes y archivos), y se enseña entero ──
export function preguntaChat(herramienta) {
  if (/^(Bash|PowerShell)$/.test(herramienta)) return "¿le dejo hacer esto en tu pc?";
  if (/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(herramienta)) return "¿le dejo cambiar este archivo?";
  if (/^Web(Fetch|Search)$/.test(herramienta)) return "¿le dejo abrir esta página?";
  return "¿le dejo seguir?";
}
export function legibleChat(herramienta, datos = {}) {
  const corta = (t) => (String(t).length > 3000 ? `${String(t).slice(0, 3000)}\n… y ${String(t).length - 3000} letras más, que aquí no caben` : t);
  if (/^(Bash|PowerShell)$/.test(herramienta)) return { "para qué": datos.description, orden: datos.command };
  if (herramienta === "Write") return { archivo: datos.file_path, "texto nuevo": corta(datos.content) };
  if (herramienta === "Edit") return { archivo: datos.file_path, quita: corta(datos.old_string), pone: corta(datos.new_string) };
  return { herramienta, ...Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, typeof v === "string" ? corta(v) : v])) };
}
