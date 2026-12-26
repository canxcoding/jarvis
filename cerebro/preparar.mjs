// La primera vez: mira qué falta en este PC y lo deja listo. Pregunta antes de descargar nada.
import { execFileSync, spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const AQUI = path.dirname(fileURLToPath(import.meta.url)), DATOS = path.join(AQUI, "..", "datos"), MIO = path.join(DATOS, "config.json");
const WIN = process.platform === "win32", PYTHON = WIN ? "python" : "python3";
const lee = createInterface({ input: process.stdin, output: process.stdout });
const di = (bien, texto) => console.log(`  ${bien ? "ok " : "-- "} ${texto}`);
const si = async (p) => /^s/i.test((await lee.question(`      ${p} (s/n) `)).trim());
const sale = (que, args) => { try { return execFileSync(que, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], shell: WIN && que === "claude", windowsHide: true }).trim(); } catch { return null; } };
const python = (codigo) => sale(PYTHON, ["-c", codigo]);
let falta = 0;

console.log("\n  jarvis · preparar este PC (tarda unos segundos)\n");

if (Number(process.versions.node.split(".")[0]) >= 22) di(true, `Node ${process.versions.node}`);
else { falta++; di(false, `Node ${process.versions.node} es antiguo. Instala el 22 o más nuevo: https://nodejs.org`); }

const version = sale("claude", ["--version"]);
if (!version) { falta++; di(false, "No está Claude Code: https://code.claude.com/docs"); }
else {
  let dentro = false;
  try { dentro = JSON.parse(sale("claude", ["auth", "status"])).loggedIn; } catch { /* se queda en false */ }
  if (dentro) di(true, `Claude Code ${version.split(" ")[0]}, con la sesión iniciada`);
  else { falta++; di(false, "Claude Code no tiene la sesión iniciada. Escribe: claude auth login"); }
}

if (!python("print(1)")) { falta++; di(false, "No está Python: https://www.python.org/downloads (marca «Add python.exe to PATH»)"); }
else {
  di(true, `Python ${python("import platform; print(platform.python_version())")}`);
  let hay = python("import faster_whisper; print(1)");
  if (!hay && await si("Falta faster-whisper, que pasa la voz a texto. ¿Lo instalo con pip?")) { spawnSync(PYTHON, ["-m", "pip", "install", "faster-whisper"], { stdio: "inherit" }); hay = python("import faster_whisper; print(1)"); }
  if (!hay) { falta++; di(false, "Sin faster-whisper no te oye, pero puedes escribirle."); }
  else {
    // Se enciende el oído de verdad y se mira dónde funciona. Con gráfica NVIDIA, el modelo grande; si no puede, el pequeño.
    const probar = () => { try { return JSON.parse(sale(PYTHON, [path.join(AQUI, "oido.py")]).split("\n").pop()).sitio; } catch { return null; } };
    const bajar = async (modelo, peso) => { if (await si(`Falta el modelo de voz «${modelo}» (${peso}, de Hugging Face). ¿Lo descargo?`)) spawnSync(PYTHON, ["-c", `from faster_whisper.utils import download_model as d; d('${modelo}')`], { stdio: "inherit" }); };
    const esta = (modelo) => python(`from faster_whisper.utils import download_model as d; d('${modelo}', local_files_only=True); print(1)`);
    if (sale("nvidia-smi", ["-L"]) && !esta("large-v3-turbo")) await bajar("large-v3-turbo", "1,6 GB");
    let sitio = probar();
    if (sitio !== "cuda" && esta("large-v3-turbo") && !python("import nvidia.cublas; print(1)") && await si("Para usar tu gráfica NVIDIA falta una pieza, nvidia-cublas-cu12 (550 MB, con pip). ¿La instalo?")) {
      spawnSync(PYTHON, ["-m", "pip", "install", "nvidia-cublas-cu12"], { stdio: "inherit" }); sitio = probar();
    }
    if (!sitio && !esta("small")) { await bajar("small", "460 MB"); sitio = probar(); }
    if (sitio) di(true, sitio === "cuda" ? "Oído en la tarjeta gráfica" : "Oído en el procesador: funciona, pero tarda más");
    else { falta++; di(false, "Sin modelo de voz no te oye, pero puedes escribirle."); }
  }
}

// La voz del PC (Supertonic 3, de Supertone). Si no la quieres, habla con las voces del navegador.
const VOCES = process.env.JARVIS_VOCES || path.join(os.homedir(), ".cache", "supertonic3"), HF = "https://huggingface.co/Supertone/supertonic-3/resolve/main/";
const PIEZAS = ["LICENSE", "config.json", "onnx/duration_predictor.onnx", "onnx/text_encoder.onnx", "onnx/tts.json", "onnx/unicode_indexer.json", "onnx/vector_estimator.onnx", "onnx/vocoder.onnx", ...["F", "M"].flatMap((s) => [1, 2, 3, 4, 5].map((n) => `voice_styles/${s}${n}.json`))];
const faltan = () => PIEZAS.filter((p) => !fs.existsSync(path.join(VOCES, p)));
if (faltan().length && await si("¿Quieres que hable con una voz natural hecha en este PC? Es Supertonic 3 (400 MB, de Hugging Face, gratis). ¿La descargo?")) for (const p of faltan()) {
  const f = path.join(VOCES, p); fs.mkdirSync(path.dirname(f), { recursive: true });
  console.log(`      bajando ${p}`);
  if (spawnSync("curl", ["-fL", "--retry", "3", "-o", f + ".medio", HF + p], { stdio: ["ignore", "ignore", "inherit"] }).status === 0) fs.renameSync(f + ".medio", f);
}
di(!faltan().length, faltan().length ? "Sin la voz del PC, habla con las voces del navegador" : "Voz natural del PC");

// Para la oficina: cortar tus vídeos y estudiar los de otros. Sin esto, hablar con Jarvis funciona igual.
for (const [que, mira, id, para] of [["ffmpeg", "-version", "Gyan.FFmpeg", "cortar y montar tus vídeos"], ["yt-dlp", "--version", "yt-dlp.yt-dlp", "estudiar cómo están hechos los vídeos que te gustan"]]) {
  if (sale(que, [mira])) { di(true, `${que}, para ${para}`); continue; }
  const puesto = WIN && await si(`Falta ${que}, para ${para}. ¿Lo instalo con winget?`) && spawnSync("winget", ["install", "--id", id, "-e"], { stdio: "inherit" }).status === 0;
  di(puesto, puesto ? `${que} instalado. Cierra esta ventana antes de encender Jarvis` : `Sin ${que} no puede ${para}. Lo demás funciona.`);
}

fs.mkdirSync(DATOS, { recursive: true });
let mio = {};
try { mio = JSON.parse(fs.readFileSync(MIO, "utf8")); } catch { /* la primera vez no hay */ }
if (!mio.nombre) {
  mio.nombre = (await lee.question("      ¿Cómo quieres que te llame? ")).trim().slice(0, 40);
  fs.writeFileSync(MIO, JSON.stringify(mio, null, 2));
}
di(true, `Te llama ${mio.nombre || "de ninguna manera"} (se cambia en datos/config.json)`);

console.log(falta ? `\n  Queda ${falta === 1 ? "una cosa" : falta + " cosas"} por arreglar. Cuando esté, abre esto otra vez.\n` : "\n  Todo listo. Doble clic en «Encender Jarvis.cmd».\n");
lee.close();
