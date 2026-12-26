"""La boca: convierte texto en voz en el PC, sin tarjeta gráfica y sin internet. Así Jarvis suena igual en todos tus aparatos.

Se queda encendida. Recibe una línea por frase y contesta otra con el audio en base64.
La voz es Supertonic 3, de Supertone (modelo con licencia OpenRAIL-M). La manera de hablar con el modelo
sale de su código, con licencia MIT: https://github.com/supertone-inc/supertonic-py
"""
import base64
import io
import json
import os
import re
import sys
import wave
from unicodedata import normalize

import numpy as np

SITIO = os.environ.get("JARVIS_VOCES") or os.path.join(os.path.expanduser("~"), ".cache", "supertonic3")
PASOS, PRISA = 8, 5  # más pasos, más limpia y más lenta. La primera frase va con prisa: es la que se espera
RAROS = str.maketrans({"–": "-", "—": ",", "‑": "-", "“": '"', "”": '"', "«": '"', "»": '"', "‘": "'", "’": "'", "…": "...",
                       **dict.fromkeys("_[]|/#→←<>*`~", " ")})

UNOS = ("cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte "
        "veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve").split()
DIECES = "treinta cuarenta cincuenta sesenta setenta ochenta noventa".split()
CIENTOS = "ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos".split()
SIGNOS = [(r"[°º]\s*C\b", " grados"), (r"\bkm/h\b", " kilómetros por hora"), (r"(?<=\d)\s*km\b", " kilómetros"), (r"(?<=\d)\s*h\b", " horas"),
          (r"(?<=\d)\s*min\b", " minutos"), (r"(?<=\d)\s*GB\b", " gigas"), (r"(?<=\d)\s*[×x](?!\w)", " veces"), (r"×\s*(?=\d)", "por "), (r"\s*&\s*", " y ")]


def en_letra(n):
    if n < 30:
        return UNOS[n]
    if n < 100:
        return DIECES[n // 10 - 3] + (" y " + UNOS[n % 10] if n % 10 else "")
    if n < 1000:
        return "cien" if n == 100 else CIENTOS[n // 100 - 1] + (" " + en_letra(n % 100) if n % 100 else "")
    corta = lambda x: re.sub("veintiuno$", "veintiún", re.sub("(?<!veinti)uno$", "un", en_letra(x)))
    if n < 1_000_000:
        dice, resto = "mil" if n < 2000 else corta(n // 1000) + " mil", n % 1000
    else:
        dice, resto = "un millón" if n < 2_000_000 else corta(n // 1_000_000) + " millones", n % 1_000_000
    return dice + (" " + en_letra(resto) if resto else "")


def en_voz(texto):
    """Lo que la voz no sabe leer sola: los números largos y las unidades."""
    for busca, pone in SIGNOS:
        texto = re.sub(busca, pone, texto)
    return re.sub(r"(?<![\d.,])(\d{1,3}(?:\.\d{3}){1,2}|\d{4,6})(?![\d]|[.,]\d)", lambda m: en_letra(int(m[1].replace(".", ""))), texto)


def limpiar(texto):
    texto = en_voz(texto)
    texto = re.sub(r"[\u2600-\u27bf\U0001f000-\U0001faff\ufe0f]", "", texto.translate(RAROS))
    texto = re.sub(r"\s+([,.!?;:])", r"\1", re.sub(r"\s+", " ", texto)).strip()
    return texto if re.search(r"[.!?;:,'\")]$", texto) else texto + "."


class Boca:
    def __init__(self):
        import onnxruntime as ort
        opciones = ort.SessionOptions()
        opciones.intra_op_num_threads = int(os.environ.get("JARVIS_VOZ_HILOS") or max(2, min(6, (os.cpu_count() or 4) // 2)))
        opciones.add_session_config_entry("session.intra_op.allow_spinning", "0")  # callada, no gasta procesador
        abre = lambda n: ort.InferenceSession(os.path.join(SITIO, "onnx", n + ".onnx"), opciones, providers=["CPUExecutionProvider"])
        self.duracion, self.texto, self.forma, self.sonido = map(abre, ("duration_predictor", "text_encoder", "vector_estimator", "vocoder"))
        with open(os.path.join(SITIO, "onnx", "tts.json"), encoding="utf-8") as f:
            c = json.load(f)
        self.hz, self.trozo = c["ae"]["sample_rate"], c["ae"]["base_chunk_size"] * c["ttl"]["chunk_compress_factor"]
        self.canales = c["ttl"]["latent_dim"] * c["ttl"]["chunk_compress_factor"]
        with open(os.path.join(SITIO, "onnx", "unicode_indexer.json"), encoding="utf-8") as f:
            self.letras = json.load(f)
        self.voces = {}

    def voz(self, nombre):
        if nombre not in self.voces:
            with open(os.path.join(SITIO, "voice_styles", nombre + ".json"), encoding="utf-8") as f:
                j = json.load(f)
            self.voces[nombre] = [np.array(j[k]["data"], dtype=np.float32).reshape(j[k]["dims"]) for k in ("style_ttl", "style_dp")]
        return self.voces[nombre]

    def decir(self, texto, voz, ritmo, pasos=PASOS):
        timbre, compas = self.voz(voz)
        frase = "<es>" + normalize("NFKD", limpiar(texto)) + "</es>"
        n = [self.letras[ord(x)] if ord(x) < len(self.letras) else -1 for x in frase]
        ids = np.array([[x for x in n if x >= 0]], dtype=np.int64)
        mira = np.ones((1, 1, ids.shape[1]), dtype=np.float32)
        dura = self.duracion.run(None, {"text_ids": ids, "style_dp": compas, "text_mask": mira})[0] / ritmo
        dicho = self.texto.run(None, {"text_ids": ids, "style_ttl": timbre, "text_mask": mira})[0]
        muestras = int(dura.max() * self.hz)
        largo = (muestras + self.trozo - 1) // self.trozo
        x, cabe = np.random.randn(1, self.canales, largo).astype(np.float32), np.ones((1, 1, largo), dtype=np.float32)
        for paso in range(pasos):
            x = self.forma.run(None, {"noisy_latent": x, "text_emb": dicho, "style_ttl": timbre, "text_mask": mira, "latent_mask": cabe,
                                      "current_step": np.array([paso], dtype=np.float32), "total_step": np.array([pasos], dtype=np.float32)})[0]
        return self.sonido.run(None, {"latent": x})[0].reshape(-1)[:muestras]


def empaquetar(onda, hz):
    """En MP3 si se puede: pesa diez veces menos y con datos móviles se nota."""
    try:
        import soundfile
        caja = io.BytesIO()
        soundfile.write(caja, onda, hz, format="MP3")
        return caja.getvalue(), "audio/mpeg"
    except Exception:
        caja = io.BytesIO()
        with wave.open(caja, "wb") as w:
            w.setnchannels(1), w.setsampwidth(2), w.setframerate(hz)
            w.writeframes((np.clip(onda, -1, 1) * 32767).astype("<i2").tobytes())
        return caja.getvalue(), "audio/wav"


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stdin.reconfigure(encoding="utf-8")
    try:
        boca = Boca()
        voces = sorted(f[:-5] for f in os.listdir(os.path.join(SITIO, "voice_styles")) if re.fullmatch(r"\w+\.json", f))
        empaquetar(boca.decir("Hola.", voces[0], 1.05), boca.hz)  # la primera vez es la lenta
    except Exception as error:
        return print(json.dumps({"listo": False, "aviso": str(error)[:200]}), flush=True)
    print(json.dumps({"listo": True, "voces": voces}), flush=True)
    for linea in sys.stdin:
        pedido = json.loads(linea)
        try:
            audio, tipo = empaquetar(boca.decir(pedido["texto"], pedido["voz"], pedido["ritmo"], PRISA if pedido.get("prisa") else PASOS), boca.hz)
            print(json.dumps({"id": pedido["id"], "tipo": tipo, "audio": base64.b64encode(audio).decode()}), flush=True)
        except Exception as error:
            print(json.dumps({"id": pedido["id"], "error": str(error)[:200]}), flush=True)


if __name__ == "__main__":
    main()
