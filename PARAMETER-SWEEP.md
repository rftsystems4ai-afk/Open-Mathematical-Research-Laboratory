# Universal Explorer: parameter investigation

A one-parameter model exploration panel works with a copy of a valid primary expression f(x;p,θ), its original parameter bindings θ and baseline p₀. Other parameters remain fixed. Re-copy after changing the primary expression or bindings. The original single-function sliders and portable formats are preserved.

## Methods and numerical scope

Choose one named parameter, an increasing finite parameter range within ±1,000,000, a finite increasing x domain, and a probe x*. Choose M=10,20,40 parameter intervals (M+1 scenarios), and N=50,100,200 x intervals. For a linear sweep p_i=p_min+(p_max−p_min)i/M and x_j=x_min+(x_max−x_min)j/N. The original rational affine coordinate engine is reused. Positive logarithmic spacing is p_i=exp(log p_min + (log p_max−log p_min)i/M), with exact stored endpoint values and floating-point intermediate values. Positive log minimum at least 10^-12. All grids require distinct finite ordered nodes; resolution and overflow guards remain active.

At each p_i, evaluate f(x_j;p_i,θ) on the common x grid. Inspect the number of finite samples, screened gaps, and min/max of finite evaluated values. The probe f(x*;p_i,θ) is evaluated directly, not interpolated. A linear plot uses equally spaced parameter nodes; a logarithmic response plot uses equally spaced log-parameter nodes. Tick labels show actual parameter values. The scenario figure uses linear x and y axes and shows baseline, endpoints/midpoint, and the chosen scenario. The existing parser's domain screen marks detected invalid intervals and gaps; it is not certified interval arithmetic. Sampling can miss features or extrema. A model with finite plotted samples is not necessarily continuous or valid outside those samples.

### Sensitivity

At interior p, estimate ∂f(x*;p,θ)/∂p by the existing guarded centred secant at two resolutions. All other inputs remain fixed. The h step is bounded by the range width, distance to endpoints, and scale-sensitive numerical controls. The finer accepted slope is reported with |m_h−m_(h/2)| as a refinement diagnostic. No slope is shown at endpoints or in unresolved regions, at some corners, or when rounded values cannot resolve a stable derivative. A withheld slope is not necessarily non-differentiability and is never silently replaced with zero. This is an absolute local partial derivative, not global sensitivity, an uncertainty model, or a fitted coefficient.

### RMS difference from baseline

For N+1 shared finite x nodes, with d_j=f(x_j;p_i,θ)−f(x_j;p₀,θ),

    RMS(p_i) = sqrt( sum_(j=0)^N d_j² / (N+1) ).

The implementation scales the finite differences by max |d_j| before compensated summation; exact zero differences yield zero. If either curve has a missing sample, an unrepresentable difference, or a nonrepresentable result, the RMS is withheld. It measures distance between two sampled mathematical curves, not correctness, measured-data accuracy or an uncertainty estimate.

## References and independent comparisons

- [NIST DLMF §3.4(i), numerical differentiation](https://dlmf.nist.gov/3.4.i).
- [NIST Dataplot root mean square definition](https://itl.nist.gov/div898/software/dataplot/refman2/auxillar/rms.htm), applied here to pointwise curve differences.
- Source: mathematical-engine/models/parameter-sweep.mjs, existing parser/expression.mjs, coordinates.mjs, screen.mjs and sampling.mjs. Rendering and table wiring: shared-components/parameter-sweep-view.mjs and universal.html.
- Run `node tests/parameter-sweep.test.mjs` and `OPENBLAS_NUM_THREADS=1 python tests/parameter-sweep-reference.py`. NumPy is a development reference only, not required for browser runtime. The independent suite checks 36 configurations, 836 scenarios, 86,986 function samples, 836 probe values and RMS differences, 764 sensitivity estimates, 1,672 sampled min/max values, grid coordinates and endpoint withholding. See verification/parameter-sweep-results-2026-12-28.json for measured errors. Targeted tests also exercise poles, corners, unresolved grids, invalid input, log sampling, CSV and portable save/restore. The tests are selected, not exhaustive.

## Save and restore

Save Work includes the validated optional sweep field inside the existing experiment envelope. Older files still open with no active sweep; older app releases may ignore optional additions, so update before reopening enhanced files. Sweep CSV includes every parameter scenario and all table metrics (empty cells for withheld values); selected-curve CSV includes every common x node and its baseline/selected values. SVGs contain the two graph representations and description. Keep the experiment JSON to preserve exact formula, baseline bindings, range, resolution, spacing and selected scenario.

Data import and model fitting are separate future capabilities; nothing in this panel fits a parameter to observational data or establishes a physical model.

### Real browser export replay

`node tests/parameter-sweep-live-replay.mjs` checks the synthetic Chrome exports in verification/parameter-sweep-live-example-2026-12-28.json, including hashes, checksummed combined work and numerical CSV comparison with explicit tolerances. The 41-scenario, 201-point log sweep of a*x+b from a=0.001 to 1000 produced a selected-curve CSV identical to Node reconstruction. Two sweep fields differed in the last floating-point bit (parameter coordinate and derivative step); maximum browser slope error for this wider fixture was 1.539e-7 against the analytic slope 1. Math.log and Math.exp may round differently across JS implementations; exact byte identity of numerical results across runtimes is not promised. See verification/parameter-sweep-live-replay-2026-12-28.json.
