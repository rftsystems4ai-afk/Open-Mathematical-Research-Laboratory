# OMRL v89 integrated workflow audit

Source public snapshot: e162d779704485b1b227e1d393e015ad459c7177 (local extracted omrl-research-next).
Original audited source left read-only. All test data synthetic. Fixed directory is an isolated copy.
Seed: 1330465849 (hex 4f4d4c39; exact decimal recorded in JSON).

## Results

- 694 checks: original 688 pass / 6 adverse; isolated fixes 694 pass / 0 adverse.
- Simulated complete/interrupted offline installation with actual path existence, 193 cache entries, 373 static module/script/style dependency references, exact version routing, restore navigation query fallback, unknown version rejection, scope/method bypass.
- Browser-handler equivalence against headless CLI for all six coupled actions (simulate/refine/equilibrium/continuation/perturb/periodic), equation reconstruction and rational enclosure.
- All coupled trajectory CSV rows matched downloaded JSON. Thirty seeded rational boxes each tested sealed round trip, CLI parity and notebook attachment integrity.
- New workspaces: coupled validated settings/legacy warning/checksum rejection, equation and rational legacy refusal and recalculation of deliberately forged resealed result output.
- Home handoff race both orderings; notebook pending cancel; stale worker cancellation.
- Isolated focused regression 3 test groups, including twenty invalid control fields preserved prior graph and result, exact old control-schema migration with defaults, home latest-selection both orders and stale failure, and notebook cancel preventing persistence.
- Existing UI/storage regression suite on fixed copy passed 5/5.
- Static 49 pages, 1,528 named-visible/static control checks, 54 visual checks, 9 tabindex values. No findings from the specific static predicate.

The initial raw run incorrectly compared null-prototype engine objects with parsed JSON objects under strict prototype equality, yielding 90 false positives; preserved as workflow-first-run-raw.json. Corrected audit normalizes data through JSON (no assertions involving prototypes were intended).

## Adverse behaviours (original)

1. Coupled restoring a different valid model kept the previous network SVG and previous caption. Reproduced old diffusion graph after oscillator settings restoration.
2. Coupled accepted invalid duration ('not-a-number') and claimed validated settings. Running would reject it later; no incorrect numerical result established.
3. Coupled accepted empty partial settings object, preserving unrelated prior tab controls. This undermines complete replay.
4. Earlier home file completion navigated before the newer selected file returned.
5. Late earlier home file completion overwrote newer pending work in sessionStorage.
6. Notebook home handoff Cancel clicked after Restore started still led to record persistence.

## Isolated changes

- index.html: monotone upload selection revision, check after read and checksum, only current selection routes or writes status; reset file chooser after capturing File.
- coupled-system-view.mjs: strict current and v88 portable control schemas; deterministic defaults for four older-version missing periodic controls, validate scalar types/ranges before mutating; retain further action-specific constraints at run time; clear previous topology, trajectory, series, tables and numeric outputs whenever results invalidated; validate before export; query-guard pending handoff.
- notebook-view.mjs: monotone restore revision, Cancel invalidates token and removes pending; recheck after checksum and user confirmation before persist; stale error guarded.

Candidate files in fixed/ (do not deploy whole isolated copy). Focused regression fixed/tests/workflow-boundary-fix.test.mjs can be integrated alongside the patch.

## Scope

Simulated worker cache checks exercise exact URL matching using currently cached content, not two actual live release deployments. Query aliases to old versions are not cryptographically immutable content (the same path may change on later deployment), so these checks do not prove old/new release consistency under transient network or browser lifecycle races. Complete actual end-to-end offline behavior requires browser lifecycle and quota testing. Static checks are not WCAG conformance, keyboard traversal, responsive layout, screen reader, or physical-device testing. DOM fixture exercises actual handlers with lightweight doubles (not native dialogs or render engine); no public release performed.
