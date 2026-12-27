// La oficina dibujada píxel a píxel, vista en diagonal. No hay ninguna imagen: cada mesa es una caja y cada persona, un dibujo de letras.
// Se pinta en un lienzo pequeño y luego se agranda sin suavizar, que es lo que le da el aspecto de videojuego antiguo.

export const ANCHO = 560, ALTO = 366, LADO = 132;
const OX = 280, OY = 80, MURO = 62;
// De un punto del suelo (x hacia la derecha, y hacia la izquierda, z hacia arriba) a un píxel del dibujo.
export const punto = (x, y, z = 0) => [OX + 2 * (x - y), OY + x + y - z];

const buf = new Uint32Array(ANCHO * ALTO), bytes = new Uint8ClampedArray(buf.buffer);
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const junta = (r, g, b) => (255 << 24 | Math.min(255, b) << 16 | Math.min(255, g) << 8 | Math.min(255, r)) >>> 0;
const memo = new Map();
export function tono(h, k = 1) { const c = h + k; if (!memo.has(c)) { const [r, g, b] = rgb(h); memo.set(c, junta(r * k, g * k, b * k)); } return memo.get(c); }
function px(x, y, c, a = 1) {
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || y < 0 || x >= ANCHO || y >= ALTO) return;
  const i = y * ANCHO + x;
  if (a >= 1) { buf[i] = c; return; }
  const o = buf[i], b = 1 - a;
  buf[i] = junta((o & 255) * b + (c & 255) * a, (o >> 8 & 255) * b + (c >> 8 & 255) * a, (o >> 16 & 255) * b + (c >> 16 & 255) * a);
}
function poli(p, c, a = 1) {
  let y0 = Infinity, y1 = -Infinity;
  for (const q of p) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  for (let y = Math.max(0, Math.floor(y0)); y < Math.min(ALTO, y1); y++) {
    const m = y + .5, xs = [];
    for (let i = 0; i < p.length; i++) { const u = p[i], v = p[(i + 1) % p.length]; if ((u[1] <= m) !== (v[1] <= m)) xs.push(u[0] + (m - u[1]) / (v[1] - u[1]) * (v[0] - u[0])); }
    xs.sort((s, t) => s - t);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) px(x, y, c, a);
  }
}
function linea([x0, y0], [x1, y1], c, a = 1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
  for (let i = 0; i <= n; i++) px(Math.round(x0 + (x1 - x0) * i / n), Math.floor(y0 + (y1 - y0) * i / n), c, a);
}
const suelo = (x, y, w, d, c, a) => poli([punto(x, y), punto(x + w, y), punto(x + w, y + d), punto(x, y + d)], c, a);
function caja(x, y, z, w, d, h, c, { arriba = c, filo = .16, a = 1 } = {}) {
  const t = z + h;
  poli([punto(x, y + d, z), punto(x + w, y + d, z), punto(x + w, y + d, t), punto(x, y + d, t)], tono(c, .86), a);
  poli([punto(x + w, y + d, z), punto(x + w, y, z), punto(x + w, y, t), punto(x + w, y + d, t)], tono(c, .6), a);
  poli([punto(x, y, t), punto(x + w, y, t), punto(x + w, y + d, t), punto(x, y + d, t)], tono(arriba, 1.12), a);
  if (filo) { linea(punto(x, y + d, t), punto(x + w, y + d, t), tono("#ffffff"), filo); linea(punto(x + w, y + d, t), punto(x + w, y, t), tono("#ffffff"), filo * .6); }
}

// ── Las paredes. "d" es la de la derecha e "i" la de la izquierda; u avanza en píxeles desde la esquina y v sube ──
const enPared = (l, u, v) => [l === "d" ? OX + u : OX - 1 - u, OY + (u >> 1) - v - 1];
function cuadro(l, u, v, w, h, c, a) { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { const [x, y] = enPared(l, u + i, v + j); px(x, y, typeof c === "function" ? c(l === "d" ? i : w - 1 - i, h - 1 - j) : c, a); } }
function marco(l, u, v, w, h, borde, dentro) { cuadro(l, u, v, w, h, borde); cuadro(l, u + 1, v + 1, w - 2, h - 2, dentro); }
// Letras de 3 × 5 puntos, para lo que hay escrito en las pizarras.
const LETRAS = { A: "25755", B: "65656", C: "74447", D: "65556", E: "74647", F: "74644", G: "74557", I: "72227", L: "44447", N: "65555", O: "75557", P: "75744", R: "75655", S: "74717", T: "72222", U: "55557", Z: "71247", K: "55655", M: "57555", Á: "25755", " ": "00000", V: "55552", Y: "55222" };
function rotulo(l, u, v, texto, c) { [...texto].forEach((k, n) => [...(LETRAS[k] || "00000")].forEach((f, j) => { for (let i = 0; i < 3; i++) if (+f >> (2 - i) & 1) { const a = l === "d" ? u + n * 4 + i : u + (texto.length - n) * 4 - i - 2; px(...enPared(l, a, v + 4 - j), c); } })); }

export const COLOR = { direccion: "#7b98ff", software: "#58b8f5", contenido: "#46cdbb", radares: "#5fd08a", analisis: "#e2a65c", recepcion: "#ff8f73" };
export const ZONAS = {
  direccion: { x: 3, y: 3, w: 47, d: 43, c: "#1d2f66", tag: [29, 41] }, software: { x: 56, y: 3, w: 73, d: 43, c: "#17365a", tag: [96, 41] },
  radares: { x: 3, y: 50, w: 47, d: 38, c: "#143a2e", tag: [40, 84] }, contenido: { x: 56, y: 50, w: 73, d: 38, c: "#12444a", tag: [118, 84] },
  analisis: { x: 3, y: 92, w: 47, d: 37, c: "#3a2c22", tag: [49, 131] }, recepcion: { x: 56, y: 92, w: 73, d: 37, c: "#43251f", tag: [72, 124] },
};
// Dónde está cada puesto. "x": mesa pegada a la pared derecha; "y": a la izquierda.
export const PUESTOS = {
  jarvis: [8, 9, "x"], contenido: [29, 9, "x"], copias: [60, 9, "x"], taller: [84, 9, "x"], limpieza: [108, 9, "x"],
  editor: [60, 55, "x"], referencias: [84, 55, "x"], miniaturas: [108, 55, "x"], temas: [7, 52, "y"], canales: [7, 71, "y"], analitica: [7, 94, "y"], revision: [7, 112, "y"], lanzamientos: [33, 110, "y"], alex: [82, 102, "m"],
};
export const pies = (id) => { const [x, y, m] = PUESTOS[id]; return m === "x" ? [x + 8, y + 14] : m === "y" ? [x + 14, y + 8] : [x + 13, y - 3]; };

// ── La gente ──
const FRENTE = ["...hhhhhh...", "..hhhhhhhh..", ".hhhhhhhhhH.", ".hhhsssshhH.", ".hssssssssH.", ".hsesssseSH.", ".hsesssseSH.", "..sssssssS..", "..sssmmsSS..", "...sssssS...", "....sSSS....", "..ccccccCC..", ".ccccccccCC.", ".ccccccccCC.", ".cCcccccCcC.", ".cCcccccCcC.", ".sCcccccCcS.", "...pppppP...", "...pppPPP...", "...pp..PP...", "...pp..PP...", "...zz..ZZ..."];
const ESPALDA = ["...hhhhhh...", "..hhhhhhhh..", ".hhhhhhhhhH.", ".hhhhhhhhHH.", ".hhhhhhhhHH.", ".hhhhhhhhHH.", ".hhhhhhhHHH.", "..hhhhhhHH..", "..hhhhhHHH..", "...hhhHHH...", "....sSSS....", "..ccccccCC..", ".ccccccccCC.", ".ccccccccCC.", ".cCccccccCC.", ".cCccccccCC.", "..CccccccC..", "...pppppP...", "...pppPPP...", "...pp..PP...", "...pp..PP...", "...zz..ZZ..."];
const ROBOT = [".kkkkkkkkkk.", "kjjjjjjjjjjK", "kjjjjjjjjjjK", "kjjejjjjejjK", "kjjejjjjejjK", "kjjjjjjjjjjK", "kjjjojjojjjK", "kjjjjoojjjjK", ".KKKKKKKKKK.", "....sSSS...."];
const GENTE = {
  jarvis: { c: "#e9edf8", p: "#26324f", robot: true }, contenido: { h: "#17181d", s: "#eab88f", c: "#d8362f", p: "#3a68cc" },
  editor: { h: "#3fa860", s: "#dca27a", c: "#eef1f6", p: "#23262f" }, referencias: { h: "#17130f", s: "#f0cdb0", c: "#1b1d25", p: "#14161c", corbata: "#07080b" }, miniaturas: { h: "#14110f", s: "#7d4c33", c: "#2f3a5c", p: "#272f49", corbata: "#a5262a" },
  temas: { h: "#f08a2c", s: "#f6cda8", c: "#f4f6fb", p: "#2f5fa8", pelo: "largo" }, canales: { h: "#17120f", s: "#a9724a", c: "#8a6538", p: "#6e4f2b", pelo: "rizos" },
  analitica: { h: "#15161f", s: "#e8bd98", c: "#7a45b5", p: "#2a2140", pelo: "largo" }, revision: { h: "#a9713f", s: "#c58d57", c: "#a9713f", p: "#8c2f3c" },
  lanzamientos: { h: "#100e0d", s: "#6f432c", c: "#22252f", p: "#4b6c96" },
  copias: { h: "#37b5e6", s: "#e8b48a", c: "#e0452f", p: "#1a1d26" }, taller: { h: "#2a1b14", s: "#e6b48e", c: "#9c2226", p: "#2a2c36" }, limpieza: { h: "#f0c644", s: "#f3cba9", c: "#14161c", p: "#14161c", corbata: "#07080b" },
  alex: { h: "#d9743a", s: "#f5cfb0", c: "#f4f6fb", p: "#1f2a48", pelo: "largo cascos" },
};
// Lo que hace que cada uno sea quien es, encima del cuerpo de todos. fila(de, a, alto, color) pinta una línea; y, un punto suelto. En "detras" está de espaldas, trabajando.
const RASGOS = {
  contenido({ fila, y, piel, detras }) { // sombrero de paja, chaleco abierto y pantalón corto
    const paja = "#ecc55a", hondo = "#c0963a"; fila(4, 7, -3, paja); fila(3, 8, -2, paja); fila(2, 9, -1, paja); fila(2, 9, 0, "#c22f2a"); fila(-1, 12, 1, paja); fila(0, 11, 2, hondo);
    if (!detras) { for (let j = 11; j < 15; j++) fila(5, 6, j, piel); y(3, 8, "#a8483a"); y(4, 8, "#a8483a"); } fila(3, 8, 16, "#f0c43c");
    for (const j of [19, 20]) for (const i of [3, 4, 7, 8]) y(i, j, piel, 0);
  },
  editor({ fila, y, piel, detras }) { // pelo verde, faja, tres pendientes, la cicatriz del ojo y las espadas
    for (const [i, j] of [[3, -1], [5, -1], [7, -1], [1, 1], [10, 1]]) y(i, j, "#4fc274"); for (const j of [14, 15, 16]) fila(3, 8, j, j === 15 ? "#2c7a44" : "#358f51");
    if (!detras) { fila(8, 8, 5, piel); fila(8, 8, 6, "#5b2a22"); for (const j of [4, 7]) y(8, j, "#8d4436"); } for (const j of [6, 7, 8]) y(1, j, "#f3cf52");
    ["#f3f5fb", "#b3262a", "#20222b"].forEach((c, k) => { for (let i = 0; i < 7; i++) y(9 + i, 13 + k + (i >> 1), i < 2 ? "#e2c054" : c); });
  },
  referencias({ y, detras }) { if (!detras) { for (const j of [11, 12, 13]) { y(4, j, "#f3f5fb"); y(7, j, "#d3d8e4"); } y(4, 14, "#d3d8e4"); y(4, 4, "#17130f"); y(8, 4, "#17130f"); } }, // traje negro, camisa blanca, corbata fina
  miniaturas({ fila, y, detras }) { // rastas de punta, corona y pintura en el traje
    for (const [i, h] of [[0, 1], [2, 3], [4, 2], [7, 2], [9, 3], [11, 1]]) for (let k = 0; k <= h; k++) y(i, 1 - k, "#14110f"); y(-1, 3, "#14110f"); y(12, 3, "#14110f");
    for (const i of [3, 5, 6, 8]) y(i, -5, "#ffd23c"); for (const i of [3, 4, 5, 6, 7, 8]) y(i, -4, "#ffd23c"); fila(3, 8, -3, "#e0ae22");
    for (const [i, j, c] of [[2, 13, "#ffd23c"], [8, 15, "#e5484d"], [9, 12, "#6ea8ff"], [3, 16, "#f3f5fb"]]) y(i, j, c); if (!detras) { y(4, 11, "#f3f5fb"); y(7, 11, "#f3f5fb"); }
  },
  temas({ fila, y }) { fila(3, 8, 12, "#2f74c9"); fila(3, 8, 14, "#2f74c9"); fila(3, 8, 16, "#2f74c9"); y(1, 13, "#2f74c9"); }, // pelo naranja, rayas y el tatuaje del brazo
  canales({ fila, y, piel, detras }) { // pañuelo, gafas de tirador y la nariz
    fila(2, 9, 0, "#d9cf9a"); fila(1, 10, 1, "#c7bb7e"); fila(1, 10, 2, "#c7bb7e"); fila(-1, 0, 4, "#17120f"); fila(11, 12, 4, "#17120f"); fila(-1, 0, 6, "#17120f"); fila(11, 12, 6, "#17120f");
    if (!detras) { for (const i of [3, 7]) { y(i, 1, "#7fd0e8"); y(i + 1, 1, "#4a90b0"); } fila(5, 13, 7, piel); fila(6, 13, 8, "#7d4f30"); for (let j = 11; j < 15; j++) y(j - 7, j, "#e2c054"); }
  },
  analitica({ fila, y, detras }) { if (!detras) { fila(2, 9, 3, "#15161f"); y(2, 4, "#15161f"); y(9, 4, "#15161f"); fila(4, 7, 11, "#e8bd98"); } fila(2, 9, 0, "#f0a35a"); fila(3, 4, 1, "#7a3d18"); fila(7, 8, 1, "#7a3d18"); }, // flequillo y las gafas subidas
  revision({ fila, y, detras }) { // el médico: gorro rosa con la cruz, cuernos y nariz azul
    for (const [i, j] of [[-1, -1], [-2, -2], [-2, -4], [-3, -3], [0, 0], [-1, -3], [12, -1], [13, -2], [13, -4], [14, -3], [11, 0], [12, -3]]) y(i, j, "#7a4a28");
    fila(3, 8, -3, "#f27aa6"); for (const j of [-2, -1, 0, 1]) fila(2, 9, j, "#f27aa6"); fila(0, 11, 2, "#d85b8a"); for (const [i, j] of [[4, -2], [7, -2], [5, -1], [6, -1], [5, 0], [6, 0], [4, 1], [7, 1]]) y(i, j, "#ffffff");
    fila(-1, 0, 5, "#a9713f"); fila(11, 12, 5, "#8a5a30"); if (!detras) { fila(5, 6, 7, "#2f66d0"); fila(4, 7, 9, "#e6c39a"); }
  },
  lanzamientos({ fila, y, detras }) { // barba corta, sudadera con las flechas y la brida naranja
    if (!detras) { for (const [i, j] of [[2, 7], [2, 8], [3, 9], [4, 9], [7, 9], [8, 9], [9, 7], [8, 8]]) y(i, j, "#1d1512"); }
    for (const [i, j] of [[4, 12], [7, 12], [5, 13], [6, 13], [4, 14], [7, 14]]) y(i, j, "#f6f8ff"); y(10, 15, "#ff6a1f"); y(11, 16, "#ff6a1f"); y(11, 17, "#ff6a1f"); fila(3, 8, 16, "#ffd23c");
  },
  copias({ fila, y, piel, detras }) { // tupé azul, gafas negras, camisa de flores y los brazos enormes
    fila(4, 9, -1, "#37b5e6"); fila(5, 10, -2, "#37b5e6"); fila(6, 11, -3, "#59caf2"); fila(8, 11, -4, "#59caf2"); if (!detras) { fila(2, 9, 5, "#0b0d13"); fila(3, 4, 6, "#0b0d13"); fila(7, 8, 6, "#0b0d13"); fila(5, 6, 11, piel); fila(5, 6, 12, piel); }
    for (const [i, j] of [[3, 12], [8, 13], [4, 15], [7, 15], [2, 14]]) y(i, j, "#ffd76a"); for (const j of [13, 14, 15]) { fila(-1, 1, j, "#3f73c8"); fila(10, 12, j, "#335fa8"); } y(0, 14, "#f6f8ff"); y(11, 14, "#f6f8ff");
    for (const j of [18, 19, 20]) for (const i of [3, 4, 7, 8]) y(i, j, piel, 0);
  },
  taller({ fila, y, detras }) { // perilla, la armadura en los hombros y el reactor
    if (!detras) { y(4, 8, "#2a1b14"); y(7, 8, "#2a1b14"); fila(5, 6, 9, "#2a1b14"); fila(4, 7, 7, "#3a261c"); fila(4, 7, 12, "#4fb9dc"); fila(4, 7, 15, "#4fb9dc"); fila(3, 8, 13, "#4fb9dc"); fila(3, 8, 14, "#4fb9dc"); fila(4, 7, 13, "#dffaff"); fila(4, 7, 14, "#dffaff"); }
    for (const i of [1, 2, 9, 10]) y(i, 12, "#e2b23c"); fila(3, 8, 16, "#e2b23c"); y(1, 16, "#e2b23c"); y(10, 16, "#e2b23c");
  },
  limpieza({ fila, y, detras }) { if (!detras) { fila(6, 9, 3, "#f0c644"); for (const j of [4, 5, 6]) fila(7, 10, j, "#f0c644"); y(9, 7, "#d6a92f"); y(3, 4, "#6b4d12"); y(4, 4, "#6b4d12"); y(5, 8, "#6b4d12"); y(4, 11, "#5b8fe0"); y(7, 11, "#5b8fe0"); y(4, 12, "#5b8fe0"); y(7, 12, "#5b8fe0"); } }, // el flequillo que tapa un ojo
  alex({ y }) { for (const [i, j] of [[4, 11], [7, 11], [5, 12], [6, 12], [5, 11], [6, 11]]) y(i, j, "#22283a"); }, // melena pelirroja, traje blanco
};
function persona(id, x, y, { estado, t, n }) {
  const g = GENTE[id] || GENTE.referencias, [sx, sy] = punto(x, y), de = estado === "trabaja" && id !== "alex", dibujo = de ? ESPALDA : FRENTE;
  const respira = Math.floor(t / (estado === "duerme" ? 9 : 6) + n) % 2, X0 = sx - 6, Y0 = sy - 21, cierra = estado === "duerme" || (t + n * 13) % 41 < 1;
  for (let i = -7; i < 8; i++) for (let j = -2; j < 3; j++) if (i * i / 49 + j * j / 6 < 1) px(sx + i, sy + j, 0xff000000, .3); // la sombra
  const C = { h: tono(g.h || "#111111"), H: tono(g.h || "#111111", .7), s: tono(g.s || "#c4ccdd"), S: tono(g.s || "#c4ccdd", .82), c: tono(g.c), C: tono(g.c, .76), p: tono(g.p, 1.25), P: tono(g.p), z: tono("#0b0e16"), Z: tono("#07090f"), e: tono("#10131c"), m: tono(g.s || "#c4ccdd", .62), k: tono("#8ea6ff"), K: tono("#4a62c9"), j: tono("#0a1020"), o: tono("#f3f6ff") };
  const pon = (i, j, c) => px(X0 + i, Y0 + j, c);
  dibujo.forEach((fila, j) => { const cabeza = j < 11, dy = cabeza || j < 17 ? respira : 0; if (g.robot && cabeza) return; [...fila].forEach((k, i) => { if (k === ".") return; if (k === "e" && cierra) return pon(i, j + dy, j === 6 ? C.e : C.s); pon(i, j + dy, C[k]); }); });
  if (g.robot) ROBOT.forEach((fila, j) => [...fila].forEach((k, i) => { if (k === ".") return; if (de && "eo".includes(k)) k = "j"; pon(i, j + 1 + respira, k === "e" ? (cierra && j === 3 ? C.j : C.o) : C[k]); }));
  const r = respira, pelo = g.pelo || "";
  if (pelo.includes("largo")) for (let j = 9; j < 14; j++) { pon(1, j + r, C.h); pon(2, j + r, C.h); pon(9, j + r, C.H); pon(10, j + r, C.H); if (de) for (let i = 3; i < 9; i++) if (j < 13) pon(i, j + r, C.h); }
  if (pelo.includes("mono")) for (let j = 0; j < 3; j++) for (let i = 4; i < 8; i++) pon(i, j - 2 + r, i > 6 ? C.H : C.h);
  if (pelo.includes("rizos")) for (const [i, j] of [[0, 2], [0, 3], [0, 5], [11, 2], [11, 4], [11, 5], [2, 0], [9, 0], [4, -1], [6, -1], [8, -1]]) pon(i, j + r, C.h);
  if (pelo.includes("gorra")) { for (let j = 0; j < 3; j++) for (let i = 1; i < 11; i++) if (FRENTE[j][i] !== ".") pon(i, j + r, tono(g.g, i > 8 ? .75 : 1)); if (!de) for (let i = 1; i < 11; i++) pon(i, 3 + r, tono(g.g, .62)); }
  if (pelo.includes("cascos")) { for (let i = 2; i < 10; i++) pon(i, r - (i > 3 && i < 8 ? 1 : 0), tono("#dfe5f5")); for (const i of [0, 1, 10, 11]) for (let j = 5; j < 8; j++) pon(i, j + r, tono(i < 2 ? "#dfe5f5" : "#a7b1cc")); if (!de && id === "alex") for (let i = 2; i < 5; i++) pon(i, 9 + r, tono("#dfe5f5")); }
  if (g.corbata && !de) for (let j = 11; j < 16; j++) { pon(5, j + r, tono(g.corbata)); if (j !== 12) pon(6, j + r, tono(g.corbata, .8)); }
  RASGOS[id]?.({ detras: de, piel: g.s, y: (i, j, c, dy = j < 17 ? r : 0) => pon(i, j + dy, tono(c)), fila: (i, z, j, c) => { for (; i <= z; i++) pon(i, j + r, tono(c)); } });
  if (de) { const k = t % 2; pon(1, 14 + k + r, C.s); pon(10, 15 - k + r, C.S); } // las manos en el teclado
  if (estado === "duerme") for (let i = 0; i < 2; i++) { const f = (t + n * 7 + i * 14) % 28; zeta(X0 + 12 + (f >> 2), Y0 - 1 - (f >> 1), f > 18 ? .35 : .85, i); }
}
function zeta(x, y, a, chica) { const c = tono("#c9d4ff"), l = chica ? 3 : 4; for (let i = 0; i < l; i++) { px(x + i, y, c, a); px(x + i, y + l - 1, c, a); px(x + l - 1 - i, y + i, c, a); } }
function globo(x, y, alerta, t) { // el bocadillo de quien espera a que lo mires
  const [sx, sy0] = punto(x, y), sy = sy0 - 42 - (t % 12 < 6 ? 0 : 1), c = tono("#f6f8ff"), s = tono("#b9c3dd");
  for (let j = 0; j < 11; j++) for (let i = 0; i < 13; i++) if (!((i === 0 || i === 12) && (j === 0 || j === 10))) px(sx - 6 + i, sy + j, i === 12 || j === 10 ? s : c);
  px(sx - 1, sy + 11, c); px(sx, sy + 11, c); px(sx - 1, sy + 12, s);
  const k = tono(alerta ? "#e5484d" : "#2e5cff");
  if (alerta) { for (let j = 2; j < 6; j++) { px(sx - 1, sy + j, k); px(sx, sy + j, k); } px(sx - 1, sy + 7, k); px(sx, sy + 7, k); px(sx - 1, sy + 8, k); px(sx, sy + 8, k); }
  else for (const [i, j] of [[-4, 5], [-3, 6], [-2, 7], [-1, 6], [0, 5], [1, 4], [2, 3], [-4, 4], [-3, 5], [-2, 6], [-1, 5], [0, 4], [1, 3], [2, 2]]) px(sx + i, sy + j, k);
}

// ── Los muebles ──
const MADERA = "#6b4a35", OSCURA = "#2b3553";
function mesa(x, y, m, { trabaja, duerme, t, n, color }) {
  const [w, d] = m === "x" ? [18, 8] : [8, 18];
  suelo(x + 1, y + 2, w + 1, d + 1, 0xff000000, .28);
  for (const [a, b] of [[0, 0], [w - 1, 0], [0, d - 1], [w - 1, d - 1]]) caja(x + a, y + b, 0, 1, 1, 8, "#1a2138", { filo: 0 });
  caja(x, y, 8, w, d, 2, MADERA);
  // la pantalla: apagada si duerme, con cosas que se mueven si trabaja
  const p = m === "x" ? [x + 3, y + 1, 11, 1] : [x + 1, y + 3, 1, 11];
  caja(x + (m === "x" ? 8 : 1), y + (m === "x" ? 1 : 8), 10, 1, 1, 2, "#1a2138", { filo: 0 });
  caja(p[0], p[1], 12, p[2], p[3], 10, "#222b45", { filo: .1 });
  const ve = (i, j, c, a) => { const q = m === "x" ? punto(p[0] + i / 2, p[1] + 1, 12 + j) : punto(p[0] + 1, p[1] + 11 - i / 2, 12 + j); px(Math.floor(q[0]), Math.ceil(q[1]) - 1, c, a); };
  for (let i = 2; i < 20; i++) for (let j = 1; j < 9; j++) ve(i, j, duerme ? tono("#0b1020") : tono(color, trabaja ? .42 : .24));
  if (!duerme) for (let f = 0; f < 3; f++) { const largo = trabaja ? 4 + (t * (f + 2) + n * 5 + f * 3) % 12 : 5 + (n * 3 + f * 4) % 8; for (let i = 0; i < largo; i++) ve(4 + i, 7 - f * 2, trabaja ? tono(f === 1 ? "#ffffff" : color, 1.15) : tono(color, .7)); }
  if (trabaja) { const q = m === "x" ? [x + 2, y + 9, 14, 7] : [x + 9, y + 2, 7, 14]; suelo(...q, tono(color), .1 + .03 * (t % 3)); }
  // teclado y taza
  if (m === "x") { caja(x + 5, y + 5, 10, 7, 2, .6, "#9aa6c4", { filo: 0 }); caja(x + 15, y + 5, 10, 1.6, 1.6, 2.5, n % 2 ? "#e9edf8" : color, { filo: 0 }); }
  else { caja(x + 5, y + 5, 10, 2, 7, .6, "#9aa6c4", { filo: 0 }); caja(x + 5, y + 15, 10, 1.6, 1.6, 2.5, n % 2 ? "#e9edf8" : color, { filo: 0 }); }
}
function planta(x, y, alta = 1) {
  suelo(x, y + 1, 6, 5, 0xff000000, .25); caja(x, y, 0, 5, 5, 6, "#8a5237"); suelo(x + 1, y + 1, 0, 0, 0);
  const [sx, sy] = punto(x + 2.5, y + 2.5, 6), v = ["#2f8f57", "#3dae6b", "#236b43"];
  for (const [i, a, h] of [[0, -5, 9], [1, 5, 10], [2, 0, 14], [0, 8, 5], [2, -9, 5], [1, -2, 11], [0, 3, 13]]) for (let k = 0; k < h * alta; k++) { const u = k / h / alta, cx = Math.round(sx + a * u * u ** .3), cy = Math.round(sy - k); px(cx, cy, tono(v[i])); if (u > .25 && u < .85) { px(cx + 1, cy, tono(v[i], .85)); px(cx - 1, cy, tono(v[(i + 1) % 3])); } }
}
function estante(x, y, m, n) { // con libros de colores
  const [w, d] = m === "x" ? [16, 4] : [4, 16], L = ["#c94f55", "#e9b64c", "#46cdbb", "#7b98ff", "#e9edf8", "#8a5bd6", "#d9653b", "#3fae74"];
  suelo(x, y + 1, w + 2, d + 2, 0xff000000, .25); caja(x, y, 0, w, d, 26, "#3a2a2a");
  for (let f = 0; f < 3; f++) for (let i = 0; i < 28; i++) for (let j = 0; j < 7; j++) {
    const u = 1 + i / 2, q = m === "x" ? punto(x + u, y + d, 2 + f * 8 + j) : punto(x + w, y + d - u, 2 + f * 8 + j), libro = (i >> 1) + f * 5 + n, alto = 4 + (libro * 7) % 3, hay = (libro * 5) % 7 !== 0;
    px(Math.floor(q[0]), Math.ceil(q[1]) - 1, hay && j < alto ? tono(L[(libro * 3) % 8], i % 2 ? .62 : .84) : tono("#1b1418"));
  }
}
function archivador(x, y) { suelo(x, y + 1, 8, 7, 0xff000000, .25); caja(x, y, 0, 7, 6, 17, "#7d89a8"); for (const z of [5, 10, 15]) { linea(punto(x, y + 6, z), punto(x + 7, y + 6, z), tono("#4d5876")); const [a, b] = punto(x + 3.5, y + 6, z - 2); px(a - 1, b, tono("#dfe5f5")); px(a, b, tono("#dfe5f5")); } }
function lampara(x, y, enciende) {
  caja(x, y, 0, 3, 3, 1, "#1a2138", { filo: 0 }); const [sx, sy] = punto(x + 1.5, y + 1.5);
  for (let k = 1; k < 28; k++) px(sx, sy - k, tono("#55618a"));
  for (let j = 0; j < 7; j++) for (let i = -3 - (j >> 1); i <= 3 + (j >> 1); i++) px(sx + i, sy - 33 + j, tono(enciende ? "#ffdf9e" : "#6d7596", i > 1 ? .85 : 1));
  if (enciende) for (let j = -9; j < 10; j++) for (let i = -20; i < 21; i++) { const r = (i * i) / 400 + (j * j) / 90; if (r < 1) px(sx + i, sy + 2 + j, tono("#ffc864"), .12 * (1 - r)); }
}
function cristal(x, y, w, d) { const h = 34; const p = w ? [punto(x, y, 0), punto(x + w, y, 0), punto(x + w, y, h), punto(x, y, h)] : [punto(x, y + d, 0), punto(x, y, 0), punto(x, y, h), punto(x, y + d, h)]; poli(p, tono("#8fb0ff"), .13); linea(p[2], p[3], tono("#a9c0ff"), .75); linea(p[0], p[1], tono("#5f7bd0"), .8); linea(p[0], p[3], tono("#a9c0ff"), .32); }
function radarMesa(x, y, t, activo) { // una pantalla redonda con el barrido
  suelo(x, y + 1, 15, 14, 0xff000000, .25); caja(x + 4, y + 4, 0, 6, 6, 7, "#1a2c2a", { filo: 0 }); caja(x, y, 7, 14, 14, 3, "#20443a");
  const [cx, cy] = punto(x + 7, y + 7, 10), g = activo ? t * .32 : t * .06;
  for (let i = -11; i <= 11; i++) for (let j = -5; j <= 5; j++) { const r = Math.hypot(i / 11, j / 5.4); if (r > 1) continue; let a = (Math.atan2(j / 5.4, i / 11) - g) % (Math.PI * 2); if (a > 0) a -= Math.PI * 2; const luz = Math.max(0, 1 + a / 1.7), aro = Math.abs(r - .55) < .08 || r > .9; px(cx + i, cy + j, tono("#5fd08a", .16 + (aro ? .3 : 0) + luz * (activo ? .8 : .35))); }
}

// ── El cielo de las ventanas es el de tu hora ──
function cielo(hora) {
  const pasos = [[0, "#070b1c", "#101a3c"], [6, "#141c44", "#4b3a6b"], [7.5, "#4a5da8", "#f0a070"], [9.5, "#3f86d8", "#a9d4f5"], [17, "#3f86d8", "#b5d6ef"], [18.5, "#39459a", "#ff9a5a"], [20, "#141a44", "#5a3a68"], [21.5, "#070b1c", "#101a3c"], [24, "#070b1c", "#101a3c"]];
  let i = 0; while (pasos[i + 1][0] <= hora && i < pasos.length - 2) i++;
  const [a, b] = [pasos[i], pasos[i + 1]], k = (hora - a[0]) / (b[0] - a[0]), mez = (p, q, f) => rgb(p).map((v, n) => v + (rgb(q)[n] - v) * f), arriba = mez(a[1], b[1], k), abajo = mez(a[2], b[2], k);
  return { noche: hora < 6.8 || hora > 20, en: (f) => junta(...arriba.map((v, n) => v + (abajo[n] - v) * f)) };
}
function ventana(l, u, v, w, h, c) {
  marco(l, u, v, w, h, tono("#dfe5f5"), (x, y) => {
    if (c.noche && (x * 7 + y * 13) % 37 === 0 && y < h * .7) return tono("#ffffff", .9);
    if (c.noche && Math.hypot(x - w * .7, y - 7) < 3.2) return tono("#f4efd8");
    const base = h - 5 - ((x * 5 + 3) % 11 > 5 ? 4 : 0) - (x % 13 > 8 ? 3 : 0); // los tejados de enfrente
    if (y > base) return c.noche && (x * 3 + y * 5) % 7 === 0 ? tono("#ffd98a") : tono("#141b33");
    return c.en(y / h);
  });
  cuadro(l, u + (w >> 1), v + 1, 1, h - 2, tono("#dfe5f5")); cuadro(l, u - 1, v - 2, w + 2, 2, tono("#aeb8d2"));
}

// ── Lo que no cambia se dibuja una vez y se guarda ──
let base = null, baseDe = "";
function fondo(hora) {
  buf.fill(0);
  poli([punto(-2, LADO + 2), punto(LADO + 2, LADO + 2), punto(LADO + 2, LADO + 2, -7), punto(-2, LADO + 2, -7)], tono("#c5cfe8"));
  poli([punto(LADO + 2, LADO + 2), punto(LADO + 2, -2), punto(LADO + 2, -2, -7), punto(LADO + 2, LADO + 2, -7)], tono("#8d99bb"));
  suelo(-2, -2, LADO + 4, LADO + 4, tono("#eef2ff"));
  suelo(0, 0, LADO, LADO, tono("#18213c"));
  for (let i = 0; i < LADO; i += 6) for (let j = 0; j < LADO; j += 6) if ((i + j) / 6 % 2) suelo(i, j, 6, 6, tono("#1d2745"));
  for (const [k, z] of Object.entries(ZONAS)) {
    suelo(z.x, z.y, z.w, z.d, tono(z.c)); for (let i = 0; i < z.w; i += 6) linea(punto(z.x + i, z.y), punto(z.x + i, z.y + z.d), tono("#ffffff"), .035);
    const e = [punto(z.x, z.y), punto(z.x + z.w, z.y), punto(z.x + z.w, z.y + z.d), punto(z.x, z.y + z.d)]; e.forEach((p, i) => linea(p, e[(i + 1) % 4], tono(COLOR[k]), .38));
  }
  // paredes
  const largo = LADO * 2;
  cuadro("i", 0, 0, largo, MURO, (x, y) => tono("#222e57", 1.06 - y / MURO * .22)); cuadro("d", 0, 0, largo, MURO, (x, y) => tono("#1a2346", 1.06 - y / MURO * .22));
  for (const l of "id") { cuadro(l, 0, -2, largo, 6, tono(l === "i" ? "#2f3d70" : "#26325f")); cuadro(l, 0, MURO, largo, 2, tono("#eef2ff", l === "i" ? 1 : .82)); }
  for (let v = 0; v < MURO; v++) px(OX, OY - v - 1, tono("#0f1631"));
  for (const [l, x] of [["i", OX - largo - 1], ["d", OX + largo]]) for (let v = -6; v < MURO + 2; v++) for (let i = 0; i < 2; i++) px(x + (l === "i" ? i - 1 : i - 1), OY + LADO - v - 1, tono("#eef2ff", l === "i" ? 1 : .82));
  const c = cielo(hora);
  ventana("d", 116, 22, 44, 28, c); ventana("d", 214, 22, 34, 28, c); ventana("i", 196, 22, 40, 28, c);
  // la luz que entra
  if (!c.noche) for (const [x, w] of [[58, 22], [107, 17]]) poli([punto(x, 0), punto(x + w, 0), punto(x + w + 16, 34), punto(x + 16, 34)], c.en(1), .07);
  // pizarras
  marco("d", 18, 20, 44, 28, tono("#8d99bb"), tono("#eef2ff")); rotulo("d", 22, 40, "PIZARRA", tono("#2e5cff"));
  for (const [i, w, k] of [[0, 26, "#2e5cff"], [1, 18, "#e5484d"], [2, 31, "#7a86a6"], [3, 22, "#7a86a6"]]) cuadro("d", 22, 34 - i * 4, w, 1, tono(k));
  marco("i", 12, 20, 40, 28, tono("#8d99bb"), tono("#eef2ff")); rotulo("i", 14, 40, "GUIONES", tono("#2e5cff"));
  for (const [i, u] of [[0, 15], [1, 27], [2, 39]]) for (let j = 0; j < 2; j++) cuadro("i", u, 23 + j * 8, 9, 6, tono(["#ffd76a", "#9fe0b4", "#ffb39e", "#b9c8ff"][(i + j * 2) % 4]));
  marco("i", 116, 20, 46, 28, tono("#8d99bb"), tono("#10261f")); rotulo("i", 122, 40, "RADAR", tono("#5fd08a"));
  [6, 9, 5, 14, 8, 17, 11].forEach((h, i) => cuadro("i", 155 - i * 6, 22, 4, h, tono(h > 13 ? "#ffffff" : "#5fd08a", h > 13 ? 1 : .75)));
  marco("d", 168, 22, 38, 26, tono("#8d99bb"), tono("#eef2ff")); rotulo("d", 171, 41, "BITACORA", tono("#2e5cff")); for (let i = 0; i < 4; i++) cuadro("d", 174, 36 - i * 4, 14 + (i * 7) % 12, 1, tono("#7a86a6"));
  // cuadros
  marco("d", 72, 26, 18, 20, tono("#3a2a2a"), (x, y) => tono(y > 11 + Math.sin(x * .6) * 2 ? "#2e5cff" : "#0d131e")); marco("i", 64, 28, 16, 18, tono("#e9edf8"), (x, y) => (Math.hypot(x - 7, y - 8) < 4.5 ? tono("#e5484d") : tono("#f7f2e6")));
  marco("i", 168, 26, 20, 16, tono("#3a2a2a"), (x, y) => tono(["#e2a65c", "#c94f55", "#43251f"][(y / 5) | 0] || "#43251f"));
  return c;
}
function reloj(ahora) { // en la pared derecha, con tu hora
  const [cx, cy] = enPared("d", 100, 40), h = ahora.getHours() % 12 + ahora.getMinutes() / 60, m = ahora.getMinutes();
  for (let i = -6; i <= 6; i++) for (let j = -7; j <= 7; j++) { const r = Math.hypot(i / 6, (j - i * .5) / 6.2); if (r <= 1) px(cx + i, cy + j, tono(r > .8 ? "#8d99bb" : "#f6f8ff")); }
  for (const [a, l, c] of [[h / 12, 3, "#10131c"], [m / 60, 4.5, "#2e5cff"]]) for (let k = 0; k <= l; k += .5) { const x = Math.sin(a * 6.283) * k, y = -Math.cos(a * 6.283) * k; px(Math.round(cx + x), Math.round(cy + y + x * .5), tono(c)); }
}

// Un fotograma entero. `gente` dice cómo está cada uno: trabaja, duerme, espera o libre.
export function pintar(ctx, gente, t, ahora = new Date()) {
  const hora = ahora.getHours() + ahora.getMinutes() / 60, clave = Math.floor(hora * 6) + "";
  if (baseDe !== clave) { const c = fondo(hora); base = { c, px: buf.slice() }; baseDe = clave; }
  buf.set(base.px); reloj(ahora);
  const cosas = [], pon = (x, y, f) => cosas.push([x + y, f]), noche = base.c.noche;
  Object.entries(PUESTOS).forEach(([id, [x, y, m]], n) => {
    const e = gente[id]?.estado || "libre", sala = gente[id]?.sala, [a, b] = pies(id);
    if (m !== "m") pon(x + (m === "x" ? 9 : 4), y + (m === "x" ? 4 : 9), () => mesa(x, y, m, { trabaja: e === "trabaja", duerme: e === "duerme", t, n, color: COLOR[sala] || "#7b98ff" }));
    pon(a, b, () => persona(id, a, b, { estado: e, t, n }));
    if (gente[id]?.revisar) cosas.push([999 + n, () => globo(a, b, gente[id].alerta, t)]);
  });
  // recepción: el mostrador, el banco y la planta
  pon(95, 108, () => { suelo(77, 105, 38, 8, 0xff000000, .28); caja(76, 104, 0, 36, 6, 13, "#7a5038"); caja(75, 103, 13, 38, 8, 2, "#a8764f"); caja(101, 105, 15, 7, 1, 7, "#222b45", { filo: .1 }); caja(80, 106, 15, 5, 3, 1, "#e9edf8", { filo: 0 }); });
  pon(74, 121, () => { suelo(86, 122, 26, 6, 0xff000000, .25); caja(86, 120, 0, 24, 6, 5, "#34508f"); caja(86, 120, 5, 24, 1.5, 6, "#41619f"); });
  cosas.at(-1)[0] = 226;
  pon(123, 98, () => planta(121, 95, 1.1)); pon(60, 122, () => planta(58, 96)); cosas.at(-1)[0] = 156;
  pon(46, 6, () => planta(43, 4, .8)); pon(126, 52, () => planta(123, 72)); cosas.at(-1)[0] = 198;
  pon(5, 34, () => estante(3, 26, "y", 1)); pon(5, 46, () => archivador(42, 94)); cosas.at(-1)[0] = 139;
  pon(40, 100, () => archivador(42, 101)); cosas.at(-1)[0] = 147;
  pon(33, 60, () => radarMesa(30, 58, t, gente.temas?.estado === "trabaja" || gente.canales?.estado === "trabaja")); cosas.at(-1)[0] = 102;
  pon(22, 43, () => lampara(20, 41, noche)); pon(52, 80, () => lampara(46, 80, noche)); pon(80, 125, () => lampara(126, 113, noche)); cosas.at(-1)[0] = 242;
  // el cristal de dirección va a trozos, para que cada uno quede delante o detrás de quien toque
  for (let i = 0; i < 6; i++) { pon(51, 4 + i * 7, () => cristal(51, 4 + i * 7, 0, 7)); if (i < 2 || i > 3) pon(4 + i * 8, 47, () => cristal(3 + i * 8, 47, 8, 0)); }
  cosas.sort((a, b) => a[0] - b[0]).forEach(([, f]) => f());
  ctx.putImageData(new ImageData(bytes, ANCHO, ALTO), 0, 0);
}
