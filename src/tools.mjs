// Harness-neutral lab tools: plain JSON Schema + an async execute(args) -> string.
// Used by the MCP server and by the dsh plugin. Research use only.
import { readFile } from "node:fs/promises";
import { search, REGISTRY } from "./registry.mjs";

export const NOTICE = "Research use only. Not for clinical decisions.";
const base = () => process.env.MEDLAB_URL ?? "http://localhost:8787";

async function gw(path, init = {}) {
  const key = process.env.MEDLAB_API_KEY;
  if (!key) throw new Error("MEDLAB_API_KEY is not set");
  const r = await fetch(`${base()}${path}`, { ...init, headers: { "content-type": "application/json", authorization: `Bearer ${key}` } });
  if (!r.ok) throw new Error(`med-lab gateway ${r.status}: ${await r.text()}`);
  return r.json();
}

// Media type comes from the file's own bytes, never from its name: an agent can be asked to
// attach "the scan at /path", and a wrong or misleading extension must not turn an arbitrary
// local file into an outbound image. The gateway checks the signature again on arrival.
const SIGNATURES = [
  ["image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ["image/jpeg", [0xff, 0xd8, 0xff]],
];

function sniff(buf) {
  for (const [mime, magic] of SIGNATURES)
    if (buf.length >= magic.length && magic.every((b, i) => buf[i] === b)) return mime;
  if (buf.length >= 12 && buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP")
    return "image/webp";
  return null;
}

async function toImage(src) {
  if (/^(https?:|data:)/.test(src)) return src;
  const bytes = await readFile(src);
  const mime = sniff(bytes);
  if (!mime) throw new Error(`${src} is not a PNG, JPEG or WebP image (checked its bytes, not its name)`);
  return `data:${mime};base64,${bytes.toString("base64")}`;
}

const obj = (properties, required = []) => ({ type: "object", properties, required, additionalProperties: false });
const S = (description) => ({ type: "string", description });
const A = (description, items = { type: "string" }) => ({ type: "array", items, description });

const MODELS = [
  { id: "medgemma", description: "Ask MedGemma 2 a medical question. Optionally attach images (URLs or local file paths, e.g. a chest X-ray).",
    schema: obj({ prompt: S("Question or task"), images: A("Image URLs or local paths") }, ["prompt"]),
    build: async (a) => ({ prompt: a.prompt, images: await Promise.all((a.images ?? []).map(toImage)) }) },
  { id: "txgemma", description: "TxGemma therapeutic property prediction. task_prompt must be TDC format: starts with 'Instructions:' and ends with 'Answer:'.",
    schema: obj({ task_prompt: S("Full TDC-format prompt") }, ["task_prompt"]), build: async (a) => a },
  { id: "cellgemma", description: "CellGemma cell response prediction. Returns residual up/down genes vs the mean-shift baseline.",
    schema: obj({ perturbation: S("e.g. Drug name: X, Drug SMILES: ..., Concentration: 0.5 uM"),
      source_genes: A("Top expressed genes of the baseline cell, highest first, max 1000"),
      mean_global_genes: A("Top genes of the mean-shift baseline, max 1000") }, ["perturbation", "source_genes", "mean_global_genes"]),
    build: async (a) => a },
  { id: "openfold3", description: "OpenFold3 structure prediction. molecules: [{type:'protein'|'dna'|'rna'|'ligand', id, sequence | smiles | ccd_codes}].",
    schema: obj({ molecules: A("Molecule objects", { type: "object", additionalProperties: true }) }, ["molecules"]), build: async (a) => a },
  { id: "boltz2", description: "Boltz-2 structure and binding. polymers: [{molecule_type, sequence}], ligands: [{smiles|ccd, predict_affinity}].",
    schema: obj({ polymers: A("Polymer objects", { type: "object", additionalProperties: true }), ligands: A("Ligand objects", { type: "object", additionalProperties: true }) }, ["polymers"]), build: async (a) => a },
  { id: "evo2", description: "Evo 2 DNA sequence generation from a DNA prompt.",
    schema: obj({ sequence: S("DNA prompt (A,C,G,T)"), num_tokens: { type: "number" } }, ["sequence"]), build: async (a) => a },
];

export const TOOLS = [
  { name: "lab_search", readOnly: true,
    description: "Find which lab model fits a task. Returns candidates with cost and input format. Call this before running a model.",
    inputSchema: obj({ query: S("What you need to do") }, ["query"]),
    async execute(a) { const hits = search(a.query); return JSON.stringify(hits.length ? hits : REGISTRY, null, 2); } },
  { name: "lab_runs", readOnly: true,
    description: "Read the audit ledger. With no id: a summary line per recent run (id, model, whether it was mock). With an id: that run in full, including its output. Use it to cite what was run.",
    inputSchema: obj({ id: S("Run id; omit to list recent") }),
    async execute(a) { return JSON.stringify(await gw(a.id ? `/v1/runs/${encodeURIComponent(a.id)}` : "/v1/runs?limit=20"), null, 2); } },
  ...MODELS.map((m) => ({ name: m.id, readOnly: false, description: `${m.description} ${NOTICE}`, inputSchema: m.schema,
    async execute(a) {
      const out = await gw(`/v1/models/${m.id}/run`, { method: "POST", body: JSON.stringify(await m.build(a)) });
      // Say what arrived rather than throwing a TypeError on `.output` of undefined.
      if (!out?.result) throw new Error(`med-lab gateway returned no result for ${m.id}: ${JSON.stringify(out).slice(0, 200)}`);
      const o = out.result.output;
      const tag = out.result.mock ? " (MOCK, no real model ran)" : "";
      return `run ${out.id}${tag}\n${typeof o === "string" ? o : JSON.stringify(o, null, 2)}\n${NOTICE}`;
    } })),
];
