# SBDMA-LIMS — Stage Exit Report Template

Required by MBS §6, §18.1, §36 and Standard 43. A phase cannot close without all fields filled. Use "N/A" only with a reason.

1. **Phase / stage:** (e.g., B2 Core Platform)
2. **Date & operator:**
3. **Scope delivered** (feature IDs, Page IDs, Module IDs)
4. **Files created / modified** (paths, commit SHA)
5. **Database changes & migrations** (migration names, rollback plan, tested rollback yes/no)
6. **Security changes** (RLS policies, auth, secrets handling, permission changes)
7. **API / integration changes** (routes added or changed; adapters)
8. **Tests executed** (test IDs, command, result counts, evidence path). Unexecuted tests: NOT EXECUTED.
9. **Evidence** (links to logs, screenshots, reports)
10. **Known limitations** (honest list)
11. **Defects** (open / closed, with DEFECT_REGISTER IDs)
12. **Requirement status** (per ID: SPECIFIED / DESIGNED / IMPLEMENTED / TESTED / VERIFIED / BLOCKED / DEFERRED)
13. **Quality gates** (Gate A–E status)
14. **Git checkpoint** (commit SHA to roll back to)
15. **Deployment state** (Preview URL / Production: not deployed unless authorized)
16. **Decision:** Pass / Conditional Pass / Fail
17. **Next-phase prerequisites and owner approvals required**
