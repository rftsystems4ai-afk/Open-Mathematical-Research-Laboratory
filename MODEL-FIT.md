# Model fitting and residual analysis (Universal Explorer)

## Workflow

Open **Fit models to data**, paste numeric x,y CSV or import a local file, select a model, optionally reserve every fifth row, then choose Apply model fit. The sample is synthetic. Data remain in the browser, and only explicit exports create files. Save Work preserves observations in original order, the model, custom basis list and split rule, recalculating when reopened. Keep the JSON for reproducibility; CSV contains the original observations, partition, fitted values and signed residuals. Do not share portable work if it contains private data.

## Model and calculation

For observations (x_i,y_i), the fitted model is a linear combination of fixed basis functions:
 
    y_hat(x) = sum_j c_j phi_j(x)
    c = argmin_c sum_{i in training} (y_i - y_hat(x_i))^2.

Linear, quadratic and cubic choices respectively use 2, 3 and 4 powers of u, where u = 2((x-min(x))/(max(x)-min(x)))-1. A constant x range uses u=0 and is rejected for those polynomial models. The scaling uses all observed x values, but none of the held-out y values. Custom basis models allow 1–4 explicitly supplied real expressions in x, e.g. 1, x, sin(x), one per line; nonlinear functions of x are allowed but the coefficients must occur linearly. This is not a nonlinear optimiser.

The implementation scales each design column by its largest training magnitude and scales y by its largest training magnitude (or one for identically zero y). Householder reflections triangularise the scaled design and transform the target, followed by triangular back-substitution. Coefficients are unscaled; predictions use the scaled target representation to limit overflow. No normal equations are formed. Zero columns, numerically unresolved pivots, fewer training rows than coefficients and an infinity-norm condition indicator for the scaled triangular factor above 10^7 are rejected. The indicator is not a condition number of an unscaled design or a certified forward error bound. Numerical rank is not a proof of mathematical independence.

The residual is observed minus predicted. RMSE is sqrt(mean(residual^2)); MAE is mean(abs(residual)); R² = 1 − SSE/SST, evaluated separately within the indicated partition around that partition's observed mean. R² is withheld for constant observations, or if numerically nonfinite. Holdout uses every fifth row of the input in its original order; all other rows form the training set. No fit coefficient uses the held-out y values. This is an optional fixed split, not random sampling, cross-validation, an unbiased estimate for all data-generating processes, statistical inference or proof. Duplicate x values are distinct observations with equal weight.

The model graph samples 201 positions over the observed x range, and uses conservative parser domain screening between custom-basis samples. Undefined or screened segments break the path; a finite sampled fit is not a guarantee of continuity or validity away from the data. Observed data points and fitted values at their x coordinates are displayed separately. The residual graph uses the actual data coordinates, not the sampled curve.

## Limits and transparency

2–1000 rows, UTF-8 plain numeric CSV at most 100 KB, optional x,y header, no missing cells, quotes or additional columns. Decimal input must satisfy the existing round-trip representability check, with nonzero magnitudes from 10^-100 through 10^100. Basis functions have existing restricted parser semantics, at most four 256-character definitions; nonzero basis magnitudes must be in the same range. Numeric errors or unresolved training rows prevent export. Standard binary64 arithmetic and finite precision are still present; agreement with a fit is not proof of a physical interpretation. No uncertainty intervals, weights, regularisation, optimisation of nonlinear coefficients or extrapolation are claimed.

## Sources and implementation

- [LAPACK Users' Guide — Linear Least Squares Problems](https://www.netlib.org/lapack/lug/node27.html): QR for full-rank least squares and SVD for rank-deficient problems.
- [LAPACK DGELS](https://www.netlib.org/lapack/explore-html/d8/d83/group__gels_gaa65298f8ef218a625e40d0da3c95803c.html): QR/LQ formulation and limitations for near-rank deficiency. OMRL's browser implementation is independent JavaScript, not a LAPACK binding.
- [NumPy least squares](https://numpy.org/doc/stable/reference/generated/numpy.linalg.lstsq.html): independent SVD-based development reference.
- [NumPy polynomial fitting](https://numpy.org/doc/stable/reference/generated/numpy.polynomial.polynomial.Polynomial.fit.html): scaled-domain polynomial least squares.
- [NIST root mean square](https://itl.nist.gov/div898/software/dataplot/refman2/auxillar/rms.htm).

Engine: mathematical-engine/models/model-fit.mjs. Interface: shared-components/model-fit-view.mjs and model-fit.css. Run node --test tests/model-fit.test.mjs and python tests/model-fit-reference.py from the repository root. The latter uses NumPy and the exact browser engine via Node, with independent basis construction and SVD reference. See verification/model-fit-results-2026-12-28.json for counts, tolerances in the runner, and measured differences.

## Certified NIST reference datasets

Download the original [Norris](https://www.itl.nist.gov/div898/strd/lls/data/LINKS/DATA/Norris.dat), [Pontius](https://www.itl.nist.gov/div898/strd/lls/data/LINKS/DATA/Pontius.dat) and [NoInt1](https://www.itl.nist.gov/div898/strd/lls/data/LINKS/DATA/NoInt1.dat) files directly from NIST into a local directory named nist-data; run `node tests/model-fit-nist.mjs nist-data`. These reference datasets are not bundled in the active repository; see NIST’s [SRD licensing guidance](https://www.nist.gov/open/license), DOI https://doi.org/10.18434/T43G6C and NOTICE.md. Public NIST Statistical Reference Datasets Norris (36 observations; observed), Pontius (40; observed) and NoInt1 (11; generated) check certified coefficients and residual sums of squares. Centered R² is compared only for intercept models; NIST's no-intercept R² uses an uncentered denominator, whereas OMRL consistently uses a centered denominator. See `verification/model-fit-nist-2026-12-28.json` for the results. All three pass. These are selected benchmarks, not certification of the laboratory.

Further sources: [NIST least squares](https://www.itl.nist.gov/div898/handbook/pmd/section4/pmd431.htm), [NIST residual analysis](https://www.itl.nist.gov/div898/handbook/pmd/section4/pmd44.htm).
