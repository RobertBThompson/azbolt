# VPS bootstrap (one time)

```bash
# Directories
sudo mkdir -p /var/www/azbolt/{chief,chaim,lip,peace,tithe}
sudo mkdir -p /etc/caddy/azbolt /etc/azbolt /var/log/caddy
# The caddy user must own the log dir, or `systemctl reload caddy` fails
# with "permission denied" WHILE `caddy validate` still reports success —
# validation parses config without touching the filesystem.
sudo chown caddy:caddy /var/log/caddy
sudo chown -R deploy:www-data /var/www/azbolt

# Caddy fragments
sudo cp infra/caddy/*.caddy /etc/caddy/azbolt/
# Add to /etc/caddy/Caddyfile, once:
#   import /etc/caddy/azbolt/*.caddy
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy

# LIP service
sudo cp infra/deploy/azbolt-lip.service /etc/systemd/system/
printf 'PUBLIC_SUPABASE_URL=...\nPUBLIC_SUPABASE_ANON_KEY=...\nSUPABASE_SERVICE_ROLE_KEY=...\n' \
  | sudo tee /etc/azbolt/lip.env >/dev/null
sudo chmod 600 /etc/azbolt/lip.env
sudo chown www-data:www-data /etc/azbolt/lip.env
sudo systemctl daemon-reload
sudo systemctl enable --now azbolt-lip
```

## PocketBase for Chief (one time)

Chief's backend is a second PocketBase instance on 127.0.0.1:8091, kept
separate from the one already on 8090 — the two have no reason to share a
database, a backup schedule or an admin account, and an instance costs
about 40MB.

```bash
# Binary
sudo mkdir -p /var/lib/azbolt/chief-pb/{pb_migrations,pb_hooks,backups}
cd /tmp
curl -sSL -o pb.zip https://github.com/pocketbase/pocketbase/releases/latest/download/pocketbase_linux_amd64.zip
sudo unzip -o pb.zip pocketbase -d /usr/local/bin/
sudo chmod +x /usr/local/bin/pocketbase
sudo chown -R deploy:www-data /var/lib/azbolt/chief-pb

# Schema and server-side checks: copy them once by hand; every later
# deploy of chief syncs them and restarts PocketBase (infra/deploy/restart-chief-pb.sh)
cp infra/pocketbase/pb_migrations/*.js /var/lib/azbolt/chief-pb/pb_migrations/
cp infra/pocketbase/pb_hooks/*.js /var/lib/azbolt/chief-pb/pb_hooks/

# Let the deploy user stop and start this one service, nothing else
echo 'deploy ALL=(root) NOPASSWD: /usr/bin/systemctl stop azbolt-chief-pb, /usr/bin/systemctl start azbolt-chief-pb' \
  | sudo tee /etc/sudoers.d/azbolt-chief-pb >/dev/null
sudo chmod 440 /etc/sudoers.d/azbolt-chief-pb

# Service (starts with --migrationsDir and --hooksDir)
sudo cp infra/deploy/azbolt-chief-pb.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now azbolt-chief-pb
systemctl is-active azbolt-chief-pb

# Caddy fragment now proxies /api and /_/ to it
./infra/caddy/generate.sh
sudo cp infra/caddy/*.caddy /etc/caddy/azbolt/
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Then open `https://chief.155.138.240.74.nip.io/_/` and create the superuser
account. This is PocketBase's own admin login, separate from any app user.
The collections are already there: PocketBase applied the migrations when
it started. Do not import `infra/pocketbase/chief-collections.json` or run
`apply-collections.py`; both are the older one-off setup and are
superseded by the migrations.

### Every release

Order matters: the database first, then the app that needs it. The deploy
workflow (and `infra/deploy/deploy.sh chief`) does this for you:

1. syncs `infra/pocketbase/pb_migrations` and `pb_hooks` into
   `/var/lib/azbolt/chief-pb/`,
2. runs `infra/deploy/restart-chief-pb.sh` on the VPS: stop PocketBase, keep a
   dated copy of `pb_data` in `backups/` (last 10), start it again (new
   migrations are applied as it starts) and wait for `/api/health`,
3. only then syncs the new static build.

If PocketBase does not come back healthy the deploy stops before the app is
replaced. To undo a migration, stop the service and run
`pocketbase migrate down 1 --dir=/var/lib/azbolt/chief-pb/pb_data --migrationsDir=/var/lib/azbolt/chief-pb/pb_migrations`,
or restore the newest backup tarball.

### Hardening Chief (9 Dec 2026)

Three changes ship together. Nothing here touches the VPS by itself; apply it
once, in this order or any other (each part works without the others).

**1. Caddy: security headers, a content policy, and a closed admin door.**
`infra/caddy/chief.caddy` now sends HSTS, a Content-Security-Policy,
Permissions-Policy, Cross-Origin-Opener-Policy and `frame-ancestors`. It is
generated: the source is `infra/caddy/chief.extra.caddy` (run
`./infra/caddy/generate.sh` after editing it). To apply:

```bash
sudo cp infra/caddy/chief.caddy /etc/caddy/azbolt/chief.caddy
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Check it: `curl -sI https://chief.155.138.240.74.nip.io/ | grep -iE 'content-security|strict-transport'`
shows both, and `curl -s -o /dev/null -w '%{http_code}\n' https://chief.155.138.240.74.nip.io/_/`
prints `403`.

The content policy keeps scripts to Chief's own files plus the one inline
start-up script SvelteKit writes into `200.html`. That script is allowed by
its hash, which the build puts into the page as a `<meta>` policy
(`kit.csp` in `apps/chief/svelte.config.js`). So deploy the app build that
carries it; an older build still works (it has no script policy). `style=""`
attributes are allowed (`'unsafe-inline'` for attributes only, not for
`<style>` elements); everything else is same-origin, plus `data:` and
`blob:` for images.

**2. The PocketBase dashboard (`/_/`) and superuser sign-in are closed to the
internet.** Only addresses in `CHIEF_ADMIN_IPS` pass; the default is the
server itself, so by default nobody remote does. You still reach the
dashboard, through an SSH tunnel, which comes in on the server and needs no
address setting:

```bash
ssh -L 9091:127.0.0.1:8091 root@155.138.240.74
# leave that running, then open http://localhost:9091/_/
```

(Local port 9091, not 8091: the PocketBase on your own PC already holds 8091,
and a tunnel to the same port would fail with "address already in use".)

The cost of the tunnel is one extra step each time you open the dashboard.
The cost of an allowlist alone is that a home or phone address changes. If
you want a fixed address to be let in as well, put it in Caddy's environment
and restart (a reload does not re-read the environment):

```bash
sudo systemctl edit caddy
#   [Service]
#   Environment="CHIEF_ADMIN_IPS=127.0.0.1 ::1 203.0.113.7"
sudo systemctl restart caddy
```

To open the dashboard to everyone again, as it was, set
`CHIEF_ADMIN_IPS="0.0.0.0/0 ::/0"`. The Chief app itself (`/api/` for
ordinary accounts) is not affected by any of this.

**3. PocketBase: waves 29 and 30.** Both apply by themselves when PocketBase
starts, which is what a normal deploy already does
(`infra/deploy/deploy.sh chief`, or copy `infra/pocketbase/pb_migrations`
to `/var/lib/azbolt/chief-pb/pb_migrations/` and run
`infra/deploy/restart-chief-pb.sh`). Wave 29 is Notes; wave 30
(`1794608000_chief_wave30.js`) does three things:

- **Sign-in lasts 7 days** instead of 30. Chief renews it every time it opens
  and when it comes back to the front after 6 hours, so anyone who opens it
  at least weekly stays signed in. Tokens already issued keep the 30 days
  they were given until they are renewed.
- **Rate limits are switched on** (they are off by default): sign-in 10 a
  minute per address before signing in and 30 after (token renewal); creating
  records 30 per 10 seconds; everything else under `/api/` 600 per 10 seconds.
  Past the limit PocketBase answers `429` for the rest of that window.
- **PocketBase reads the visitor's address from `X-Forwarded-For`**, which
  Caddy sets. Without this every visitor would share one address, and so one
  limit. It is safe because PocketBase listens on `127.0.0.1:8091` behind
  Caddy; never expose that port directly.

Check: `curl -s -o /dev/null -w '%{http_code}\n' https://chief.155.138.240.74.nip.io/api/health`
prints `200`, and the dashboard (through the tunnel) shows Settings → Application
→ "Rate limiting" on. To undo wave 30 only:
`pocketbase migrate down 1 --dir=/var/lib/azbolt/chief-pb/pb_data --migrationsDir=/var/lib/azbolt/chief-pb/pb_migrations`
(stop the service first, as for any migration down; PocketBase asks before it
reverts).

### API rules

Every collection carries explicit list/view/create/update/delete rules
scoped to `owner = @request.auth.id`, written per collection rather than
left open. Chief's original Firestore had rules on exactly one collection
and nothing else, which is the mistake this is guarding against. A new
collection with blank rules is superuser-only, not public — but do not
rely on that as the policy; write the rules.

## Note on nip.io and TLS

Caddy will try to issue a Let's Encrypt certificate for each
`*.155.138.240.74.nip.io` name. nip.io resolves fine, so HTTP-01 works, but
Let's Encrypt rate-limits per registered domain and `nip.io` is shared
across everyone using it — issuance can fail for reasons that have nothing
to do with this server. If that happens, use Caddy's internal CA
(`tls internal`) for the test sites, and move to a real domain before
anything public.
