# canx.jarvis

Un asistente de voz propio. El cerebro vive en el PC y la app se usa desde el PC y desde el móvil.

**App:** https://canxcoding.github.io/jarvis/ (sola no hace nada: necesita el cerebro encendido en un PC).

## Cómo está hecho

| Pieza | Dónde | Qué hace |
|---|---|---|
| App | `docs/` | La pantalla, el micrófono y la voz. HTML, CSS y JavaScript, sin librerías |
| Servidor | `cerebro/servidor.mjs` | Une todo. Node, sin librerías. Solo escucha en `127.0.0.1` |
| Parte rápida | `cerebro/rapido.mjs` | Un Claude siempre encendido que contesta en medio segundo |
| Encargos | `cerebro/encargos.mjs` | Otros Claude que trabajan por detrás con el correo, el calendario, Notion e internet |
| Permisos | `cerebro/permisos.mjs` | Leer es libre; enviar, crear o borrar se pregunta siempre en la pantalla |
| Oído | `cerebro/oido.py` | Pasa la voz a texto con Whisper en la tarjeta gráfica, sin salir del PC |

## Encenderlo

Hace falta [Claude Code](https://code.claude.com/docs) con la sesión iniciada, Node 22, y Python con `faster-whisper`.

1. Doble clic en `Encender Jarvis.cmd`.
2. Para el móvil: Tailscale en el PC y en el móvil con la misma cuenta, doble clic en `Conectar movil.cmd` y, en la app del PC, ajustes → conectar el móvil.

Usa la suscripción de Claude de quien lo enciende y gasta de sus límites. No es un servicio para otras personas.

## Lo que no se sube nunca

La carpeta `datos/`: la memoria, las llaves de cada aparato y los encargos.

## Gracias a

Las ideas de [adewaskar/jarvis](https://github.com/adewaskar/jarvis) y [sosoj92/jarvis-assistant-vocal](https://github.com/sosoj92/jarvis-assistant-vocal). El código está escrito desde cero. Letra Inter Tight, con licencia SIL Open Font.
