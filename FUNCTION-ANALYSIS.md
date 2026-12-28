# Universal Explorer: numerical function analysis

Copy the current valid real function and its parameter bindings into the optional analysis panel. It is an independent snapshot; after changing the primary function or parameters, copy again. Set an increasing finite interval [a,b], a tangent location x₀ inside it and the selected grid resolution. The method uses the existing bounded real-expression parser, rational coordinate construction, shared comparison engine and numerical slope guard.

## Mathematical methods

### Roots and turning candidates

The comparison engine evaluates f(x) against zero on the fine common grid, detects rounded sample equality and screens sign reversals before bisection. See COMPARISON.md for exact limitations; no complete root enumeration is promised.

For an interior sample with strict higher or lower adjacent values (also allowing a two-sample plateau), bracket a candidate local minimum/maximum. Longer equal-value runs are unresolved. A maximum is minimised via −f. For a bracket [L,R], let ρ=(√5−1)/2; evaluate at R−ρ(R−L) and L+ρ(R−L). Under a unimodality assumption, discard the outer section opposite the better value, or narrow to the two interior points for equal evaluated values. Iterate up to 64 times or until the numerical interval width is ≤ max(10^-10, 32ε max(|L|,|R|)), or two distinct interior points cannot be represented. Domain screen and finite-value guards apply. A bracket width is a search width, not a verified location error. Sampling and the local unimodality assumption may fail; the point is a turning candidate, not necessarily differentiable or stationary.

### Tangent estimate

For a two-sided neighbourhood within the domain, use the existing numerical derivative routine at steps h and h/2. Its centred secants and one-sided extrapolated slopes must be finite and agree within the implementation's scale-sensitive guards. If accepted, the estimated line is y=f(x₀)+m(x−x₀), where m is the finer accepted centred slope. The absolute difference between the two slope estimates is a diagnostic, not a rigorous error estimate. Cusps, unresolved cancellation, insufficient precision and selected domain failures withhold the slope. A finite-difference estimate cannot establish differentiability.

### Signed definite integral

For an even number N of equal subintervals, h=(b−a)/N and x_i=a+i h:

    S_N = h/3 [f(x_0) + f(x_N) + 4 sum_{i odd} f(x_i) + 2 sum_{i even, interior} f(x_i)].

Evaluate coarse N and fine 2N using the same fine-grid values. The implementation scales values before compensated summation and withholds nonfinite or detected underflow results. Every fine sample must be finite and every intervening interval must pass the existing approximate domain screen, otherwise the ordinary integral estimate is withheld. Report the signed fine estimate and |S_2N−S_N| as a refinement diagnostic. No improper-integral or certified-error solver is provided; oscillatory functions and undetected sharp features can give misleading agreement. Graph shading illustrates area by piecewise linear samples, not the Simpson calculation or an unsigned area measurement.

## Sources and independent comparison

- [NIST DLMF §3.8(iii), bisection](https://dlmf.nist.gov/3.8.iii)
- [NIST DLMF §3.4(i), numerical differentiation](https://dlmf.nist.gov/3.4.i)
- [NIST DLMF §3.5(ii), Simpson's rule](https://dlmf.nist.gov/3.5.ii)
- [SciPy golden-section minimisation](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.golden.html)
- [SciPy adaptive integration reference](https://docs.scipy.org/doc/scipy/reference/generated/scipy.integrate.quad.html)

Runtime is the OMRL JavaScript engine; SciPy and NumPy are only independent development references. Run `node tests/function-analysis.test.mjs`, then `OPENBLAS_NUM_THREADS=1 python tests/function-analysis-reference.py`. Report: verification/function-analysis-results-2026-12-28.json. The 46 well-conditioned configurations cover quadratics, exponentials, sine functions and quartics; 36 sign-changing root positions, 34 turning positions/values, 46 tangent slopes and 46 signed integrals checked alongside count cases. The targeted suite also checks poles, withheld corner derivatives, exact constant cases, numerical tangent endpoints, invalid inputs and enhanced file roundtrips. Numerical comparisons are not proof of correctness for every expression.

## Portable work

The existing version-one experiment includes optional analysis and comparison snapshots; previous files lacking these fields restore with their panels closed. Save Work preserves the single function and validated applied snapshots. Older versions may ignore new optional fields; update before reopening enhanced files. Save the JSON to preserve exact expressions and parameters. The separate SVG export preserves the visible graph and labels/description.
