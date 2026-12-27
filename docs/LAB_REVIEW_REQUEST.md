# Lab review request (DEC-36, DEC-38)

**For:** the laboratory owner or the lab's quality and operations leads. **From:** the SBDMA-LIMS Demo build team.
**Status:** prepared 2026-12-27 for the owner to send. Nothing here is confirmed until the lab replies in writing.
**Scope:** Demo, synthetic data only. The Demo is not for commercial use (DEC-22).

Please answer the questions below. Put your answer next to each item, sign or initial the reply, and return it to the owner.

## A. Permission rows for five roles not covered by the approved matrix (MBS §10)

The role names match MBS §15.3. The permission rows below were derived from the role descriptions. Please confirm or correct each row.

| Role | Proposed permissions (scope as drafted) | Lab answer (confirm / change) |
|---|---|---|
| AUDITOR (المدقق) | view: evidence, records and reports. export: audit reports. Read only. | |
| INSTRUMENT_OFFICER (مسؤول الأجهزة) | view and edit: instruments, calibration, maintenance, qualification. | |
| INVENTORY_OFFICER (مسؤول المخزون) | view, edit: reagents, reference materials, batches, expiry, hold. | |
| TRAINING_COORDINATOR (منسق التدريب، no Arabic name in MBS table) | view, assign, edit: training, competency, method authorization. | |
| AI_SERVICE (مساعد الذكاء، service identity) | view only, limited to what the requesting user may read. No approve, no write to critical data. | |

Also confirm:
- Arabic name for TRAINING_COORDINATOR and AI_SERVICE (neither appears in the Arabic role table).
- Whether any of the five roles needs a separate delegation for approval (none is proposed).

## B. Column review F1: test results (COLUMN_REVIEW_PLAN §2)

The result value is now stored either as a number or as text, never both. The qualifier field keeps values like `<LOQ`, `ND` and `>`.

1. Rounding: how many decimal places or significant figures does each test parameter report? Please give the rule per test or per parameter type.
2. Rounding of intermediate values versus reported values: which one is used for the specification check?
3. Which results are text only (for example Pass, Fail, Absent)? Please list the parameter types.
4. Are there results with a number and a qualifier at the same time (for example `<0.5` with a reporting limit)? If yes, how should they be stored?

## C. Column review F3 and F4: result types and status lists (COLUMN_REVIEW_PLAN §2)

5. Result types (numeric, text, pass/fail, list): please provide the list used in the lab.
6. Status lists for the free-text status columns (29 tables). The MBS gives lifecycles for some records (MBS §15.4). For each other status, please provide the allowed values and the transitions. Do not guess: write "none" if there is no list.

## D. Units (COLUMN_REVIEW_PLAN F8)

7. Should units be stored as a column next to each value, or as a reference table of units? Please state the lab's preference.

## Return

- Name of the reviewer, role, date.
- Reply to items 1 to 7.
- The lab's answer is recorded in `docs/PROJECT_DECISIONS.md` only after it is received. Until then the status stays OPEN.
