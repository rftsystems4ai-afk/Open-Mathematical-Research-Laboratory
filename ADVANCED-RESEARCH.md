# Advanced mathematical research workspaces

**Development preview (28 December 2026).** Generic mathematical software, local computation, free access, no embedded research datasets. Synthetic examples are intentionally ordinary mathematical systems and are not evidence about any particular physical theory.

## Coupled Systems Laboratory

For each node (i), assign a vector of real fields (u_i); each directed edge (e=(a,b)) has scalar weight (w_e) and optional real dynamic state (g_e). The input determines the entire vector field:
 
- Local node rates (f(t,u_i,p)), edge rates (h(t,u_a,u_b,g_e,w_e,p)), and a flux (F(t,u_a,u_b,g_e,w_e,p)) for each node field.
- Update (u'_i=f_i + \sum_{e:b=i}F_e-\sum_{e:a=i}F_e); update (g'_e=h_e).
- With **zero local rates**, the exact mathematical flux form conserves the sum of each node field, irrespective of edge orientation. This is a mathematical identity, not proof that every numerical integration is accurate.
- The safe real-expression parser accepts names, decimal literals, explicit arithmetic and supported functions. It does not execute arbitrary code. Parallel directed edges are allowed; self-edges are rejected.
- State order: node rows (each in field order), then edge rows (each in edge-field order). Indices start at 0. Weights may be signed in the mathematical engine; the default perturbation campaign requires strictly positive weights.

**Time stepping.** Classical fourth-order Runge–Kutta and second-order explicit Heun use a fixed step (h=T/N). Halved-step integration compares endpoint values in maximum absolute and RMS component norms. These differences are *diagnostics*, not rigorous error bounds; explicit methods may be unsuitable for stiff, discontinuous or explosive dynamics. No complex arithmetic, PDE continuum limit or physical calibration is implied. Bounded workload: 40 nodes, 80 edges, 4 node fields, 3 edge fields, 12 parameters, 2,000 steps, at most 120,000 scalar stored samples, and separate expression budgets. Refinement requires no more than 1,000 base steps. Calculations run in a cancellable module worker.

**Equilibrium and stability.** Autonomous equations only. Numerical finite-difference Jacobian checks use multiple steps and one-sided consistency diagnostics. A damped Newton search tests scaled residual and correction; failure may mean singularity, inadequate resolution, a difficult initial state, or no root, not proof of nonexistence. Estimated Gershgorin disks can supply sufficient numerical signs and low-order Routh–Hurwitz criteria supplement them; eigenvalues are displayed only for supported low-order matrices. Estimated derivative uncertainty is **not interval certification**. Numerical stable/unstable/marginal/inconclusive labels are local linear diagnostics at the candidate state, not nonlinear/global stability proofs. Limit 32 states; continuation tracks one previous guess across selected parameter values, records failed points and does not establish uniqueness or detect every branch.

**Independent perturbations.** Mulberry32 uses a deterministic unsigned 32-bit state. For each trial draw independently for each edge then each state component, with open uniforms \(U=(u_{32}+0.5)/2^{32}\). The input weight is changed to \(w[1+r_w(2U-1)]\) and each initial value to \(y+r_y(2U-1)\). Zero weight remains zero; strict positive mode refuses nonpositive inputs or underflow to zero. Parameters are held fixed. Weight radius 0–1; initial radius nonnegative. Compare absolute Euclidean terminal distance to baseline, not trajectory closeness or long-term stability. The units and scale of each component matter. Every draw, actual perturbed input, failure and withholding is retained. When refinement is enabled, excessive coarse/fine discrepancies and comparisons sensitive to their combined magnitude are withheld rather than counted as successes. No confidence-level claim follows from a finite pseudorandom sample. Browser UI offers up to 100 trials; engine 128 subject to work budgets.

## Equation Reconstruction

Given a finite table of variables and observed target values, define basis terms such as 1, x, y, x*y. Enumerate nonempty subsets of up to four supplied terms (up to eight terms, 162 candidates, 500 rows, eight independent variables). A scaled pivoted Householder QR fit solves the linear-in-coefficients least-squares problem using **training rows only**. Rank-deficient and poorly conditioned systems are explicitly withheld; undefined evaluation in holdout data withholds the affected holdout score. Coefficients, residuals, held-out predictions and failed candidates stay accessible. Supplied derivative estimates may be target values, but the application does not automatically differentiate data, prove the equation, establish causality or infer unobserved variables. If holdout outcomes guide candidate selection, they are validation data rather than a fresh independent test. Obtain new observations before claiming an out-of-sample prediction.

## Reproducible verification

All fixtures below are synthetic. Independent numerical reference comparisons are not proof or external certification, and counts with different meanings must not be combined as unique experiments.

| Engine | Independent evidence | Maximum discrepancies in tested scope |
| --- | --- | --- |
| Coupled dynamics | 200 random synthetic configurations, 11,879 scalar comparisons, 27 malformed specifications rejected | independent discrete replay 2.22e-16; RK4 reference 4.995e-9; Heun 2.714e-5; conservation residual 1.67e-15 |
| Numerical stability | 217 linear/weighted examples + 17 continuation points; 167 definite correct classifications, 50 inconclusive; no incorrect stability signs | root 4.41e-11; Jacobian relative 3.41e-11; low-order eigenvalue relative 3.95e-10; branch 1.44e-11 |
| Independent perturbations | 36 configurations, 324 independently perturbed trials and 36 baselines; 4,668 selected reference assertions + 4,096 PRNG checks | independent discrete endpoint 5.42e-14; distance 6.84e-14; component 8.26e-14 |
| Equation reconstruction | 145 plans, 4,880 candidate subsets, 4,664 fitted, 132 rank withheld, 84 condition withheld; 144,492 predictions, 9,328 RMSE scores and 11,430 scaled coefficients | prediction relative 1.47e-13; coefficient 3.25e-14; RMSE 3.35e-14 |

Run from the repository root using Node and Python with NumPy/SciPy:

```sh
node --test tests/coupled-system.test.mjs tests/system-stability.test.mjs tests/system-perturbation.test.mjs tests/equation-reconstruction.test.mjs tests/coupled-system-ui.test.mjs tests/equation-reconstruction-ui.test.mjs
python tests/coupled-system-reference.py
python tests/system-stability-reference.py
python tests/system-perturbation-reference.py
python tests/equation-reconstruction-reference.py
```

Reports: [coupled dynamics](verification/coupled-system-reference.json), [stability](verification/system-stability-reference.json), [perturbations](verification/system-perturbation-reference-results.json), [reconstruction](verification/equation-reconstruction-reference.json).

Method references: [MIT 18.330 numerical ODE methods](https://math.mit.edu/icg/resources/teaching/18.330/18.330-Mar2.pdf), [SciPy solve_ivp](https://docs.scipy.org/doc/scipy/reference/generated/scipy.integrate.solve_ivp.html), [Gershgorin theorem — Nick Higham](https://nhigham.com/2022/11/22/what-is-gershgorins-theorem/), [SciPy least squares](https://docs.scipy.org/doc/scipy/reference/generated/scipy.linalg.lstsq.html). These references explain methods or independent comparison software, not third-party code embedded in the browser.

**What is not implemented yet:** large sparse/continuum PDE solvers, automatic symbolic equation derivation, rigorous general validated integration, periodic-orbit/Floquet stability certification, arbitrary global continuation, and external physical validation. Workspaces supplement, rather than replace, established specialist scientific software. Physical mobile, keyboard and screen-reader verification remain distinct from automated DOM checks.

## Headless, private-by-workflow execution

The same browser engines can run without UI or network on an existing Node installation. Use:

```sh
node tools/run-research.mjs --example diffusion
node tools/run-research.mjs < request.json > local-result.json
```

Request JSON has either `{"type":"coupled","spec":{...},"action":"refine","options":{...}}` (actions simulate, refine, equilibrium, continuation, perturb) or `{"type":"reconstruction","spec":{...}}`. Syntax and state ordering match the engine APIs. See the synthetic fixtures in the source/tests. Results or explicit error envelopes are printed to stdout. A successful process exit means computation returned, not that every result or model passed. Keep private request and result files outside public source control; the runner neither uploads nor commits anything. Scientific workflows can run repeated independent calls with explicitly recorded seeds and options. The browser's size/complexity budgets still apply. Larger-scale and certified analysis require separate extensions.

Integrated gate: full Node run 59/59 passed (including full slider sweeps); separate headless CLI test passed; 48-page static preflight 587 local links/resources, 31 fragments, 381 controls, zero failures. See [regression log](verification/advanced-research-regression.log) and [preflight](verification/advanced-research-preflight.json). Real device and external review remain separate gates.
