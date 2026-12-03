#!/usr/bin/env bash
# Runs on the VPS (piped over ssh by deploy.yml and deploy.sh) after the
# migrations and hooks have been synced into /var/lib/azbolt/chief-pb.
#
#   1. stops PocketBase, so pb_data is not being written while it is copied
#   2. keeps a dated copy of pb_data (the last 10 are kept)
#   3. starts it again; PocketBase applies any migration not yet run
#   4. waits for /api/health, and fails the deploy if it does not answer
#
# The deploy user needs sudo for exactly these two commands, e.g. in
# /etc/sudoers.d/azbolt-chief-pb:
#   deploy ALL=(root) NOPASSWD: /usr/bin/systemctl stop azbolt-chief-pb, /usr/bin/systemctl start azbolt-chief-pb
set -euo pipefail

ROOT=/var/lib/azbolt/chief-pb
BACKUPS="$ROOT/backups"
STAMP="$(date -u +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUPS"
echo "==> stopping azbolt-chief-pb"
sudo systemctl stop azbolt-chief-pb
echo "==> backing up pb_data to $BACKUPS/pb_data-$STAMP.tar.gz"
tar -czf "$BACKUPS/pb_data-$STAMP.tar.gz" -C "$ROOT" pb_data
ls -1t "$BACKUPS"/pb_data-*.tar.gz | tail -n +11 | xargs -r rm -f
echo "==> starting azbolt-chief-pb (applies new migrations)"
sudo systemctl start azbolt-chief-pb

for _ in $(seq 1 30); do
	if curl -fsS http://127.0.0.1:8091/api/health >/dev/null 2>&1; then
		echo "==> PocketBase is healthy"
		exit 0
	fi
	sleep 1
done
echo "PocketBase did not come back on 127.0.0.1:8091; see: journalctl -u azbolt-chief-pb -n 100" >&2
exit 1
