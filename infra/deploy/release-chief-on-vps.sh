#!/usr/bin/env bash
# Release Chief on the VPS after a merge to main. Run as root on the VPS:
#
#   bash /srv/azbolt/infra/deploy/release-chief-on-vps.sh
#
# Use this until the GitHub Actions deploy has its secrets and a `deploy`
# user. It does what that deploy would:
#
#   1. builds the site from main and publishes it (build-on-vps.sh)
#   2. sets aside any migration in PocketBase's folder that is not in the
#      repo (PocketBase writes one whenever a collection is changed in its
#      admin screen; a "deleted_people" one would delete People on the next
#      start). Set aside, never deleted: they go to set_aside/<time>/.
#   3. copies the repo's migrations and hooks beside PocketBase
#   3b. copies infra/caddy/chief.caddy to /etc/caddy/azbolt/ and reloads Caddy
#      (only if it changed and validates; otherwise the old file is put back)
#   4. backs up pb_data, restarts PocketBase (it applies any migration not
#      yet run) and waits for it to answer (restart-chief-pb.sh)
#   5. lists the last migrations the database has run
#
# Safe to re-run. Migrations that have already run are not run again.
set -euo pipefail

REPO_DIR="${AZBOLT_REPO_DIR:-/srv/azbolt}"
PB_ROOT=/var/lib/azbolt/chief-pb
STAMP="$(date -u +%Y%m%d-%H%M%S)"

echo "==> 1. building and publishing the site"
bash "$REPO_DIR/infra/deploy/build-on-vps.sh" chief

echo "==> 2. checking PocketBase's migrations folder for files not in the repo"
moved=0
for f in "$PB_ROOT"/pb_migrations/*.js; do
	[ -e "$f" ] || continue
	name="$(basename "$f")"
	if [ ! -e "$REPO_DIR/infra/pocketbase/pb_migrations/$name" ]; then
		mkdir -p "$PB_ROOT/set_aside/$STAMP"
		mv "$f" "$PB_ROOT/set_aside/$STAMP/"
		echo "    set aside: $name"
		moved=$((moved + 1))
	fi
done
[ "$moved" -eq 0 ] && echo "    none"

echo "==> 3. copying migrations and hooks"
cp "$REPO_DIR"/infra/pocketbase/pb_migrations/*.js "$PB_ROOT/pb_migrations/"
cp "$REPO_DIR"/infra/pocketbase/pb_hooks/*.js "$PB_ROOT/pb_hooks/"

echo "==> 3b. updating Caddy (security headers, admin door)"
CADDY_SRC="$REPO_DIR/infra/caddy/chief.caddy"
CADDY_DST=/etc/caddy/azbolt/chief.caddy
if [ -f "$CADDY_SRC" ] && [ -d "$(dirname "$CADDY_DST")" ]; then
	if cmp -s "$CADDY_SRC" "$CADDY_DST"; then
		echo "    unchanged"
	else
		[ -f "$CADDY_DST" ] && cp "$CADDY_DST" "$CADDY_DST.bak-$STAMP"
		cp "$CADDY_SRC" "$CADDY_DST"
		if caddy validate --config /etc/caddy/Caddyfile >/dev/null 2>&1; then
			systemctl reload caddy
			echo "    updated and reloaded"
		else
			echo "    !! new Caddy file failed validation; putting the old one back"
			[ -f "$CADDY_DST.bak-$STAMP" ] && cp "$CADDY_DST.bak-$STAMP" "$CADDY_DST"
			caddy validate --config /etc/caddy/Caddyfile || true
		fi
	fi
else
	echo "    skipped ($CADDY_DST not found)"
fi

echo "==> 4. backing up and restarting PocketBase"
bash "$REPO_DIR/infra/deploy/restart-chief-pb.sh"

echo "==> 5. last migrations run"
python3 - <<'PY'
import sqlite3
c = sqlite3.connect('/var/lib/azbolt/chief-pb/pb_data/data.db')
for (f,) in list(c.execute('select file from _migrations order by applied'))[-4:]:
    print('    ' + f)
PY

echo "==> done. Open the site in a private window, or press Ctrl+Shift+R:"
echo "    the app caches itself, so a normal refresh can show the old version."
