# Portfolio verification service

The portfolio at `/lunarvow-united/` is publicly viewable after one Cloudflare
Turnstile check. Any visitor who passes it receives the key and can copy the
contents. The encrypted publication is unchanged. The separate `/lunarvow/`
archive keeps its password, passkeys, existing key and IP guard.

## Release

For a read-only check before a content release, run **Deploy portfolio verification**
on `main` with **check_only** enabled or use
`node cloudflare/deploy-verification.mjs --check` in the authorised release environment.
It verifies the current Worker deployment, binding types and archive identifier.
It leaves both sites unchanged. A successful check confirms read access only.

1. In the relevant Cloudflare account, create a short-lived API token with
   **Account → Workers Scripts → Edit** and **Account → Turnstile → Edit**.
   Restrict it to the account in `deployment.json`. Do not use a global key.
2. Save the token in the repository's GitHub Actions secrets under
   `CLOUDFLARE_API_TOKEN`. Run **Deploy portfolio verification** manually from
   `main`. Only the release step receives the token. Remove the secret and
   revoke the temporary token after a successful release.
3. Confirm that the public configuration request succeeds, then publish the
   updated GitHub Pages gate on `main` in `docs/`. Open the homepage and a
   direct link to `skills.html?lang=zh-HK` in a new browser profile. Normal
   navigation should not ask for another verification.

For local release with the token supplied through a private environment, run
the same commands as the release job.

```sh
pnpm --dir cloudflare install --frozen-lockfile
node --test cloudflare/test/*.test.mjs
node scripts/build-access-worker.cjs
node cloudflare/deploy-verification.mjs
```

The release script checks the existing Worker and stages a version with strict
binding inheritance. It creates or reuses a dedicated Managed widget for
`bernie8026.github.io`. The site key is public. The widget secret remains in
a Worker secret binding. No namespace migrations, secret exports or archive
re-encryption are needed. It verifies the staged bindings and reactivates the
previous version if the live configuration check fails and no other deployment
has intervened. For a manual rollback, restore both the previous Worker version
and the corresponding GitHub Pages entry points. A rollback cannot revoke
keys that visitors already obtained.

## Runtime

A GET to `/v1/portfolio/verification` returns the public widget settings.
The browser submits a one-time token and the portfolio generation to the same
route via POST. Cloudflare Siteverify must report success for the exact hostname,
the `portfolio_open` action and the same generation in `cdata`. Tokens expire
after five minutes. No provider response, credential or raw IP is logged by the
handler. Failed or unavailable checks cannot release any key. A separate rate
budget allows 20 verification submissions per minute per IP pseudonym without
changing either site's stored password counters.

Configuring either `PORTFOLIO_TURNSTILE_SITEKEY` (text) or
`PORTFOLIO_TURNSTILE_SECRET` (secret) disables portfolio password and WebAuthn
endpoints. Both are required to verify a visitor. Without either binding, the
shared Worker maintains compatibility with the older, credential-based
deployment. The new browser gate never falls back to credentials.

Each normalized client IP maps to a separate SQLite Durable Object through a
server-secret HMAC. Existing cooldowns and permanent blocks are preserved and
can still be cleared by the owner. The Worker uses Cloudflare's
`CF-Connecting-IP`, ignores browser-supplied IP overrides, and does not log
request bodies, credentials, keys, or raw IPs.

Deployment metadata is recorded in `deployment.json`. It is descriptive API metadata, not a Wrangler configuration. Build the maintained WebAuthn dependency with `node scripts/build-access-worker.cjs` and upload only its `.private/passkey-worker.mjs` bundle using the connected Cloudflare API. Create each SQLite class with its recorded migration only on first upload; subsequent uploads preserve both namespaces and all secret bindings. Enable the production workers.dev subdomain and disable preview URLs. Never upload the test harness.

Secrets belong in Cloudflare Worker secret bindings. The private local backup is `../lunarvow-private/cloudflare-access.json`, outside this repository, with file mode 0600. It holds the archive key, its generation identifier, IP HMAC key, and an independent owner recovery credential. Keep the saved website passwords privately when enabling password access; the independent owner credential is not a website password.
Retain any credentials required for **other** archives separately.

## Original Lunar Vow archive

The [original Lunar Vow archive](https://github.com/bernie8026/lunarvow) shares the registry, origin and owner credentials, but has a separate archive generation and wrapping key. The release script checks both existing Lunar bindings.

- `LUNAR_VAULT_ARCHIVE_ID`: the original archive's public generation ID.
- `LUNAR_VAULT_KEY_B64`: the original archive's independent wrapping key, supplied as a Worker secret. Use the private Lunar archive configuration; keep the existing portfolio key unchanged.

The human verification endpoint never returns a Lunar key. The original
site's passkey challenges remain bound to its own generation. Its optional
`LUNAR_VAULT_PASSWORD_SHA256` secret is the SHA-256 hex digest of its password.
A third, sixth or ninth password failure starts a five-minute cooldown. Ten
lifetime failures require the owner to clear that IP. A successful password
attempt does not reset the counter. These limits protect the original site.

## Owner recovery

From the repository, run `node scripts/unblock-site-ip.cjs self` to reset the public IP used by that command, or `node scripts/unblock-site-ip.cjs <IP>` to reset a known visitor IP. The script silently reads the independent owner credential from the private file and sends it in an HTTPS Authorization header. Never put that credential into a URL or commit the private file. Reload the gate afterwards.

If the private owner credential is lost, use the Cloudflare account to replace its `ADMIN_TOKEN_SHA256` secret and store the new recovery credential privately. Rotating the IP HMAC key changes all IP identities and therefore resets effective counters; preserve it during routine deployments. Rotating archive keys requires coordinated Worker and encrypted-site publication. Ordinary website builds retain the key generation and use a fresh AES-GCM IV.

## Validation

Run `node --test cloudflare/test/*.test.mjs` after installing the pinned
dependencies. The suite uses local Miniflare and SQLite. Run
`node scripts/verify-human-check.cjs` to test both workers and browser decryption
with a synthetic archive and stubbed Cloudflare challenges. The tests do not
use production credentials. The old password/passkey smoke tools are not
appropriate for a portfolio configured for human verification.

## Passkeys for the original Lunar Vow archive

Passkey registration requires an owner-issued, one-use invitation. Run `node scripts/manage-passkeys.cjs invite --open` from the repository to open the real HTTPS enrollment page. A private copy is saved as `../lunarvow-private/register-passkey.html` outside this repository. Invitations expire after 30 minutes; creating a new one invalidates previous unused invitations. The URL fragment is removed immediately by the gate, and the token is held only in memory. Invitations now use the original site’s `/lunarvow/unlock.html` entry point.

The owner confirms registration using their device or password manager. Afterwards the public “Use a passkey” button requests an explicit WebAuthn ceremony. No automatic biometric prompt is started on page load. Browser-native device selection provides iCloud Keychain, compatible security keys, or nearby-phone QR options. Required user verification may use Face ID, Touch ID, or device PIN. The server stores credential public keys and metadata, never biometric templates or a private key. The RP ID is `bernie8026.github.io`, and the expected browser origin is exactly `https://bernie8026.github.io`; a future domain change needs a planned passkey migration.

`PasskeyRegistry` is a separate SQLite Durable Object for the one owner account. Its five-minute challenges are single use, bound to the initiating IP pseudonym, origin, archive generation and ceremony type. Registration atomically consumes the invitation. Authentication verifies the signed challenge, origin, RP ID and user verification using the pinned `@simplewebauthn/server` package. Synced zero-counter credentials are supported. Existing IP locks are checked before and after signature verification. Cancelled or invalid passkey attempts do not add lifetime password failures; the 20-request/minute/IP ceremony budget limits abuse.

Run `node scripts/manage-passkeys.cjs list` to see public credential identifiers and `node scripts/manage-passkeys.cjs revoke <credentialId>` to revoke a credential. Owner administration uses the existing independent owner credential. Revocation stops future unlocks; it cannot retract data already delivered to an unlocked browser.
