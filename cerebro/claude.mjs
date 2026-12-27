// Cómo se enciende un Claude desde un programa.
// Usa la sesión de Claude Code de este PC, es decir, la suscripción. Nunca una clave de pago.
import { spawn, execFileSync } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import path from "node:path";
import fs from "node:fs";

export const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const DATOS = process.env.JARVIS_DATOS || path.join(AQUI, "..", "datos"); // JARVIS_DATOS: para probar sin tocar lo tuyo
fs.mkdirSync(DATOS, { recursive: true });
// config.json es igual para todo el mundo; datos/config.json es lo tuyo, manda sobre el otro y nunca se sube.
export const config = { ...JSON.parse(fs.readFileSync(path.join(AQUI, "config.json"), "utf8")), ...leer("config.json", {}) };
export const NOMBRE = config.nombre || "la persona que te usa";

function buscarClaude() {
  if (process.platform !== "win32") return execFileSync("which", ["claude"], { encoding: "utf8" }).trim();
  // En Windows "claude" es un atajo de npm; el programa de verdad está un poco más adentro.
  for (const sitio of execFileSync("where", ["claude"], { encoding: "utf8" }).split(/\r?\n/).filter(Boolean)) {
    if (sitio.toLowerCase().endsWith(".exe")) return sitio;
    const dentro = path.join(path.dirname(sitio), "node_modules/@anthropic-ai/claude-code/bin/claude.exe");
    if (fs.existsSync(dentro)) return dentro;
  }
  throw new Error("No encuentro Claude Code en este PC.");
}
const CLAUDE = buscarClaude();

// Se quitan las variables de Claude y Anthropic: si hubiera una clave de API suelta,
// las respuestas se cobrarían aparte en vez de salir de la suscripción.
function entorno(extra) {
  const e = {};
  for (const [k, v] of Object.entries(process.env)) if (!/^(CLAUDE|ANTHROPIC|MCP_)/i.test(k)) e[k] = v;
  return { ...e, ...extra };
}

// Enciende un Claude que se queda esperando mensajes. `alEvento` recibe cada cosa que va contando.
// Con `carpeta` es un chat de los tuyos: trabaja ahí, con tus ajustes y tus skills, y queda guardado para seguirlo luego.
export function encender(opciones, alEvento, alCerrar, extra = {}, carpeta) {
  const hijo = spawn(CLAUDE, [
    "-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose",
    ...(carpeta ? [] : ["--setting-sources", "", "--disable-slash-commands", "--no-session-persistence"]), ...opciones,
  ], { cwd: carpeta || DATOS, env: entorno(extra), stdio: ["pipe", "pipe", "pipe"], windowsHide: true });

  createInterface({ input: hijo.stdout }).on("line", (linea) => {
    let e;
    try { e = JSON.parse(linea); } catch { return; }
    alEvento(e);
  });
  let quejas = "";
  hijo.stderr.on("data", (d) => { quejas = (quejas + d).slice(-600); });
  hijo.stdin.on("error", () => {});
  hijo.on("error", (e) => alCerrar(-1, String(e)));
  hijo.on("close", (codigo) => alCerrar(codigo, quejas.trim()));
  return {
    decir: (texto, imagenes = []) => hijo.stdin.write(JSON.stringify({ type: "user", message: { role: "user", content: [
      ...imagenes.map((f) => ({ type: "image", source: { type: "base64", media_type: /\.png$/i.test(f) ? "image/png" : "image/jpeg", data: fs.readFileSync(f).toString("base64") } })),
      { type: "text", text: texto },
    ] } }) + "\n"),
    apagar: () => hijo.kill(),
  };
}

// Abre en la app de Claude un chat que ya existe, para seguirlo en el ordenador.
export function abrirEnApp(sesion, carpeta) { spawn(CLAUDE, ["--desktop", "--resume", sesion], { cwd: carpeta, env: entorno(), stdio: "ignore", windowsHide: true, detached: true }).on("error", () => {}).unref(); }

// Un Claude para una sola pregunta. No tiene herramientas (como mucho, buscar en internet): solo puede contestar,
// y siempre con la forma que se le pide (`esquema`). Así, aunque el título de un vídeo traiga una orden escondida, no puede hacer nada con ella.
export const gasto = { alGastar: null }; // quien quiera saber cuánto se lee y se escribe, pone aquí su función
let pensando = 0; const cola = [];
export async function pensar({ sistema, texto, imagenes = [], esquema, busca = false, esfuerzo = "medium", modelo = config.modeloEquipo, espera = 300000, corta }) {
  if (corta?.aborted) throw new Error("Cancelado");
  if (pensando >= 2) await new Promise((r) => cola.push(r));
  pensando++;
  try {
    return await new Promise((bien, mal) => {
      let c, acabado = false;
      const acaba = (como, que) => { if (acabado) return; acabado = true; clearTimeout(reloj); como(que); c?.apagar(); };
      const reloj = setTimeout(() => acaba(mal, new Error("Claude ha tardado demasiado")), espera);
      corta?.addEventListener("abort", () => acaba(mal, new Error("Cancelado")), { once: true });
      c = encender(["--model", modelo, "--effort", esfuerzo, "--strict-mcp-config", "--tools", busca ? "WebSearch" : "", ...(busca ? ["--allowedTools", "WebSearch"] : []), "--json-schema", JSON.stringify(esquema), "--system-prompt", sistema], (e) => {
        if (e.type !== "result") return;
        gasto.alGastar?.(e.usage || {}, modelo);
        e.structured_output ? acaba(bien, e.structured_output) : acaba(mal, new Error(String(e.result || "Claude no ha contestado con la ficha").slice(0, 200)));
      }, (codigo, quejas) => acaba(mal, new Error(quejas || `Claude se ha cerrado (${codigo})`)));
      c.decir(texto, imagenes);
    });
  } finally { pensando--; cola.shift()?.(); }
}

// Leer y guardar los archivos de datos/ sin dejarlos nunca a medias.
export function leer(nombre, siNoHay) {
  try { return JSON.parse(fs.readFileSync(path.join(DATOS, nombre), "utf8")); } catch { return siNoHay; }
}
export function guardar(nombre, valor) {
  const destino = path.join(DATOS, nombre);
  fs.writeFileSync(destino + ".nuevo", JSON.stringify(valor, null, 1));
  fs.renameSync(destino + ".nuevo", destino);
}
