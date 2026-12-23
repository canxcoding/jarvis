// Dibuja un código QR (modo de letras, corrección M, versiones 1 a 10). Sin librerías.
const BLOQUES = [[10, 1, 16], [16, 1, 28], [26, 1, 44], [18, 2, 32], [24, 2, 43], [16, 4, 27], [18, 4, 31], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44]];
const GUIAS = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = (x << 1) ^ (x & 128 ? 0x11d : 0); }
const por = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);

function correccion(datos, n) {
  let g = [1];
  for (let i = 0; i < n; i++) { const h = Array(g.length + 1).fill(0); g.forEach((c, j) => { h[j] ^= c; h[j + 1] ^= por(c, EXP[i]); }); g = h; }
  const r = [...datos, ...Array(n).fill(0)];
  for (let i = 0; i < datos.length; i++) { const f = r[i]; if (f) g.forEach((c, j) => { r[i + j] ^= por(c, f); }); }
  return r.slice(datos.length);
}
const MASCARAS = [(y, x) => (y + x) % 2, (y) => y % 2, (y, x) => x % 3, (y, x) => (y + x) % 3, (y, x) => ((y >> 1) + Math.floor(x / 3)) % 2, (y, x) => ((y * x) % 2) + ((y * x) % 3), (y, x) => (((y * x) % 2) + ((y * x) % 3)) % 2, (y, x) => (((y + x) % 2) + ((y * x) % 3)) % 2];
const bch = (v, g, n) => { let r = v << n; const largo = (z) => 32 - Math.clz32(z); while (largo(r) >= largo(g)) r ^= g << (largo(r) - largo(g)); return (v << n) | r; };

export function qr(texto, fija) {
  const bytes = [...new TextEncoder().encode(texto)];
  const version = 1 + BLOQUES.findIndex(([, ...b], i) => { let n = 0; for (let j = 0; j < b.length; j += 2) n += b[j] * b[j + 1]; return bytes.length + (i >= 9 ? 3 : 2) <= n; });
  if (!version) throw new Error("Demasiado largo para el QR");
  const [ec, ...b] = BLOQUES[version - 1], bits = [], mete = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  let total = 0; for (let j = 0; j < b.length; j += 2) total += b[j] * b[j + 1];
  mete(4, 4); mete(bytes.length, version >= 10 ? 16 : 8); bytes.forEach((x) => mete(x, 8)); mete(0, Math.min(4, total * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const datos = []; for (let i = 0; i < bits.length; i += 8) datos.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let i = 0; datos.length < total; i++) datos.push(i % 2 ? 0x11 : 0xec);
  const grupos = []; let k = 0;
  for (let j = 0; j < b.length; j += 2) for (let i = 0; i < b[j]; i++) { const d = datos.slice(k, k += b[j + 1]); grupos.push([d, correccion(d, ec)]); }
  const fin = []; for (const cual of [0, 1]) for (let i = 0; i < Math.max(...grupos.map((g) => g[cual].length)); i++) for (const g of grupos) if (i < g[cual].length) fin.push(g[cual][i]);

  const n = version * 4 + 17, m = Array.from({ length: n }, () => Array(n).fill(null)), pon = (y, x, v) => { if (y >= 0 && x >= 0 && y < n && x < n) m[y][x] = v ? 1 : 0; };
  for (const [y0, x0] of [[0, 0], [0, n - 7], [n - 7, 0]]) for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) { const d = Math.max(Math.abs(y - 3), Math.abs(x - 3)); pon(y0 + y, x0 + x, d !== 2 && d < 4); }
  const guia = GUIAS[version - 1];
  for (const y of guia) for (const x of guia) if (m[y][x] === null) for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) pon(y + i, x + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
  for (let i = 8; i < n - 8; i++) { if (m[6][i] === null) pon(6, i, i % 2 === 0); if (m[i][6] === null) pon(i, 6, i % 2 === 0); }
  const formato = (q, mascara) => {
    const f = bch(mascara, 0x537, 10) ^ 0x5412; // corrección M = 00
    for (let i = 0; i < 15; i++) {
      const v = (f >> i) & 1;
      if (i < 6) q[i][8] = v; else if (i < 8) q[i + 1][8] = v; else q[n - 15 + i][8] = v;
      if (i < 8) q[8][n - i - 1] = v; else if (i < 9) q[8][7] = v; else q[8][14 - i] = v;
    }
    q[n - 8][8] = 1;
  };
  formato(m, 0);
  if (version >= 7) { const v = bch(version, 0x1f25, 12); for (let i = 0; i < 18; i++) { const z = (v >> i) & 1, a = Math.floor(i / 3), c = (i % 3) + n - 11; m[a][c] = z; m[c][a] = z; } }
  const libre = m.map((f) => f.map((v) => v === null));
  let i = 0;
  for (let x = n - 1, sube = true; x > 0; x -= 2, sube = !sube) { if (x === 6) x--; for (let j = 0; j < n; j++) for (const c of [x, x - 1]) { const y = sube ? n - 1 - j : j; if (libre[y][c]) { m[y][c] = ((fin[i >> 3] ?? 0) >> (7 - (i & 7))) & 1; i++; } } }
  const con = (z) => { const q = m.map((f, y) => f.map((v, x) => (libre[y][x] && MASCARAS[z](y, x) === 0 ? v ^ 1 : v))); formato(q, z); return q; };
  const feo = (q) => { // cuanto menos manchas y rayas, mejor se lee
    let p = 0; const filas = [...q, ...q[0].map((_, x) => q.map((f) => f[x]))];
    for (const f of filas) { let s = 1; for (let x = 1; x <= n; x++) if (x < n && f[x] === f[x - 1]) s++; else { if (s > 4) p += s - 2; s = 1; } p += 40 * (f.join("").match(/(?=1011101)/g) || []).length; }
    for (let y = 1; y < n; y++) for (let x = 1; x < n; x++) if (q[y][x] === q[y - 1][x] && q[y][x] === q[y][x - 1] && q[y][x] === q[y - 1][x - 1]) p += 3;
    return p + 10 * Math.floor(Math.abs(q.flat().reduce((a, v) => a + v, 0) / n / n - .5) * 20);
  };
  return fija !== undefined ? con(fija) : [0, 1, 2, 3, 4, 5, 6, 7].map(con).sort((a, c) => feo(a) - feo(c))[0];
}

export function dibujarQR(texto) {
  const q = qr(texto), n = q.length + 8, svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), c = document.createElementNS(svg.namespaceURI, "path");
  svg.setAttribute("viewBox", `0 0 ${n} ${n}`); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Código para conectar el móvil"); svg.setAttribute("shape-rendering", "crispEdges");
  c.setAttribute("d", q.map((f, y) => f.map((v, x) => (v ? `M${x + 4} ${y + 4}h1v1h-1z` : "")).join("")).join(""));
  svg.append(c);
  return svg;
}
