# Parallel adversarial testing — 28 December 2026

**Scope:** OMRL preview; not independent external certification.
Baseline: [b5bf7981fc0c5a31155fd7916dd364dd22c6a94a](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/tree/b5bf7981fc0c5a31155fd7916dd364dd22c6a94a).
Six separately conducted test streams used deliberately difficult synthetic inputs and independent mathematical reference implementations. AI-assisted testing is not equivalent to external peer review. Counts are heterogeneous; repeated comparisons and shared cases must not be summed as unique experiments.

## Baseline findings and corrections

| Stream | Baseline evidence | Correction and retest |
|---|---|---|
| Model Investigation Studio | 565 seeded plans, 3,110 prediction comparisons, 1,025 outcome comparisons, 565 replays; no adverse numerical result in those selected cases. 29/32 adversarial edge assertions passed. | Replayed input coordinates, counts and categories now require exact agreement; computed nonzero quantities use relative 10^-11 tolerance (zero is exact). Stored disagreement is recomputed from stored predictions. Prevents tiny-scale resealed inconsistency and coordinate drift. |
| Universal Explorer | 2,100 configurations, 619,329 assertions; 120 adverse pole-screening assertions. A cancellation expression could misleadingly yield a finite integral at a pole. | Exact rational interval propagation for supported rational operations; outward conversion to floating point. Candidate replay: 619,329/619,329. Mixed transcendental screening remains approximate; no universal singularity guarantee. |
| Linear/discrete mathematics | 2,582 cases: 2,575 passed, six adverse returns, one explicit rejection. Repeated characteristic roots were misclassified; difficult nilpotent exponential could err by a factor exceeding 4,000 despite zero semigroup residual. | Exact rational characteristic coefficients and nilpotence detection; finite nilpotent exponential; conservative numerical guards. Candidate replay: 2,576 correct returns, six withheld, no adverse returns. Extra 174 guard cases: 59 correct returns, 115 withheld, no adverse returns. Withholding is not a successful calculation. The general roundoff estimate is heuristic, not a certified bound. |
| Dynamics and numerical methods | 3,939 valid configurations, 443 invalid-input rejections, 3,231,729 scalar/exact-arithmetic comparisons; no discrepancy in tested cases. | No new fault identified in these cases. |
| Storage and interaction | 684/690 baseline assertions passed; six adverse assertions included stale-tab overwrite, asynchronous import ordering, provenance wording and simulated offline cache mismatch. | Stale notebook saves are refused without discarding the local draft; only latest file selection can update Studio; original-file verification wording qualified; version-specific assets cannot silently fall back to another version; explicit Venn region labels. A simultaneous cross-process storage race is not ruled out. |
| Additional core reference tests | 78,415 comparisons against independent analytic, exact or SciPy/NumPy references; zero discrepancies on valid formatted inputs. Initial harness supplied three over-precision invalid inputs, correctly rejected by OMRL; initial report preserved. | No new engine fault identified in these cases. |

## Integrated verification

- Full Node regression: **45/45 suites passed**, including full slider sweeps.
- Independent Python reference suite rerun; no failures.
- Targeted regressions: [rational pole screening](tests/rational-screen-regression.test.mjs), [linear algebra](tests/linear-adversarial-regression.test.mjs), [storage](tests/storage-adversarial-regression.test.mjs), [Studio](tests/model-studio.test.mjs), [offline worker](tests/offline.test.mjs).
- Python 3.12.16, NumPy 2.3.5, SciPy 1.17.0, SymPy 1.14.0, Node v24.24.0. References and seeds are recorded in the scripts and JSON.

## Reproduction and limitations

The [evidence directory](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/tree/main/verification/adversarial-2026-12-28) preserves baseline reports, scripts and candidate replay reports. Retained scripts are adapted only for repository-relative execution and separate rerun output filenames. Run from each script's containing directory; compare against the baseline reports by copying the evidence directory into a separate checkout of the pinned baseline. The storage stress harness intentionally retains its original assertions and is therefore useful for reproducing previous behaviour, not as a post-fix gate; the targeted tests assert the revised safe failure semantics. Candidate reports were obtained from isolated corrected implementations, then their changes integrated and regression-tested. The exact rational screen adds computational overhead; mobile timing and real multi-version offline lifecycle require separate device testing. None of these checks proves universal correctness, accessibility compliance, security certification or legal readiness. Formal public release remains on hold pending further review.

**Evidence before belief. Mathematics before interpretation. Integrity throughout.**
