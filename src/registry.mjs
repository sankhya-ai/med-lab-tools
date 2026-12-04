// Capability registry. The agent finds a model by searching, instead of seeing every
// tool schema on every turn (MedicalHarness found tool exposure is a harness mechanism
// that changes outcomes: https://arxiv.org/abs/2610.05778).
export const REGISTRY = [
  { id: "medgemma", summary: "Medical text reasoning (MedGemma 2).", useFor: ["clinical text", "literature question", "differential", "summarize"], cost: "low", input: "{prompt, images?}" },
  { id: "cellgemma", summary: "Cell response to perturbation (CellGemma). Non-conversational.", useFor: ["cell", "perturbation", "gene expression", "drug response"], cost: "low", input: "{perturbation, source_genes[], mean_global_genes[]}" },
  { id: "txgemma", summary: "Therapeutic property prediction (TxGemma).", useFor: ["smiles", "toxicity", "admet", "binding", "drug-likeness"], cost: "low", input: "{task_prompt} in TDC format (Instructions: ... Answer:)" },
  { id: "openfold3", summary: "Biomolecular structure prediction (OpenFold3).", useFor: ["protein structure", "complex", "fold"], cost: "high", input: "{molecules[]}" },
  { id: "boltz2", summary: "Structure plus binding affinity (Boltz-2).", useFor: ["affinity", "docking", "ligand", "binding"], cost: "high", input: "{polymers[], ligands[]}" },
  { id: "evo2", summary: "Genomic sequence modelling (Evo 2).", useFor: ["dna", "genome", "variant", "sequence"], cost: "high", input: "{sequence, num_tokens?}" },
];

export function search(query) {
  const words = query.toLowerCase().split(/\W+/).filter(Boolean);
  return REGISTRY.map((c) => {
    const hay = `${c.id} ${c.summary} ${c.useFor.join(" ")}`.toLowerCase();
    return { c, score: words.filter((w) => hay.includes(w)).length };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).map((x) => x.c);
}
