// Tus chats de Claude Code también trabajan en la oficina. Cada puesto puede tener el suyo (config.chats: { "editor": "mi chat de edición" }).
// Solo se mira cuándo se tocó por última vez el archivo del chat y cómo se llama. Lo que hablas dentro no se lee.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { config } from "./claude.mjs";

const CASA = path.join(os.homedir(), ".claude", "projects"), titulos = new Map();
function titulo(f, tocado) {
  const ya = titulos.get(f);
  if (ya && tocado - ya.cuando < 600e3) return ya.titulo;
  const d = fs.openSync(f, "r"), peso = fs.fstatSync(d).size, b = Buffer.alloc(Math.min(peso, 262144));
  try { fs.readSync(d, b, 0, b.length, peso - b.length); } finally { fs.closeSync(d); }
  const m = [...b.toString("utf8").matchAll(/^\{"type":"(?:custom|ai)-title","(?:custom|ai)Title":("(?:[^"\\]|\\.)*")/gm)].at(-1), t = m ? JSON.parse(m[1]) : ya?.titulo || "";
  titulos.set(f, { titulo: t, cuando: tocado });
  return t;
}
let activos = [];
export function mirar() {
  const antes = activos.join("|");
  activos = [];
  const chats = config.chats || {};
  if (Object.keys(chats).length) try {
    for (const p of fs.readdirSync(CASA)) for (const x of fs.readdirSync(path.join(CASA, p))) {
      if (!x.endsWith(".jsonl")) continue;
      const f = path.join(CASA, p, x), t = fs.statSync(f).mtimeMs;
      if (Date.now() - t < 75000) activos.push(titulo(f, t));
    }
  } catch { /* no está Claude Code, o aún no hay chats */ }
  return activos.join("|") !== antes;
}
export const enChat = (agente) => { const c = config.chats?.[agente]; return c && activos.includes(c) ? c : null; };
