// Enciende oido.py y le va pasando frases.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import path from "node:path";
import { AQUI } from "./claude.mjs";

export class Oido {
  #hijo; #pendientes = new Map(); #n = 0; listo = false;
  constructor({ oido, palabras }, alCambiar) {
    this.#hijo = spawn(process.platform === "win32" ? "python" : "python3", [path.join(AQUI, "oido.py")], { stdio: ["pipe", "pipe", "ignore"], windowsHide: true, env: { ...process.env, JARVIS_OIDO: oido, JARVIS_PALABRAS: palabras } });
    createInterface({ input: this.#hijo.stdout }).on("line", (l) => {
      let m;
      try { m = JSON.parse(l); } catch { return; }
      if (m.aviso) return console.log("  oído ·", m.aviso);
      if ("listo" in m) { this.listo = m.listo; return alCambiar(m.listo, m.sitio); }
      const p = this.#pendientes.get(m.id);
      this.#pendientes.delete(m.id);
      m.error ? p?.mal(new Error(m.error)) : p?.bien(m.texto);
    });
    const caido = () => { this.listo = false; for (const p of this.#pendientes.values()) p.mal(new Error("El oído se ha apagado")); this.#pendientes.clear(); alCambiar(false); };
    this.#hijo.on("error", caido).on("close", caido);
    this.#hijo.stdin.on("error", () => {});
  }
  escuchar(pcm) {
    if (!this.listo) return Promise.reject(new Error("El oído aún no está listo"));
    const id = ++this.#n;
    return new Promise((bien, mal) => { this.#pendientes.set(id, { bien, mal }); this.#hijo.stdin.write(JSON.stringify({ id, audio: pcm.toString("base64") }) + "\n"); });
  }
  apagar() { this.#hijo.kill(); }
}

// ¿La frase empieza llamando a Jarvis? Whisper lo escribe de varias maneras.
const LLAMADA = /^[\s¡¿"]*(?:(?:hey|ey|eh|ei|oye|hola|ok|okay|vale|buenas|bueno|buenos d[ií]as|buenas tardes|buenas noches)[\s,.!¡]*)?(?:jarvis|yarvis|jarbis|yarbis|járvis|charvis|harvis|jarviz|jervis)\b[\s,.!?¡¿:]*/i;
export function llamada(texto) {
  const m = texto.match(LLAMADA);
  return m ? { si: true, resto: texto.slice(m[0].length).trim() } : { si: false, resto: "" };
}
