// La cara de Jarvis: dos ojos y una sonrisa de luz sobre negro. Mira, parpadea, piensa y mueve la boca con la voz.
// Se maneja igual que la luz (luz.js): le dices dónde va, qué está haciendo y con cuánta fuerza suena.
export class Cara {
  estado = "apagado"; nivel = 0; parada = false;
  #ojo = 0; #boca = 0; #mira = { x: 0, y: 0 }; #raton = { x: 0, y: 0 }; #parpadeo = 2; #abre = 0; #desde = 0; #antes = "";
  constructor(lienzo) {
    this.lienzo = lienzo; this.c = lienzo.getContext("2d");
    const medir = () => { this.e = Math.min(devicePixelRatio || 1, 2); lienzo.width = Math.max(1, lienzo.clientWidth * this.e); lienzo.height = Math.max(1, lienzo.clientHeight * this.e); };
    new ResizeObserver(medir).observe(lienzo); medir();
    addEventListener("pointermove", (e) => { if (this.sitio) this.#raton = { x: Math.max(-1, Math.min(1, (e.clientX - this.sitio.x) / 500)), y: Math.max(-1, Math.min(1, (e.clientY - this.sitio.y) / 400)), cuando: performance.now() }; });
    this.quieta = matchMedia("(prefers-reduced-motion: reduce)");
    let antes = performance.now();
    const vuelta = (t) => { if (!document.hidden && !this.parada) this.#pintar(t / 1000, Math.min(.05, (t - antes) / 1000)); antes = t; requestAnimationFrame(vuelta); };
    requestAnimationFrame(vuelta);
  }
  colocar(x, y, radio) { this.sitio = { x, y, radio }; this.aqui ??= { ...this.sitio }; }
  hilos() {}
  #pintar(t, dt) {
    const { c, e, estado, quieta } = this, s = this.sitio;
    if (!s) return;
    if (estado !== this.#antes) { this.#antes = estado; this.#desde = t; }
    const va = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * dt)), A = this.aqui;
    for (const k of ["x", "y", "radio"]) A[k] = va(A[k], s[k], 7);
    const n = this.nivel, r = A.radio, dormida = estado === "apagado" || (estado === "quieto" && t - this.#desde > 150);
    // Los párpados: abiertos, medio cerrados al hablar bajo, cerrados cuando duerme.
    this.#parpadeo -= dt; if (this.#parpadeo < -.13) this.#parpadeo = 2.2 + Math.random() * 4;
    const quiere = dormida ? .05 : this.#parpadeo < 0 ? .06 : estado === "escucha" ? 1.12 + n * .12 : estado === "piensa" ? .82 : estado === "habla" ? .96 + n * .1 : 1;
    this.#ojo = va(this.#ojo, quiere, this.#parpadeo < 0 ? 38 : 16);
    this.#boca = va(this.#boca, estado === "habla" ? .16 + n * .9 : 0, 24); this.#abre = va(this.#abre, estado === "habla" ? 1 : 0, 12);
    const raton = performance.now() - (this.#raton.cuando || -1e6) < 2500, m = quieta.matches ? { x: 0, y: 0 } : estado === "piensa" ? { x: .55 + .25 * Math.sin(t * 1.3), y: -.75 } : raton && !dormida ? this.#raton : { x: .28 * Math.sin(t * .37) * Math.sin(t * .23), y: .14 * Math.sin(t * .31) };
    this.#mira.x = va(this.#mira.x, m.x, 5); this.#mira.y = va(this.#mira.y, m.y, 5);

    c.setTransform(e, 0, 0, e, 0, 0);
    const w = this.lienzo.width / e, h = this.lienzo.height / e;
    c.fillStyle = "#05070d"; c.fillRect(0, 0, w, h);
    const halo = c.createRadialGradient(A.x, A.y, 0, A.x, A.y, r * 3.4); halo.addColorStop(0, `rgba(46,92,255,${dormida ? .05 : .13 + n * .1})`); halo.addColorStop(1, "rgba(46,92,255,0)");
    c.fillStyle = halo; c.fillRect(0, 0, w, h);
    const flota = quieta.matches ? 0 : Math.sin(t * .9) * r * .018, X = A.x + this.#mira.x * r * .2, Y = A.y + this.#mira.y * r * .15 + flota, ojo = r * .27;
    c.fillStyle = c.strokeStyle = dormida ? "#8b97b8" : "#fff"; c.lineCap = c.lineJoin = "round";
    c.shadowColor = "rgba(123,152,255,.95)"; c.shadowBlur = (dormida ? .1 : .34 + n * .25) * r * e;
    for (const l of [-1, 1]) {
      const x = X + l * r * .62 + this.#mira.x * r * .05 * l, alto = Math.max(.07, this.#ojo) * ojo;
      c.beginPath(); c.ellipse(x, Y - r * .16, ojo * (1 + (1 - Math.min(1, this.#ojo)) * .12), alto, 0, 0, 7); c.fill();
    }
    // La boca: una sonrisa que, al hablar, se abre hasta hacerse un aro.
    const by = Y + r * .5, a = this.#abre, ancho = r * (.24 - a * .05 + this.#boca * .04), alto = r * (.02 + this.#boca * .24);
    c.lineWidth = r * .062;
    if (a > .5) { c.beginPath(); c.ellipse(X, by + r * .05, ancho * .82, Math.max(r * .035, alto), 0, 0, 7); c.stroke(); }
    else { const curva = dormida ? .04 : estado === "piensa" ? 0 : estado === "escucha" ? .17 : .14; c.beginPath(); c.moveTo(X - ancho, by); c.quadraticCurveTo(X, by + r * curva * 2, X + ancho, by); c.stroke(); }
    c.shadowBlur = 0;
  }
}
