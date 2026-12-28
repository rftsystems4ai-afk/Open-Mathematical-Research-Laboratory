# Mode, variational and conservative graph research tools

**Development preview.** All supplied examples and verification fixtures are generic mathematical systems. Tools are designed for local numerical investigation rather than proof, external certification, or physical validation.

## 1. Mode & Resonance Explorer

Specify a real matrix A(t,k), optional named numerical parameters and optional sampled background columns. Entries may contain the independent time t, mode/parameter coordinate k and background variables. The finite background table spans exactly [0,T], strictly ordered; interpolation is piecewise linear and integration grids split at knots. The mathematical system integrated is

```
Y'(t,k) = A(t,k) Y(t,k),  Y(0,k) = I.
```

Classical RK4 computes coarse and doubled-step fundamental matrices. For a genuine T-periodic coefficient, eigenvalues of Y(T,k) are Floquet multipliers. The workspace records coefficient time-shift consistency, map differences, estimated spectral sensitivity, and when resolved the numerical maximum modulus ρ and signed growth log(ρ)/T. A nonperiodic finite map is not a Floquet return map. Users can scan up to 128 explicit k values within the bounded workload; missing/withheld modes remain gaps rather than zero values.

**Coefficient resolution matters.** Two agreeing time grids can miss a very narrow feature or an aliased oscillation. For each integration segment the parser estimates a coefficient range using exact rational interval endpoints where supported and approximate range screening for mixed functions. The guard compares the possible range with RK stage samples, scales unseen contributions by segment width, and aggregates absolute row sums. Excessive unresolved contributions or ranges cause withholding; estimated remaining unseen contribution adds a heuristic spectral sensitivity allowance. This catches the documented narrow-pulse and high-frequency alias examples. It does **not** certify numerical integration accuracy or rigorous transcendental interval bounds.

**Spectrum calculation.** Browser spectrum dimension 1–8. Low orders and symmetric cases use existing methods where justified; larger small matrices use complex shifted Householder QR with numerical convergence, coefficient reconstruction, left/right eigenpair residuals, condition and cluster checks. Near-defective or otherwise unresolved roots are withheld. Normalized squared coordinate magnitudes of a resolved leading right eigenvector and coordinate-direction finite-time amplification are descriptive basis- and unit-dependent diagnostics. They are **not energy transfer**; an energy or other physical quadratic form must be specified independently.

## 2. Spatial graph operators and automatic differentiation

Existing oriented flux is antisymmetric: for edge (i,j), subtract F from node i and add F to node j. Optional named `endpointRates.source` and `endpointRates.target` independently add local edge-dependent rate contributions to each endpoint; equal-sign deposition is allowed. Optional `projectedFields` subtracts the arithmetic all-node mean from the **total derivative** of each named field. Initial projected fields must satisfy a scale-relative centring check; the entered values are never silently projected. The derivative is defined on the full ambient state space; interpreting projected dynamics requires the correct tangent constraint, not automatic deletion of an eigenvector. Existing model specifications without optional operators retain their original semantics.

The generic periodic ring builder uses oriented consecutive edges with explicitly chosen weights. The graph engine now permits up to six real node fields (three edge fields), with existing browser/headless node, edge, sample and work bounds. The local fixed-step RK4/Heun solver is not generally symplectic, energy-preserving, or a validated PDE solver. Opposite flux contributions give the mathematical sum-conservation identity where local/endpoint/projection terms permit; numerical conservation and rate-balance checks must still be evaluated.

Supported rational expressions use exact point derivatives and exact graph-Jacobian assembly where available. Smooth real transcendental expressions use forward automatic differentiation (chain rule), with explicit domain/cancellation/nonsmooth safeguards. An independent subtree can have structurally zero derivative with respect to a requested coordinate, but its value/domain is still evaluated. This is different from assuming differentiability because a numerical derivative happened to be zero. Rational graph Jacobians include endpoint additions and mean projection; larger and mixed-function matrices use guarded numerical chain-rule assembly. Sparse Jacobian rows expose the actual coordinate coupling.

## 3. Analytic variational and relative returns

For a prepared nonlinear graph system, integrate the state and its variational equation simultaneously:

```
y' = f(t,y),  M' = D_y f(t,y) M,  M(0) = I.
```

Use four-stage RK4, coarse/fine grids, actual local analytic-chain-rule Jacobian rows, sparse multiplication with compensated summation, finite-value/work guards, and compare matched trajectory samples and return matrices. Supports browser dimension ≤24 and explicitly opted-in local headless dimension ≤160, subject to finite operation budgets (not every combination is affordable). Numerical sensitivities are estimated from the two resolutions, not certified errors.

An optional supplied rotation list `[[i,j,angle],...]` uses disjoint zero-based real component pairs and the angle **undoing** the proposed endpoint rotation. For autonomous systems the diagnostic compares G y(T) to y(0) and forms G M(T), without altering the entered initial state or rotating unrelated coordinates. Before a spectral diagnosis, check sampled RHS covariance and Jacobian covariance J(Gy)G ≈ GJ(y), dimensionlessly scaled by the proposed period, with nearby RHS probes. A zero equilibrium by itself cannot establish rotation symmetry. For time-dependent nonlinear graph maps, sampled time-shift checks can reject nonperiodicity but the tool explicitly withholds spectral classification: nonlinear time-dependent coefficients have not undergone the dedicated linear mode-resolution screen. Use the separate linear explorer or specialist methods. Supplied neutral vectors and the autonomous flow direction are checked for numerical +1 action; no direction is automatically removed. Closure or spectral margin failure withholds the relevant result.

For local larger matrices, `tools/analyse-monodromy.py` is an optional offline NumPy/SciPy diagnostic up to 256 states. It retains the full numerical spectrum, left/right vectors (unless suppressed), residuals and condition/gap/sensitivity diagnostics. A user may supply explicit constraint normals and neutral vectors as rows. The tool orthogonalizes the supplied normals, checks tangent invariance, checks neutral action/tangent rank/invariance, then forms a separate compressed quotient; uncertain rank or failed residuals withhold that layer. A withheld/nonautonomous finite-map envelope is not silently promoted to a stability verdict. Raw matrices can still be inspected as matrices; no automatic physical interpretation.

Example headless request uses the existing coupled specification:
```json
{"type":"coupled","profile":"headless","action":"variational","spec":{"nodeFields":["x","y"],"edgeFields":[],"nodes":[[1,0]],"edges":[],"parameters":{},"nodeRates":{"x":"y","y":"-x"},"edgeRates":{},"fluxes":{}},"options":{"period":6.283185307179586,"steps":200,"closureTolerance":0.000001,"mapTolerance":0.00001,"rotations":[],"neutralVectors":[]}}
```
```sh
node tools/run-research.mjs < request.json > return-map.json
python tools/analyse-monodromy.py return-map.json --no-vectors
```
To check explicit constraints add `constraintNormals` and/or `neutralVectors` at the outer JSON object passed to the second tool. Keep private data outside public source control. Both runners enforce finite decimal/duplicate-key input policies; the Python runner uses Python binary64 round-trip spelling.

## 4. Independent verification and retained adverse cases

- Spectral diagnostic: 25 deterministic cases; 280 independent reference cases, 240 correctly resolved and 40 near-defective cases conservatively withheld, zero incorrect results. Maximum relative eigenvalue discrepancy 2.67e-12; maximum scaled eigenpair residual 1.46e-13. Offline 64D spectrum and explicit constraint/neutral quotient fixtures checked.
- Mode engine: 148 independent configurations, 1,020/1,020 checks, no unexpected withholding in selected ordinary cases; maximum matrix discrepancy 1.61e-8, spectral radius discrepancy 1.95e-9, signed growth discrepancy 1.77e-9. **Adverse during development:** ultra-narrow coefficient spike and high-frequency alias produced misleading coarse/fine agreement before the range-variation checks; both now withheld by regression.
- Smooth automatic differentiation: 600 independent 100-digit mpmath expression cases, 1,340 derivative and 600 value checks, worst relative derivative discrepancy 6.33e-13; invalid keys, nonsmooth and unsupported domains checked. Structurally independent derivative factors skip only the derivative operation, never the value/domain check.
- Spatial operators: 64 synthetic networks up to 192 states for Jacobian assembly; 1,462 RHS values, 101,958 Jacobian entries, 9,691 exact enclosure entries and 870 independent SciPy trajectory values. Maximum RHS/J discrepancy 4.44e-16, trajectory error 1.15e-11; mean-projected derivative and Jacobian column-sum checks.
- Variational independent cases: 45 total, 39 computed maps, 467 matrix entries, 124 eigenvalue checks, 4 explicit neutral diagnostics and six correct withholds, zero adverse reference discrepancies. Worst relative entry error 6.574e-11, eigenvalue error 1.166e-11. **Adverse during development:** a counterfeit rotation at an identically zero non-equivariant orbit, including a slow-rate/long-period variant, originally hid an unstable eigenvalue. Period-scaled derivative covariance and nearby RHS checks now withhold both. A zero nonperiodic RHS also cannot pass the time-shift derivative check. Nonautonomous graph return maps no longer assert a spectral classification, even when the finite map is computed.
- 136-coordinate synthetic projected ring: 40→80 steps. Independently computed SciPy matrix exponential max-entry discrepancy 2.54e-9, coarse/fine difference 3.94e-8. Full spectrum near-unit (including conserved means); two explicitly supplied normals yielded 134-dimensional tangent diagnostics, estimated radius .6065306597, but clustered spectrum conservatively remains diagnostic-only/inconclusive. This is a tested larger numerical map, not a general high-dimensional stability certificate.

Source and scripts are in the named modules and tests; JSON reference reports in `verification/`. Numerical replay scripts use Node, Python, NumPy, SciPy, and mpmath/SymPy if referenced. Full release regression, static preflight and real-device checks are separate.

## Mathematical references

- [Automatic differentiation survey — Baydin et al., JMLR](https://www.jmlr.org/papers/volume18/17-468/17-468.pdf) (forward chain rule).
- [Recipes for Continuation, variational collocation — SIAM](https://epubs.siam.org/doi/10.1137/1.9781611972573.ch10) (flow Jacobian and Floquet analysis).
- [Caltech invariant manifolds and periodic orbit notes](https://www.cds.caltech.edu/~koon/book/KoLoMaRo_DMissionBook_2011-04-25.pdf) (monodromy and neutral flow directions).
- [SciPy general eigenvalue and eigenvector API](https://docs.scipy.org/doc/scipy-1.17.0/reference/generated/scipy.linalg.eig.html).
- [MIT numerical ODE methods](https://math.mit.edu/icg/resources/teaching/18.330/18.330-Mar2.pdf) (RK integration).
- [SIAM Introduction to Interval Analysis](https://epubs.siam.org/doi/book/10.1137/1.9780898717716) (interval operation inclusion and dependency).

These sources describe mathematical methods or independently used reference software, not third-party source code embedded in the browser. No general continuum PDE, rigorous periodic orbit/interval integration, exact global symmetry certificate, or physical model result is asserted.

## 5. Model-defined conservation and rate-balance diagnostics

A graph integration or refinement request may include up to eight observable definitions. Each defines a **sum of local node and edge expressions** in the same safe expression grammar, with optional node/edge expressions for an expected derivative. For stored times (t_i), the returned diagnostic records value (I_i), absolute drift (I_i-I_0), and maximum relative drift using max |I_i| (zero when the complete series is identically zero). When a rate is supplied, compare (I_i-I_0) with the composite trapezoid approximation to the integral of the specified rate over the stored sample times. The residual is a numerical balance diagnostic: sparse sampling and quadrature error can affect it. Inputs and overrides must correspond to the trajectory. Missing/unresolved values and errors are retained; incomplete series do not silently become a conservation result.

Example simulation options:
```json
{"duration":1,"steps":100,"method":"rk4","observables":[{"name":"Total node sum","node":"u","edge":"0","rateNode":"0","rateEdge":"0"}]}
```
The browser graph workspace accepts the same definitions and displays observable series, drift, rates and balance residuals alongside state samples. Refinement JSON exports complete coarse and fine diagnostics.

Independent observable reference testing: 60 externally generated synthetic SciPy trajectories, 240 series, 8,680 scalar value/rate/balance/metric comparisons, zero discrepancies (maximum 1.78e-15; conserved mass drift 4.44e-16). See [report](verification/system-observables-reference.json), [source](mathematical-engine/models/system-observables.mjs), [tests](tests/system-observables.test.mjs).

## Evidence links

- [Smooth derivative reference](verification/smooth-derivative-reference.json)
- [Spatial operators reference](verification/spatial-operators-reference.json)
- [Small-matrix spectral reference](verification/mode-spectrum-reference.json)
- [Mode-resonance reference](verification/mode-resonance-reference-results.json)
- [Variational reference](verification/variational-return-reference.json), [adverse pre-correction cases](verification/variational-return-adverse-before-repair.json)
- [136-dimensional variational reference](verification/large-variational-reference.json)

Adverse relative-rotation checks now compare the **period-scaled** induced infinity norm of Jacobian covariance as well as nearby RHS probes; a tiny rate with a very long period cannot pass merely by being small in dimensional units. Any nonautonomous nonlinear graph return, even with sampled time-shift agreement, is explicitly ineligible for spectral assessment in the offline envelope path. Linear mode analysis applies its separate coefficient-resolution screening heuristic. Full raw matrix diagnostics can still be examined as matrices with appropriate caveats; no automatic quotient is implied.

**Final integrated v91 gate:** 89/89 full Node regressions passed (including full slider sweeps), 2,716/2,716 existing independent Python reference checks passed, 50-page static preflight 629 local links/resources, 37 fragments, 409 controls, zero failures. See [regression](verification/mode-variational-integrated-regression.log), [reference](verification/mode-variational-baseline-reference.json) and [preflight](verification/mode-variational-preflight.json). Isolated earlier UI fixture expectations were updated for exact legacy schema migration and finite rounding; separate regressions retain invalid control, stale data, false-rotation and coefficient-alias withholding checks. Physical-device testing and external review remain separate.
