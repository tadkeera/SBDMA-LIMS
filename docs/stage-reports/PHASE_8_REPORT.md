# Phase 8 report: Security and performance (MBS V1.1 §33, phase 8)

Status: **IN PROGRESS. Not a gate pass.** Started 2026-12-27 after the owner's formal Phase 7 approval (DEC-48) and the owner instruction to move on (DEC-50).
Date: 2026-12-27. Operator: build agent. Owner decisions remain with the owner.

## 1. Checks done
| Check | Result | Evidence |
|---|---|---|
| Secret scan of tracked files (patterns for Supabase, GitHub, Vercel tokens, private keys) | 0 hits | run on `git ls-files`; values never printed |
| Tracked env and key files | `web/.env.example` only; all values empty | keys checked by name and length |
| Dependency audit, production (`npm audit --omit=dev`) | 2 findings: `next` (moderate) and `postcss` (high) | see §2 |
| Response time, public pages (3 runs each, local) | `/login` about 12 to 21 ms; redirects about 2 to 4 ms | curl timing |
| Database integrity | 31/31 PASS | `run_db_integrity_tests()` |
| Database RLS | 14/14 PASS | `run_rls_tests()` |
| Web smoke | 25/25 PASS | `web/tests/smoke.mjs` |

## 2. Findings (open)
- **F-08-01 (high in audit, moderate for `next`): Next.js 15.5.31 is in the advisory range.** The audit reports the fix as `next` 16.5.3, which is a major version change. Not changed in this phase. **Owner decision needed:** approve the upgrade (then the full smoke, integrity and build tests are re-run) or accept the risk for the Demo with a documented limit.
- **F-08-02 (high): `postcss` below 8.5.22** (several advisories about CSS stringify and source-map reads). Same fix path as F-08-01, through the framework upgrade.
- Both findings are in build or server tooling, not in data handling. Reason for the Demo limit still needs the owner's decision.

## 3. Not done (limits)
- **Restore test (AT-14):** not run. Backup is postponed by the owner; the restore test needs a backup.
- **Performance of authenticated pages:** not measured. Protected pages redirect before login in the current check. Needs a timing run with a session (smoke helper) before the phase can close.
- **Multi-factor authentication:** cancelled by the owner (TOTP task). Not part of this phase.
- **Load test:** not done. Demo scope, synthetic data only.

## 4. Next steps (superseded in part by §5)
1. Owner decides F-08-01 and F-08-02 (upgrade or accept with a limit).
2. Measure authenticated page timings.
3. Owner approves the Phase 8 exit report; the gate is not claimed here.

## 5. Update after owner approval of DEC-51 (2026-12-27)
- Owner approved the upgrade: `next` 15.5.31 to **16.5.3** (exact), no other framework change. React 19.1.10 kept.
- F-08-01 and F-08-02: **closed.** `npm audit --omit=dev` reports 0 vulnerabilities after the upgrade.
- Verification after upgrade: `tsc` pass; `next build` pass; smoke 25/25 PASS; public page timings about 10 to 32 ms.
- Follow-up (not blocking): Next 16 deprecates the `middleware` file convention in favour of `proxy`. The current file still works; rename in a later change with its own smoke run.
- Still open for the phase: authenticated page timings; restore test AT-14 (deferred with backup). Phase 8 remains IN PROGRESS.

## 6. Owner approval and protected-page timing (2026-12-27)
- **Owner approved Phase 8** (DEC-52). Carried items: restore test AT-14 (tied to the postponed backup) and the NFR-01 reference load (not yet defined).
- Protected pages measured with a real session (`web/tests/perf-auth.mjs`, T-PERF-01, 5 runs per page, single user): medians 0.80 to 1.63 s; the dashboard is the slowest (max 2.35 s). Within the NFR-01 target of 2.5 s. The earlier 2 s threshold was a local choice and was corrected to the MBS target.
- Middleware to proxy rename postponed to the final phase (DEC-53).
