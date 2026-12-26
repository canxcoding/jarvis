// Los informes: una hoja bien hecha con lo que has pedido, para verla, mandarla al móvil o imprimirla.
// Claude solo trae los datos, en piezas (cifras, barras, pasos…). El dibujo lo pone esta plantilla, así que todos salen iguales de cuidados
// y nada de lo que venga escrito en un correo o en una web puede convertirse en código.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { AQUI, DATOS, config, NOMBRE } from "./claude.mjs";
import { llano } from "./abrir.mjs";

const SITIO = config.informes || (process.env.JARVIS_DATOS ? path.join(DATOS, "informes") : path.join(os.homedir(), "Documents", "Informes de Jarvis"));
const FORMA = `{"titulo":"corto, cinco palabras como mucho","entradilla":"una o dos frases con lo más importante",
"bloques":[ los que hagan falta, entre 3 y 8, en el orden en que se entiende mejor:
 {"tipo":"cifras","titulo":"","cifras":[{"valor":"12","texto":"qué es","nota":"opcional"}]}   (de 2 a 4; valor muy corto)
 {"tipo":"barras","titulo":"","unidad":"h","filas":[{"nombre":"Mates","valor":4.5}],"nota":"opcional"}   (para comparar cantidades; valor es un número)
 {"tipo":"linea","titulo":"","unidad":"","puntos":[{"nombre":"lun","valor":3}],"nota":"opcional"}   (para algo que cambia con el tiempo; 4 puntos o más)
 {"tipo":"lista","titulo":"","cosas":[{"titulo":"","detalle":"opcional"}]}
 {"tipo":"pasos","titulo":"","cosas":[{"titulo":"","detalle":"opcional"}]}   (cuando el orden importa)
 {"tipo":"tiempo","titulo":"","momentos":[{"cuando":"9:00","que":"","detalle":"opcional"}]}   (horarios y cronologías)
 {"tipo":"tabla","titulo":"","columnas":["",""],"filas":[["",""]]}   (como mucho 5 columnas)
 {"tipo":"comparar","titulo":"","lados":[{"titulo":"","cosas":["",""]}]}   (2 o 3 lados)
 {"tipo":"texto","titulo":"","parrafos":[""]}
 {"tipo":"clave","texto":"la conclusión o lo que hay que recordar, una frase"}
],"fuentes":[{"nombre":"","url":"https://…"}]}`;

export const paraInformes = () => `
[[INFORME: título | todo lo que tiene que llevar, con los detalles que haya dado | dónde]]
- INFORME: cuando te pida un informe, un resumen visual, una hoja, un esquema, una ficha o algo «para imprimir», «para verlo bien» o «para mandármelo». Sale una hoja diseñada, con gráficos si hay números. En «dónde» pon pc, movil o imprimir solo si lo dice; si no, déjalo vacío. Dile que lo preparas y que se lo enseñas en cuanto esté: tarda uno o dos minutos. Si lo que te ha pedido ya lo ha traído un encargo, cópialo dentro para no buscarlo otra vez.
- Un informe que ya está hecho no se vuelve a hacer. Para enseñarlo, mandarlo al móvil o imprimirlo se usa PAGINA, y sí puedes: [[PAGINA: informe | su título | movil]] se lo manda al móvil, [[PAGINA: informe | su título | imprimir]] lo deja en PDF para imprimir y [[PAGINA: informe | su título |]] lo abre donde te está hablando. INFORME es solo para uno nuevo o para cambiar lo que lleva.`;

const e = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const num = (n) => Number(n).toLocaleString("es-ES", { maximumFractionDigits: 2 });
const unidad = (u) => (u ? (/^[%°]/.test(u) ? " " : " ") + e(u) : "");
const h2 = (b) => (b.titulo ? `<h2>${e(b.titulo)}</h2>` : ""), nota = (b) => (b.nota ? `<p class="nota">${e(b.nota)}</p>` : "");
const filas = (x) => (Array.isArray(x) ? x : []);
const conNumero = (x) => filas(x).filter((p) => p && Number.isFinite(+p.valor)).map((p) => ({ nombre: p.nombre, valor: +p.valor }));

function barras(b) {
  const f = conNumero(b.filas).slice(0, 14), max = Math.max(...f.map((x) => Math.abs(x.valor)), 1e-9);
  if (!f.length) return "";
  return `<section class="hoja">${h2(b)}<div class="barras">${f.map((x) => `<div><span>${e(x.nombre)}</span><i><b style="width:${Math.max(.6, (Math.abs(x.valor) / max) * 100).toFixed(2)}%"></b></i><strong>${num(x.valor)}${unidad(b.unidad)}</strong></div>`).join("")}</div>${nota(b)}</section>`;
}

const redondo = (x) => { const p = 10 ** Math.floor(Math.log10(x || 1)), n = x / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
// Se dibuja dos veces, ancha y estrecha: si solo se encogiera, en el móvil las letras no se leerían.
function trazar(b, p, clase, W, H, L, R, nombres) {
  const A = 22, B = 34, v = p.map((x) => x.valor), paso = redondo(Math.max(Math.max(...v) - Math.min(0, ...v), 1e-9) / 4), lo = Math.floor(Math.min(0, ...v) / paso) * paso, hi = Math.max(Math.ceil(Math.max(...v) / paso) * paso, lo + paso);
  const x = (i) => L + (i / (p.length - 1)) * (W - L - R), y = (n) => A + (1 - (n - lo) / (hi - lo)) * (H - A - B), cada = Math.ceil(p.length / nombres), ancho = (W - L - R) / (p.length - 1), ult = p.length - 1, fin = p[ult].valor;
  const reglas = []; for (let n = lo; n <= hi + paso / 2; n += paso) reglas.push(`<path class="regla" d="M${L} ${y(n).toFixed(1)}H${W - R}"/><text class="eje" x="${L - 10}" y="${(y(n) + 4).toFixed(1)}" text-anchor="end">${num(+n.toFixed(6))}</text>`);
  return `<svg class="linea ${clase}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${e(b.titulo)}">${reglas.join("")}
${p.map((q, i) => (i % cada === 0 && ult - i >= cada * .6) || i === ult ? `<text class="eje" x="${x(i).toFixed(1)}" y="${H - 8}" text-anchor="middle">${e(q.nombre)}</text>` : "").join("")}
<path class="traza" d="M${p.map((q, i) => `${x(i).toFixed(1)} ${y(q.valor).toFixed(1)}`).join("L")}"/><circle class="punta" cx="${x(ult)}" cy="${y(fin).toFixed(1)}" r="5"/><text class="fin" x="${x(ult) + 12}" y="${(y(fin) + 5).toFixed(1)}">${num(fin)}</text>
${p.map((q, i) => `<g class="mira"><rect x="${(x(i) - ancho / 2).toFixed(1)}" y="0" width="${ancho.toFixed(1)}" height="${H - B}"/><path d="M${x(i).toFixed(1)} ${A}V${H - B}"/><circle cx="${x(i).toFixed(1)}" cy="${y(q.valor).toFixed(1)}" r="5"/><text x="${x(i).toFixed(1)}" y="14" text-anchor="${i < p.length * .25 ? "start" : i > p.length * .75 ? "end" : "middle"}">${e(q.nombre)}: ${num(q.valor)}${unidad(b.unidad)}</text></g>`).join("")}</svg>`;
}
function linea(b) {
  const p = conNumero(b.puntos).slice(0, 60);
  if (p.length < 3) return barras({ ...b, filas: b.puntos });
  return `<section class="hoja">${h2(b)}${trazar(b, p, "ancho", 760, 260, 52, 64, 8)}${trazar(b, p, "estrecho", 340, 230, 38, 44, 5)}
<details><summary>ver los números</summary><table><tbody>${p.map((q) => `<tr><td>${e(q.nombre)}</td><td>${num(q.valor)}${unidad(b.unidad)}</td></tr>`).join("")}</tbody></table></details>${nota(b)}</section>`;
}

const cosa = (c) => (typeof c === "string" ? { titulo: c } : c || {});
const PIEZAS = {
  cifras: (b) => `<section class="hoja">${h2(b)}<div class="cifras">${filas(b.cifras).slice(0, 4).map((c) => `<div><strong>${e(c.valor)}</strong><span>${e(c.texto)}</span>${c.nota ? `<small>${e(c.nota)}</small>` : ""}</div>`).join("")}</div></section>`,
  barras, linea,
  lista: (b) => `<section class="hoja">${h2(b)}<ul class="lista">${filas(b.cosas).map(cosa).map((c) => `<li><b>${e(c.titulo)}</b>${c.detalle ? `<span>${e(c.detalle)}</span>` : ""}</li>`).join("")}</ul></section>`,
  pasos: (b) => `<section class="hoja">${h2(b)}<ol class="pasos">${filas(b.cosas).map(cosa).map((c, i) => `<li><i>${String(i + 1).padStart(2, "0")}</i><div><b>${e(c.titulo)}</b>${c.detalle ? `<span>${e(c.detalle)}</span>` : ""}</div></li>`).join("")}</ol></section>`,
  tiempo: (b) => `<section class="hoja">${h2(b)}<ol class="tiempo">${filas(b.momentos).map((m) => `<li><time>${e(m.cuando)}</time><div><b>${e(m.que)}</b>${m.detalle ? `<span>${e(m.detalle)}</span>` : ""}</div></li>`).join("")}</ol></section>`,
  tabla: (b) => `<section class="hoja">${h2(b)}<div class="ancha"><table><thead><tr>${filas(b.columnas).slice(0, 6).map((c) => `<th>${e(c)}</th>`).join("")}</tr></thead><tbody>${filas(b.filas).map((f) => `<tr>${filas(f).slice(0, 6).map((c) => `<td>${e(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${nota(b)}</section>`,
  comparar: (b) => `<section class="lados" style="--n:${Math.min(3, filas(b.lados).length) || 1}">${b.titulo ? `<h2>${e(b.titulo)}</h2>` : ""}${filas(b.lados).slice(0, 3).map((l) => `<div class="hoja"><h3>${e(l.titulo)}</h3><ul class="lista">${filas(l.cosas).map(cosa).map((c) => `<li><b>${e(c.titulo)}</b>${c.detalle ? `<span>${e(c.detalle)}</span>` : ""}</li>`).join("")}</ul></div>`).join("")}</section>`,
  texto: (b) => `<section class="hoja">${h2(b)}${filas(b.parrafos ?? [b.texto]).map((t) => `<p>${e(t)}</p>`).join("")}</section>`,
  clave: (b) => `<section class="clave"><p>${e(b.texto)}</p></section>`,
};

// Tu firma: si hay un datos/logo.svg, va arriba. Se queda con el dibujo y tira todo lo demás que traiga el archivo.
function firma() {
  try {
    const s = fs.readFileSync(path.join(DATOS, "logo.svg"), "utf8"), caja = s.match(/viewBox="([\d\s.-]+)"/)?.[1], trazos = [...s.matchAll(/<path[^>]*?\sd="([\dA-Za-z\s.,-]+)"/g)].map((m) => `<path fill-rule="evenodd" d="${m[1]}"/>`);
    if (caja && trazos.length) return `<svg class="firma" viewBox="${caja}" fill="currentColor" aria-label="${e(NOMBRE)}">${trazos.join("")}</svg>`;
  } catch { /* sin firma, el nombre */ }
  return `<span class="firma letras">${e(config.nombre || "jarvis")}</span>`;
}

const LETRA = fs.readFileSync(path.join(AQUI, "..", "docs", "fuentes", "InterTight-latin.woff2")).toString("base64");
const GUION = `document.getElementById("imprimir").onclick=()=>print();`;
const ESTILO = `
@font-face{font-family:"Inter Tight";src:url(data:font/woff2;base64,${LETRA}) format("woff2");font-weight:100 900}
:root{--noche:#05060a;--texto:#f3f5fb;--gris:#a6abbb;--linea:rgb(226 232 255/.15);--luz:#b4c3f5;--surco:rgb(226 232 255/.08);--hoja:rgb(226 232 255/.045);color-scheme:dark}
*,*::before,*::after{box-sizing:border-box}*{margin:0}
html{background:var(--noche);overflow-x:clip}
body{position:relative;max-width:860px;margin:0 auto;padding:34px 22px 80px;color:var(--texto);font:400 17px/1.5 "Inter Tight",system-ui,sans-serif;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
.fondo{position:absolute;inset:0 calc(50% - 50vw) auto;height:900px;overflow:hidden;z-index:-1;pointer-events:none;-webkit-mask:linear-gradient(#000 55%,transparent);mask:linear-gradient(#000 55%,transparent);background:radial-gradient(620px 420px at 28% -90px,rgb(160 174 226/.27),transparent 72%),radial-gradient(460px 360px at 104% 0,rgb(92 112 190/.12),transparent 70%)}
.fondo i{position:absolute;left:max(120px,calc(50% - 330px));top:120px;width:calc(var(--r)*2);aspect-ratio:1;border-radius:50%;translate:-50% -50%;background:linear-gradient(145deg,rgb(208 216 246/.12),rgb(150 166 222/.025) 58%,transparent 82%)}
header{display:flex;align-items:center;justify-content:space-between;gap:20px}
.firma{display:block;width:118px;height:auto;color:#fff;filter:drop-shadow(0 12px 30px rgb(0 0 0/.45))}.firma.letras{width:auto;font-size:24px;font-weight:700;letter-spacing:-.03em}
header p{color:var(--gris);font-size:15px}
h1{margin:54px 0 14px;font-size:clamp(38px,8.4vw,64px);font-weight:700;line-height:1.02;letter-spacing:-.042em;text-wrap:balance}
.entradilla{max-width:34em;font-size:clamp(18px,2.6vw,21px);line-height:1.42;color:#cfd4e2;text-wrap:pretty}
main{display:grid;gap:16px;margin-top:40px}
.hoja{min-width:0;padding:26px 26px 28px;border-radius:26px;background:var(--hoja);box-shadow:inset 0 1px 0 rgb(226 232 255/.12),inset 0 0 0 1px rgb(226 232 255/.035),0 24px 48px -30px #000}
h2{margin-bottom:18px;font-size:21px;font-weight:650;letter-spacing:-.02em;line-height:1.2}h3{margin-bottom:14px;font-size:18px;font-weight:650;letter-spacing:-.015em}
.hoja p+p{margin-top:12px}.hoja>p{color:#dbe0ee}
.nota,.hoja>.nota{margin-top:16px;color:var(--gris);font-size:14px}
.cifras{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:26px 28px}
.cifras strong{display:block;font-size:clamp(38px,7vw,52px);font-weight:700;line-height:1;letter-spacing:-.045em;overflow-wrap:anywhere}
.cifras span{display:block;margin-top:9px;color:#cfd4e2;line-height:1.3}.cifras small{display:block;margin-top:4px;color:var(--gris);font-size:14px}
.barras{display:grid;grid-template-columns:minmax(70px,max-content) 1fr max-content;align-items:center;gap:13px 16px}
.barras>div{display:contents}.barras span{color:#cfd4e2;max-width:15em}.barras i{height:16px;border-radius:0 4px 4px 0;background:var(--surco)}.barras b{display:block;height:100%;border-radius:0 4px 4px 0;background:var(--luz)}.barras strong{font-weight:650;text-align:right}
.linea{display:block;width:100%;height:auto;overflow:visible}.regla{stroke:var(--linea);stroke-width:1}.eje{fill:var(--gris);font-size:13px}.traza{fill:none;stroke:var(--luz);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}.punta,.mira circle{fill:var(--luz);stroke:#10131c;stroke-width:2}.fin{fill:var(--texto);font-size:17px;font-weight:700}
.mira rect{fill:transparent}.mira path{stroke:rgb(226 232 255/.4)}.mira text{fill:var(--texto);font-size:14px;font-weight:650}.mira :is(path,circle,text){opacity:0;pointer-events:none}.mira:hover :is(path,circle,text){opacity:1}
details{margin-top:14px;color:var(--gris);font-size:14px}summary{cursor:pointer;min-height:32px}
ul,ol{list-style:none;padding:0}.lista li,.pasos li,.tiempo li{padding:13px 0;border-top:1px solid var(--linea)}:is(.lista,.pasos,.tiempo) li:first-child{border-top:0;padding-top:0}:is(.lista,.pasos,.tiempo) li:last-child{padding-bottom:0}
li b{font-weight:600}li span{display:block;margin-top:3px;color:var(--gris);font-size:16px;line-height:1.42}
.pasos li,.tiempo li{display:grid;grid-template-columns:52px 1fr;gap:4px}.pasos i{font-style:normal;font-weight:700;font-size:20px;letter-spacing:-.03em;color:var(--luz)}.tiempo li{grid-template-columns:minmax(76px,max-content) 1fr;gap:14px}time{color:var(--luz);font-weight:650}
.ancha{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:16px}th{color:var(--gris);font-weight:500;font-size:14px;text-align:left}th,td{padding:10px 14px 10px 0;vertical-align:top}td{border-top:1px solid var(--linea)}
.lados{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:16px}.estrecho{display:none}.lados>h2{grid-column:1/-1;margin:12px 4px 0}
.clave{padding:30px 6px}.clave p{font-size:clamp(25px,4.6vw,34px);font-weight:650;line-height:1.16;letter-spacing:-.03em;text-wrap:balance}
footer{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:20px;margin-top:40px;color:var(--gris);font-size:14px}footer a{color:inherit;text-underline-offset:3px;overflow-wrap:anywhere}footer ul{display:grid;gap:5px;max-width:34em}
button{min-height:50px;padding:0 26px;border:0;border-radius:16px;color:#0c0d10;font:650 16px "Inter Tight",sans-serif;cursor:pointer;background:linear-gradient(#fdfdfe,#c8cdd8);box-shadow:inset 0 1px 0 #fff}
@media screen and (max-width:560px){.hoja{padding:22px 20px 24px;border-radius:22px}h1{margin-top:40px}.lados{grid-template-columns:1fr}.ancho{display:none}.estrecho{display:block}.barras{grid-template-columns:1fr;gap:15px}.barras>div{display:grid;grid-template-columns:1fr auto;gap:6px 12px}.barras i{grid-column:1/-1;grid-row:2;height:14px}}
@page{size:A4;margin:15mm 15mm 14mm}
@media print{
 :root{--texto:#0d0f16;--gris:#5a6072;--linea:#d5d9e4;--luz:#1f3fbf;--surco:#edeff6;--hoja:none;color-scheme:light}
 html,body{background:#fff}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
 body{max-width:none;padding:0;font-size:10.5pt}.fondo,button,details{display:none}
 .firma{width:30mm;color:#1f3fbf;filter:none}header p{font-size:9.5pt}h1{margin:9mm 0 3mm;font-size:30pt}.entradilla{font-size:12.5pt;color:#2b3040}
 main{gap:0;margin-top:6mm}.hoja{padding:5mm 0;border-radius:0;border-top:.3mm solid #0d0f16;box-shadow:none}h2{font-size:13.5pt;margin-bottom:3.5mm}h3{font-size:12pt;margin-bottom:2mm}
 .hoja>p,.cifras span,.barras span{color:#2b3040}.cifras{grid-template-columns:repeat(4,1fr)}.cifras strong{font-size:25pt}.punta{stroke:#fff}.mira{display:none}
 .barras{gap:2.4mm 4mm}.barras i{height:3.4mm}li span,table{font-size:10pt}:is(.lista,.pasos,.tiempo) li{padding:2.2mm 0}.lados{gap:0 8mm}.lados>h2{margin:5mm 0 3mm}
 .clave{padding:6mm 0;border-top:.3mm solid #0d0f16}.clave p{font-size:17pt;color:#1f3fbf}footer{margin-top:6mm;font-size:8.5pt}
 .hoja,.lados,.barras,.linea,li,tr,.clave{break-inside:avoid}h2,h3{break-after:avoid}
}`;

export function dibujar(d, cuando = new Date()) {
  const bloques = filas(d.bloques).filter((b) => PIEZAS[b?.tipo]).slice(0, 12), fuentes = filas(d.fuentes).filter((f) => /^https:\/\//.test(f?.url)).slice(0, 12);
  const sha = createHash("sha256").update(GUION).digest("base64");
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; script-src 'sha256-${sha}'; base-uri 'none'; form-action 'none'"><meta name="color-scheme" content="dark light"><meta name="theme-color" content="#0b0d13"><title>${e(d.titulo)}</title><style>${ESTILO}</style></head><body>
<div class="fondo"><i style="--r:142px"></i><i style="--r:226px"></i><i style="--r:330px"></i></div>
<header>${firma()}<p>${cuando.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}</p></header>
<h1>${e(d.titulo)}</h1>${d.entradilla ? `<p class="entradilla">${e(d.entradilla)}</p>` : ""}
<main>${bloques.map((b) => PIEZAS[b.tipo](b)).join("\n")}</main>
<footer>${fuentes.length ? `<ul>${fuentes.map((f) => `<li><a href="${e(f.url)}" target="_blank" rel="noopener noreferrer">${e(f.nombre || f.url)}</a></li>`).join("")}</ul>` : "<span></span>"}<button id="imprimir">imprimir</button></footer>
<script>${GUION}</script></body></html>`;
}

// El PDF lo hace Edge (o Chrome) sin abrir ninguna ventana.
const NAVEGADOR = ["C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe", "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((x) => fs.existsSync(x));
export function aPdf(html) {
  const pdf = html.replace(/\.html$/, ".pdf");
  if (fs.existsSync(pdf)) return Promise.resolve(pdf);
  if (!NAVEGADOR) return Promise.reject(new Error("Para hacer el PDF hace falta Edge o Chrome."));
  return new Promise((bien, mal) => execFile(NAVEGADOR, ["--headless=new", "--disable-gpu", "--no-first-run", `--user-data-dir=${path.join(DATOS, "navegador")}`, "--no-pdf-header-footer", `--print-to-pdf=${pdf}`, new URL("file:///" + html.replaceAll("\\", "/")).href], { windowsHide: true, timeout: 40000 }, () => (fs.existsSync(pdf) ? bien(pdf) : mal(new Error("No ha salido el PDF.")))));
}

function guardarInforme(d) {
  fs.mkdirSync(SITIO, { recursive: true });
  const base = `${new Date().toLocaleDateString("sv")} ${String(d.titulo || "Informe").replace(/[^\p{L}\p{N} ,.-]/gu, "").trim().slice(0, 70) || "Informe"}`;
  let f = path.join(SITIO, base + ".html"); for (let n = 2; fs.existsSync(f); n++) f = path.join(SITIO, `${base} ${n}.html`);
  fs.writeFileSync(f, dibujar(d));
  return f;
}
const hechos = () => { try { return fs.readdirSync(SITIO).filter((x) => x.endsWith(".html")).map((x) => ({ nombre: x.slice(11, -5), archivo: path.join(SITIO, x), t: fs.statSync(path.join(SITIO, x)).mtimeMs })).sort((a, b) => b.t - a.t); } catch { return []; } };
export const ultimosInformes = () => hechos().slice(0, 4).map((x) => x.nombre);
export function buscarInforme(que) {
  const todos = hechos();
  const p = llano(que).split(" ").filter((x) => x.length > 2 && !/^(ultimo|informe|hoy|ayer|del|los|las|una|que)$/.test(x));
  if (!p.length) return todos[0] || null;
  const con = todos.map((x) => ({ ...x, puntos: p.filter((w) => llano(x.nombre).includes(w)).length })).sort((a, b) => b.puntos - a.puntos);
  return con[0]?.puntos ? con[0] : null;
}

export function sacarDatos(texto) {
  const a = texto.indexOf("{"), b = texto.lastIndexOf("}");
  try { const d = JSON.parse(texto.slice(a, b + 1)); if (d.titulo && filas(d.bloques).some((x) => PIEZAS[x?.tipo])) return d; } catch { /* no ha venido con la forma pedida */ }
  return null;
}

export function hacerInforme(valor, { encargos, para, alAcabar }) {
  const [titulo, que = "", donde = ""] = valor.split("|").map((x) => x.trim());
  return encargos.nuevo(`Trae los datos para un informe visual de una o dos páginas que va a leer ${NOMBRE}.\nTítulo: ${titulo}\nQué tiene que llevar: ${que || titulo}\n\nMira donde haga falta (calendario, Notion, correo, internet) y contesta SOLO con un JSON, sin nada antes ni después, con esta forma:\n${FORMA}\n\nReglas del informe, que mandan sobre el límite de palabras de siempre: solo datos que hayas mirado o que vengan en el encargo, nunca números inventados ni de ejemplo. Si algo no lo has encontrado, dilo en un bloque de texto. Pon barras o línea solo si hay números de verdad que comparar. Frases cortas y concretas, sin eslóganes ni relleno. Fuentes solo si has usado páginas web.`, para, {
    titulo: `informe: ${titulo}`, montar: (x) => {
      if (x.estado !== "hecho") { if (x.estado === "error") alAcabar(null, donde); return; }
      const d = sacarDatos(x.resultado) || { titulo, bloques: [{ tipo: "texto", parrafos: x.resultado.split(/\n+/).filter(Boolean) }] };
      const archivo = guardarInforme(d);
      x.informe = { nombre: d.titulo, archivo }; x.resultado = d.entradilla || "";
      alAcabar({ nombre: d.titulo, archivo, encargo: x.id }, donde, d);
    } });
}
