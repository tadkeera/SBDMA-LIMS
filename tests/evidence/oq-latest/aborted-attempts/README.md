# Aborted or superseded Playwright UI attempts (Station 2C-4)

These SIMULATED runs are kept for transparency. They are NOT the closing evidence.

- OQ-W1-20261230-1735, 1736, 1737: selector defects in the spec (strict-mode match on the Next.js route announcer, and the reopen step after a redirect). Fixed in the spec. No product defect.
- OQ-W1-20261230-1800, 1801: AT-03 recorded an open precondition (no Registered sample; live samples are Received or Assigned, and SAMPLE_NOT_ASSIGNABLE is the correct refusal). The spec now skips AT-03 with reason OPEN. Superseded.

Closing UI evidence: `w1-OQ-W1-20261230-1738.json` (AT-04, AT-05, W1-UI, 9 PASS) and `w1-OQ-W1-20261230-1805.json` (final full gated run, 42 PASS, 0 FAIL).

## Station 2C-4b debugging attempts (2026-12-30, UTC 18:25 to 19:08)

These `w1-OQ-W1-*.json` files are partial or failed attempts of the 09-ui-wave1-closure spec while its selectors, data
selection and assertions were being corrected. Each was superseded by a later run; none is cited as evidence. Notable causes:
the server ran a build without the Supabase environment (500 on login); the acceptance check ran before the list included
Accepted; a handover check matched a stale handover; the test-assignment test chose a test not linked to the method
(METHOD_NOT_FOR_TEST); the custody check picked a sample held by another custodian (NOT_CUSTODIAN). `w1-OQ-W1-20261230-1908.json`
is an earlier complete run, superseded by `w1-OQ-W1-20261230-1915.json` (the final gated run, 57 entries, 0 failed).

## Superseded in 2C-4b closure (final pass)
- `w1-OQ-W1-20261230-1915.json`: complete gated run (57 entries) before the spec 09 title rename. Superseded by `w1-OQ-W1-20261230-1931.json` (57 entries, 0 failed), the final complete gated run.
- `w1-OQ-W1-20261230-1929.json`: aborted partial (15 entries, no status). Moved here.
