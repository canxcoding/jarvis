// Corre aparte, en el hilo del sonido: junta trocitos de micrófono de 32 milésimas y los manda.
registerProcessor("micro", class extends AudioWorkletProcessor {
  constructor() { super(); this.caja = new Float32Array(512); this.n = 0; }
  process([entrada]) {
    const c = entrada[0];
    if (c) for (const x of c) { this.caja[this.n++] = x; if (this.n === 512) { this.port.postMessage(this.caja.slice()); this.n = 0; } }
    return true;
  }
});
