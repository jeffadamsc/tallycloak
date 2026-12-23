# Tallycloak on lurch

[tallycloak.jeffadamsc.com](https://tallycloak.jeffadamsc.com/) is open for registration. Password accounts work without a Google client. The database lives in the `tallycloak_roster` Docker volume on `lurch`. The Mac launcher and hosted service use independent databases.

Cloudflare handles public TLS and sends requests through the dedicated `tallycloak` tunnel. The connector and Node communicate over `127.0.0.1:4173` on the same Linux machine. Keep that port on loopback. Docker uses the host network to reach the same loopback interface as the systemd service.

Hosted mode requires a canonical HTTPS `TALLYCLOAK_PUBLIC_ORIGIN` without a trailing slash. The connector must retain the public Host and supply the visitor's [scheme from Cloudflare](https://developers.cloudflare.com/fundamentals/reference/http-headers/#x-forwarded-proto). The app rejects other hosts and missing or ambiguous schemes. HTTP gets a permanent redirect to the fixed HTTPS origin with the path and query intact. HTTPS enables HSTS for one year and secure cookies. This configuration applies only to this hostname.

## Update the app

From a clean checkout of the release, run the tests and build locally with Node 24.12+ and npm. Copy only committed build inputs to the existing deployment directory. Leave credentials and databases on their respective machines.

```sh
npm ci
npm run build
git archive HEAD .dockerignore compose.yaml deploy package.json package-lock.json tsconfig.json LICENSE.md THIRD_PARTY_NOTICES.txt apps packages assets tools/build.mjs |
  ssh lurch 'cd /opt/tallycloak && tar -xf -'
ssh lurch 'cd /opt/tallycloak && docker compose build --pull app'
sha=$(shasum -a 256 dist/main.js | cut -d' ' -f1)
ssh lurch "docker run --rm --network none tallycloak-app sh -c 'echo $sha dist/main.js | sha256sum -c -'" &&
  ssh lurch 'cd /opt/tallycloak && docker compose up -d --wait'
node tools/verify-hosted.mjs
```

The last command uses local Playwright Chromium. It checks the redirect, certificate validation, HSTS, session and roster access, JavaScript, CSS and favicon hashes, the favicon link and both account forms. It never submits the forms. Run `npx playwright install chromium` first if the browser is missing.

For status, run `docker compose ps` in `/opt/tallycloak`, `systemctl status tallycloak-tunnel.service` and `cloudflared tunnel info tallycloak` on the host. Docker starts the app after reboot unless explicitly stopped. The tunnel starts independently through systemd.

## Tunnel setup and recovery

The existing locally managed tunnel has a proxied DNS record pointing to its UUID under `cfargotunnel.com`. Application releases reuse this route. Keep the tunnel JSON on `lurch` under the account that created it. The unit passes it to the connector using systemd credentials. Keep the JSON private and outside the release directory.

To restore the service files on `lurch` with the existing credentials, run the following in `/opt/tallycloak`.

```sh
sudo install -D -m 644 deploy/tunnel.yml /etc/tallycloak/tunnel.yml
sudo install -m 644 deploy/tallycloak-tunnel.service /etc/systemd/system/
cloudflared tunnel --config /etc/tallycloak/tunnel.yml ingress validate
sudo systemctl daemon-reload
sudo systemctl enable tallycloak-tunnel.service
sudo systemctl restart tallycloak-tunnel.service
```

If the record is missing, use a Cloudflare client authenticated for `jeffadamsc.com` to run `cloudflared tunnel route dns 03ae1fea-4055-4dab-87fd-0198858e7909 tallycloak.jeffadamsc.com`. For a replacement tunnel, update the UUID in both deployment files and the DNS route together.

## Optional Google sign-in

Register `https://tallycloak.jeffadamsc.com/v1/google/callback` with a Google OAuth web application client. On `lurch`, place `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as separate `NAME=value` lines in `/opt/tallycloak/.env.google` with mode `0600`. Run `docker compose up -d --force-recreate --wait` there. Both variables must be present. Google and password accounts have independent rosters.

## Pack management

The first person to register on a fresh hosted database has ordinary player permissions. To grant shared pack management to a verified player, obtain their account ID from the signed-in `/v1/session` response (`user.id`). Verify the ID with the intended player before making changes. In `/opt/tallycloak` on the host, replace `PLAYER_UUID` below. Change `manager=1` to `manager=0` to revoke access. Refresh the page after the change.

```sh
docker compose exec -T app node --input-type=module - PLAYER_UUID <<'NODE'
import { DatabaseSync } from "node:sqlite";
const db = new DatabaseSync(".data/tallycloak.sqlite");
const result = db.prepare("UPDATE players SET manager=1 WHERE id=?").run(process.argv[2]);
if (result.changes !== 1) throw Error("Account ID not found");
db.close();
NODE
```

## Back up the hosted database

Use a private directory outside the checkout. On `lurch`, run the following in `/opt/tallycloak` to take a consistent SQLite backup while the app runs.

```sh
umask 077
mkdir -p "$HOME/tallycloak-backups"
docker compose exec -T app node --input-type=module -e '
  import { DatabaseSync, backup } from "node:sqlite";
  import { createReadStream, unlinkSync } from "node:fs";
  import { pipeline } from "node:stream/promises";
  const db = new DatabaseSync(".data/tallycloak.sqlite", { readOnly: true });
  const file = ".data/" + crypto.randomUUID() + ".sqlite";
  await backup(db, file);
  db.close();
  try { await pipeline(createReadStream(file), process.stdout); }
  finally { unlinkSync(file); }
' > "$HOME/tallycloak-backups/$(date +%Y%m%d-%H%M%S).sqlite"
```

Protect backups like the live database. They contain every player's saves, password hashes and sessions. For recovery, stop the app, preserve the old volume, and restore a verified snapshot into an empty volume as `tallycloak.sqlite` owned by the container's `node` user. Keep old SQLite journals with their original database. Avoid `docker compose down -v` because it deletes the volume.
