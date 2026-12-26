// Enciende boca.py y le va pidiendo frases. Si la voz no está descargada no pasa nada: habla el navegador, como siempre.
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { AQUI, config } from "./claude.mjs";

const SITIO = process.env.JARVIS_VOCES || path.join(os.homedir(), ".cache", "supertonic3");
const GUARDA = 60; // frases cortas que se repiten ("Voy, lo miro."): la segunda vez salen al instante

export class Boca {
  #hijo = null; #espera = new Map(); #n = 0; #dichas = new Map(); voces = [];
  constructor(alCambiar) {
    if (config.voz === "navegador" || !fs.existsSync(path.join(SITIO, "onnx", "vocoder.onnx"))) return;
    this.#hijo = spawn(process.platform === "win32" ? "python" : "python3", [path.join(AQUI, "boca.py")], { stdio: ["pipe", "pipe", "ignore"], windowsHide: true, env: { ...process.env, JARVIS_VOCES: SITIO, PYTHONUTF8: "1" } });
    createInterface({ input: this.#hijo.stdout }).on("line", (l) => {
      let m;
      try { m = JSON.parse(l); } catch { return; }
      if ("listo" in m) { this.voces = m.voces || []; if (m.aviso) console.log("  boca  ·", m.aviso); return alCambiar(this); }
      const p = this.#espera.get(m.id); this.#espera.delete(m.id);
      m.error ? p?.mal(new Error(m.error)) : p?.bien({ tipo: m.tipo, audio: Buffer.from(m.audio, "base64") });
    });
    const caida = () => { this.voces = []; for (const p of this.#espera.values()) p.mal(new Error("La voz se ha apagado")); this.#espera.clear(); alCambiar(this); };
    this.#hijo.on("error", caida).on("close", caida);
    this.#hijo.stdin.on("error", () => {});
  }
  // La que suena si no eliges otra en los ajustes. En datos/config.json: "voz": "F1", o "navegador" para no usar ninguna de estas.
  get suya() { return this.voces.includes(config.voz) ? config.voz : this.voces.includes("M2") ? "M2" : this.voces[0]; }
  get estado() { return this.voces.length ? { voces: this.voces, suya: this.suya, fija: this.voces.includes(config.voz) } : null; }

  async decir({ texto, voz, ritmo, prisa }) {
    if (!this.voces.length) throw new Error("La voz del PC no está lista");
    const v = this.voces.includes(voz) ? voz : this.suya, r = Math.min(1.6, Math.max(.8, +ritmo || 1.12)), clave = `${v}|${r}|${texto}`;
    const ya = this.#dichas.get(clave);
    if (ya) return ya;
    const id = ++this.#n;
    const sale = await new Promise((bien, mal) => { this.#espera.set(id, { bien, mal }); this.#hijo.stdin.write(JSON.stringify({ id, texto, voz: v, ritmo: r, prisa: Boolean(prisa) }) + "\n"); });
    if (texto.length <= 60) { this.#dichas.set(clave, sale); if (this.#dichas.size > GUARDA) this.#dichas.delete(this.#dichas.keys().next().value); }
    return sale;
  }
  apagar() { this.#hijo?.kill(); }
}
