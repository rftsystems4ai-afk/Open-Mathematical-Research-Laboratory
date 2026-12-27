# Laboratory acceptance programme

Status: OPEN. Expansion paused until existing modules satisfy applicable gates in MATHEMATICAL-INTEGRITY.md. No module is certified by this checklist alone.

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

## Per-item protocol
Inspect source; reproduce failures; preserve failing fixtures; correct; run independent reference and adversarial tests; verify UI and exports; record revision, commands, actual results, limitations and remaining gates. Statuses: open, defect found, corrected pending verification, accepted within documented scope. Any material unresolved correctness defect blocks acceptance. Unsupported operations must fail explicitly. Do not expand scope to avoid closing existing defects.

## Initial evidence
Previous 64 deterministic SVD dimension checks and nine parser checks passed; these do not constitute acceptance. All items remain open pending complete evidence. No promise of absolute numerical accuracy.
