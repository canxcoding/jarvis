// La conexión con el PC: quién soy, a dónde llamo y qué me va contando.
const G = localStorage, enCasa = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.hostname.endsWith(".ts.net");
const clave = (k) => "jarvis." + k;

export const pc = {
  get base() { return enCasa ? "" : G.getItem(clave("pc")) || null; },
  get llave() { return G.getItem(clave("llave")); },
  get listo() { return this.base !== null && Boolean(this.llave); },
  olvidar() { G.removeItem(clave("llave")); },

  // El QR del PC trae su dirección y un código de un solo uso. Se cambia por la llave y se borra de la barra.
  // También se puede escribir a mano: en iPhone, la app instalada no comparte la llave con Safari.
  async entrar(escrito) {
    const h = new URLSearchParams(!escrito ? location.hash.slice(1) : escrito.includes("#") ? escrito.split("#")[1] : { codigo: escrito.toLowerCase().replace(/[^a-z0-9]/g, "") });
    const codigo = h.get("codigo"), dir = h.get("pc") || this.base?.replace("https://", "");
    if (!codigo) return null;
    history.replaceState(null, "", location.pathname);
    if (!enCasa) { if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.ts\.net$/.test(dir || "")) return "Pega el enlace entero del PC, no solo el código."; G.setItem(clave("pc"), `https://${dir}`); }
    const nombre = /Android/.test(navigator.userAgent) ? "móvil" : /iPhone|iPad/.test(navigator.userAgent) ? "iPhone" : "este pc";
    try {
      const r = await fetch(this.base + "/api/entrar", { method: "POST", body: JSON.stringify({ codigo, nombre }) }), j = await r.json();
      if (!r.ok) return this.llave ? null : j.error;
      G.setItem(clave("llave"), j.llave);
      return null;
    } catch { return "No llego al PC. ¿Está encendido Jarvis y Tailscale en los dos?"; }
  },

  pedir(ruta, { cuerpo, crudo, signal } = {}) {
    return fetch(this.base + "/api/" + ruta, { method: cuerpo || crudo ? "POST" : "GET", headers: { authorization: `Bearer ${this.llave}` }, body: crudo || (cuerpo && JSON.stringify(cuerpo)), signal });
  },
  async json(ruta, opciones) {
    const r = await this.pedir(ruta, opciones), j = await r.json();
    if (!r.ok) throw Object.assign(new Error(j.error || "Algo ha fallado"), { estado: r.status });
    return j;
  },
  // Lee una respuesta que va llegando a trozos, línea a línea.
  async *lineas(ruta, opciones) {
    const r = await this.pedir(ruta, opciones);
    if (!r.ok) throw Object.assign(new Error((await r.json().catch(() => ({}))).error || "Algo ha fallado"), { estado: r.status });
    const lector = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let resto = "";
    for (;;) {
      const { done, value } = await lector.read();
      if (done) return;
      resto += value;
      const l = resto.split("\n"); resto = l.pop();
      for (const x of l) if (x) yield JSON.parse(x);
    }
  },

  // Se queda escuchando lo que pasa en el PC y, si se corta, lo vuelve a intentar.
  async escuchar(alLlegar, alCambiar) {
    for (let espera = 800; ; espera = Math.min(espera * 1.7, 15000)) {
      let reloj; const corte = new AbortController(), vivo = () => { clearTimeout(reloj); reloj = setTimeout(() => corte.abort(), 45000); };
      try {
        vivo();
        for await (const x of this.lineas("eventos", { signal: corte.signal })) {
          vivo();
          if (x.tipo === "hola") { espera = 800; await alCambiar(true); } else if (x.tipo !== "latido") alLlegar(x);
        }
      } catch (e) { if (e.estado === 401) { this.olvidar(); clearTimeout(reloj); return alCambiar(false, true); } }
      clearTimeout(reloj);
      alCambiar(false);
      await new Promise((r) => { const t = setTimeout(r, espera); addEventListener("online", () => { clearTimeout(t); r(); }, { once: true }); });
    }
  },
};
