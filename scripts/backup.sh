#!/usr/bin/env bash
# Daily backup: a consistent Postgres dump (pg_dump doesn't lock the DB) plus
# the uploaded-media directory. Run as the `arcp` user or root.
#
# Usage: BACKUP_DIR=/var/backups/arcp PGDATABASE=arcp ./scripts/backup.sh
set -euo pipefail

BACKUP_DIR="${BACKUP_DIR:-/var/backups/arcp}"
MEDIA_DIR="${MEDIA_DIR:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/media}"
PGDATABASE="${PGDATABASE:-arcp}"
DATE="$(date +%F)"

mkdir -p "$BACKUP_DIR"

echo "Dumping database '$PGDATABASE' ..."
sudo -u postgres pg_dump -Fc "$PGDATABASE" > "$BACKUP_DIR/arcp-db-$DATE.dump"

echo "Archiving media directory ..."
tar czf "$BACKUP_DIR/arcp-media-$DATE.tgz" -C "$(dirname "$MEDIA_DIR")" "$(basename "$MEDIA_DIR")"

# Keep the last 14 daily backups; adjust the retention window to your needs.
find "$BACKUP_DIR" -name 'arcp-db-*.dump' -mtime +14 -delete
find "$BACKUP_DIR" -name 'arcp-media-*.tgz' -mtime +14 -delete

echo "Backup complete: $BACKUP_DIR/arcp-{db,media}-$DATE.*"
echo "Example cron entry (3am daily): 0 3 * * * BACKUP_DIR=$BACKUP_DIR /var/www/arcp/scripts/backup.sh >> /var/log/arcp-backup.log 2>&1"
