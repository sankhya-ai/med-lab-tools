---
name: plan-and-verify
description: Use for any multi-step lab task. Forces a written plan the user can review, a model-selection step, and an independent check of results before reporting.
---

# Plan, run, verify

1. Plan: write numbered steps, the model for each (use lab_search), and what result would change the plan. Show it before running anything high-cost (OpenFold3, Boltz-2, Evo 2).
2. Run: one step at a time. Keep run ids from the tool results.
3. Verify: before reporting, re-read results with lab_runs. Check each claim against a source or a second model. Mark anything checked by only one model as "single-model".
4. Report: plan as executed, run ids, what agrees, what conflicts, what was not checked. Mock results are never findings.
5. Stop and ask the user if the next step spends compute they did not expect.

Research use only. Not for clinical decisions.
