# Lab review request (DEC-36, DEC-38)

**For:** the laboratory owner or the lab's quality and operations leads. **From:** the SBDMA-LIMS Demo build team.
**Status:** prepared 2026-12-27 for the owner to send. Nothing here is confirmed until the lab replies in writing.
**Scope:** Demo, synthetic data only. The Demo is not for commercial use (DEC-22).

The build agent has written a proposal under each question. A proposal is not a lab answer. Only the lab's written reply counts. Please answer the questions below. Put your answer next to each item, sign or initial the reply, and return it to the owner.

## A. Permission rows for five roles not covered by the approved matrix (MBS §10)

The role names match MBS §15.3. The permission rows below were derived from the role descriptions. Please confirm or correct each row.

| Role | Proposed permissions (scope as drafted) | Agent proposal (NOT lab-confirmed) | Lab answer (confirm / change) |
|---|---|---|---|
| AUDITOR (المدقق) | view: evidence, records and reports. export: audit reports. Read only. | Keep as drafted: read only. Matches MBS §15.3 'قراءة الأدلة والسجلات والتقارير دون تعديل'. |  |
| INSTRUMENT_OFFICER (مسؤول الأجهزة) | view and edit: instruments, calibration, maintenance, qualification. | Keep as drafted. Matches MBS table 'مسؤول الأجهزة: إدارة الأجهزة والمعايرة والصيانة والتأهيل'. |  |
| INVENTORY_OFFICER (مسؤول المخزون) | view, edit: reagents, reference materials, batches, expiry, hold. | Keep as drafted. Matches MBS table 'مسؤول المخزون: إدارة الكواشف والمواد القياسية والدفعات والصلاحية والتخزين'. |  |
| TRAINING_COORDINATOR (منسق التدريب، no Arabic name in MBS table) | view, assign, edit: training, competency, method authorization. | Keep as drafted. Proposed Arabic name: منسق التدريب والكفاءة. |  |
| AI_SERVICE (مساعد الذكاء، service identity) | view only, limited to what the requesting user may read. No approve, no write to critical data. | Keep as drafted: view only, no approve, no write. Proposed Arabic name: مساعد الذكاء الاصطناعي (هوية خدمة). |  |

Also confirm:
- Arabic name for TRAINING_COORDINATOR and AI_SERVICE (neither appears in the Arabic role table). Agent proposal: منسق التدريب والكفاءة; مساعد الذكاء الاصطناعي (هوية خدمة).
- Whether any of the five roles needs a separate delegation for approval. Agent proposal: none. None of the five has an approval right in the seed.

## B. Column review F1: test results (COLUMN_REVIEW_PLAN §2)

The result value is now stored either as a number or as text, never both. The qualifier field keeps values like `<LOQ`, `ND` and `>`.

1. Rounding: how many decimal places or significant figures does each test parameter report? Please give the rule per test or per parameter type.
   Agent proposal: no default is invented. Store the full numeric value in `value_numeric`; the reported rounding is a per-parameter lab rule, to be stored with the parameter definition.
2. Rounding of intermediate values versus reported values: which one is used for the specification check?
   Agent proposal: the specification check uses the reported (rounded) value, because that is what the certificate shows. The lab must confirm.
3. Which results are text only (for example Pass, Fail, Absent)? Please list the parameter types.
   Agent proposal: qualitative parameters (Pass/Fail, Present/Absent) use `value_text`; all quantitative parameters use `value_numeric`.
4. Are there results with a number and a qualifier at the same time (for example `<0.5` with a reporting limit)? If yes, how should they be stored?
   Agent proposal: store the number in `value_numeric` and the qualifier (`<`, `>`, `ND`) in `qualifier`. The check allows this, because only one value column is set.

## C. Column review F3 and F4: result types and status lists (COLUMN_REVIEW_PLAN §2)

5. Result types (numeric, text, pass/fail, list): please provide the list used in the lab.
   Agent proposal: numeric, qualitative text, pass/fail. Lists are not proposed beyond these three, because the lab's list is not in the sources.
6. Status lists for the free-text status columns (29 tables). The MBS gives lifecycles for some records (MBS §15.4). For each other status, please provide the allowed values and the transitions. Do not guess: write "none" if there is no list.
   Agent proposal: use the MBS §15.4 lifecycles where they exist. For the other tables, no list is proposed; the lab provides it.

## D. Units (COLUMN_REVIEW_PLAN F8)

7. Should units be stored as a column next to each value, or as a reference table of units? Please state the lab's preference.
   Agent proposal: a reference table. `test_definitions` already references units through `unit_id` in the data dictionary, so the value row does not repeat the unit text.

## Return

- Name of the reviewer, role, date.
- Reply to items 1 to 7.
- The lab's answer is recorded in `docs/PROJECT_DECISIONS.md` only after it is received. Agent proposals are not recorded as lab answers. Until the lab replies, the status stays OPEN.
