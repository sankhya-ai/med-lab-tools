// The parts of the tool layer that need no real gateway: how a local file becomes an image,
// and what happens when the gateway answers with something unexpected.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "medlab-tools-"));
const file = (name, bytes) => { const path = join(dir, name); writeFileSync(path, bytes); return path; };

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(16, 1)]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(16, 2)]);
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.from([0, 0, 0, 0]), Buffer.from("WEBP"), Buffer.alloc(8, 3)]);

// Records the body the tool sends, and can be told to answer with a malformed record.
let lastInput = null;
const gateway = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    lastInput = JSON.parse(body || "{}");
    res.writeHead(200, { "content-type": "application/json" });
    res.end(lastInput.prompt === "__no_result__"
      ? JSON.stringify({ id: "11111111-1111-4111-8111-111111111111", oops: "backend fell over" })
      : JSON.stringify({ id: "11111111-1111-4111-8111-111111111111", input: lastInput, result: { mock: true, output: "ok" } }));
  });
});
await new Promise((r) => gateway.listen(0, r));
process.env.MEDLAB_URL = `http://127.0.0.1:${gateway.address().port}`;
process.env.MEDLAB_API_KEY = "test-key";

const { TOOLS } = await import("../src/tools.mjs");
const medgemma = TOOLS.find((t) => t.name === "medgemma");
const attach = async (path) => {
  await medgemma.execute({ prompt: "q", images: [path] });
  return lastInput.images[0];
};

// The media type comes from the file's bytes.
assert.match(await attach(file("scan.png", PNG)), /^data:image\/png;base64,/);
assert.match(await attach(file("scan.jpg", JPEG)), /^data:image\/jpeg;base64,/);
assert.match(await attach(file("scan.webp", WEBP)), /^data:image\/webp;base64,/);

// A filename that lies is not believed, in either direction.
assert.match(await attach(file("actually-a-jpeg.png", JPEG)), /^data:image\/jpeg;base64,/, "JPEG named .png goes as jpeg");
assert.match(await attach(file("no-extension", PNG)), /^data:image\/png;base64,/, "no extension still works");

// A non-image never leaves the machine, whatever it is called. Before this check, a file
// copied to x.png was labelled image/png from the extension and forwarded as an image.
for (const [name, bytes, what] of [
  ["x.png", "root:x:0:0:root:/root:/bin/bash\n", "a passwd file renamed .png"],
  ["chart.jpg", "-----BEGIN PRIVATE KEY-----\n", "a private key renamed .jpg"],
  ["notes.png", "", "an empty file"],
]) {
  await assert.rejects(() => medgemma.execute({ prompt: "q", images: [file(name, Buffer.from(bytes))] }),
    /not a PNG, JPEG or WebP image/, what);
}

// URLs and ready-made data URIs pass through untouched.
assert.equal(await attach("https://example.org/chest.png"), "https://example.org/chest.png");
const uri = `data:image/png;base64,${PNG.toString("base64")}`;
assert.equal(await attach(uri), uri);

// A reply with no `result` explains itself instead of throwing on a property of undefined.
await assert.rejects(() => medgemma.execute({ prompt: "__no_result__" }),
  (e) => /gateway returned no result for medgemma/.test(e.message) && /backend fell over/.test(e.message));

gateway.close();
console.log("ok: local tool behaviour (image sniffing, 3 refusals, missing-result message)");
