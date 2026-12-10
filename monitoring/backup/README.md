# Automated Off-Site Database Backups

The GitHub Actions workflow `.github/workflows/database-backup.yml` runs daily at **02:00 UTC** (and on manual trigger) to create a verified PostgreSQL dump using `monitoring/backup/backup.sh` and retain it off-site as a GitHub Actions artifact for 30 days.

## One-Time Setup on GitHub

1. Open your repository on GitHub → **Settings** → **Secrets and variables** → **Actions**.
2. Click **New repository secret** and add:
   - **`BACKUP_DATABASE_URL`**: Your production PostgreSQL connection string (from Railway/Supabase `DATABASE_URL` or `SUPABASE_DB_URL`).
   - **`BACKUP_PASSPHRASE`** *(recommended)*: Any strong passphrase used to encrypt every `.dump` file with AES-256 before uploading.
3. Open **Actions** → **Database Backup (Off-Site)** → click **Run workflow** once to test and confirm a backup artifact appears.

## Restoring From a Backup

1. Download the `postgres-backup-*` artifact zip from **GitHub Actions** and extract the `.dump.enc` (or `.dump`) file.
2. Restore to a staging or recovery PostgreSQL database (always test on staging first):

```bash
export BACKUP_PASSPHRASE="your-secret-passphrase"
export TARGET_DATABASE_URL="postgres://user:pass@host:5432/dbname?sslmode=require"
export CONFIRM_RESTORE=YES
bash monitoring/backup/restore.sh ./pas_postgres_YYYYMMDD_HHMMSSZ.dump.enc
```
