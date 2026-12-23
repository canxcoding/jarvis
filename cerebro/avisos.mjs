// Avisos al móvil con la app cerrada (Web Push). Van cifrados: Google los reparte sin poder leerlos.
import { createCipheriv, createECDH, createPrivateKey, createPublicKey, generateKeyPairSync, hkdfSync, randomBytes, sign } from "node:crypto";
import { config, leer, guardar } from "./claude.mjs";

const b64 = (x) => Buffer.from(x).toString("base64url");
const de64 = (x) => Buffer.from(x, "base64url");

let claves = leer("avisos.json", null);
if (!claves) {
  claves = generateKeyPairSync("ec", { namedCurve: "P-256" }).privateKey.export({ format: "jwk" });
  guardar("avisos.json", claves);
}
const privada = createPrivateKey({ key: claves, format: "jwk" });
export const clavePublica = b64(Buffer.concat([Buffer.from([4]), de64(claves.x), de64(claves.y)]));

// Cifrado de la norma RFC 8291. `fijo` solo se usa en la prueba, con los valores del ejemplo oficial.
export function cifrar(texto, p256dh, auth, fijo) {
  const ecdh = createECDH("prime256v1");
  fijo ? ecdh.setPrivateKey(de64(fijo.privada)) : ecdh.generateKeys();
  const suya = de64(p256dh), mia = ecdh.getPublicKey(), sal = fijo ? de64(fijo.sal) : randomBytes(16);
  const ikm = hkdfSync("sha256", ecdh.computeSecret(suya), de64(auth), Buffer.concat([Buffer.from("WebPush: info\0"), suya, mia]), 32);
  const llave = Buffer.from(hkdfSync("sha256", Buffer.from(ikm), sal, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
  const nonce = Buffer.from(hkdfSync("sha256", Buffer.from(ikm), sal, Buffer.from("Content-Encoding: nonce\0"), 12));
  const c = createCipheriv("aes-128-gcm", llave, nonce);
  const cuerpo = Buffer.concat([c.update(Buffer.concat([Buffer.from(texto), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(4096);
  return Buffer.concat([sal, largo, Buffer.from([mia.length]), mia, cuerpo]);
}

// Solo se manda a los servidores de avisos de los navegadores, nunca a una dirección cualquiera.
export const direccionBuena = (d) => { try { const u = new URL(d); return u.protocol === "https:" && /(^|\.)(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/.test(u.hostname); } catch { return false; } };

export async function avisar(suscripcion, datos) {
  if (!direccionBuena(suscripcion.endpoint)) return 410;
  const cabeza = b64(JSON.stringify({ typ: "JWT", alg: "ES256" }));
  const carga = b64(JSON.stringify({ aud: new URL(suscripcion.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: config.web || "https://github.com" }));
  const firma = b64(sign("sha256", Buffer.from(`${cabeza}.${carga}`), { key: privada, dsaEncoding: "ieee-p1363" }));
  const r = await fetch(suscripcion.endpoint, {
    method: "POST", signal: AbortSignal.timeout(10000),
    headers: { TTL: "600", Urgency: "high", "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", Authorization: `vapid t=${cabeza}.${carga}.${firma}, k=${clavePublica}` },
    body: cifrar(JSON.stringify(datos), suscripcion.keys.p256dh, suscripcion.keys.auth),
  });
  return r.status;
}
