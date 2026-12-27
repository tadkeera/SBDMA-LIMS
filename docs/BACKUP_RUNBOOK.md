# Backup Runbook — Weekly Self-Export (DEC-23)

Status: tool written; **success path not yet executed against the Supabase database** (needs the owner's connection string; no PostgreSQL server available in the build sandbox).

## Decisions
- Free plans have no automated backups (C-17). This is a manual weekly export.
- Storage: **local only** — the owner's computer (primary). A phone may hold a copy made by the owner; the dump itself runs on a computer.
- Data: synthetic Demo data only (DEC-23). No real samples, results or personal data.
- Dumps and manifests are **never committed** to the repo (`.gitignore`).
- The tool never deletes old backups. Deletion requires the owner's explicit authorization.

## Weekly steps (owner)
1. Supabase dashboard → project `SBDMA-LIMS` → Connect → copy the **Session pooler** string (not the direct string; it fails on IPv4-only networks).
2. Set the variable for the current terminal only (do not save it in a file in the repo):
   - macOS/Linux: `export SBDMA_DB_URL='postgresql://…'`
   - Windows PowerShell: `$env:SBDMA_DB_URL='postgresql://…'`
3. Run: `tools/backup_export.sh` (needs PostgreSQL client tools, `pg_dump`, free).
4. The output goes to `~/SBDMA-backups/` as `sbdma-lims-<UTC time>.dump`, with one line in `manifest.txt` (time, size, SHA-256).
5. Optional: copy the file to a phone or external drive, and check the SHA-256 matches `manifest.txt`.

## Restore test (AT-14, to run in Phase 8+)
- Restore into a **separate local** PostgreSQL (`pg_restore --clean --no-owner -d <local db> <file>`), never into the Supabase project by accident.
- Compare row counts and checksums of key tables with the source. Record the result as evidence.

## Known limits
- Storage files (Supabase Storage) are not in a database dump. They need a separate copy; not covered yet.
- A pg_dump of a Supabase database may need extension and role handling; to verify during the restore test.
