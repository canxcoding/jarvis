# canx.jarvis

Un asistente de voz propio con una oficina dentro: un equipo de agentes que ayuda a crear contenido. El cerebro vive en el PC y la app se usa desde el PC y desde el móvil.

![La oficina de Jarvis: una sala en píxeles con el equipo y la lista de departamentos](docs/guia/oficina.jpg)

**App:** https://canxcoding.github.io/jarvis/ (sola no hace nada: necesita el cerebro encendido en un PC).

**Guía para montar el tuyo, paso a paso:** https://canxcoding.github.io/jarvis/guia/

## Quién trabaja en la oficina

| Quién | Puesto | Qué hace |
|---|---|---|
| **Jarvis** | habla contigo | Sabe tu día y el tiempo, te recuerda cosas y reparte el trabajo |
| **Luffy** | ideas | Cada mañana propone tres ideas para grabar y dice de dónde salen. El rumbo lo pones tú |
| **Zoro** | primer corte | Quita errores, silencios y tomas repetidas. Le dices los cambios con tus palabras, coloca planos recurso, exporta y monta el proyecto en DaVinci Resolve |
| **Quentin** | referencias | Mira fotograma a fotograma un vídeo que te gusta y explica cómo se hace cada efecto |
| **Basquiat** | miniaturas | Saca los mejores fotogramas de tu vídeo y propone la miniatura |
| **Nami** y **Usopp** | radares | Buscan en YouTube los vídeos que se salen de lo normal, ella en tus temas y él en los canales que sigues |
| **Robin** | estudios | Estudia cuatro de esos vídeos y apunta por qué funcionan |
| **Chopper** | revisión a 7 días | Una semana después de publicar, mira cómo ha ido tu vídeo comparado con los tuyos |
| **Virgil Abloh** | lanzamientos | Le dices qué vas a sacar y qué día, y te dice qué toca hoy. También le puedes preguntar dudas |
| **Franky** | copias de la cámara | Enchufas la cámara, copia los clips nuevos y comprueba que están enteros. De la tarjeta no borra nada |
| **Tony Stark** y **Sanji** | taller y limpieza | Comprueban que todo funciona y quitan los archivos de trabajo |
| **Pepper Potts** | recepción | Te enseña lo que hay que revisar y lo que no ha salido |

Cada puesto lo lleva un personaje o un artista que pega con lo que hace. Es un homenaje: los dibujos son propios, hechos con código, y los personajes son de sus autores. Este proyecto no tiene relación con ellos ni con sus dueños. ¿Prefieres otros nombres? En `datos/config.json`: `"equipo": { "editor": { "nombre": "Ana" } }`.

La primera vez sale un tutorial de doce pasos que enseña la oficina y deja puestos tus temas, tus canales y tu ciudad. El trabajo de cada mañana viene apagado: lo enciendes tú, porque gasta de tu plan de Claude.

## Cómo está hecho

| Pieza | Dónde | Qué hace |
|---|---|---|
| App | `docs/` | La pantalla, el micrófono y la voz. HTML, CSS y JavaScript, sin librerías |
| Servidor | `cerebro/servidor.mjs` | Une todo. Node, sin librerías. Solo escucha en `127.0.0.1` |
| Parte rápida | `cerebro/rapido.mjs` | Un Claude siempre encendido que contesta en medio segundo |
| Encargos | `cerebro/encargos.mjs` | Otros Claude que trabajan por detrás con el correo, el calendario, Notion e internet |
| Permisos | `cerebro/permisos.mjs` | Leer es libre; enviar, crear o borrar se pregunta siempre en la pantalla |
| Memoria | `cerebro/memoria.mjs` | Lo que sabe de ti aunque lo apagues: quién eres, datos sueltos y de qué hablasteis cada día |
| Libreta | `cerebro/libreta.mjs` | Apunta tus ideas siempre en la misma lista de Notion |
| Oído | `cerebro/oido.py` | Pasa la voz a texto con Whisper, sin salir del PC |
| Boca | `cerebro/boca.mjs`, `boca.py` | Hace la voz en el PC con Supertonic 3 y se la manda al móvil |
| Abrir | `cerebro/abrir.mjs` | Abre páginas de Notion, búsquedas y webs en el PC o en el móvil |
| Informes | `cerebro/informes.mjs` | Hojas diseñadas, con gráficos, para ver, mandar al móvil o imprimir |
| Chats | `cerebro/tareas.mjs` | Dice cómo van tus tareas de Claude Code y abre chats nuevos en la carpeta que toque |
| Oficina | `cerebro/oficina.mjs`, `equipo.mjs` | Quién trabaja en qué, y lo que espera tu visto bueno |
| Método | `cerebro/metodo.mjs` | Da a cada puesto tus propias notas, si las tienes |
| Radar | `cerebro/radar.mjs`, `noche.mjs` | Lee los canales públicos de YouTube, sin claves, y hace la vuelta de cada mañana |
| Vídeo | `cerebro/montaje.mjs`, `ver.mjs`, `camaras.mjs` | Cortes, transcripción, miniaturas y copias, con ffmpeg |
| DaVinci | `cerebro/davinci/` | Un puente en Lua que arranca solo con DaVinci. Vale con la versión gratis (probado en la 21.1). Si DaVinci está cerrado, se abre sin ventana, monta y se cierra |
| La sala | `docs/js/pixel.js`, `oficina.js` | El dibujo en píxeles, hecho con código: no hay ninguna imagen |

## Encenderlo

Está hecho para Windows. Hace falta [Claude Code](https://code.claude.com/docs) con una suscripción de Claude y la sesión iniciada, [Node 22](https://nodejs.org) o más nuevo y [Python](https://www.python.org/downloads).

1. Doble clic en `Preparar Jarvis.cmd`, solo la primera vez. Mira qué falta y pregunta antes de descargar nada.
2. Doble clic en `Encender Jarvis.cmd`. La ventana negra es el cerebro: si la cierras, se apaga.
3. Para el móvil: Tailscale en el PC y en el móvil con la misma cuenta, doble clic en `Conectar movil.cmd` y, en la app del PC, ajustes (la rueda de arriba a la izquierda) → conectar el móvil. Si usas otra VPN en el PC, apágala: puede cortarle el paso a Tailscale.

Con una tarjeta gráfica NVIDIA entiende la voz al momento. Sin ella también funciona, pero tarda unos dos segundos más.

Tu nombre, el modelo o el puerto se cambian en `datos/config.json`, que manda sobre `cerebro/config.json`. Ahí también puedes poner:

- `videos`: la carpeta de tus vídeos. Cada uno va en la suya, con número y nombre: `01-mi-video/brutos`.
- `look`: un archivo `.cube` con tu color, para que DaVinci lo ponga solo.
- `respaldo`: otro disco donde dejar una segunda copia de los clips.
- `chats`: el nombre de tus chats de Claude Code. Cuando uno está trabajando, su puesto se mueve en la oficina: `{ "editor": "mi chat de edición" }`.
- `metodo`: tus notas, para que cada puesto trabaje a tu manera. Lo explica el apartado siguiente.
- `ideas`: tu lista de ideas en Notion. Lo explica [más abajo](#que-apunte-tus-ideas-en-notion).
- `voz`: la voz hecha en tu PC que suena en todos tus aparatos, de `M1` a `M5` (hombre) o de `F1` a `F5` (mujer). Con `"navegador"` no se usa.
- `entornos`: tus carpetas de trabajo, para los chats de Claude: `{ "mi web": { "carpeta": "C:\\…", "para": "la web y sus textos" } }`.
- `enlaces`: páginas tuyas para abrir por su nombre: `{ "mi porfolio": "https://…" }`.
- `informes`: la carpeta donde se guardan. Si no la pones, `Documentos\Informes de Jarvis`.

### Que trabajen a tu manera

De fábrica, el equipo tiene un criterio general. Si tienes apuntes, tu estilo escrito o una lista de cosas que ya sabes que no te gustan, puedes dárselos. Son archivos de texto normales (`.md` o `.txt`):

```json
"metodo": {
  "carpeta": "C:\\Users\\tu-usuario\\Documents\\mis-notas",
  "contenido": ["quien-soy.md", "ideas.md#Cómo elijo una idea"],
  "editor": ["edicion.md"],
  "lanzamientos": ["quien-soy.md", "plan.md#Vigente"]
}
```

- Los puestos que leen notas son `contenido`, `analitica`, `editor`, `referencias`, `miniaturas`, `revision` y `lanzamientos`. Con `jarvis` eliges las que lee quien habla contigo, para que sepa quién eres desde el primer día.
- Con `#` se coge solo ese apartado. Cuanto menos lee cada uno, menos gasta de tu plan.
- Se leen en el momento: si cambias una nota, el siguiente trabajo ya la usa. Si la mueves de sitio, el taller te avisa.
- Las notas no se copian a esta carpeta ni se suben a GitHub, pero sí le llegan a Claude, que es quien trabaja con ellas. Si son de un curso que has pagado, no las publiques: lo que se comparte aquí es el hueco, no lo que hay dentro.

### Que se acuerde de ti

Jarvis guarda tres cosas y las lee cada vez que se enciende: tus notas sobre quién eres (las de `"jarvis"` en `metodo`), los datos que le cuentas y un diario con una o dos frases de cada charla. El diario lo escribe cuando lleváis cuatro minutos sin hablar o, si cerraste antes, la siguiente vez que lo enciendes. Los datos y el diario se leen, se corrigen y se borran en ajustes → lo que recuerda de ti. Lo que llega de un correo o de una web no entra en el diario.

### Que apunte tus ideas en Notion

Si tienes una base de datos con tus ideas, dale su dirección exacta. Así no la busca por el nombre, que hablando se oye de muchas maneras:

```json
"ideas": {
  "nombre": "IDEAS",
  "fuente": "el código que va detrás de collection://",
  "titulo": "Nombre",
  "columna": "Estado",
  "estados": ["Idea", "Grabando", "Publicado"],
  "suena": ["lista de ideas"]
}
```

- `titulo` y `columna` son los nombres de tus columnas, y `estados`, sus opciones, escritos igual que en Notion. El código te lo da Claude Code si le pides «dame el data source de mi base de ideas».
- `suena`: cómo lo escribe el oído cuando dices el nombre. Se cambia solo por el bueno.
- «Apúntame esta idea» crea la página, y «ya la he grabado» le cambia el estado. Las dos cosas sacan una tarjeta para que digas sí o no. Esos encargos no pueden escribir en ningún otro sitio de tu Notion.

- `pagina`: la dirección de esa lista en Notion, para que «ábreme mis ideas» la abra al momento.

### Que abra, haga informes y mande trabajo a Claude

- «Ábreme en Notion la página de…» la busca, la abre y se acuerda de dónde está. También busca en YouTube y en Google. Si se lo pides desde el móvil, se abre en el móvil; si dices «en el PC», en el PC.
- «Hazme un informe de…» prepara una hoja con lo que le pidas. Luego vale «mándamelo al móvil» o «déjamelo para imprimir», que lo deja en PDF. Si pones tu logo en `datos/logo.svg`, los informes van firmados.
- «¿Cómo va la tarea?» mira tus chats de Claude Code y te dice por qué paso van.
- «Que un chat de Claude me haga…» saca una tarjeta con el encargo y la carpeta, que puedes cambiar. No empieza hasta que le das. Mientras trabaja, cada archivo que quiera cambiar te lo pregunta, salvo que enciendas «que cambie archivos sin preguntarme».

## Lo que no se ha probado de verdad

- Un chat de Claude abierto desde Jarvis se ha probado diciéndole que no a cambiar un archivo. El sí, todavía no. Tampoco los botones que lo pasan a la app de Claude.
- Apuntar ideas y cambiarles el estado se ha probado hasta la tarjeta, diciendo que no. El sí, todavía no.
- El montaje en DaVinci está probado con el programa de verdad, con y sin ventana. Una actualización de DaVinci podría dejarlo sin puente.
- La copia de la cámara se ha probado con una carpeta que hace de tarjeta, no con una cámara.
- El móvil se ha probado en casa, con un Android. Fuera de casa, con datos, todavía no.
- YouTube a veces pide iniciar sesión para bajar un vídeo. Jarvis no se lo salta: trabaja con el título, la descripción y la miniatura, y lo dice. Para un estudio completo, pásale el archivo.

## Lo que conviene saber

- Usa la suscripción de Claude de quien lo enciende y gasta de sus límites. Es para uso personal: no sirve para dar servicio a otras personas.
- Lee el correo, el calendario y Notion con las conexiones que tengas puestas en claude.ai. Para enviar, crear o borrar siempre pregunta, con una excepción que activas tú: añadir filas a tu lista del radar en Notion, y a ninguna otra parte.
- WhatsApp: escribe el mensaje, pero lo envías tú.
- `Preparar Jarvis.cmd` te ofrece descargar unas voces que se hacen en tu PC (Supertonic 3, unos 400 MB). Con ellas, lo que dice no pasa por ningún servicio de voz y en el móvil no suena a robot. El PC tiene que estar encendido, como para todo lo demás.
- Sin ellas, Jarvis habla con las voces naturales de Edge, que son gratis pero mandan a Microsoft el texto que leen. Chrome no las tiene: usa una de Google, que también pasa por internet y suena peor. Las antiguas de Windows, que no salen del PC, solo hablan si no hay otra. Si no quieres que salga nada, activa «en silencio».

## Lo que no se sube nunca

La carpeta `datos/`: la memoria, el diario, las llaves de cada aparato y los encargos.

## Gracias a

La oficina, sus puestos y la forma de trabajar son de [«No Llegaba a Todo, Así que Monté un Jarvis»](https://youtu.be/wLnOCaGnqfI), de manuangles. Aquí están hechos otra vez desde cero, con otro dibujo.

Las ideas de [adewaskar/jarvis](https://github.com/adewaskar/jarvis) y [sosoj92/jarvis-assistant-vocal](https://github.com/sosoj92/jarvis-assistant-vocal) para la voz; de [pixel-agents](https://github.com/pablodelucca/pixel-agents) y [claude-office](https://github.com/paulrobello/claude-office) para enseñar agentes en una oficina; y de [auto-editor](https://github.com/WyattBlue/auto-editor) para cortar por silencios. No hay código copiado. La voz del PC es [Supertonic 3](https://huggingface.co/Supertone/supertonic-3), de Supertone: su modelo tiene licencia OpenRAIL-M, con usos prohibidos que conviene leer, y no va dentro de este repositorio. Letra Inter Tight, con licencia SIL Open Font.

## Licencia

El código tiene licencia [MIT](LICENSE): puedes usarlo y cambiarlo si mantienes el aviso con el autor. La letra a mano (`docs/js/letras.js`) y los iconos son de canx y no entran en la licencia: valen para usar Jarvis, no para otras cosas.
