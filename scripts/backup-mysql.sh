#!/bin/sh
set -eu
umask 077
: "${BACKUP_DIR:?Configure BACKUP_DIR}"
mkdir -p "$BACKUP_DIR"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
tmp=$(mktemp "$BACKUP_DIR/ponto-$stamp-XXXXXX")
trap 'rm -f "$tmp"' EXIT HUP INT TERM
docker compose --env-file "${ENV_FILE:-.env.production}" -f docker-compose.prod.yml exec -T db sh -ec 'export MYSQL_PWD="$MYSQL_PASSWORD"; exec mysqldump --single-transaction --quick --no-tablespaces --set-gtid-purged=OFF -u "$MYSQL_USER" "$MYSQL_DATABASE"' > "$tmp"
mv "$tmp" "$tmp.sql"
printf '%s\n' "$tmp.sql"
