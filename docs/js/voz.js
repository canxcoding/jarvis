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

// La boca. Habla de dos maneras:
// - con la voz que hace el PC, que suena igual en todos tus aparatos y no pasa por internet;
// - con las que trae este navegador, si el PC no tiene la suya o si prefieres una de ellas. Las naturales suenan a persona; las antiguas de Windows y las de muchos móviles, a robot.
const ROBOT = /^Microsoft (Helena|Laura|Pablo|Sabina|Ra[uú]l)\b(?!.*(Natural|Online))/i, DEL_PC = "pc:";
export class Boca {
  hablando = false; pc = null; #resto = ""; #cola = 0; #cerrada = true; #golpe = 0; #turno = 0; #fila = Promise.resolve(); #suena = null; #falla = -1e9;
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
  // Qué voz del PC toca, o null si toca una de este navegador. Lo que elijas en los ajustes manda siempre.
  vozPc() {
    const g = localStorage.getItem("jarvis.voz");
    if (!this.pc) return null;
    if (g?.startsWith(DEL_PC) && this.pc.voces.includes(g.slice(3))) return g.slice(3);
    if (g && this.voces?.some((x) => x.voiceURI === g)) return null;
    return this.pc.fija || !/natural/i.test(this.voz()?.name || "") ? this.pc.suya : null;
  }
  // Los navegadores no dejan sonar nada hasta que tocas la pantalla una vez.
  despertar() { this.ctx ||= new AudioContext(); if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {}); return this.ctx; }
  // Las voces naturales vienen de internet y la primera vez tardan más de un segundo.
  // Se despiertan con un sonido mudo mientras tú todavía estás hablando.
  calentar() {
    if (this.vozPc()) return void this.despertar();
    const v = this.voz();
    if (!v || v.localService || this.callada || this.hablando || performance.now() - (this.usada ?? -1e9) < 20000) return;
    this.usada = performance.now();
    const f = new SpeechSynthesisUtterance("a"); f.voice = v; f.lang = v.lang; f.volume = 0; f.rate = 2; this.s.speak(f);
  }
  // Va hablando frase a frase, sin esperar a que esté el texto entero.
  decir(trozo) {
    this.#cerrada = false; this.#resto += trozo;
    for (;;) {
      // Las frases largas se parten en una coma. La primera, antes: es la que estás esperando.
      const m = this.#resto.match(this.#cola || !this.vozPc() ? /^[\s\S]*?(?:[.!?…](?=\s)|\n|[,;:](?=\s)(?<=^[\s\S]{60,}))/ : /^[\s\S]*?(?:[.!?…](?=\s)|\n|[,;:](?=\s)(?<=^[\s\S]{30,}))/);
      if (!m) return;
      this.#resto = this.#resto.slice(m[0].length); this.#frase(m[0]);
    }
  }
  acabar() { this.#cerrada = true; const r = this.#resto; this.#resto = ""; this.#frase(r); this.#mirar(); }
  #frase(texto) {
    const limpio = texto.replace(/https?:\/\/\S+/g, "").replace(/[*_#`]/g, "").trim();
    if (!/[\p{L}\p{N}]/u.test(limpio) || this.callada) return;
    const v = this.pedir && performance.now() - this.#falla > 60000 && this.vozPc();
    v ? this.#delPc(limpio, v) : this.#delNavegador(limpio);
  }
  #empieza() { if (!this.hablando) { this.hablando = true; this.alCambiar(true); } }
  // Las frases se piden todas a la vez y suenan en orden: mientras oyes una, la siguiente ya está hecha.
  #delPc(texto, voz) {
    const turno = this.#turno, ctx = this.despertar();
    const audio = this.pedir({ texto, voz, ritmo: +(localStorage.getItem("jarvis.ritmo") || 1.12), prisa: this.#cola === 0 }).then((b) => ctx.decodeAudioData(b));
    audio.catch(() => {}); this.#cola++;
    this.#fila = this.#fila.then(async () => {
      let b = null;
      try { b = await audio; } catch { this.#falla = performance.now(); } // si el PC no puede, sigue la voz de este aparato
      if (turno !== this.#turno) return;
      if (b && ctx.state !== "running") { this.alBloqueo?.(); await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => setTimeout(r, 8000))]); if (turno !== this.#turno) return; }
      if (!b) this.#delNavegador(texto);
      else if (ctx.state === "running") await new Promise((fin) => {
        const n = ctx.createBufferSource();
        if (!this.oye) { this.oye = ctx.createAnalyser(); this.oye.fftSize = 1024; this.onda = new Float32Array(1024); this.oye.connect(ctx.destination); }
        n.buffer = b; n.connect(this.oye); n.onended = fin; this.#suena = n; n.start(); this.#empieza();
      });
      if (turno !== this.#turno) return;
      this.#suena = null; this.#cola--; this.#mirar();
    });
  }
  #delNavegador(limpio, otra) {
    if (!this.s) return;
    const f = new SpeechSynthesisUtterance(limpio), v = otra || this.voz();
    if (v) f.voice = v;
    f.lang = v?.lang || "es-ES"; f.rate = +(localStorage.getItem("jarvis.ritmo") || 1.12);
    this.#cola++; this.usada = performance.now();
    f.onstart = () => this.#empieza();
    f.onboundary = () => { this.#golpe = 1; };
    f.onend = () => { this.#cola--; this.#mirar(); };
    f.onerror = (e) => {
      if (e.error === "not-allowed") this.alBloqueo?.();
      else if (!otra && v && !v.localService && this.reserva && /network|synthesis|unavailable/.test(e.error)) this.#delNavegador(limpio, this.reserva); // sin conexión, mejor un robot que el silencio
      f.onend();
    };
    this.s.speak(f);
  }
  #mirar() { if (this.#cerrada && this.#cola <= 0) { this.#cola = 0; const h = this.hablando; this.hablando = false; if (h) this.alCambiar(false); } }
  callar() {
    this.#resto = ""; this.#cerrada = true; this.#turno++; this.#fila = Promise.resolve();
    try { this.#suena?.stop(); } catch { /* ya había acabado */ }
    this.#suena = null; this.s?.cancel(); this.#cola = 0; this.#mirar();
  }
  // La boca se mueve con el sonido de verdad si la voz es del PC. El navegador no deja oír la suya: ahí se calcula con cada palabra.
  nivel(t) {
    if (!this.hablando) return 0;
    if (this.#suena) { this.oye.getFloatTimeDomainData(this.onda); let s = 0; for (const x of this.onda) s += x * x; return Math.min(1, .1 + Math.sqrt(s / this.onda.length) * 6); }
    this.#golpe *= .9; return Math.min(1, .28 + .3 * Math.abs(Math.sin(t * .011)) * Math.abs(Math.sin(t * .0043 + 1)) + .4 * this.#golpe);
  }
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
