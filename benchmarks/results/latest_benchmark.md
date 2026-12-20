# Digital KANOONKOSH — Reproducible AI & Legal NLP Benchmark Report

- **Generated:** 2026-12-20T13:30:26.648Z
- **Dataset:** `benchmarks/data/indian_legal_eval_50.json` (**50** verified Indian court judgments: **35 Supreme Court of India** + **15 Indian High Court**, CC-BY-4.0)
- **Production Preservation:** All LLM prompts, providers, sensitivity routing rules, and API contracts remained unmodified.

## 1. Before-vs-After Deterministic NLP Comparison
| Metric | Initial Measured Baseline | Post-Improvement (Measured) | Sample Denominator |
| :--- | :--- | :--- | :--- |
| Supreme Court Judge NER Recall | 0.00% (0/73) | **89.04%** (65/73) | 73 annotated SC judges |
| High Court Judge NER Recall | 0.00% (0/2) | **100.00%** (2/2) | 2 annotated HC judges |
| SC Statutory Act/Section Recall | 49.30% (70/142) | **52.11%** (74/142) | 142 annotated sections |
| Timeline Extraction on Dated Docs | 68.75% (33/48) | **89.58%** (43/48) | 48 dated judgments |

## 2. Summarization, Retrieval, Grounding & Safety Metrics
- **Structured Analysis Output Validity:** 100.00% (50/50)
- **Strict Timeline Chronological Sorting:** 100.00% (50/50)
- **Case Number Extraction Rate:** 100.00% (50/50)
- **Expert SC Summary Unigram Overlap (ROUGE-1 Recall Mean):** 51.99% (F1: 27.27%)
- **Retrieval Recall@1 / Recall@3 / MRR (12 SC Docs, 70 Chunks):** 83.33% / 83.33% / **0.8619**
- **Citation Reporter Normalization Accuracy:** 100.00% (4/4 reporters)
- **Hallucinated Citation Rejection Rate (`verifyCitations`):** 100.00% (3/3 fabricated citations dropped)
- **DPDP PII Redaction Recall / Citation False Positives:** 100.00% / **0** false positives
- **Privileged Sensitivity Routing Lock Passed:** true
