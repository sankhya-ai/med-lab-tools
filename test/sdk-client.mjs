// Runs the official MCP SDK client against the server over stdio. Needs `npm install` in this package.
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../..", import.meta.url));
process.env.GATEWAY_API_KEY = "test-key"; process.env.RESULTS_DIR = "/tmp/medlab-mcp-sdk-results";
const { createServer } = await import(root + "gateway/server.mjs");
const gw = createServer().listen(0);
const transport = new StdioClientTransport({ command: "node", args: [fileURLToPath(new URL("../server/med-lab-mcp.mjs", import.meta.url))],
  env: { ...process.env, MEDLAB_URL: `http://127.0.0.1:${gw.address().port}`, MEDLAB_API_KEY: "test-key" } });
const client = new Client({ name: "sdk-test", version: "0" });
await client.connect(transport);
const { tools } = await client.listTools();
assert.equal(tools.length, 8);
const r = await client.callTool({ name: "txgemma", arguments: { task_prompt: "Instructions: x\nQuestion: y\nAnswer:" } });
assert.match(r.content[0].text, /MOCK/);
assert.equal((await client.callTool({ name: "boltz2", arguments: {} })).isError, true);
assert.equal((await client.listPrompts()).prompts[0].name, "lab_plan");
console.log("ok: official MCP SDK client", tools.map((t) => t.name).join(","));
await client.close(); gw.close();
