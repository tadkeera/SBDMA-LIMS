# SBDMA-LIMS — Portability Matrix (Stage A → Stage B)

Date: 2026-12-27 · Status: **PROPOSED for Phase 5 review**. Closes the design half of GAP-13; the proof is AT-34 (PoC), which is NOT EXECUTED.

Rule: the domain code never imports a provider SDK. Each row below names the adapter that changes between stages.

| Capability | Interface (owned by SBDMA) | Stage A (Demo, free plans) | Stage B (on-premises) | Lock-in risk | Free-plan limit (DEC-19) | Exit path (how to leave the provider) |
|---|---|---|---|---|---|---|
| Hosting of app | Container / standard Node runtime | Vercel Hobby (non-commercial, DEC-22) | Docker on local server | Medium (Vercel-specific build settings) | Hobby is non-commercial; production branch change pending (R-05) | Build the same image and run it on a server |
| Database | SQL migrations + repository layer | Supabase PostgreSQL (Free) | PostgreSQL in Docker | Low (plain PostgreSQL) | ~500 MB DB; pauses after inactivity (C-20) | `pg_dump` / restore to any PostgreSQL |
| Identity | Auth Adapter (login, session, MFA check, user lookup) | Supabase Auth; TOTP MFA (DEC-25) | Local identity or LDAP/AD | Medium (Supabase user IDs, JWT format) | Phone MFA is paid, excluded | Export users, map IDs in the adapter |
| Files | Object Storage Adapter (put, get, signed access, hash) | Supabase Storage | MinIO or S3-compatible | Medium (bucket policies) | ~1 GB files (C-20) | Copy objects by key; hash check on each file |
| Backup | Backup tool with restore test | Weekly local `pg_dump` (`tools/backup_export.sh`, DEC-23) | Scheduled `pg_dump` + file copy on server | High until tested (no provider backups on Free, C-17) | — | Restore test AT-14 must pass on each stage |
| Scheduled jobs | Job runner interface | Scheduled route + manual run | Cron or container job | Low | Not guaranteed on free plan (C-18) | Same handler called from cron |
| Email / notices | Notification adapter | In-app only unless a free sender is confirmed | SMTP server | Low | — | Swap adapter |
| AI model | AI Provider Adapter + model registry | Disabled or synthetic docs only (DEC-11) | Local model or approved provider | High (data policy) | — | Registry entry change; no code change in domain |
| PDF / QR / barcode | Document generator interface | Server-side library | Same library in container | Low | — | Same library |
| Observability | Log and metric interface | Platform logs (retention limit to verify) | Local log store | Medium | Short log retention on free plans (to verify) | Export logs before retention ends |

## Portability test plan (AT-34) — NOT EXECUTED
1. Start the app and PostgreSQL in Docker on a local machine (no provider service).
2. Load migrations and the synthetic seed data (DEMO / SIMULATED labels, DEC-07).
3. Use local identity or a test user; run the top 5 workflows (request → sample → test → review → certificate).
4. Upload and retrieve one file through the storage adapter.
5. Run backup and restore; compare row counts and file hashes.
6. Record every provider reference found in domain code (expected: zero).

Pass means: the five workflows run with no change to domain code, only adapter configuration.

Test IDs: T-NFR-11-01 (no provider imports in domain), AT-34 (PoC). Status for all: NOT EXECUTED.
