#!/usr/bin/env bash
# Rolls the CODE back to a previous, known-good commit/tag and rebuilds.
# Does NOT touch the database: migrations in db/migrations/ are additive and
# forward-only (nothing here ever drops a column or a table), so a code
# rollback is always safe against the current schema. If a specific release
# needs a schema change reverted too, that is a manual, reviewed SQL script —
# see ROLLBACK-PROCEDURE.md. Never run this unattended against production.
#
# Usage: ./scripts/rollback.sh <git-ref>   (e.g. a tag, or a commit SHA)
set -euo pipefail

TARGET_REF="${1:?Usage: ./scripts/rollback.sh <git-ref>}"

echo "Current commit: $(git rev-parse --short HEAD)"
echo "Rolling back to: $TARGET_REF"
read -r -p "Confirm rollback the running deployment to $TARGET_REF? [y/N] " CONFIRM
if [[ "$CONFIRM" != "y" && "$CONFIRM" != "Y" ]]; then
  echo "Aborted."
  exit 1
fi

sudo systemctl stop arcp
git fetch --tags
git checkout "$TARGET_REF"
npm ci --no-audit --no-fund
npm run build
sudo systemctl start arcp
sudo systemctl status arcp --no-pager

echo "Rolled back to $TARGET_REF. Database schema was NOT touched — verify the app still behaves correctly against the current schema."
