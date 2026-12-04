// Tiny stand-in for the med-lab gateway (POST /v1/models/:id/run, GET /v1/runs[/:id]). Returns labeled MOCK results.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
export function mockGateway(key = "test-key") {
  const runs = [];
  const server = createServer((req, res) => {
    const send = (code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    if (req.headers.authorization !== `Bearer ${key}`) return send(401, { error: "unauthorized" });
    const url = new URL(req.url, "http://x");
    let m;
    if (req.method === "POST" && (m = url.pathname.match(/^\/v1\/models\/([a-z0-9]+)\/run$/))) {
      let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => {
        const run = { id: randomUUID(), model: m[1], input: JSON.parse(b || "{}"), result: { mock: true, output: `mock output from ${m[1]}` } };
        runs.unshift(run); send(200, run);
      }); return;
    }
    // Like the real gateway: the list is summaries, a single run comes back whole.
    if (url.pathname === "/v1/runs") return send(200, runs.slice(0, Number(url.searchParams.get("limit") ?? 20))
      .map((r) => ({ id: r.id, model: r.model, mock: r.result.mock, input_keys: Object.keys(r.input) })));
    if ((m = url.pathname.match(/^\/v1\/runs\/(.+)$/))) { const r = runs.find((x) => x.id === m[1]); return r ? send(200, r) : send(404, { error: "not found" }); }
    send(404, { error: "not found" });
  });
  return { server, start: () => new Promise((r) => server.listen(0, () => r(`http://127.0.0.1:${server.address().port}`))), stop: () => server.close() };
}
