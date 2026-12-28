# Independent reference comparisons

The laboratory itself is client-side JavaScript. SciPy, NumPy, SymPy and Python standard-library reference calculations are **development-time comparisons**, not browser runtime dependencies. They are free/open-source; users do not need to install them to use OMRL.

## Reproduce

From the root of this repository, using an existing Node.js and Python installation:

```sh
python -m venv .venv
# Activate the environment, or use its python executable directly.
python -m pip install numpy==2.3.5 scipy==1.17.0 sympy==1.14.0
python tests/reference-check.py
```

Run without Python's optimisation flag (-O) so checks execute. The test creates a local Node subprocess, invokes the **same mathematical-engine modules** imported by the laboratory, and compares selected outputs against independent calculations in Python. No API key, paid service, account, or data upload is needed. It exits nonzero on any failed case and prints the full JSON report. The random matrix cases use a fixed seed.

Initial comparison performed on 28 December 2026 against mathematical source revision `b9dd5ae5b2a72806575d20dd79845593d8c8ef98`. All 2,716 selected cases across 34 workspaces passed. The exact report is archived here, including environment versions. These numbers count distinct test calls, not all individual assertions within a call; some calls check several quantities.

## Interpretation and further testing

- Exact rational/integer outputs must agree exactly with independent exact references where tested. Floating-point outputs are compared at case-specific absolute and relative tolerances in the test source. The ODE fixed-step approximation has a separate tolerance from its analytical solution. Confidence interval endpoints are tested for outward rounding, not exact equality to floating-point beta quantiles.
- The suite includes deliberately invalid inputs, finite enumeration, singular/inconsistent linear systems, degenerate geometry, density tails, zero and unit probabilities, endpoint and repeated roots, periodic/degenerate Fourier bins and numerical refinement-related cases.
- A passing sample is not proof of correctness across all inputs. Some page-specific functionality (e.g. surface integrals, graphs, pointer coordinates, full matrix-tool coverage, file restoration and mobile interface) still needs additional checks. Mathematical method correctness, code behaviour, user-interface behaviour, and the validity of a user's model are distinct questions.
- Future releases should rerun this suite, extend independent reference comparisons, examine reported discrepancies, add regression cases and record precise scope, source revision and versions. Do not silently loosen tolerances to hide discrepancies. Mark a test as unresolved when the reference or conditioning is inadequate.

## Reference documentation

- [SciPy root finding](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.bisect.html)
- [SciPy integration](https://docs.scipy.org/doc/scipy/reference/generated/scipy.integrate.solve_ivp.html)
- [SciPy binomial distribution](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.binom.html)
- [NumPy FFT](https://numpy.org/doc/stable/reference/generated/numpy.fft.fft.html)
- [SymPy exact polynomial calculations](https://docs.sympy.org/latest/modules/polys/reference.html)
- [SymPy integration](https://docs.sympy.org/latest/modules/integrals/integrals.html)

## Universal Explorer comparison extension (28 December 2026)

The original 2,716 selected baseline comparisons remain a separate historical report. The comparison engine was added at source revision `e9b5e0f7e71c715456b0c616a58f7ed4b0342c62`. Run `node tests/comparison.test.mjs` and `OPENBLAS_NUM_THREADS=1 python tests/comparison-reference.py` from repository root. The latter tests 48 configurations with NumPy grid and sample values, NumPy polynomial roots, SciPy Brent roots and analytic logarithms. The full new report is [comparison-results-2026-12-28.json](comparison-results-2026-12-28.json). See [COMPARISON.md](../COMPARISON.md) for methods, references, numerical limitations and portable compatibility. No new runtime dependencies.

## Universal Explorer function analysis extension (28 December 2026)

Source revision `9970cdc3fc3c5e97a19515769cfe058605cbf124`: use `node tests/function-analysis.test.mjs` and `OPENBLAS_NUM_THREADS=1 python tests/function-analysis-reference.py` from repository root. 46 configurations use independently derived roots, extrema and tangent slopes plus SciPy adaptive quadrature. See [function-analysis-results-2026-12-28.json](function-analysis-results-2026-12-28.json) and [FUNCTION-ANALYSIS.md](../FUNCTION-ANALYSIS.md). The baseline and comparison reference reports remain separate and unchanged.

## Universal Explorer parameter investigation extension (28 December 2026)

Source revision `b0809be869c4520b09de7fab1aa48de6a6c4c4e2`: run `node tests/parameter-sweep.test.mjs` and `OPENBLAS_NUM_THREADS=1 python tests/parameter-sweep-reference.py` from the repository root. 36 configurations compare grids, 86,986 sample values, 836 RMS differences and 764 derivative estimates to NumPy and analytic references. See [parameter-sweep-results-2026-12-28.json](parameter-sweep-results-2026-12-28.json) and [PARAMETER-SWEEP.md](../PARAMETER-SWEEP.md). Earlier reports remain separate and unchanged.

Real desktop export replay: `node tests/parameter-sweep-live-replay.mjs` using [synthetic browser export fixture](parameter-sweep-live-example-2026-12-28.json) and [measured replay report](parameter-sweep-live-replay-2026-12-28.json). Numerical tolerances explicitly account for observed last-bit logarithmic-grid variation across JS runtimes.

## Model fitting (28 December 2026)

Source revision `07ca05a8ef7dc1397b86bc7c78d1defee5c24bbf`. Run `node --test tests/model-fit.test.mjs`, `python tests/model-fit-reference.py` and `node tests/model-fit-nist.mjs nist-data` (obtain original files directly from NIST; see MODEL-FIT.md and NOTICE.md). The 71 NumPy SVD configurations and three selected NIST certified datasets passed. Reports: [NumPy reference](model-fit-results-2026-12-28.json), [NIST reference](model-fit-nist-2026-12-28.json). See [method and limits](../MODEL-FIT.md). Existing 2,716 baseline comparisons and all existing unit suites also passed after integration; these remain separate reports.

Live synthetic data import, actual downloads and Upload Work restoration verified in Chrome on v78. The saved work checksum matched; `node tests/model-fit-live-replay.mjs` reproduced the actual CSV byte for byte. See [fixture](model-fit-live-example-2026-12-28.json) and [replay report](model-fit-live-replay-2026-12-28.json). No personal data included.

## Bounded scalar fitting — 28 December 2026
Run `node --test tests/bounded-fit.test.mjs` and `python tests/bounded-fit-reference.py`. 48 selected smooth configurations compared against SciPy bounded scalar minimisation, with 2,288 grid objective and 2,088 fitted prediction comparisons; no failures. [Report](bounded-fit-results-2026-12-28.json) · [Method and limits](../BOUNDED-FIT.md).

## Public preview readiness
Run `python tests/release-preflight.py` for static routes, labels, anchors and resource checks; `OMRL_FULL=1 node --test tests/*.test.mjs` for existing and new test suites. See [release readiness](../RELEASE-READINESS.md) and [technical preflight report](release-preflight-results-2026-12-28.json). Real device and accessibility checks remain open.
