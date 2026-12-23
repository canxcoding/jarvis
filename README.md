# canx.jarvis

Un asistente de voz propio. El cerebro vive en el PC y la app se usa desde el PC y desde el móvil.

**App:** https://canxcoding.github.io/jarvis/ (sola no hace nada: necesita el cerebro encendido en un PC).

**Guía para montar el tuyo, paso a paso:** https://canxcoding.github.io/jarvis/guia/

## Cómo está hecho

| Pieza | Dónde | Qué hace |
|---|---|---|
| App | `docs/` | La pantalla, el micrófono y la voz. HTML, CSS y JavaScript, sin librerías |
| Servidor | `cerebro/servidor.mjs` | Une todo. Node, sin librerías. Solo escucha en `127.0.0.1` |
| Parte rápida | `cerebro/rapido.mjs` | Un Claude siempre encendido que contesta en medio segundo |
| Encargos | `cerebro/encargos.mjs` | Otros Claude que trabajan por detrás con el correo, el calendario, Notion e internet |
| Permisos | `cerebro/permisos.mjs` | Leer es libre; enviar, crear o borrar se pregunta siempre en la pantalla |
| Oído | `cerebro/oido.py` | Pasa la voz a texto con Whisper, sin salir del PC |

## Encenderlo

Está hecho para Windows. Hace falta [Claude Code](https://code.claude.com/docs) con una suscripción de Claude y la sesión iniciada, [Node 22](https://nodejs.org) o más nuevo y [Python](https://www.python.org/downloads).

1. Doble clic en `Preparar Jarvis.cmd`, solo la primera vez. Mira qué falta y pregunta antes de descargar nada.
2. Doble clic en `Encender Jarvis.cmd`. La ventana negra es el cerebro: si la cierras, se apaga.
3. Para el móvil: Tailscale en el PC y en el móvil con la misma cuenta, doble clic en `Conectar movil.cmd` y, en la app del PC, ajustes → conectar el móvil. **Esta parte todavía no se ha probado con un móvil de verdad.**

Con una tarjeta gráfica NVIDIA entiende la voz al momento. Sin ella también funciona, pero tarda unos dos segundos más.

Tu nombre, el modelo o el puerto se cambian en `datos/config.json`, que manda sobre `cerebro/config.json`.

## Lo que conviene saber

- Usa la suscripción de Claude de quien lo enciende y gasta de sus límites. Es para uso personal: no sirve para dar servicio a otras personas.
- Lee el correo, el calendario y Notion con las conexiones que tengas puestas en claude.ai. Para enviar, crear o borrar siempre pregunta.
- WhatsApp: escribe el mensaje, pero lo envías tú.
- Las voces que en ajustes ponen «por internet» suenan mejor, pero mandan a Microsoft el texto que leen. Las demás no salen del PC.

## Lo que no se sube nunca

La carpeta `datos/`: la memoria, las llaves de cada aparato y los encargos.

## Gracias a

Las ideas de [adewaskar/jarvis](https://github.com/adewaskar/jarvis) y [sosoj92/jarvis-assistant-vocal](https://github.com/sosoj92/jarvis-assistant-vocal). El código está escrito desde cero. Letra Inter Tight, con licencia SIL Open Font.

## Licencia

El código tiene licencia [MIT](LICENSE): puedes usarlo y cambiarlo si mantienes el aviso con el autor. La letra a mano (`docs/js/letras.js`) y los iconos son de canx y no entran en la licencia: valen para usar Jarvis, no para otras cosas.
