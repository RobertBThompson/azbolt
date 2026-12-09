# TN12.org — VPS, DNS, and Caddy Technical Handoff

**Purpose:** Reference document for future AI-assisted administration, deployment, troubleshooting, and expansion of applications hosted on the TN12 VPS.

**Domain registrar:** Dynadot  
**Primary domain:** tn12.org  
**VPS IPv4:** `155.138.240.74`  
**VPS IPv6:** `2001:19f0:6401:047a:5400:06ff:fee6:6595`  
**Operating system:** Linux (Ubuntu-based environment)  
**Web server / reverse proxy:** Caddy  
**Primary application directory:** `/var/www/`

---

# 1. Critical instructions for future AI assistance

This server already hosts several applications. Changes must be incremental and must preserve existing services.

**Do not assume a port belongs to an application merely because it is occupied.** Identify the process, systemd service, working directory, and application before configuring a reverse proxy.

Before changing anything:

1. Inspect the current Caddyfile.
2. Inspect the relevant application-specific Caddy configuration.
3. Identify the application listening port.
4. Identify the systemd service and application directory.
5. Back up any configuration that will be modified.
6. Make the smallest necessary change.
7. Run Caddy formatting and validation.
8. Reload Caddy only after successful validation.
9. Verify the application through its actual domain.

Never overwrite the main Caddyfile simply to add a new application.

Never remove, replace, or reorganize existing application configurations without an explicit reason.

Do not assume that a PocketBase backend is the application frontend.

Do not enter Caddy directives directly into the Linux shell. Edit them inside the appropriate `.caddy` file or use a shell command that writes the content to that file.

The user expects existing services to remain operational.

# 2. Domain and DNS architecture

The domain `tn12.org` was purchased through Dynadot.

Dynadot DNS is configured to direct the domain and wildcard subdomains to the VPS.

## DNS records

| Type | Host | Value |
|---|---|---|
| A | @ | `155.138.240.74` |
| AAAA | @ | `2001:19f0:6401:047a:5400:06ff:fee6:6595` |
| A | * | `155.138.240.74` |
| AAAA | * | `2001:19f0:6401:047a:5400:06ff:fee6:6595` |

The wildcard records allow new subdomains to resolve to the VPS without creating individual DNS records.

Examples:

- chief.tn12.org
- lip.tn12.org
- books.tn12.org
- tools.tn12.org
- qc.tn12.org

A new subdomain still requires a corresponding Caddy site configuration.

The wildcard DNS record does not automatically create a website or configure HTTPS. Caddy must have a matching site block.

## DNS verification

Use:

```bash
dig +short A chief.tn12.org
dig +short AAAA chief.tn12.org
```

Expected IPv4:

```text
155.138.240.74
```

Expected IPv6:

```text
2001:19f0:6401:47a:5400:6ff:fee6:6595
```

The shortened IPv6 representation is equivalent to the full address.

# 3. Caddy architecture

Caddy is the central reverse proxy and HTTPS manager.

**Main configuration:**

```text
/etc/caddy/Caddyfile
```

**Application-specific configurations:**

```text
/etc/caddy/azbolt/
```

The main Caddyfile imports the individual application configurations:

```caddy
import /etc/caddy/azbolt/*.caddy
```

This is an important architectural decision.

Each application should have its own `.caddy` configuration file. The main Caddyfile should contain the primary site definitions and the import statement.

For example:

```text
/etc/caddy/
    Caddyfile

    azbolt/
        chief.caddy
        lip.caddy
        other-app.caddy
```

Only files matching `*.caddy` are imported. Files ending in `.bak`, `.disabled`, or `.caddy.bak` are not included by that import pattern.

## Caddy responsibilities

Caddy provides:

- HTTPS termination.
- Automatic TLS certificate acquisition and renewal.
- Hostname-based reverse proxy routing.
- Static website hosting.
- Compression.
- HTTP security headers.
- Cache-control headers.
- Application-specific access logging.

Do not introduce a second web server or expose application ports publicly when Caddy can handle the traffic.

# 4. Main Caddy configuration

The main Caddyfile was originally:

```caddy
155.138.240.74.nip.io {
    @allowed remote_ip 136.226.0.0/16 134.199.42.116

    handle @allowed {
        reverse_proxy localhost:8090
    }

    handle {
        respond "Access denied" 403
    }
}

cloud.155.138.240.74.nip.io {
    reverse_proxy localhost:8081
}

import /etc/caddy/azbolt/*.caddy
```

The incorrect standalone Chief proxy block that was temporarily added to this file was subsequently removed. Chief is routed through its application-specific configuration.

The current expected arrangement retains the original two site definitions and the import statement.

## Existing services

### 155.138.240.74.nip.io

Routes to:

```text
localhost:8090
```

This is the existing PocketBase service previously associated with Q-Bert.

Access restriction:

```caddy
@allowed remote_ip 136.226.0.0/16 134.199.42.116
```

Requests from allowed addresses are proxied. Other requests receive HTTP 403.

Important security consideration: the PocketBase process on port 8090 was observed listening on all interfaces (`*:8090`). The Caddy IP restriction only protects requests passing through that Caddy hostname. Verify the VPS firewall and provider firewall to ensure direct access to port 8090 cannot bypass the restriction.

### cloud.155.138.240.74.nip.io

Routes to:

```text
localhost:8081
```

This is the existing Nextcloud installation.

Nextcloud is installed through Snap and uses its Apache service.

Do not change its Apache configuration or Caddy proxy without identifying the purpose of the change.

# 5. Chief application

**Public address:**

```text
https://chief.tn12.org
```

The Chief application is successfully deployed and its new domain has been confirmed working.

## Chief frontend

Application directory:

```text
/var/www/azbolt/chief
```

This is a static SvelteKit/PWA deployment.

It is not served by a separate Node process.

The frontend contains:

- SvelteKit compiled assets.
- `_app/immutable/` resources.
- Static application files.
- `200.html` fallback.
- Service worker.
- Web manifest.
- Application icons.
- Game-related resources.

There is another directory:

```text
/var/www/chief
```

This contains an older application structure and is not the active frontend directory used by the current Chief Caddy configuration.

Do not confuse the two directories.

## Chief backend

Service:

```text
azbolt-chief-pb.service
```

Systemd definition:

```text
/etc/systemd/system/azbolt-chief-pb.service
```

Executable:

```text
/usr/local/bin/pocketbase
```

Working directory:

```text
/var/lib/azbolt/chief-pb
```

Data directory:

```text
/var/lib/azbolt/chief-pb/pb_data
```

Startup command:

```bash
/usr/local/bin/pocketbase serve --http=127.0.0.1:8091 --dir=/var/lib/azbolt/chief-pb/pb_data
```

Backend port:

```text
127.0.0.1:8091
```

PocketBase is intentionally bound to loopback.

## Chief Caddy configuration

File:

```text
/etc/caddy/azbolt/chief.caddy
```

The configuration serves both the new domain and the original nip.io address:

```text
chief.tn12.org
chief.155.138.240.74.nip.io
```

The configuration handles requests as follows:

| Request | Destination |
|---|---|
| `/api/*` | PocketBase 127.0.0.1:8091 |
| `/_/*` | PocketBase 127.0.0.1:8091 |
| Everything else | Static frontend |

Static root:

```text
/var/www/azbolt/chief
```

The configuration also provides:

- Zstandard and gzip compression.
- Precompressed Brotli and gzip static files.
- Long-lived immutable caching for `_app/immutable/*`.
- No-cache headers for service worker and manifest files.
- SPA/static fallback using `try_files`.
- Security headers.
- Dedicated application logging.

Chief's dedicated log:

```text
/var/log/caddy/azbolt-chief.log
```

**Important:** Future AI assistance should preserve this arrangement. The Chief frontend and backend are deliberately served under the same origin.

# 6. Azbolt LIP application

**Intended public address:**

```text
https://lip.tn12.org
```

LIP is a SvelteKit application served through Node.js.

## LIP application location

```text
/var/www/azbolt/lip
```

Node executable:

```text
/usr/bin/node
```

Application entry point:

```text
/var/www/azbolt/lip/index.js
```

## Systemd service

Service:

```text
azbolt-lip.service
```

Definition:

```text
/etc/systemd/system/azbolt-lip.service
```

Configuration:

```ini
[Unit]
Description=AZBOLT LIP (SvelteKit adapter-node)
After=network.target

[Service]
Type=simple
User=www-data
WorkingDirectory=/var/www/azbolt/lip
Environment=NODE_ENV=production
Environment=PORT=3003
Environment=HOST=127.0.0.1
Environment=BODY_SIZE_LIMIT=2M
EnvironmentFile=-/etc/azbolt/lip.env
ExecStart=/usr/bin/node /var/www/azbolt/lip/index.js
Restart=on-failure
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/www/azbolt/lip

[Install]
WantedBy=multi-user.target
```

The service is running under `www-data` and listens on:

```text
127.0.0.1:3003
```

The optional environment file is:

```text
/etc/azbolt/lip.env
```

## LIP Caddy configuration

The previous test configuration was:

```text
/etc/caddy/azbolt/lip-test.caddy
```

It listened on port 8080 and reverse proxied to port 3003.

Its old configuration was designed for plain HTTP testing and explicitly documented that service workers require HTTPS or localhost.

A production configuration was proposed at:

```text
/etc/caddy/azbolt/lip.caddy
```

The intended production configuration is:

```caddy
lip.tn12.org {
    encode zstd gzip

    @immutable path /_app/immutable/*
    header @immutable Cache-Control "public, max-age=31536000, immutable"

    @no-cache path /sw.js /registerSW.js /manifest.webmanifest
    header @no-cache Cache-Control "no-cache, no-store, must-revalidate"

    reverse_proxy 127.0.0.1:3003

    header {
        X-Content-Type-Options nosniff
        Referrer-Policy strict-origin-when-cross-origin
    }
}
```

**Deployment status:** The production migration instructions were provided, but execution and successful validation have not yet been confirmed in this handoff.

Before modifying LIP, inspect:

```bash
ls -lah /etc/caddy/azbolt/
cat /etc/caddy/azbolt/lip.caddy
```

If production migration has not been completed, the old `lip-test.caddy` configuration may still be active and listening through Caddy on port 8080.

The intended migration is:

1. Back up `lip-test.caddy`.
2. Create `lip.caddy`.
3. Rename `lip-test.caddy` to `lip-test.caddy.disabled`.
4. Validate Caddy.
5. Reload Caddy.
6. Test `https://lip.tn12.org`.

Do not assume the migration has been completed without inspecting the directory.

# 7. Known VPS listeners and ports

The following was observed using:

```bash
ss -ltnp
```

| Port | Listening address | Service | Purpose |
|---:|---|---|---|
| 22 | All interfaces | SSH | VPS administration |
| 53 | Loopback | systemd-resolve | Local DNS resolution |
| 80 | All interfaces | Caddy | HTTP |
| 443 | All interfaces | Caddy | HTTPS |
| 2019 | 127.0.0.1 | Caddy | Admin API |
| 3003 | 127.0.0.1 | Node | Azbolt LIP |
| 8080 | All interfaces | Caddy | Previous LIP HTTP test configuration; verify current state |
| 8081 | All interfaces | Apache/httpd | Nextcloud |
| 8090 | All interfaces | PocketBase | Existing Q-Bert-associated service |
| 8091 | 127.0.0.1 | PocketBase | Chief backend |

**Port 3003 belongs to Azbolt LIP. It does not belong to Chief.**

The Chief frontend is static, while its PocketBase backend runs on 8091.

This distinction is particularly important when adding domains.

# 8. Standard commands for administration

## Inspect the main Caddyfile

```bash
cat /etc/caddy/Caddyfile
```

## Inspect application-specific configurations

```bash
ls -lah /etc/caddy/azbolt/
```

Example:

```bash
cat /etc/caddy/azbolt/chief.caddy
cat /etc/caddy/azbolt/lip.caddy
```

## Back up a configuration

```bash
cp -a /etc/caddy/Caddyfile /etc/caddy/Caddyfile.backup
```

For application-specific configuration:

```bash
cp -a /etc/caddy/azbolt/chief.caddy /etc/caddy/azbolt/chief.caddy.bak
```

## Format the main Caddyfile

```bash
caddy fmt --overwrite /etc/caddy/Caddyfile
```

## Format an application configuration

```bash
caddy fmt --overwrite /etc/caddy/azbolt/chief.caddy
```

## Validate the complete Caddy configuration

```bash
caddy validate --config /etc/caddy/Caddyfile
```

Validation must succeed before reloading.

## Reload Caddy

```bash
systemctl reload caddy
```

## Check Caddy status

```bash
systemctl status caddy
```

## Inspect Caddy logs

```bash
journalctl -u caddy -n 100 --no-pager
```

Follow logs:

```bash
journalctl -u caddy -f
```

## Inspect listeners

```bash
ss -ltnp
```

## List application processes

```bash
ps -eo pid,ppid,user,args | grep -E 'node|npm|pnpm|vite|svelte|bun' | grep -v grep
```

## Inspect systemd application services

```bash
systemctl list-units --type=service --all
```

## Inspect a specific service

```bash
systemctl cat azbolt-lip.service
systemctl cat azbolt-chief-pb.service
```

# 9. Testing a new domain

After adding a domain to DNS and Caddy, use a staged verification process.

## A. Check DNS

```bash
dig +short A newapp.tn12.org
dig +short AAAA newapp.tn12.org
```

## B. Test the application locally

For a Node application:

```bash
curl -I http://127.0.0.1:PORT
```

For PocketBase, test its intended local endpoint.

## C. Test Caddy without relying on public DNS

```bash
curl -skI --resolve newapp.tn12.org:443:127.0.0.1 https://newapp.tn12.org/
```

This directs the request to local Caddy while preserving the requested hostname.

## D. Test the public domain

```bash
curl -I https://newapp.tn12.org/
```

## E. Test in a browser

Visit the HTTPS URL and verify that the expected application loads.

A successful HTTP 200 response alone does not establish that the correct application was served. Verify the actual page.

# 10. Adding future applications

The standard process for adding another application is:

1. Deploy the application to its own directory.
2. Identify its actual service and local listening port.
3. Confirm that the service is listening on loopback when it is intended to be private.
4. Create a separate Caddy configuration under `/etc/caddy/azbolt/`.
5. Use the application's new subdomain.
6. Configure reverse proxy or static-file serving as appropriate.
7