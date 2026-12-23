// Puente de permisos. Claude Code lo llama antes de usar una herramienta que no tiene permitida;
// este puente se lo pregunta al servidor de Jarvis y espera lo que haga falta.
import http from "node:http";
import { createInterface } from "node:readline";

const { JARVIS_PUERTO, JARVIS_SECRETO, JARVIS_OBRERO } = process.env;
const responder = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n");

function preguntar(datos) {
  return new Promise((bien) => {
    const cuerpo = JSON.stringify({ obrero: JARVIS_OBRERO, ...datos });
    const no = () => bien({ behavior: "deny", message: "No se ha podido pedir permiso. No lo intentes por otro camino." });
    const p = http.request({ host: "127.0.0.1", port: JARVIS_PUERTO, path: "/interno/permiso", method: "POST",
      headers: { "content-type": "application/json", "content-length": Buffer.byteLength(cuerpo), "x-jarvis": JARVIS_SECRETO } }, (r) => {
      let t = "";
      r.setEncoding("utf8").on("data", (d) => (t += d)).on("end", () => { try { bien(r.statusCode === 200 ? JSON.parse(t) : no()); } catch { no(); } });
    });
    p.on("error", no);
    p.end(cuerpo);
  });
}

createInterface({ input: process.stdin }).on("line", async (linea) => {
  let m;
  try { m = JSON.parse(linea); } catch { return; }
  if (m.id === undefined) return; // los avisos no se contestan
  if (m.method === "initialize") return responder(m.id, { protocolVersion: m.params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "jarvis", version: "1.0.0" } });
  if (m.method === "tools/list") return responder(m.id, { tools: [{ name: "permiso", description: "Pide permiso en la pantalla antes de usar una herramienta.",
    inputSchema: { type: "object", properties: { tool_name: { type: "string" }, input: { type: "object" }, tool_use_id: { type: "string" } }, required: ["tool_name", "input"] } }] });
  if (m.method === "tools/call") {
    const a = m.params.arguments || {};
    const r = await preguntar({ herramienta: a.tool_name, datos: a.input });
    return responder(m.id, { content: [{ type: "text", text: JSON.stringify(r) }] });
  }
  responder(m.id, {});
});
