// Minimal dependency-free MCP server over stdio (newline-delimited JSON-RPC 2.0).
// Implements: initialize, ping, tools/list, tools/call, prompts/list, prompts/get.
import { createInterface } from "node:readline";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TOOLS, NOTICE } from "./tools.mjs";

const SUPPORTED = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const guidance = () => readFileSync(fileURLToPath(new URL("./plan-guidance.md", import.meta.url)), "utf8");
const send = (m) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...m }) + "\n");
const err = (id, code, message) => send({ id, error: { code, message } });

async function handle(msg) {
  const { id, method, params = {} } = msg;
  if (id === undefined) return; // notification (e.g. notifications/initialized): no reply
  switch (method) {
    case "initialize":
      return send({ id, result: {
        protocolVersion: SUPPORTED.includes(params.protocolVersion) ? params.protocolVersion : SUPPORTED[0],
        capabilities: { tools: {}, prompts: {} },
        serverInfo: { name: "med-lab", version: "0.1.0" },
        instructions: `Medical research lab tools. Call lab_search first. Mock results are never findings. ${NOTICE}` } });
    case "ping": return send({ id, result: {} });
    case "tools/list":
      return send({ id, result: { tools: TOOLS.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema,
        annotations: { readOnlyHint: t.readOnly, openWorldHint: !t.readOnly } })) } });
    case "tools/call": {
      const t = TOOLS.find((x) => x.name === params.name);
      if (!t) return err(id, -32602, `Unknown tool: ${params.name}`);
      const args = params.arguments ?? {};
      const missing = (t.inputSchema.required ?? []).filter((k) => args[k] === undefined);
      if (missing.length) return send({ id, result: { isError: true, content: [{ type: "text", text: `Missing required: ${missing.join(", ")}` }] } });
      try { return send({ id, result: { content: [{ type: "text", text: await t.execute(args) }] } }); }
      catch (e) { return send({ id, result: { isError: true, content: [{ type: "text", text: String(e?.message ?? e) }] } }); }
    }
    case "prompts/list":
      return send({ id, result: { prompts: [{ name: "lab_plan", description: "Planning guidance for a biomedical research task (plan before running models)." }] } });
    case "prompts/get":
      if (params.name !== "lab_plan") return err(id, -32602, `Unknown prompt: ${params.name}`);
      return send({ id, result: { description: "Lab planning guidance", messages: [{ role: "user", content: { type: "text", text: guidance() } }] } });
    default: return err(id, -32601, `Method not found: ${method}`);
  }
}

export function serve() {
  const rl = createInterface({ input: process.stdin });
  rl.on("line", (line) => {
    if (!line.trim()) return;
    let msg; try { msg = JSON.parse(line); } catch { return err(null, -32700, "Parse error"); }
    handle(msg).catch((e) => err(msg.id ?? null, -32603, String(e?.message ?? e)));
  });
}
