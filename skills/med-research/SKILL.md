---
name: med-research
description: Use for biomedical research questions that need the lab models (MedGemma, CellGemma, TxGemma, OpenFold3, Boltz-2, Evo 2): literature-backed hypotheses, compound or target triage, structure and sequence analysis.
---

# Medical research lab workflow

1. Restate the question and what a useful answer looks like. Say what is unknown.
2. Pick the cheapest model that fits: MedGemma for clinical-text reasoning, TxGemma for compound properties, CellGemma for cell-response predictions, OpenFold3 or Boltz-2 for structure and binding, Evo 2 for sequences. Heavy GPU jobs (OpenFold3, Boltz-2, Evo 2) only when the cheaper steps justify them.
3. Check any claim against published sources. Model output is a lead, not evidence.
4. If a tool result says MOCK, no real model ran. Never report mock output as a finding.
5. Report: question, models used with run ids, results, agreement or disagreement between models, limits. End with: "Research use only. Not for clinical decisions."

Never give patient-specific medical advice.
