"""El oído: pasa voz a texto en el PC, con la tarjeta gráfica si puede. Nada de lo que oye sale de aquí.

Se queda encendido. Recibe una línea por frase (audio en base64) y contesta otra con el texto.
Con `--archivo grabacion.wav es` pasa a texto un archivo entero y se apaga.
"""
import base64
import ctypes
import json
import os
import sys
import wave

import numpy as np

# Palabras que Whisper confunde si no las espera ("API" lo oía como "app").
PISTAS = "Hey Jarvis, oye Jarvis. " + os.environ.get("JARVIS_PALABRAS", "") + "."
MODELOS = (("large-v3-turbo", "cuda", "float16"), ("small", "cpu", "int8"))  # el segundo, si no hay gráfica NVIDIA
# Whisper necesita dos piezas de NVIDIA. Las trae DaVinci Resolve o se instalan con: pip install nvidia-cublas-cu12
PIEZAS = ("cublasLt64_12.dll", "cublas64_12.dll")
SITIOS = [os.path.join(p, "nvidia", "cublas", "bin") for p in sys.path] + [r"C:\Program Files\Blackmagic Design\DaVinci Resolve"]


def preparar_grafica():
    sitio = next((s for s in SITIOS if all(os.path.isfile(os.path.join(s, p)) for p in PIEZAS)), None)
    if os.name != "nt" or not sitio:
        return
    os.add_dll_directory(sitio)
    os.environ["PATH"] = sitio + os.pathsep + os.environ["PATH"]
    for pieza in PIEZAS:
        try:
            ctypes.WinDLL(os.path.join(sitio, pieza))
        except OSError:
            pass


def cargar():
    from faster_whisper import WhisperModel
    silencio = np.zeros(16000, dtype=np.float32)
    for nombre, sitio, tipo in MODELOS[1:] if os.environ.get("JARVIS_OIDO") == "procesador" else MODELOS:
        try:
            modelo = WhisperModel(nombre, device=sitio, compute_type=tipo, local_files_only=True)
            list(modelo.transcribe(silencio, language="es", beam_size=1)[0])  # la primera vez es la lenta
            return modelo, sitio
        except Exception as error:  # sin gráfica se prueba con el procesador
            print(json.dumps({"aviso": f"{sitio}: {error}"[:200]}), flush=True)
    return None, None


def archivo(ruta, idioma):
    """Un archivo entero, con el momento exacto de cada palabra. Lo usa Claudio para cortar."""
    modelo, _ = cargar()
    if not modelo:
        sys.exit("Falta el modelo de voz: abre «Preparar Jarvis.cmd»")
    with wave.open(ruta, "rb") as w:  # se lee aquí: según la versión, faster-whisper falla al abrir archivos
        audio = np.frombuffer(w.readframes(w.getnframes()), dtype="<i2").astype(np.float32) / 32768
    trozos, _ = modelo.transcribe(
        audio, language=None if idioma == "auto" else idioma, beam_size=5, vad_filter=True,
        condition_on_previous_text=False, word_timestamps=True, initial_prompt=PISTAS if idioma == "es" else None)
    frases = [{"inicio": round(t.start, 2), "fin": round(t.end, 2), "texto": t.text.strip(),
               "palabras": [[round(p.start, 2), round(p.end, 2), p.word.strip()] for p in t.words or []]}
              for t in trozos if t.no_speech_prob < 0.8]
    print(json.dumps({"frases": frases}, ensure_ascii=False), flush=True)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    preparar_grafica()
    if "--archivo" in sys.argv:
        return archivo(*sys.argv[2:4])
    modelo, sitio = cargar()
    print(json.dumps({"listo": bool(modelo), "sitio": sitio}), flush=True)
    if not modelo:
        return
    for linea in sys.stdin:
        pedido = json.loads(linea)
        try:
            audio = np.frombuffer(base64.b64decode(pedido["audio"]), dtype="<i2").astype(np.float32) / 32768
            trozos, _ = modelo.transcribe(
                audio, language="es", beam_size=1, vad_filter=True, condition_on_previous_text=False,
                initial_prompt=PISTAS, without_timestamps=True)
            texto = " ".join(t.text.strip() for t in trozos if t.no_speech_prob < 0.7).strip()
            print(json.dumps({"id": pedido["id"], "texto": texto}, ensure_ascii=False), flush=True)
        except Exception as error:
            print(json.dumps({"id": pedido["id"], "error": str(error)[:200]}), flush=True)


main()
