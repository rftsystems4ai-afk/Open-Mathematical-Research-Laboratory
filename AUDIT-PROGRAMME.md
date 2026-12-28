# Laboratory acceptance programme

Status: OPEN. The interactive tools are development previews. All existing acceptance requirements in MATHEMATICAL-INTEGRITY.md still apply. No module is certified by this checklist alone.

## Ordered work queue
- [ ] A00 Inventory exact source revisions, public routes, shared dependencies and known defects; label public previews.
- [ ] A01 Shared expression parser: precedence, domain, overflow, malformed input, resource limits.
- [ ] A02 Polynomial: degenerate coefficients, stable roots, discriminant, vertex, exports.
- [ ] A03 Universal explorer: sampling, discontinuities, parameter validation, derivative limitations.
- [ ] A04 Calculus: singularities, differentiability, quadrature convergence, exact references.
- [ ] A05 Surface: mesh, contours, derivatives, Hessian, quadrature, singular domains.
- [ ] A06 Linear 2D/3D: rank, inverse, conditioning, eigenvectors, vector operations.
- [ ] A07 Composition: order, interpolation, animation, exported state.
- [ ] A08 General systems: pivoting, rank, consistency, residual scaling.
- [ ] A09 LU/QR: reconstruction, orthogonality, rank deficiency, least squares.
- [ ] A10 SVD: rectangular and rank-deficient cases, convergence, Moore–Penrose identities.
- [ ] A11 PCA: centring, variance, degeneracy, reconstruction, saved settings.
- [ ] A12 Spectral: symmetric and nonsymmetric scope, repeated roots, eigenpair residuals, conditioning.
- [ ] A13 Matrix functions: powers, exponentials, overflow, independent references.
- [ ] A14 Shared preservation: checksum, corruption, legacy, complete state, unique names, cancellation.
- [ ] A15 Notebook: draft recovery, attachment integrity, merge, quota failures.
- [ ] A16 UI parity: graphs, labels, controls, animation, exports, stale-result prevention.
- [ ] A17 PWA: precache, offline, update, interrupted operations, mobile and desktop.
- [ ] A18 Final independent regression, evidence review and release decision.

- [ ] A19 Counting and permutations, exact counts and ordered outcome browsing.
- [ ] A20 Binomial distribution, event boundaries and probability display.
- [ ] A21 Conditional probability, population table and empty groups.

- [ ] A22 Simple undirected networks, graph structure and shortest paths.
- [ ] A23 Propositional formulas, exhaustive truth tables and counterexamples.
- [ ] A24 Finite sets, membership, operations and Venn regions.
- [ ] A25 Two-state Markov chains and nearest-neighbour walks.
- [ ] A26 Polynomial bisection, exact signs, interval bounds and stopping rules.
- [ ] A27 Euclidean geometry, vertex dragging and degeneracy.
- [ ] A28 Scalar ordinary differential equations and step error.
- [ ] A29 Oscillator phase portrait, damping and energy.
- [ ] A30 Fourier sums, phase and discontinuities.
- [ ] A31 Logistic orbits and bifurcation sampling.
- [ ] A32 Distribution tails, densities and masses.
- [ ] A33 Exact binomial testing and confidence intervals.
- [ ] A34 Number theory, primes, divisors and Euclidean division.
- [ ] A35 Three-point spaces, generated topologies and subset operations.
- [ ] A36 Global optimisation of a quadratic on a closed interval.
- [ ] A37 Planar linear fields, flux and circulation.
- [ ] A38 Complex mappings, domains and derivatives.
- [ ] A39 Composite quadrature and signed integration error checks.
- [ ] A40 Ellipse frames, curvature and osculating circles.
- [ ] A41 Square symmetries and order of composition.
- [ ] A42 Finite residue rings, units and field classification.
- [ ] A43 Explicit heat flow on the unit interval.
- [ ] A44 Two-variable quadratic gradient descent.
- [ ] A45 Discrete Fourier transforms of sampled cosines.
- [ ] A46 Seeded Monte Carlo estimation of π.
- [ ] A47 Orthogonal polynomial projection in L².

## Per-item protocol
Inspect source; reproduce failures; preserve failing fixtures; correct; run independent reference and adversarial tests; verify UI and exports; record revision, commands, actual results, limitations and remaining gates. Statuses: open, defect found, corrected pending verification, accepted within documented scope. Any material unresolved correctness defect blocks acceptance. Unsupported operations must fail explicitly. Do not expand scope to avoid closing existing defects.

## Initial evidence
Previous 64 deterministic SVD dimension checks and nine parser checks passed; these do not constitute acceptance. All items remain open pending complete evidence. No promise of absolute numerical accuracy.

## Adversarial pass of 28 December 2026

The source baseline was `97d6e1de40ae77cc75d145aa4966e67dceef1568`. The tested files are the ones committed with this entry. All gates remain open. Tests below cover specific behaviours. Counts overlap and must not be added as a measure of correctness.

| Scope | Reproduced behaviour and changes | Outstanding evidence |
|---|---|---|
| A00 | Preview warnings on home and the six tools. The six discipline routes link to the tools. Source and local dependency checks cover the worker manifest. | Live route, publication and browser checks |
| A01 | The numerical parser returned 0 for `(1e16+x)-1e16` at x=1 and 18014398509481984 for `1/(.1+.2-.3)`. Sign-sensitive power limits rejected `(-256)^1700`. Shared reduced rational operations, bounded squaring, final ties-to-even conversion, rational multiples of pi and explicit cancellation errors address these cases. | Mixed-function error propagation, more fuzzing and mobile performance |
| A02 | 88 of 488 repeated-root cases were misclassified on the coefficient grid. For example, 0.1, 0.6, 0.9 gave a negative discriminant. Integer tenths now determine the sign, vertex and multiplicity. Stable numerical roots drive labels and markers. Off-grid input is rejected. | Browser slider, animation, SVG and CSV parity across all views |
| A03 | Universal explorer separates the function range from derivative overlays, checks grid resolution, interrupts lines at suspected domain breaks and clears stale samples after edits. | Extreme bounds, multiple singularities, native input and animation tests |
| A04 | Central differences falsely gave zero at the corner of abs(x). Two-sided step comparison, a domain screen, compensated summation and a fourth coprime grid guard the reported estimate. The three original grids all alias cos(4000*pi*x) on [0,1] at n=500. | More oscillatory and narrow functions, roundoff estimates and independent quadrature |
| A05 | Surface midpoint grids missed the singular origin of 1/(x^2+y^2). Unresolved cells now interrupt geometry and block complete quadrature. Probe state is saved. Unstable curvature classifications are suppressed. | Full independent reference comparisons of mesh, contours, vector field, area and Hessian, including nonsmooth cases |
| A06–A08 | The zero matrix with a tiny nonzero target was classed as consistent. Solves now use exact elimination on stored decimals. Inverse and determinant use that reduction, and CSV uses the same determinant. Composition order and 3D transformations checked on small matrices. | Animation parity, ill-conditioned and extreme decimal inputs, solve quality after display rounding |
| A09–A11 | A one-row matrix with two 1e-200 entries yielded rank two. SVD now scales its input and checks reconstruction and orthogonality. Three identical 0.1 observations gave a false PCA component. Offset centring now yields no component and undefined explained fraction. | Clustered singular values, rank tolerance sweeps, extreme least-squares scaling and load settings |
| A12–A13 | Triangular eigenvalues use the diagonal. Unresolved eigenvectors no longer produce zero-vector placeholders. Powers use rational products, including an exact zero square of [[.3,.1],[-.9,-.3]]. Exponential calculations reject complete row underflow. | Clustered and defective spectra, nonnormal exponential error bounds, partial underflow |
| A14–A15 | Checksum rejection, legacy recognition, duplicate IDs, attachment structure, draft recovery and backups checked in part. A checksum only detects changes against the stored digest. It cannot establish authorship or mathematical correctness. | Interrupted writes, quota exhaustion, merges, historical attachment formats and full restoration |
| A16–A18 | Actual module scripts executed with DOM doubles. Offline path inventory covers 29 core files plus two optional documents, excluding the directory alias. | Real browsers, installed updates, interrupted cache fills, offline restart, independent review and release decision |

### Semantics and limits

The exact reference accepts 512 characters, 256 tokens, decimal exponent and integer-power magnitude up to 2000 and 16384 bits per reduced component. The interactive parser additionally requires representable finite intermediates. Numeric bindings use the shortest round-trip decimal spelling of a JavaScript number. Rational subexpressions are reduced before the final conversion. A rational result such as 1/3 still has a rounded plot coordinate. Functions, sampled derivatives, integrals, condition estimates and numerical decompositions remain approximate. Unsupported operations and detected failures should give no estimate. A conservative screen can reject a valid input. The approximate cancellation guard at a relative result size of 1e-9 and the range screens are heuristics. Finite sampling cannot certify continuity, convergence or differentiability.

### Reproduction from this revision

Run from the repository root. The recorded environment used Node 24.24.0, Python 3.12.16, NumPy 2.3.5, SciPy 1.17.0 and SymPy 1.14.0.

- `node --test tests/*.test.mjs` passed all eight files. Includes all 101³ coefficient triples, independent integer discriminant checks, root residuals, Vieta relations, parser limits, storage checks, offline paths and six page scripts exercised with simulated controls. This cannot check native control behaviour or actual painting.
- `python3 tests/rational_reference.py` passed 8,000 generated cases with seed 282612 against Python Fraction and its binary64 conversion.
- `python3 tests/linear_reference.py` passed 320 matrices with seed 120628 across shapes 1×1 to 8×8, with exact rank and consistency comparisons, and numerical comparisons using absolute and relative tolerances of 1e-8. Assertions include the four Moore–Penrose identities. Square-only and small-order tests run on the applicable subset.
- `python3 tests/browser.py` requires Playwright and a working Chromium executable. The local launcher lacked its browser binary. No pass is recorded. Desktop, mobile viewport and offline tests in this script remain pending. A mobile viewport cannot substitute for a physical iPhone.

### Route inventory

The home page and six discipline pages link to `explorer.html` (polynomial), `universal.html`, `calculus.html`, `surface.html`, `linear.html` (including composition, systems and decompositions) and `laboratory.html` (notebook). The parser, rational arithmetic, linear algebra, polynomial and storage dependencies are listed in `sw.js`. The offline path check also follows local module imports and page links. Re-run it whenever a new dependency is introduced.

### Public deployment and scale regression

[Revision 04de02c8](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/commit/04de02c814b5e4cd288793c16e707bb7b5aefc68) matched all 27 staged file hashes. [Pages run 185](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/actions/runs/52195109937) succeeded. Before propagation, public Chrome displayed no real roots for 0.1x² + 0.6x + 0.9 and about 1.80144e16 for 1/(0.1+0.2−0.3). After reload it displayed one repeated root at −3 and rejected the division. Additional public checks confirmed the following.

- The universal explorer displayed 3/10 for 0.1 + 0.2 and withheld (1e16 + pi) − 1e16.
- Calculus withheld the derivative of abs(x−1) at 1 and the integral across a pole at 0.1234567.
- The surface tool withheld quadrature for 1/(x²+y²) and reported signed integral 72 and area 36 for z = 2 on [−3,3]².
- A zero row with target 1e−12 was inconsistent. A constant 3 × 3 matrix of 0.1 had SVD rank 1 and zero PCA variance.

The subsequent scale audit exposed an absolute tolerance error. At zero the original slope guard rejected abs(x) but accepted 1e−8 abs(x). The updated guard compares differences with local variation and a rounding allowance. The quadrature comparison now scales with the trapezoidal estimate of the integral of |f|. An alias rejection fixture also checks 1e−12 cos(4000 pi x) over [0,1].

All nine Node files passed, including 344 scaled derivative and integral comparisons from 1e−200 to 1e200. These are finite fixtures. The browser checks above cover selected interactions only. The separate automated browser suite, offline restarts, interrupted upgrades and physical mobile checks remain outstanding. No acceptance gate is closed by this entry.

### Follow-up verification

[Revision 47d22313](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/commit/47d22313a92d5ed6cdc0a2ad48469798fdcf0450) deployed successfully. Public Chrome withheld the derivative of 1e−8 abs(x−1) at 1, returned 2e−8 for the derivative of 1e−8 x² at 1 and withheld the aliased integral of 1e−12 cos(4000 pi x) on [0,3] with 500 starting subdivisions. The two independent Python suites passed again.

The ten-file Node run includes a simulated service worker. When core installation failed, the worker did not request activation or delete the previous cache. When optional documents failed, the core remained available. Offline queries for the tested pages and sampling dependency used cached responses. An uncached path returned 503. This simulation does not establish browser cache persistence or update safety on a device.

### Slider and plot audit, 28 December 2026

Baseline `fa8f170be5d7d8129618cd3b0a279c1f860864f9`. In public Chrome the matrix entry 0.123 showed 0.12 on the slider while the determinant used 0.123. The elimination control showed 0 beside Step 1. The revised controls preserve fine typed values, count elimination from one and invalidate stale steps after edits.

Other reproducible cases and changes

- For 1/(x − p) at p = 0.1, sample 330 of 600 intervals over [−1,1] could produce a spurious value above 10¹⁶. On a surface of half-width 3, a slice at fraction 0.1 and a mesh point at x = 0.3 could evaluate different finite values at the same pole. Constructing coordinates from decimal inputs before conversion restores the gap. A blank CSV field or a JSON null represents an unavailable sample.
- At x = −3, the polynomial with coefficients (0.1, 0.6, 0.9) now gives zero for both value and slope in the samples shared by plot and export.
- Calculus checks cover signed integration with reversed limits, shading, the inspection point and the plotted curve. Surface checks include a tilted plane, both slice directions, contour connectivity and map alignment. Both 3D tools now use a right-handed camera. Positive elevation looks from above, so earlier saved views can look different.
- Manual control takes precedence over animation. Restore tests check parameter names and values with 12 parameters as well as saved view and analysis settings.

Run `OMRL_FULL=1 node --test tests/*.test.mjs` from the repository root. All 12 test files passed. The full position sweep drives the actual page handlers with simulated DOM and canvas objects. It checks 15,335 positions across 20 controls, with separate passes for the two multiplication orders and slice axes.

| Tool | Positions | Checks include |
| --- | ---: | --- |
| Polynomial | 303 | All 401 samples of the curve and derivative at each position |
| Linear algebra | 8,748 | Entries, vector, determinant, trace, composition, 3D axes and 10 steps of the example system |
| Calculus | 3,003 | Point and integration bounds for f(x) = x |
| Universal | 2,001 | Parameter, range and endpoints for p x |
| Surface | 1,280 | Parameter, slice, rotation and zoom for p x + y |

The separate polynomial test covers all 1,030,301 supported coefficient triples for solution classification and checks root residuals where applicable. The independent Python checks can be repeated with `python tests/rational_reference.py` and `python tests/linear_reference.py`.

Each position sweep varies one control at a time on specific fixtures. This leaves combinations, arbitrary functions and singularities between samples outside the guarantee. Numerical convergence checks remain estimates. Physical iPhone Safari, the separate browser automation suite, offline restart and interrupted upgrades on a real device still need verification. No acceptance gate is closed by this entry.

#### Browser follow-up

[Revision 17a938f4](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/commit/17a938f42e5d4f9d3723c1902d0bd6e95fd7a3aa) passed [Pages deployment](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/actions/runs/52198224980). All 15 changed files matched the tested copies. Public Chrome checks moved all 20 types of control. Examples included elimination steps 1 and 10, the signed integral of x² from 5 to −5 (approximately −83.333375), p x on [0,10] at p = 0.01 (range 0 to 0.1) and p x + y on [−3,3]² at p = 1.05 (range −6.15 to 6.15). A slice at fraction 0.01 showed y = 0.03. The two supplied earlier experiments also passed a local load and save comparison.

Entering 0.123 now matched the matrix slider and determinant. A subsequent right-arrow press exposed a browser-specific jump to 0.32. This follow-up handles the first arrow after a fine entry by moving to the next hundredth in that direction, adds regression cases in both test environments and gives the three calculus sliders explicit accessible names. The separate browser automation script requires an installed Chromium executable.

### Counting and probability previews, 28 December 2026

Base revision `cbe3ca08637fa62e4b8f1ce58603d9f82b8da8f0`. These three previews extend the audit queue at the owner's request. They leave A00–A18 open.

| Tool | Supported problem | Evidence |
| --- | --- | --- |
| A19 Counting | Up to 60 distinct labelled objects without replacement. Browse one-based numeric lexicographic positions. The empty selection counts once. | Python compared all 1,891 pairs of n and k with math.comb and math.perm. All 16,327 positions through n = 7 matched itertools. Inverse ranking checked 520 additional cases including 52 and 60 objects. |
| A20 Binomial | 0–60 independent trials with fixed probability in whole per cent. Exact, lower and upper events include the selected boundary. | Independent integer convolution verified every mass and cumulative value at 190,991 grid points and both moments for all 6,161 distributions. One event per distribution was checked against convolution. Node checks all three events through n = 18 at six probabilities. |
| A21 Conditional | Uniform draw from a finite two-by-two table. Each cell ranges from 0 to 1,000. Empty conditioning groups give undefined results and an empty population blocks calculation. | Python checked all four conditional questions and independence for all nonempty tables with cells 0–8. This covers 26,240 conditional answers including undefined cases. |

Exact results use integer counts and reduced fractions. Decimals and bar lengths are approximate. Read the fractions for probabilities too small to see. The binomial readout uses the complement if decimal rounding would otherwise turn a probability below one into one. The model cannot establish independence of real trials or infer population independence from a sample.

Reproduce with `python tests/finite_reference.py` and `node --test tests/finite.test.mjs`. The latter drives the actual modules with simulated page controls, checks 4,349 individual slider positions, chart data, CSV, invalid entries, checksummed round trips and damaged files. The worker simulation includes the three routes. Use `OMRL_FULL=1 node --test tests/*.test.mjs` to include the earlier full slider sweep.

Full mobile and offline testing remains open. The separate Chromium script includes narrow and wide viewports, home-page restoration and file downloads. It needs a real Chromium installation. A matching checksum establishes internal consistency only. A spreadsheet may round long numbers on import, so import CSV columns as text. Use the JSON experiment for replay.

#### Publication and live checks

[Revision f2f8ee1](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/commit/f2f8ee1ebdb6e74199f799e884c66c7ba426574c) matched the 17 staged files and [deployed successfully](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/actions/runs/52200133901). All 13 Node files passed, including the prior 15,335 positions. The independent 8,000 rational comparisons and 320 matrix cases also passed. Additional simulated checks covered a home-page upload and an experiment attached to a notebook backup.

Public Chrome checks exercised all nine new sliders. Three from eight gave 56 teams and 336 podiums. The final podium was 8, 7, 6. A fractional object count blocked both exports. Selecting the third-success bar and switching to the inclusive upper tail highlighted outcomes 3–10 with exact probability 121/128 for ten fair trials. The initial table gave P(A | B) = 3/5 and P(B | A) = 3/4. An empty B group gave an undefined answer, then one non-A observation in B gave zero. The follow-up clarifies singular labels and labels every outcome on short axes. These are selected browser checks.

### Networks, logic, sets, stochastic processes and roots

The following previews build on `35730a9f3c5810712044ec2687c3318361a19377`. Reproduce the independent reference run with `python tests/batch_reference.py` at the repository root, using Python 3.10 or newer and Node. The generated cases use seed 281226.

| Tool | Supported inputs and interpretation | Independent checks |
| --- | --- | --- |
| A22 Networks | 1–10 vertices, simple undirected edges, unit length. A shortest path can have ties. Isolated vertices count as components. | All 1,099 labelled graphs through five vertices. Checked 26,705 endpoint pairs with all-pairs shortest distances, explicit two-colour enumeration, component counts, tree and cycle conditions. |
| A23 Logic | Two classical propositional formulas with up to six distinct letters in total. Case-insensitive, 160 characters each. Inspect the fully parenthesised parse. | Compared 29,811 assignments over 1,000 generated formula pairs against independent Python Boolean functions. Separate fixtures exercise implication associativity, precedence, constants and invalid tokens. |
| A24 Sets | Two subsets of a universe with up to 24 distinct case-sensitive labels. The four regions show counts. Circle area is schematic. | All 10 operations on all 1,024 ordered pairs of subsets of a five-element universe matched Python sets. |
| A25 Processes | Constant transition probabilities in integer percentages, 0–60 steps. Two states, or a walk from zero with independent increments of +1 or −1. The display gives distributions. | All 10,201 pairs of transition percentages matched the two-state closed form at one varied initial percentage and time per pair. Independent probability propagation checked 190,991 walk masses and the mean, variance and origin probability for all 6,161 walk settings. |
| A26 Bisection | Polynomial coefficients in descending powers through degree eight. Bounded decimal inputs. Integer arithmetic determines signs. A sign change guarantees existence only. Equal signs are inconclusive unless a tested point is an exact zero. | Direct rational powers matched 6,260 interval rows and 64,883 plotted values on 403 inputs. Tests include an even root, an endpoint, a 60-step irrational-root bracket and invalid input. |

Run `node --test tests/batch.test.mjs` for the page tests. These run actual handlers on a simulated document, including 587 positions across the chain, walk and bisection sweeps. They check interactions, invalid input, CSV and JSON replay, damaged files and incorrect module imports. Use `OMRL_FULL=1 node --test tests/*.test.mjs` for the wider regression sweep. The graph's next-click selector, inspected truth assignment and highlighted probability column are temporary inspection controls. Save Work preserves the mathematical inputs and recomputes the results.

The offline simulation covers the new routes. The local Chromium launcher exited before the separate browser suite could run. Physical mobile use, native downloads, installed updates and offline restart remain open. No acceptance gate is closed by this entry.

#### Published verification for A22–A26

The 23 changed files in [revision 6b0b7ef7](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/commit/6b0b7ef7a655f8d0bc98ac471d2ed9dc5a68c6ec) matched the local test inputs. [Pages deployment 52236952454](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/actions/runs/52236952454) succeeded. The full 14-file Node run passed with no failures or skips. Python reference runs passed for this batch, the earlier counting and probability previews, 320 matrix cases and 8,000 rational comparisons. The offline manifest check covered 50 paths. Browser checks below used the published pages in desktop Chrome.

- **Networks** · The disconnected example showed three components and no route from 1 to 6. Enabling edge 1–6 yielded distance one. Selecting vertices 3 and 2 changed both input fields and the displayed path.
- **Logic** · Implication and its converse disagreed at P false, Q true. Toggling P made both true. An incomplete implication blocked both exports.
- **Sets** · Selecting the intersection showed {3, 4}. Adding 1 to B changed it to {1, 3, 4}. The union cardinality remained six. The intersection's SVG fill and the four region controls were checked in the document. Capturing the diagram as an image timed out, so no pixel-level check is claimed.
- **Processes** · The alternating chain switched from P(A) = 1 at step eight to zero at step nine and warned that the initial distribution does not converge. Ten fair steps gave return probability 63/256. Eleven certain right moves gave position 11 with probability one and variance zero.
- **Roots** · The 60-step square-root example retained opposite signs. The repeated-root preset correctly reported no sign change and made no claim that the interval was root-free. The endpoint preset found an exact zero at 1.

No horizontal overflow was observed at the tested desktop width. These selected live checks supplement the simulated controls and independent mathematical comparisons. They leave the physical mobile, native file and offline checks above open.

### A27–A33 · Interactive previews, 28 December 2026

Starting revision [562517b7](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/commit/562517b7a85af3da5bf6d2dd23de7ab877add993). The following results are specific to these inputs and checks. Each item remains open for wider review.

| Tool | Supported experiment | Evidence from this pass |
|---|---|---|
| A27 Geometry | Drag points on the integer grid from 0 to 10. Integer determinants and squared lengths control classification. | All 1,771,561 ordered triples matched the shoelace determinant and area. Angle sums passed on nondegenerate cases. All 85,633 degenerate triples withheld angles, centroid and height. A further 1,500 samples used Heron's formula, independent lengths, angles and construction checks where defined. |
| A28 ODEs | Growth, decay, logistic growth and relaxation with Euler and classical RK4. The reference uses the closed form in floating point. | 288 cases checked against SciPy DOP853 and separate step calculations. At a decay rate of one with unit steps, Euler reaches zero immediately. The page warns that the continuous solution stays positive. |
| A29 Phase space | Unit mass oscillator with positive stiffness and nonnegative damping. Arrows show direction. | 5,166 sampled states checked against matrix exponentials. Separate exponential coefficients avoid cancellation for a fast mode. Two pure fast modes were also checked at time 10 with relative error below 1e-13. |
| A30 Fourier series | Square, sawtooth and triangle waves, up to 20 sine terms. Jumps use the midpoint convention. | 162 settings checked using numerical quadrature, separate target waveforms and sampled RMS error. The RMS uses 1,440 samples per window. |
| A31 Logistic map | Two nearby initial conditions and a separate fixed-seed bifurcation diagram. | The first eight values of 2,406 orbits matched rational references within 1e-11. All 19,248 plotted branch values were replayed with binary64 arithmetic. Long orbit agreement in real arithmetic and proof of chaos are outside this check. |
| A32 Distributions | Normal, uniform, exponential and Poisson families. The continuous plots have finite windows. | All 20,272 supported settings matched SciPy for both tails, density or mass, mean and variance within 5e-13 relative tolerance and zero absolute tolerance. |
| A33 Binomial testing | Equal-tailed two-sided test for 1–60 independent trials with common probability. Double the smaller inclusive tail and cap at one. Reject only below the significance threshold. | 1,893 cases including threshold equality and impossible observations matched independent integer sums and exact decisions. Clopper–Pearson bounds were checked against beta quantiles with outward rounding to eight decimal places. |

Run `python tests/models_reference.py` with NumPy, SciPy and Node available. Run `OMRL_FULL=1 node --test tests/*.test.mjs` for the full Node checks. The new simulated page tests cover 2,714 slider positions, selected chart gestures, invalid entries, damaged or mismatched uploads, and CSV equality after saving and reopening. These sweeps vary one control at a time. They do not establish full joint coverage. The offline manifest includes 64 paths.

The separate browser script now includes all seven pages. The local Chromium launcher lacks its browser executable. Physical iPhone use, native file round trips, installation, updates and offline restart remain open.

#### Published verification for A27–A33

All 26 changed files in [revision ca3c48a5](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/commit/ca3c48a5e5ce19d837db883e6f57f4393bf105f1) matched the tested copies. The full Node run passed all 15 test files without skips. [Pages deployment 52241017399](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/actions/runs/52241017399) succeeded. Selected checks on the deployed pages used desktop Chrome.

- **Geometry** · Collinear vertices showed area zero and withheld angles. Raising C by one unit changed the area to three. Reset restored area 24 and perimeter 24. The SVG coordinates agreed with the default vertices and centroid. Screenshot capture timed out. Dragging was tested in the simulated document only.
- **ODEs** · Coarse decay warned when Euler reached zero. Increasing the step count from 6 to 120 reduced the displayed absolute Euler discrepancy from 0.01983002 to 0.002850606 and the RK4 discrepancy from 0.002417297 to 6.460699e-9.
- **Phase space** · Critical damping gave position approximately 0.3982965 at time three. The rest preset showed zero energy and zero motion.
- **Fourier** · Twenty square-wave terms reached harmonic 39. Zero amplitude gave zero sampled RMS difference. Six triangle-wave terms reached harmonic 11.
- **Logistic map** · The exceptional start reached zero by step 12 while the neighbour remained positive. Selecting the bifurcation diagram changed the rate to 1.87. A keyboard step moved it to 1.88 in both controls and the readout.
- **Distributions** · The standard normal upper tail at nine displayed approximately 1.128588e-19. Clicking the chart moved both controls to 2.1. Entering 0.0001 hid the result and disabled exports. The Poisson preset restored the result and exports.
- **Binomial test** · Equality at 10% gave no rejection. Ten successes in ten fair trials gave a p-value of 1/512 and rejection at 5%. Selecting the bar at five successes updated both controls and gave a p-value of one.

No page exceeded the tested desktop viewport width. These checks leave physical mobile, pixel-level, native file and offline verification open.

### A34–A40 · Interactive previews, 28 December 2026

Starting revision [fa1954d9](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/commit/fa1954d9fd4df82ae7d4708356363da397553dd6). These are bounded teaching experiments. Each acceptance item stays open.

| Tool | Scope | Reference checks |
|---|---|---|
| A34 Number theory | Integers 1–120 and divisors 1–12. Positive factor pairs, primes and Euclidean division. | All 1,440 settings compared to a sieve, rational divisibility and Python divmod. One is neither prime nor composite. |
| A35 Point-set topology | Start with the empty set, the whole three-point set and any selection of the other six subsets. The generated topology may be larger. | All 512 settings compared against intersections of containing topologies from the full list of 29 labelled spaces. Checked connectedness, missing-set witnesses, interiors, closures and boundaries. |
| A36 Optimisation | Linear, quadratic and constant objectives on [−4, 4]. Integer coefficients and rational candidate comparisons. The probe is separate. | For all 3,366 coefficient and objective combinations, exact substitution on a grid containing every candidate checked both the optimum and ties. The comparison includes flat objectives. |
| A37 Vector calculus | Linear planar fields through the origin. Circle centred at zero. Common arrow scale within each diagram. | All 7,203 matrix and radius combinations at one probe checked against matrix multiplication and numerical boundary integrals. The 32 evenly spaced angles integrate these trigonometric polynomials of degree at most two up to rounding. |
| A38 Complex analysis | Square, reciprocal, conjugation and a quarter turn. Domain excludes zero for the reciprocal. Conjugation has no complex derivative. | All 14,883 defined settings checked for image, derivative where defined, modulus and argument where defined. A separate comparison checked 22,743 circle sample pairs. The excluded setting hides results and disables exports. |
| A39 Numerical integration | Three composite rules, four integrands, integer bounds in [−3, 3] and 1–20 pairs. Exact rational sums and absolute errors. Graphs use sampled coordinates. | 11,760 results compared to Python rational sums and independent quadrature with rational recovery. Checked 588 plot grids including reversed and equal limits. |
| A40 Differential geometry | Counterclockwise ellipses with integer radii 1–4. One-degree steps including both endpoints. | All 5,776 samples compared to independently projected normal acceleration, speed, moving frame, curvature, radius and centre. |

**Correction during testing.** A first test incorrectly expected nonzero Simpson error for the absolute value function on [−1, 2] with two subintervals. Its quadratic misses the corner but the errors cancel and both integrals equal 5/2. The retained regression compares this with [−1, 1], where the sum is 2/3 and the integral is 1. Doubling the number of subintervals then makes zero a pair boundary, restoring exact agreement. The two presets show the distinction.

Run `python tests/fields_reference.py` with NumPy, SciPy and Node. Floating comparisons use relative tolerance 2e-12 and absolute tolerance 1e-12. Run `OMRL_FULL=1 node --test tests/*.test.mjs` for regression including 1,068 single-control positions in the new simulated pages. The checks include selected plot clicks, linked buttons, invalid controls, corrupted files, mismatched imports and CSV equality after restore. Simulated controls and offline routing do not exercise a physical touch screen, native file dialogs or an installed offline upgrade. The separate browser script covers the new routes but the local Chromium executable remains unavailable.

#### Published verification for A34–A40

All 24 files in [revision a32f403b](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/commit/a32f403be89cdf488911362d95849967edf88c1c) matched the tested copies. [Pages deployment 52243121706](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/actions/runs/52243121706) succeeded. All 16 Node test files passed with no skips. The manifest check covered 75 paths. All 27 registered workspaces have links from the discipline pages. The following observations used the public pages in desktop Chrome.

- **Number theory** · Selecting 97 showed divisors 1 and 97, with remainder 2 on division by 5. One was classified separately. Moving the slider to 120 showed 16 positive divisors.
- **Topology** · The missing-intersection example identified {A} as missing. Selecting {A} made the starting family a topology. The separate-A example gave four open sets and a disconnected space.
- **Optimisation** · Both endpoints attained −15 in the tied case. The constant case selected the full interval. Changing the inspection point left the exact interior maximum 37/12 at 5/6 intact.
- **Vector calculus** · Selecting the source field gave divergence two and zero curl. Changing radius from two to three changed flux from 8π to 18π. A plot click updated both coordinates and the vector readout.
- **Complex analysis** · At 1 + i the reciprocal displayed (0.5, −0.5). At zero it hid the result and disabled both exports. Selecting conjugation restored the output, reported no complex derivative and reflected a point selected on the plot.
- **Numerical integration** · Both corner examples reproduced the exact sums and errors described above. The cancellation example plotted one quadratic panel and three samples. Reversing the quartic integral gave −32/5 and Simpson absolute error 1/60.
- **Differential geometry** · The two ellipse presets gave curvature 4 and 1/16 with radii 1/4 and 16. Clicking the profile changed the angle and local geometry together.

No horizontal page overflow appeared at the tested desktop width. These selected interactions leave physical mobile, pixel-level rendering, native file transfer, installation and offline restart checks open.

### A41–A47 · Interactive previews, 28 December 2026

Starting revision [5ec7f497](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/commit/5ec7f4973303b5b60ea900b79ef0153de8be438b). Checks apply to the finite families and parameter ranges below. All acceptance items remain open.

| Tool | Supported scope | Evidence from this pass |
|---|---|---|
| A41 Abstract algebra | Eight symmetries of a labelled square. Apply the row first, then the column. | All 64 ordered pairs matched independent rotation and reflection matrices for both orders, vertex locations, inverse and order. |
| A42 Groups, rings and fields | Addition and multiplication modulo 2 through 12 using representatives from 0 to 11. | 3,168 settings. Direct integer arithmetic checked reductions and products or sums. Multiplication permutations checked units, and field classification agreed with primality. |
| A43 Heat equation | Sine modes 1–7 with zero boundary conditions. Explicit steps with r from 0.1 through 0.5, four meshes and 0–100 updates. | All 14,140 settings compared to the discrete sine eigenvalue raised to the step count and the continuous heat solution. Error is measured at nodes only. A negative amplification factor can reverse the numerical mode even in the stable range. |
| A44 Gradient descent | Positive definite two-variable quadratics with integer eigenvalues 1–3, integer starts in [−3,3]² and step sizes 0.1–1. | 57,330 states from 4,410 paths matched independent rational gradient updates through iteration 12. The limiting classification uses the absolute factors on initially active directions. |
| A45 Fourier transform | Two cosines sampled 32 times. Frequencies 0–32, second amplitude from −2 through 2. Normalised forward transform. | NumPy FFT, reconstruction and mean-square comparisons passed for all 5,445 signals. Independently counted signed bins check coincident frequencies, cancellation, zero and Nyquist. The page withholds discrepancies of 1e−12 or larger in its numerical checks. |
| A46 Monte Carlo | Deterministic quarter-disk sampling with 100 selectable seeds, up to 4,000 points per seed. | Independent indexed reproduction and integer square-root comparisons checked 400,000 coordinate pairs, cumulative counts and running estimates. This checks reproducibility and counting. Statistical independence and a guaranteed precision are outside scope. |
| A47 Functional analysis | Projection of a bounded family of polynomials of degree at most six onto Legendre subspaces of degrees 0–6. | 1,225 settings compared with ten-point Gauss–Legendre quadrature and NumPy basis evaluation. Exact rational calculations check every retained orthogonality condition and the energy decomposition. |

Run `python tests/spaces_reference.py` with NumPy, SciPy and Node. Floating comparisons use absolute tolerance 1e−12 and relative tolerance 2e−12. Run `OMRL_FULL=1 node --test tests/*.test.mjs` to include 813 new single-control positions and 1,362 operation-table selections. The page doubles cover invalid input, damaged or incompatible files, and CSV equality after saving and restoring settings. Offline simulation includes the new tools and the manifest check covers 86 paths.

The separate local browser run exited before testing because its Chromium launcher could not find the browser binary. Physical touch, native file transfers, installation and offline restart remain open.

#### Published verification for A41–A47

All 24 files in [revision 9ecfd9ff](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/commit/9ecfd9ffaf1b71b0b5ecb52b3043e8415f0ce257) matched the tested copies. [Pages deployment 52245999789](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/actions/runs/52245999789) succeeded. All 17 Node test files passed with no skips. Each of the 34 registered workspaces has a discipline link. Selected public interactions were checked in desktop Chrome.

- **Square symmetries** · Swapping R then H changed the composition from R³H to RH. Selecting the R then R³ cell set both controls and returned the identity.
- **Residue rings** · The table for modulus seven gave 2 × 4 ≡ 1. The modulus twelve example showed 4 × 3 ≡ 0 and no multiplicative inverse for 4.
- **Heat flow** · At t = 0.0078125 the coarse mode-seven example warned about sign reversal and showed maximum nodal error approximately 0.9467432. The refined example showed approximately 0.006609418. Setting r to 0.6 hid results and disabled both exports. Reselecting the coarse example restored both exports and the nine nodes on each plot.
- **Gradient descent** · The oscillation and divergence examples produced distinct classifications. The special start converged with a warning that its step size does not ensure convergence for every start.
- **Discrete transform** · Aliasing gave nonzero bins 3 and 29 with mean square 2. The cancellation example produced no nonzero bins. A plot click selected bin 15 and updated the slider and coefficient.
- **Monte Carlo** · Seed 17 gave 87 hits among 100 points, then 3,111 among 4,000. Returning the slider to 100 reproduced the first count.
- **Functional analysis** · The best constant for x² was 1/3 with squared error 8/45. Lowering the degree of the x⁵ fit from five to four changed its squared error from zero to 128/43659.

No horizontal page overflow appeared at the tested desktop width. The live checks did not establish pixel-level rendering, physical phone usability, native file round trips or installed offline behaviour.
