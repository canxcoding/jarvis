// Quién puede entrar. Cada aparato (este PC, tu móvil) tiene su propia llave, y aquí solo se
// guarda su huella: aunque alguien lea el archivo, no puede sacar la llave de ella.
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { leer, guardar } from "./claude.mjs";

const huella = (llave) => createHash("sha256").update(llave).digest("hex");
let aparatos = leer("aparatos.json", []);
const codigos = new Map();
let fallos = 0, frenoHasta = 0;

// Código de un solo uso, vale 10 minutos. Va dentro del QR.
export function nuevoCodigo() {
  const codigo = Array.from({ length: 10 }, () => "abcdefghjkmnpqrstuvwxyz23456789"[randomInt(31)]).join("");
  codigos.set(codigo, Date.now() + 10 * 60 * 1000);
  return codigo;
}

export function canjear(codigo, nombre) {
  if (Date.now() < frenoHasta) return null;
  const caduca = codigos.get(codigo);
  if (!caduca || caduca < Date.now()) {
    if (++fallos >= 8) { frenoHasta = Date.now() + 5 * 60 * 1000; fallos = 0; }
    return null;
  }
  codigos.delete(codigo);
  fallos = 0;
  const llave = randomBytes(32).toString("base64url");
  const aparato = { id: randomBytes(4).toString("hex"), nombre: String(nombre || "aparato").slice(0, 40), huella: huella(llave), creado: Date.now() };
  aparatos.push(aparato);
  guardar("aparatos.json", aparatos);
  return { llave, id: aparato.id };
}

export function quienEs(llave) {
  if (!llave) return null;
  const h = Buffer.from(huella(llave));
  return aparatos.find((a) => timingSafeEqual(Buffer.from(a.huella), h)) || null;
}

export const listar = () => aparatos.map(({ id, nombre, creado, aviso }) => ({ id, nombre, creado, avisos: Boolean(aviso) }));
export const conAvisos = () => aparatos.filter((a) => a.aviso);
export function ponerAviso(id, aviso) { const a = aparatos.find((x) => x.id === id); if (a) { a.aviso = aviso; guardar("aparatos.json", aparatos); } }
export function olvidar(id) { aparatos = aparatos.filter((a) => a.id !== id); guardar("aparatos.json", aparatos); }
