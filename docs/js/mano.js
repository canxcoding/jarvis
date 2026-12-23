// Escribe palabras con la letra de canx, como un dibujo de trazos.
import { letras } from "./letras.js";

function azar(semilla) { let s = semilla >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function curva(p, n = 7) { // une los puntos con una curva suave
  if (p.length < 3) return p;
  const r = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    for (let j = 0; j < n; j++) { const u = j / n; r.push([0, 1].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u ** 3))); }
  }
  return [...r, p.at(-1)];
}

export function mano(texto, alto = 15, semilla = 3) {
  const r = azar(semilla * 97 + texto.length), trazos = [], ruido = (k) => (r() + r() + r() - 1.5) * k;
  let x = 0;
  for (const letra of texto) {
    const g = letras[letra];
    if (!g) { x += .45; continue; }
    const ancho = 1.03 + r() * .2, altura = .93 + r() * .12, sube = (r() - .5) * .06;
    let m = 0;
    for (const t of g) { trazos.push(curva(t.map(([a, b]) => { m = Math.max(m, a * ancho); return [x + a * ancho + b * .08 + ruido(.016), b * altura + sube + ruido(.014)]; }))); }
    x += m + .16 + r() * .06;
  }
  const d = trazos.map((t) => "M" + t.map(([a, b]) => `${(a * alto).toFixed(1)} ${(-b * alto).toFixed(1)}`).join("L")).join("");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), camino = document.createElementNS(svg.namespaceURI, "path");
  const w = x * alto, arriba = alto * 1.55, abajo = alto * .6;
  svg.setAttribute("viewBox", `-3 ${-arriba} ${w + 6} ${arriba + abajo}`);
  svg.setAttribute("width", (w + 6).toFixed(0)); svg.setAttribute("height", (arriba + abajo).toFixed(0));
  svg.setAttribute("role", "img"); svg.setAttribute("aria-label", texto); svg.classList.add("mano");
  camino.setAttribute("d", d); camino.setAttribute("pathLength", "1");
  svg.append(camino);
  return svg;
}
