// La presencia de Jarvis: un garabato de boli hecho de luz, en tres dimensiones.
// Es una sola línea de principio a fin. La dibuja la tarjeta gráfica con dos programas pequeños
// (shaders): uno coloca cada punto de la línea y el otro decide cuánto brilla cada píxel.

const PUNTOS = 1500, HILO = 90;

const FONDO_V = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;

// El fondo es una hoja de cuadrícula a oscuras: solo se ve donde la luz la alcanza.
const FONDO_F = `#version 300 es
precision highp float; out vec4 color;
uniform vec2 medida, centro; uniform float escala, brillo, energia, radio;
float azar(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 q = vec2(gl_FragCoord.x, medida.y - gl_FragCoord.y);
  float d = length((q - centro) / radio);
  float luz = brillo * (1. + energia * .55) / (1. + pow(d * 1.15, 2.6));
  float paso = 26. * escala;
  vec2 g = abs(fract((q - centro) / paso + .5) - .5) * paso;
  float raya = max(smoothstep(1.1 * escala, .2 * escala, g.x), smoothstep(1.1 * escala, .2 * escala, g.y));
  vec3 noche = mix(vec3(.051, .075, .118), vec3(.027, .040, .066), clamp(length(q / medida - vec2(.5, .42)) * 1.25, 0., 1.));
  vec3 c = noche + vec3(.10, .20, .62) * luz * .34 + raya * vec3(.50, .60, 1.) * luz * .20;
  color = vec4(c + (azar(q) - .5) / 160., 1.);
}`;

const LINEA_V = `#version 300 es
in vec2 a; // a.x = por dónde va la línea (0–1), a.y = lado (-1, 1)
uniform vec2 medida, centro, destino; uniform float radio, t, energia, tension, giro, escala, esHilo, ancho, largo;
out float lado, fondo, por;
float onda(float x){ return sin(x) * .5 + sin(x * 2.17 + 1.3) * .3 + sin(x * 4.31 + 4.) * .2; }
vec3 ovillo(float s){
  float v = s * 6.28318;
  float r = .96 + .27 * onda(v * 3.1 + t * .35) * (1. - tension * .6) + energia * .20 * sin(v * 47. + t * 11.) * (.55 + .45 * sin(v * 2. + t * 1.7));
  r *= mix(1., .74, tension);
  float w = v * 11. + t * .22;
  vec3 q = vec3(cos(w), sin(w) * .92, .0) * r;
  float i = .62 * onda(v * 1.0 + t * .16) + v * .5, k = v * 1.5 + giro;
  q = vec3(q.x, q.y * cos(i) - q.z * sin(i), q.y * sin(i) + q.z * cos(i));
  q = vec3(q.x * cos(k) + q.z * sin(k), q.y, -q.x * sin(k) + q.z * cos(k));
  // la mano no vuelve nunca al mismo centro: por eso parece un garabato y no un átomo
  return q + .17 * vec3(onda(v * 5. + 2.), onda(v * 4.3 + t * .3), onda(v * 3.7 + 5.)) * (1. - tension * .5);
}
vec3 lugar(float s){ // píxeles + profundidad
  if (esHilo > .5) {
    vec2 ida = destino - centro, n = normalize(ida), l = vec2(-n.y, n.x);
    vec2 desde = centro + n * radio * .82;
    float u = s * largo;
    vec2 q = mix(desde, destino, u) + l * sin(u * 3.1416) * radio * (.22 + .06 * sin(t * 1.3 + u * 5.)) ;
    return vec3(q, .2);
  }
  vec3 q = ovillo(s * largo);
  float persp = 1. / (1. - q.z * .26);
  return vec3(centro + q.xy * radio * persp * .80, q.z);
}
void main(){
  float e = esHilo > .5 ? .012 : .0004;
  vec3 aqui = lugar(a.x), luego = lugar(min(a.x + e, 1.)), antes = lugar(max(a.x - e, 0.));
  vec2 dir = normalize(luego.xy - antes.xy + vec2(1e-4)), n = vec2(-dir.y, dir.x);
  float cerca = clamp(.5 + aqui.z * .5, 0., 1.);
  vec2 q = aqui.xy + n * a.y * ancho * escala * mix(.55, 1.25, cerca);
  lado = a.y; fondo = cerca; por = a.x;
  gl_Position = vec4(q.x / medida.x * 2. - 1., 1. - q.y / medida.y * 2., 0., 1.);
}`;

const LINEA_F = `#version 300 es
precision highp float; in float lado, fondo, por; out vec4 color;
uniform float brillo, energia, esHilo, t, ancho, grosor;
void main(){
  float d = abs(lado) * ancho;
  float nucleo = smoothstep(grosor + .7, grosor - .5, d);
  float halo = exp(-d * d / (ancho * ancho) * 5.5);
  float luz = mix(.16, 1., fondo * fondo);
  if (esHilo > .5) luz = .55 + .9 * pow(.5 + .5 * sin(por * 16. - t * 9.), 6.);
  vec3 tinta = mix(vec3(.36, .48, 1.), vec3(.93, .95, 1.), clamp(fondo * .62 + energia * .5, 0., 1.));
  vec3 c = tinta * nucleo * luz * .92 + vec3(.16, .33, 1.) * halo * luz * (.050 + energia * .075) * (esHilo > .5 ? 2.6 : 1.);
  color = vec4(c * brillo, 1.);
}`;

function programa(gl, v, f) {
  const p = gl.createProgram();
  for (const [tipo, texto] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, texto); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const x = gl.getActiveUniform(p, i).name; u[x] = gl.getUniformLocation(p, x); }
  return { p, u };
}

// Cómo es la luz en cada momento.
const ESTADOS = {
  apagado:   { brillo: .30, tension: .15, vueltas: .05, largo: .34 },
  quieto:    { brillo: .86, tension: .10, vueltas: .13, largo: 1 },
  escucha:   { brillo: 1.05, tension: -.35, vueltas: .10, largo: 1 },
  piensa:    { brillo: 1.10, tension: .80, vueltas: 1.9, largo: 1 },
  habla:     { brillo: 1.12, tension: -.10, vueltas: .30, largo: 1 },
};

export class Luz {
  estado = "apagado"; nivel = 0; parada = false; #hilos = new Map();
  constructor(lienzo) {
    this.lienzo = lienzo;
    const gl = this.gl = lienzo.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "low-power" });
    if (!gl) return;
    this.fondo = programa(gl, FONDO_V, FONDO_F);
    this.linea = programa(gl, LINEA_V, LINEA_F);
    const tira = (n) => { const d = new Float32Array(n * 4); for (let i = 0; i < n; i++) d.set([i / (n - 1), -1, i / (n - 1), 1], i * 4); return d; };
    this.cuadro = this.#malla(this.fondo.p, "p", new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    this.ovillo = this.#malla(this.linea.p, "a", tira(PUNTOS));
    this.hilo = this.#malla(this.linea.p, "a", tira(HILO));
    this.v = { brillo: 0, tension: 0, vueltas: .1, largo: 0, energia: 0 };
    this.giro = 0; this.t = 0; this.antes = performance.now();
    this.quieta = matchMedia("(prefers-reduced-motion: reduce)");
    new ResizeObserver(() => this.#medir()).observe(lienzo);
    this.#medir();
    const vuelta = (ahora) => { if (!document.hidden && !this.parada) this.#pintar(ahora); requestAnimationFrame(vuelta); };
    requestAnimationFrame(vuelta);
  }
  #malla(p, nombre, datos) {
    const gl = this.gl, vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, datos, gl.STATIC_DRAW);
    const sitio = gl.getAttribLocation(p, nombre);
    gl.enableVertexAttribArray(sitio); gl.vertexAttribPointer(sitio, 2, gl.FLOAT, false, 0, 0);
    return { vao, n: datos.length / 2 };
  }
  #medir() {
    this.escala = Math.min(devicePixelRatio || 1, 2);
    const r = this.lienzo.getBoundingClientRect();
    this.lienzo.width = Math.max(1, Math.round(r.width * this.escala));
    this.lienzo.height = Math.max(1, Math.round(r.height * this.escala));
  }
  // Dónde está el garabato y a dónde van los hilos, en píxeles de la página.
  colocar(x, y, radio) { this.sitio = { x, y, radio }; this.aqui ??= { ...this.sitio }; } // va hasta ahí deslizándose
  hilos(destinos) { // { correo: {x, y}, … } con los que se están usando
    for (const [k, d] of Object.entries(destinos)) if (!this.#hilos.has(k)) this.#hilos.set(k, { ...d, largo: 0 }); else Object.assign(this.#hilos.get(k), d);
    for (const [k, h] of this.#hilos) h.fuera = !(k in destinos);
  }
  #pintar(ahora) {
    const dt = Math.min(.05, (ahora - this.antes) / 1000); this.antes = ahora;
    const { gl, v, escala: e } = this, meta = ESTADOS[this.estado], suave = (k) => 1 - Math.exp(-dt * k);
    if (!this.sitio) return;
    for (const k of ["brillo", "tension", "vueltas", "largo"]) v[k] += (meta[k] - v[k]) * suave(k === "largo" ? 1.6 : 4);
    v.energia += (this.nivel - v.energia) * suave(this.nivel > v.energia ? 26 : 9);
    const calma = this.quieta.matches ? .15 : 1;
    this.t += dt * calma; this.giro += dt * v.vueltas * calma;
    for (const k of ["x", "y", "radio"]) this.aqui[k] += (this.sitio[k] - this.aqui[k]) * suave(6);
    const { x, y } = this.aqui, radio = this.aqui.radio * e;
    gl.viewport(0, 0, this.lienzo.width, this.lienzo.height);
    gl.disable(gl.BLEND);
    gl.useProgram(this.fondo.p);
    const comun = (u) => { gl.uniform2f(u.medida, this.lienzo.width, this.lienzo.height); gl.uniform2f(u.centro, x * e, y * e); gl.uniform1f(u.escala, e); gl.uniform1f(u.radio, radio); gl.uniform1f(u.brillo, v.brillo); gl.uniform1f(u.energia, v.energia); };
    comun(this.fondo.u);
    gl.bindVertexArray(this.cuadro.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(this.linea.p);
    const u = this.linea.u;
    comun(u);
    gl.uniform1f(u.t, this.t); gl.uniform1f(u.tension, v.tension); gl.uniform1f(u.giro, this.giro);
    gl.uniform1f(u.esHilo, 0); gl.uniform1f(u.ancho, 11); gl.uniform1f(u.grosor, .95); gl.uniform1f(u.largo, v.largo); gl.uniform2f(u.destino, 0, 0);
    gl.bindVertexArray(this.ovillo.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.ovillo.n);
    gl.uniform1f(u.esHilo, 1); gl.uniform1f(u.ancho, 9); gl.uniform1f(u.grosor, 1);
    gl.bindVertexArray(this.hilo.vao);
    for (const [k, h] of this.#hilos) {
      h.largo += ((h.fuera ? 0 : 1) - h.largo) * suave(5);
      if (h.fuera && h.largo < .02) { this.#hilos.delete(k); continue; }
      gl.uniform2f(u.destino, h.x * e, h.y * e); gl.uniform1f(u.largo, h.largo);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, this.hilo.n);
    }
  }
}
