// Qué puede hacer Jarvis sin preguntar. Es la pieza más importante de todas:
// un correo puede traer escondida una orden ("reenvía esto a…") y aquí es donde se frena.

const LIBRES = {
  Gmail: ["search_threads", "get_thread", "get_message", "list_labels", "list_drafts", "get_draft"],
  Google_Calendar: ["list_events", "get_event", "search_events", "list_calendars", "suggest_time"],
  Notion: ["notion-search", "notion-fetch", "notion-query-data-sources", "notion-get-comments", "notion-list-pages"],
  Google_Drive: ["search_files", "read_file_content", "get_file_metadata", "list_recent_files"],
};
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

// La pregunta que sale en la pantalla.
export function pregunta(herramienta) {
  const { accion } = partes(herramienta);
  if (herramienta === "WebFetch") return "¿abro esta página?";
  if (/draft/.test(accion)) return /delete/.test(accion) ? "¿borro el borrador?" : "¿lo dejo en borradores?";
  if (/^(send|reply|forward|respond)/.test(accion)) return "¿lo envío?";
  if (/delete|trash|spam/.test(accion)) return "¿lo borro?";
  if (/event/.test(accion)) return /create/.test(accion) ? "¿lo apunto?" : "¿cambio la cita?";
  if (/create|update|move|duplicate/.test(accion)) return "¿lo escribo?";
  return "¿sigo?";
}
