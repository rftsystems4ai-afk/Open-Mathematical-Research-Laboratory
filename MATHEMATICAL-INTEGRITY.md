# Mathematical integrity and release gates

No module may be designated verified or complete until evidence for all applicable gates is recorded. Existing modules are development previews pending acceptance. A passing example or small residual is not a proof of correctness.

## Result semantics
Distinguish exact results under stated assumptions, numerical approximations, conditional results, unresolved computations and invalid inputs. Never present a numerical approximation as an exact proof. Report applicable tolerances, convergence, domain restrictions and conditioning. Failed convergence or nonfinite intermediates must not be represented as successful solutions. No claim of solving an open problem without a valid proof.

## Mandatory gates
1. Analytical reference cases and independently implemented reference comparisons.
2. Boundary, singular, degenerate, ill-conditioned and adversarial cases.
3. Explicit input and domain validation; overflow and nonconvergence handling.
4. Numerical error and conditioning assessment appropriate to each algorithm.
5. Permanent executable regression tests with reproducible seeds and recorded results.
6. Agreement of graphs, displayed values, animations and exports with the computation.
7. Validated complete experiment restoration, corruption rejection and legacy compatibility.
8. Mobile, desktop, offline and interrupted-operation checks.
9. Documented supported scope, limitations and known unresolved defects.
10. Release evidence tied to the exact source revision; unresolved material correctness defects block acceptance.

## Corrections
Preserve failing cases and correction history. Re-run affected regression suites after changes. Do not silently replace a failed result with a plausible answer. Prefer an explicit unresolved result over unsupported certainty.

This policy is a development requirement, not evidence that existing modules satisfy it.
