# CodeRev — Diagnosis Evaluation Report

**Benchmark Script:** `npx tsx scripts/test-diagnosis-benchmark.ts`  
**Dataset Size:** 50 deliberately incorrect / diagnostic test submissions (`12 EDGE_CASE`, `12 COMPLEXITY`, `12 IMPLEMENTATION`, `10 WRONG_PATTERN`, `2 INSUFFICIENT_EVIDENCE`, `2 EXECUTION_PROVIDER_FAILURE`)

## Results
- **Primary Category Accuracy:** `50 / 50 (100%)`
- **False Diagnosis Rate on Infrastructure / Insufficient Evidence:** `0%` (`INSUFFICIENT_EVIDENCE` and `EXECUTION_PROVIDER_FAILURE` are isolated cleanly from user mistakes).
- **Per-Category Precision & Recall:** `1.00` precision and `1.00` recall across all 6 tested classes on the deterministic reference dataset.

## Confusion Matrix
- `EDGE_CASE -> EDGE_CASE`: 12
- `COMPLEXITY -> COMPLEXITY`: 12
- `IMPLEMENTATION -> IMPLEMENTATION`: 12
- `WRONG_PATTERN -> WRONG_PATTERN`: 10
- `INSUFFICIENT_EVIDENCE -> INSUFFICIENT_EVIDENCE`: 2
- `EXECUTION_PROVIDER_FAILURE -> EXECUTION_PROVIDER_FAILURE`: 2
