# Public preview readiness — 28 December 2026

**Decision: development preview only; formal release and independent-reviewer outreach not yet approved.** No claim of legal compliance, WCAG conformance, institutional endorsement or universal mathematical correctness is made.

## Exact baseline and evidence

- Baseline commit: `25ded8b63a929f8eb7a154c69bc2ab2bf7c5fd7f`, worker v80. All 182 source files were reconstructed and matched their Git blob identifiers.
- All 34 public workspace routes loaded in desktop Chrome with headings and visible controls; no displayed default error or horizontal document overflow at the tested desktop viewport. This is a route/default-state check, not a complete interactive browser test.
- All 13 Python reference runners returned success, including the 2,716 baseline selected comparisons across 34 workspaces and dedicated bounded-fit, comparison, function-analysis, parameter-sweep, and model-fit suites. Earlier independent reports are preserved rather than adding overlapping counts.
- The first complete Node run returned 32/34 pass, two failures. The original notebook-interface assumptions in `tests/page-fixture.mjs` and `tests/finite.test.mjs` were corrected to exercise the current external notebook module and multi-attachment interface. Both targeted suites passed. A subsequent full `OMRL_FULL=1 node --test tests/*.test.mjs` run returned 34/34, no skips, before the additional offline opt-in test. The opt-in test passed separately.
- The browser harness could not launch local Chromium: the executable wrapper was present but the browser binary was unavailable. The actual public desktop browser checks are separate evidence, not a substitute for the missing complete mobile and offline test.
- Static source pass: 45 HTML pages, 529 local link/resource checks, 20 fragment checks, 303 static labelled input/select/textarea checks, zero failures. The check inventories external links and rejects statically embedded remote resources. It does not assess dynamic rendering, screen-reader semantics, keyboard workflows, contrast, or full WCAG conformance.
- External links: 55 distinct external destinations (including new trust-page references) inspected via web source lookup; 54 opened directly, one ICO complaint URL did not open through the tool but an official search result confirmed it. Eight GitHub source-reference groups, 105 target paths/commit references checked against the corresponding trees, no missing destinations. A valid source link does not prove the accuracy of every historical statement or confer a reuse licence.

## Corrections integrated into the preview

1. Clearly mark the homepage and Universal Explorer as development previews and make privacy, use and accessibility information reachable from every page.
2. Explain browser-local calculations and notebook/session storage separately from hosting traffic, GitHub Pages IP logging, explicit sharing and user-controlled exports.
3. Make installation of the offline cache an explicit user choice for fresh users; retain existing installations, allow turning it off without changing notebook data, and test the new control in a DOM double.
4. Remove ambiguous personal quotation attribution from the founding philosophy; retain the project statement and founder identity. No historical illustrations are distributed in the current source.
5. Preserve the existing GPL v3 software licence and add a separate third-party attribution and rights notice. NIST Standard Reference Database 140 is not assumed to be unrestricted: the active reference runner now requires original files supplied separately from NIST. Previous comparison results remain available as numerical observations. The earlier Git history is preserved and its rights status requires separate review.
6. Keep the mathematical source, numerical reports, exact revision references, limitations and reproduction commands accessible. Do not promise accuracy for every input.
7. Bounded nonlinear parameter search: 48 SciPy reference configurations passed; live synthetic p estimate 0.7300000424637133, boundary and invalid-range guards checked. Actual downloaded objective CSV and work were replayed in Node, checksum matched, same selected parameter. Nine last-bit numerical fields differed, maximum absolute difference 5.56e-17. The actual objective SVG XML parsed at 1280×720. These observations are not a proof of global optimality.

## Remaining release gates

- Full clean-install, native file round trips, interrupted update/restart, physical iPhone/iPad and Android checks, and Safari/Firefox/Chromium cross-browser tests. Existing selected desktop tests and simulated offline worker checks pass, but these gates are open.
- Complete accessible keyboard paths, screen-reader reading order and equivalent non-visual descriptions for graphs, contrast, touch target, zoom and reflow checks against WCAG 2.2 AA; include users with accessibility needs in independent review. No claim of conformance.
- Confirm the project's ownership and third-party rights, including the prior NIST fixture history, name/mark clearance and contact arrangements. Confirm provider/controller roles, feedback handling, retention, children's privacy and any applicable registration requirements before school/researcher outreach. Obtain appropriate UK professional review where needed. Changes in monetisation, collection or user-to-user sharing require reassessment.
- Prepare bounded reviewer instructions: synthetic/non-identifying data only, supported operations, reproduce failures, independent feedback rather than certification. No unsolicited invitations sent, no institution named as an endorser. Resolve material blockers before formal outreach.

The laboratory's own [mathematical integrity gates](MATHEMATICAL-INTEGRITY.md) remain in force.

Run `python tests/release-preflight.py`, `OMRL_FULL=1 node --test tests/*.test.mjs`, the independent reference scripts in `tests/`, and `node tests/model-fit-nist.mjs nist-data` after obtaining original data from NIST. See [reproduction documentation](verification/README.md) and [calculation methods](methods.html). The public browser view and technical tests are complementary. A passing test is evidence for its tested scope, never an endorsement.

## Corrected preview live confirmation

At revision `73957f518b765fca49093cd58e7a4cfbcec56d28` (v81), re-opened all 34 workspace routes in desktop Chrome: each had its heading, preview status, privacy link, no displayed default error and no horizontal document overflow. Opened the privacy notice and confirmed GitHub IP logging disclosure and contact link. On the cloud test browser, turned offline access off, reloaded to confirm it remained disabled, enabled it explicitly again, observed service-worker activation and then reopened Universal Explorer (601/601 finite initial samples). This verifies the control sequence, not physically disconnected operation or a device installation. The new offline opt-in test and cache/dependency/educational pilot tests passed on the corrected source.

## Supplemental preview: Model Investigation Studio (28 December 2026)

This is an additional research workflow alongside the 34 previously audited subject
workspaces. It does not change the earlier formal release HOLD. Users can define
2–4 candidate functions/models against shared training observations, freeze
predictions and a predeclared tolerance at new coordinates, and evaluate observed
outcomes without refitting. The studio preserves unresolved cases, extrapolation
warnings, disagreement, coefficients, numerical tables, plots and checksummed
local plan/evaluation files. It does not certify a model, collect user data,
establish trusted preregistration or claim uniqueness among existing tools.

- [Method, assumptions and limits](MODEL-STUDIO.md).
- [48 synthetic independent reference configurations](verification/model-studio-results-2026-12-28.json):
  168 candidate models, 348 coefficients, 672 challenge predictions, 336 metric sets,
  192 disagreement and 168 criterion comparisons, 48 replays, zero failures.
  Largest coefficient difference 2.39e-9 and prediction 4.75e-8.
- Full Node regression `OMRL_FULL=1 node --test tests/*.test.mjs` passed 40/40,
  zero skips, before final residual plot/tick display enhancements; eight targeted
  studio, portable integrity and worker checks then passed. The 2,716 baseline
  selected numerical comparisons passed again. [Static route and label preflight](verification/model-studio-preflight-2026-12-28.json)
  returned no missing local resources/labels; this is not WCAG certification.
- Studio source, reference scripts and available reproduction links are published.
  Actual live browser checks and mobile testing remain a separate gate.

- Live v84 failed due to stale cached portable format whitelist, corrected in
  [v85](https://github.com/rftsystems4ai-afk/Open-Mathematical-Research-Laboratory/commit/404e238d3c77a6c98b77a8970f1d91ef2a3e9999).
  Eleven targeted regression checks passed. Corrected live Chrome freeze,
  reveal, actual download and file chooser restore succeeded. Both integrity
  envelopes validated, same frozen snapshot, Node replay produced byte-identical
  challenge CSV, two SVGs valid XML. Invalid outcome withheld evaluated export;
  tolerance edit cleared both result panels. Home and calculation methods live
  after browser reload. [Live replay](verification/model-studio-live-replay-2026-12-28.json).
  Physical-device performance, installation and offline restart on this new
  module are not yet verified. No change to formal release HOLD.

## 28 December 2026 — parallel adversarial hardening (v87)

See [ADVERSARIAL-TESTING.md](ADVERSARIAL-TESTING.md). Six streams found defects in rational pole screening, difficult matrix exponentials/repeated eigenvalues, Studio replay consistency, stale notebook state, asynchronous import ordering, provenance wording and offline version fallback. Corrections integrated; all 45 full automated Node suites passed; independent reference suite reported no failures. Baseline failures, conservative withholding and reproducibility scripts retained. These are internal AI-assisted tests, not external accreditation. The formal release hold remains in place.

## 28 December 2026 — advanced research workspaces (v88)

Added coupled graph dynamics, numerical stability and parameter continuation, seeded independent perturbations, and equation reconstruction. See [ADVANCED-RESEARCH.md](ADVANCED-RESEARCH.md). Public preview only; mathematical reference checks, explicit limitations and failure handling do not constitute formal certification. Formal release HOLD unchanged.

## 28 December 2026 — higher-scale and verified calculation extensions (v89)

Added explicit local headless graph profile, guarded numerical periodic-return diagnostics, and exact rational interval/sign enclosure for supported syntax. These are model-conditional tools. Public examples are synthetic. See [ADVANCED-RESEARCH.md](ADVANCED-RESEARCH.md). No formal certification, universal PDE/large-periodic stability claims, or automatic release clearance.

## 28 December 2026 — independent advanced-workspace adversarial retest (v90)

[Full failure and repair report](ADVANCED-ADVERSARIAL-RETEST.md). Five cross-review streams tested the published v89 advanced engines and workflows; actual failure records retained, general-purpose corrections integrated and new exact rational Jacobian cross-check. This is not formal public release clearance; HOLD remains.

## 28 December 2026 — mode, variational and spatial tools (v91)

[Methods and verification](MODE-AND-VARIATIONAL-RESEARCH.md). Development preview: adversarial time-coefficient alias and arbitrary counterfeit rotation checks retained, numerical sensitivity and withholding documented. Larger local map and explicit tangent constraints are mathematical diagnostics, not formal stability proofs. Formal release HOLD.
