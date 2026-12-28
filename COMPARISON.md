# Universal Explorer: comparing real functions

The optional comparison panel uses the same restricted real expression parser as the single-function explorer. It evaluates 2–4 expressions simultaneously (up to 12 shared named parameters, steps of 0.01 within ±10).

## Mathematical method

For an increasing finite domain [a,b], choose N=100,200,400,600 or 1200 intervals. The common sample is x_i=a+(b-a)i/N, i=0,…,N. The coordinate engine forms the affine expression using integer rational arithmetic and converts to binary64 once; adjacent unresolved or duplicate coordinates are rejected. Each expression is evaluated independently at each x_i. Rational subexpressions use bounded exact arithmetic; transcendental functions and some powers are approximate. Unsupported, undefined or unresolved values are withheld.

For a pair f,g, compare f(x_i) with g(x_i) directly rather than multiplying sign values or subtracting numbers that could overflow. A sampled equality is a numerical equality, not proof of exact equality. A sign reversal is a candidate for a zero of h=f-g. Provided h is continuous, the intermediate value theorem supplies a zero in the bracket. Bisect screened brackets for up to 60 iterations, stopping when the width is at most max(10^-12,16ε max(|a|,|b|)) or no distinct midpoint remains. If rounded evaluated values agree earlier, report that as a numerical equality and show the enclosing bracket width. Withhold unresolved evaluations and residuals above 10^-8 in the scaled comparison. This residual guard is not a general root-error bound.

The parser's floating-point domain screen is conservative in many ordinary cases, but is not certified interval arithmetic. It rejects detected poles and invalid ranges; undefined values break paths, and large vertical jumps are not joined. The search can miss tangencies, closely spaced roots, roots in unscreened regions and other numerically unresolved solutions. No isolated roots are claimed if all common finite samples agree. Adjacent sampled equalities are withheld as unresolved, and results are capped at 80 candidates per pair. All pair searches and the table include hidden graph curves. Only visible curves influence plotted y scale.

## Reference and implementation

- [NIST Digital Library of Mathematical Functions §3.8(iii), Bisection Method](https://dlmf.nist.gov/3.8.iii): standard bracket refinement; the continuity assumption is essential.
- [SciPy brentq documentation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.brentq.html): independent root-reference method using a sign bracket and interpolation; SciPy is used in development tests, not at runtime.
- Source: mathematical-engine/models/comparison.mjs, mathematical-engine/parser/expression.mjs, screen.mjs, coordinates.mjs and arithmetic.mjs. Interface and SVG/table rendering: shared-components/comparison-view.mjs and universal.html.
- Run `node tests/comparison.test.mjs` for discontinuity, withheld trigonometric values, sampled equality, tangency limitations, invalid settings, CSV, and portable compatibility checks.
- Run `OPENBLAS_NUM_THREADS=1 python tests/comparison-reference.py` with NumPy, SciPy and Node for independent comparison. Report: verification/comparison-results-2026-12-28.json. The 48 well-conditioned configurations cover quadratics, sine and exponential functions, 26,248 grid coordinates, 52,496 sampled function values and 90 intersection estimates. Reference uses NumPy roots, SciPy Brent bracketing and analytic logarithms. Values close to the parser's intentional trigonometric guard are tested separately and are not treated as finite values. Selected comparisons are not full certification.

## Save and restore

The browser panel is independent of the single graph. Copy the current single function into f1 to begin from existing work. Apply edited expressions or domain changes; shared parameter adjustments recompute the comparison. Hide individual graph curves without removing their numerical samples. CSV includes all rows (blank undefined values); SVG includes visible curves and numerical candidate markers. Save Work keeps the original version-one experiment payload with an optional comparison object; older files restore with a closed default panel. Older readers may ignore comparison data, so update before loading enhanced files. The Personal Research Laboratory can retain the complete enhanced experiment as an attachment. Keep downloaded backups.
