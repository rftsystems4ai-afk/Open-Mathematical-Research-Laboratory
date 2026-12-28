# OMRL module explanation template — EDU-16

Use EDUCATIONAL-STANDARD.md and EDUCATIONAL-COMPONENT.md. Explanation depth is optional and does not affect the mathematical engine. This document is an authoring checklist, not a public module or placeholder. Any reviewed module must keep essential limitations, invalid input alerts and Save Work / Upload Work outside collapsed sections.

## Module identity
- Name and purpose: what mathematical question can the module answer?
- Model scope: supported equation family, dimensions, exact/numerical inputs and outputs, algorithm or governing law.
- Prerequisites: recommendations only; use actual laboratory links with a reason.
- Terms: define variables and notation before using them. State units, nondimensionalisation and input ranges where applicable.

## Foundation — understand
- Plain-language explanation and one visual or everyday interpretation, supported by a real working control.
- Simple worked input and expected result.
- Essential assumptions and limitations in understandable language.

## Intermediate — calculate
- Define symbols and equations; show a worked calculation with enough intermediate steps to reproduce the displayed value.
- Interpret the answer, with exact vs approximate distinction.
- Offer a second experiment or counterexample that can be run using supported inputs.

## Advanced — derive
- State governing theorem/equation and hypotheses; show the derivation or identify an authoritative reference when full proof is outside module scope.
- Describe domain, edge cases, invariants, convergence/stability or non-uniqueness as appropriate.
- Never use a plotted sample as a proof of a continuum property.

## Engineering — implement and apply
- Explain parameters, units and valid ranges; numerical methods, precision, tolerances, conditioning and resource limits.
- Meaningful real-world or abstract application, with assumptions and what the model cannot predict.
- Record a validation example with expected bounds or error.

## Research — reproduce and challenge
- Precise statement of verified scope and proof/evidence distinction.
- At least one counterexample or failure mode; describe unanswered questions without inventing open problems.
- Reproducible settings, expected outputs, Save Work and appropriate data export instructions.
- Citations to retrieved reliable sources and algorithm/source file when available. State whether mathematical or runtime verification is pending.

## Acceptance before applying to all laboratories
- Native details initially closed, readable by keyboard and assistive technology, no fake controls.
- Five levels share one calculation, not different solvers or outcomes.
- Verify every worked example and reference. Recheck all mandatory warnings, ranges, graph/data outputs, accessibility, storage/export behaviour.
- Do not mark a module fully upgraded or verified merely because this template has been used.
- British English, accessible mobile layout, free access; record testing results separately in development evidence.

## Reference pilot
The bisection laboratory (roots.html) is the first scoped example. NIST DLMF §3.8, Nonlinear Equations, is a useful mathematical reference (https://dlmf.nist.gov/3.8). The bisection module uses exact rational sign tests; its sampled graph cannot prove absence or uniqueness of roots. The module is a calculator, not a solver for arbitrary discontinuous expressions.
