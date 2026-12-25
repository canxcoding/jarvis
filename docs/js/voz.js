// El micrófono y la boca.

const FIN = 20, ANTES = 10; // trocitos de 32 ms: 0,64 s callado = has acabado; 0,32 s guardados de antes de hablar

export class Micro {
  nivel = 0; abierto = false;
  constructor(cosas) { Object.assign(this, cosas); }
  async abrir() {
    if (this.abierto) return;
    this.flujo = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    this.ctx = new AudioContext({ sampleRate: 16000 });
    await this.ctx.audioWorklet.addModule(new URL("./micro.js", import.meta.url));
    const nodo = new AudioWorkletNode(this.ctx, "micro");
    this.ctx.createMediaStreamSource(this.flujo).connect(nodo);
    nodo.port.onmessage = (e) => this.oir(e.data);
    this.suelo = .004; this.abierto = true; this.vaciar();
  }
  vaciar() { this.antes = []; this.frase = null; this.previa = null; this.callado = 0; this.seguidos = 0; }
  cerrar() { this.flujo?.getTracks().forEach((t) => t.stop()); this.ctx?.close(); this.abierto = false; this.alNivel(0); }
  oir(trozo) {
    let s = 0; for (const x of trozo) s += x * x;
    const n = Math.sqrt(s / trozo.length);
    if (this.sordo) return this.vaciar(); // mientras habla Jarvis no se escucha a sí mismo
    this.alNivel(Math.min(1, n * 9));
    // Para empezar hace falta voz clara; para seguir basta con menos, porque el final de las frases siempre baja.
    const hay = n > (this.frase ? Math.max(.0035, this.suelo * 1.9) : Math.max(.009, this.suelo * 3.2));
    if (!hay) this.suelo += (n - this.suelo) * .04;
    if (!this.frase) {
      this.antes.push(trozo); if (this.antes.length > ANTES) this.antes.shift();
      this.seguidos = hay ? this.seguidos + 1 : 0;
      if (this.seguidos >= 3) { this.frase = this.antes; this.antes = []; this.callado = 0; this.alEmpezar(); }
      return;
    }
    this.frase.push(trozo);
    this.callado = hay ? 0 : this.callado + 1;
    // A la mitad del silencio ya se va traduciendo a texto, por si has acabado. Si sigues hablando, se tira.
    if (hay) this.previa = null; else if (this.callado === FIN / 2) this.previa = this.traducir(this.#pcm());
    if (this.callado >= FIN || this.frase.length > 900) this.acabar();
  }
  #pcm() {
    const pcm = new Int16Array(this.frase.length * 512);
    this.frase.forEach((t, i) => { for (let j = 0; j < 512; j++) pcm[i * 512 + j] = Math.max(-1, Math.min(1, t[j])) * 32767; });
    return pcm.buffer;
  }
  acabar() {
    if (!this.frase) return;
    const texto = this.previa || this.traducir(this.#pcm());
    this.vaciar();
    this.alFrase(texto, performance.now());
  }
}

// La boca usa las voces que ya trae el navegador, gratis. Las naturales suenan a persona, pero el texto que leen pasa por internet.
// Las antiguas de Windows suenan a robot: solo hablan si no hay otra o si se va la conexión.
const ROBOT = /^Microsoft (Helena|Laura|Pablo|Sabina|Ra[uú]l)\b(?!.*(Natural|Online))/i;
export class Boca {
  hablando = false; #resto = ""; #cola = 0; #cerrada = true; #golpe = 0;
  constructor(alCambiar) {
    this.alCambiar = alCambiar; this.callada = false;
    const s = this.s = window.speechSynthesis;
    if (!s) return;
    const mirar = () => { const v = s.getVoices().filter((x) => x.lang.toLowerCase().startsWith("es")), buenas = v.filter((x) => !ROBOT.test(x.name)); this.voces = (buenas.length ? buenas : v).sort((x, y) => /es[-_]ES/i.test(y.lang) - /es[-_]ES/i.test(x.lang)); this.reserva = v.find((x) => x.localService && /es[-_]ES/i.test(x.lang)); };
    mirar(); s.addEventListener?.("voiceschanged", mirar);
  }
  voz() {
    const guardada = localStorage.getItem("jarvis.voz"), v = this.voces || [];
    return v.find((x) => x.voiceURI === guardada) || v.find((x) => /es[-_]ES/i.test(x.lang) && /(alvaro|álvaro)/i.test(x.name)) || v.find((x) => /es[-_]ES/i.test(x.lang) && /natural/i.test(x.name)) || v.find((x) => /es[-_]ES/i.test(x.lang)) || v[0];
  }
  // Las voces naturales vienen de internet y la primera vez tardan más de un segundo.
  // Se despiertan con un sonido mudo mientras tú todavía estás hablando.
  calentar() {
    const v = this.voz();
    if (!v || v.localService || this.callada || this.hablando || performance.now() - (this.usada ?? -1e9) < 20000) return;
    this.usada = performance.now();
    const f = new SpeechSynthesisUtterance("a"); f.voice = v; f.lang = v.lang; f.volume = 0; f.rate = 2; this.s.speak(f);
  }
  // Va hablando frase a frase, sin esperar a que esté el texto entero.
  decir(trozo) {
    this.#cerrada = false; this.#resto += trozo;
    for (;;) {
      const m = this.#resto.match(/^[\s\S]*?(?:[.!?…](?=\s)|\n|[,;:](?=\s)(?<=^[\s\S]{60,}))/);
      if (!m) return;
      this.#resto = this.#resto.slice(m[0].length); this.#frase(m[0]);
    }
  }
  acabar() { this.#cerrada = true; const r = this.#resto; this.#resto = ""; this.#frase(r); this.#mirar(); }
  #frase(texto, otra) {
    const limpio = texto.replace(/https?:\/\/\S+/g, "").replace(/[*_#`]/g, "").trim();
    if (!limpio || this.callada || !this.s) return;
    const f = new SpeechSynthesisUtterance(limpio), v = otra || this.voz();
    if (v) f.voice = v;
    f.lang = v?.lang || "es-ES"; f.rate = +(localStorage.getItem("jarvis.ritmo") || 1.12);
    this.#cola++; this.usada = performance.now();
    f.onstart = () => { if (!this.hablando) { this.hablando = true; this.alCambiar(true); } };
    f.onboundary = () => { this.#golpe = 1; };
    f.onend = () => { this.#cola--; this.#mirar(); };
    f.onerror = (e) => {
      if (e.error === "not-allowed") this.alBloqueo?.();
      else if (!otra && v && !v.localService && this.reserva && /network|synthesis|unavailable/.test(e.error)) this.#frase(texto, this.reserva); // sin conexión, mejor un robot que el silencio
      f.onend();
    };
    this.s.speak(f);
  }
  #mirar() { if (this.#cerrada && this.#cola <= 0) { this.#cola = 0; const h = this.hablando; this.hablando = false; if (h) this.alCambiar(false); } }
  callar() { this.#resto = ""; this.#cerrada = true; this.s?.cancel(); this.#cola = 0; this.#mirar(); }
  // El navegador no deja oír su propia voz: el movimiento se calcula con cada palabra que dice.
  nivel(t) { if (!this.hablando) return 0; this.#golpe *= .9; return Math.min(1, .28 + .3 * Math.abs(Math.sin(t * .011)) * Math.abs(Math.sin(t * .0043 + 1)) + .4 * this.#golpe); }
}

// Dos notas para llamar, hechas aquí mismo.
export function timbre() {
  const c = new AudioContext(); let vivo = true;
  const suena = () => {
    if (!vivo) return;
    [[523.25, 0], [783.99, .16], [659.25, .32]].forEach(([hz, d]) => {
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + d;
      o.frequency.value = hz; o.type = "sine"; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .7);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + .75);
    });
    navigator.vibrate?.([220, 120, 220]);
  };
  suena(); const r = setInterval(suena, 1900);
  return () => { vivo = false; clearInterval(r); navigator.vibrate?.(0); setTimeout(() => c.close(), 800); };
}
