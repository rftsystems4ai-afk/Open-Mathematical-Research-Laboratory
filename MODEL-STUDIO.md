# Model Investigation Studio — prediction challenge, v1

The studio is a local research workflow rather than a new claim of mathematical
theory, a statistical hypothesis-test platform, or a uniquely available tool.
Other software supports model comparison and validation. OMRL combines
competition, named assumptions, pre-outcome prediction snapshots, candidate
disagreement, a predeclared numerical tolerance, and portable reproduction in a
free account-free browser workspace.

## Workflow and mathematics

1. Enter 2–250 finite numeric (x,y) training observations and optionally a
   question, provenance and candidate assumptions. All candidates use precisely
   the same training observations and units. Select 2–4 distinct candidates.
2. Choose 1–80 unique challenge x values absent from training, and positive
   absolute tolerance ε. Choose them without inspecting challenge outcomes if
   genuinely prospective. Each candidate yields frozen predictions ŷ at those
   coordinates. Outside-range points are marked as extrapolation. For complete
   predictions at a coordinate, disagreement is max(ŷ) − min(ŷ); the largest
   sampled range is a suggestion for a discriminating test, not optimal design.
3. Save a checksum-protected plan before entering outcomes. Enter exactly one
   observation at every frozen coordinate (any order). No fitting occurs here.
   For each finite residual r = y − ŷ, compute MAE = mean(|r|),
   RMSE = sqrt(mean(r²)), and maximum absolute residual. Accumulate normalized
   residuals with compensated summation. A candidate meets the declared
   criterion iff every |r| ≤ ε. A missing value withholds the whole-model
   score; finite diagnostics and unsuccessful candidates remain visible.
4. Export the frozen plan, evaluated work, full-precision numerical CSV, or
   point-only SVG. The table rounds for display. No connection between sampled
   points is claimed. Candidate edits discard the previous frozen plan;
   outcome edits invalidate the evaluation only. Save separate plans to compare
   iterations honestly. Export/reopen a plan or report via the studio, home
   upload, or attach it in the existing research notebook.

## Supported candidates

* Fixed equation f(x) using the OMRL restricted parser; no parameter fitted.
* Linear, quadratic, cubic; u = 2(x−x_min)/(x_max−x_min)−1, based only on
  training data. The existing column-scaled Householder QR engine solves
  unweighted least squares, with existing rank and condition guards.
* 1–4 fixed custom basis functions in x, with coefficients fitted by the same
  QR method.
* One unknown p in a supported expression, within declared finite bounds
  ±1,000,000; choose 21/41/81 grid samples, then optional domain-screened local
  refinement of the best sampled neighbourhood (at most 48 iterations).
  Flat/undefined objectives, boundary selection and near-ties are handled by
  the existing bounded-fit engine. See [BOUNDED-FIT.md](BOUNDED-FIT.md).
* Predictions use the stored fitted coefficients evaluated on the fixed
  training coordinate scaling or the stored selected p. The studio separately
  recomputes training residuals with the same frozen predictor. This can differ
  at the last floating-point bit from the fit engine's internally scaled
  evaluation. Guard undefined/non-finite predictions and values outside
  ±10^100. Inputs are finite representable decimals in this bound, nonzero
  magnitude at least 10^-100. This is not arbitrary symbolic manipulation.

## File and replay

The standard OMRL portable envelope uses SHA-256 of its UTF-8 body, not a
trusted clock, identity, tamper-proof signature or proof of blind collection.
Each plan preserves canonical training rows, candidate definitions, tolerance,
challenge coordinates, coefficients, warnings, and frozen predictions. A
restored file must match its checksum and independently reconstruct all saved
candidate outputs using the current version of the OMRL engine. Numeric
replay uses a relative tolerance 10^-11 max(|a|, |b|) for computed nonzero values, and exact equality at zero, for cross-runtime agreement; input coordinates, counts and all categorical fields are exact. Stored disagreement is checked against the original stored predictions. This is not a bound on model error or the user-declared criterion.
Inputs are checked exactly; genuinely different engine results can reject an
old file. Evaluation always uses the originally frozen point predictions, not
newly refitted values. The checksum does not stop someone deliberately
regenerating or resealing a plan; model design must avoid leakage.

## Reproduction and source references

- [QR least squares](https://www.netlib.org/lapack/lug/node27.html),
  [NumPy lstsq](https://numpy.org/doc/stable/reference/generated/numpy.linalg.lstsq.html),
  [NIST residual analysis](https://www.itl.nist.gov/div898/handbook/pmd/section4/pmd44.htm),
  [data-leakage guidance](https://scikit-learn.org/stable/common_pitfalls.html),
  [SciPy local scalar minimisation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.minimize_scalar.html).
  These are explanations/development references; no new runtime dependencies.
- Calculation source: [model-studio.mjs](mathematical-engine/models/model-studio.mjs),
  [model-fit.mjs](mathematical-engine/models/model-fit.mjs) and
  [bounded-fit.mjs](mathematical-engine/models/bounded-fit.mjs).
- `node --test tests/model-studio.test.mjs tests/model-studio-ui.test.mjs`
- `OPENBLAS_NUM_THREADS=1 python tests/model-studio-reference.py`
  invokes the actual JS engine and compares with independent NumPy SVD,
  analytic fixed equations and SciPy local scalar minimisation.
  [Reference report](verification/model-studio-results-2026-12-28.json).
  Selected synthetic tests do not establish correctness for arbitrary inputs.
- User example: quadratic training data with known synthetic perturbations
  yields cubic training RMSE ~0.18363 versus quadratic ~0.18518; on separately
  supplied synthetic challenge outcomes, quadratic RMSE ~0.22960 and cubic
  ~0.62642. At absolute ε=0.5, quadratic passes all three points and cubic
  fails two. This deliberately illustrates a known outcome, not blind evidence.

## Limits

No confidence intervals, causal identification, arbitrary multi-parameter
optimisation, symbolic discovery of laws, global optimality, cross-validation,
or trusted preregistration. No assertion that a surviving candidate is true or
unique; no physical prediction without calibrated independent data. Challenge
selection is manual and can be biased. Reusing revealed outcomes to adjust
candidate definitions or tolerance makes later results exploratory. Local file
exports are user-controlled and may contain data, so use synthetic or
non-confidential material. Public development preview only, not accreditation.

### Live browser check (v85)

Initial v84 live freeze hit a stale portable format dependency; v85 explicitly
versions the portable/integrity imports on the studio, home and notebook
entry points. Eleven targeted regressions passed after correction. The
live desktop Chrome demo froze predictions with outcomes blank, downloaded
the plan, revealed demonstration outcomes, downloaded evaluated work, CSV
and both SVGs. A malformed outcome suppressed the evaluated export without
altering the plan checksum. Editing tolerance invalidated the plan; actual
file chooser restoration re-established the original 0.5 tolerance,
predictions and outcomes. Home and methods links tested after refresh.
The downloaded synthetic artifacts and their exact SHA-256 hashes are in
[the fixture](verification/model-studio-live-example-2026-12-28.json);
`node tests/model-studio-live-replay.mjs` reproduces [the report](verification/model-studio-live-replay-2026-12-28.json).
Byte-identical CSV for this case; both SVGs parse as XML. Physical mobile and
offline restart with this new module remain open.
