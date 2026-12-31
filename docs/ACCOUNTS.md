# Optional accounts and Google sign-in

Accounts are an extra. Every price, history, comparison and tool works without one, and My town stays a setting of the
device. An account adds My markets, My alerts and Saved reports, the same on every device.

## How it works

```text
adikenaadi.com (Pages)  ── credentialed fetch ──►  api.adikenaadi.com (the existing Worker)  ──►  D1
        │                                                   ▲
        └── /auth/google/start ──► accounts.google.com ──► /auth/google/callback
```

- **Sign-in:** OpenID Connect authorization-code flow with PKCE, state and nonce (`api/src/accounts/google.ts`). The Worker
  checks the ID token's signature, issuer, audience, expiry and nonce. Scope: `openid email profile`. Google's tokens are not stored.
- **Session:** a random token in a `__Host-` cookie (HttpOnly, Secure, SameSite=Lax); D1 holds only its SHA-256. It ends 30 days
  after last use. Sign-out and account deletion end it on the server.
- **Why a second API address:** browsers do not send a SameSite cookie from `adikenaadi.com` to `workers.dev`, a different site.
  Public price requests keep using the existing address.
- **Access:** every private query is bound to the user id from the verified session. Changes also need the site's `Origin`.
- **Limits:** 100 sign-in steps per network address per 10 minutes (mobile networks share addresses), 300 changes per person per
  hour, 50 markets, 50 alerts and 50 reports per account.
- **Guests:** no request is made to the account API unless this browser has signed in before.
- **Markets and varieties** are keys of the site's own catalogue (`MARKET_PLACES`, `VARIETIES`), checked by the API.

## Turn it on

Sign-in is off, and no account control is shown, until all of this is done. Do steps 1 to 4 before step 5.

1. **Merge to `main`.** The deploy workflow applies migration `0032_user_accounts.sql` (new tables only) and deploys the Worker.
2. **Custom domain.** Cloudflare dashboard → Workers & Pages → `ani-market-api` → Settings → Domains & Routes → Add → Custom
   domain → `api.adikenaadi.com`. The domain must be in the same Cloudflare account. Do not add `routes` to `wrangler.toml`
   without also setting `workers_dev = true`: that would switch off the current API address.
3. **Google client.** [Google Cloud console](https://console.cloud.google.com/) → Google Auth Platform:
   - Branding: app name, support email, home page `https://adikenaadi.com`, privacy policy `https://adikenaadi.com/privacy`,
     authorized domain `adikenaadi.com`.
   - Audience: External, then publish to production. While in "Testing", only listed test users can sign in.
   - Data access: `openid`, `email` and `profile` only.
   - Clients → Create client → Web application. Authorized redirect URI, exactly:
     `https://api.adikenaadi.com/api/v1/auth/google/callback`. No JavaScript origin is needed.
4. **Worker secrets** (each command asks for the value):
   ```sh
   npx wrangler secret put GOOGLE_CLIENT_ID --config api/wrangler.toml
   npx wrangler secret put GOOGLE_CLIENT_SECRET --config api/wrangler.toml
   ```
   `ACCOUNT_ORIGINS` is already in `api/wrangler.toml`. Also set `ASSISTANT_CLIENT_SALT` if it is not set; it salts the network-address fingerprints.
5. **Show it.** GitHub → repository → Settings → Variables → Actions: `VITE_ACCOUNT_API_URL` = `https://api.adikenaadi.com/api/v1`,
   then run "Deploy to Cloudflare".
6. **Check** with a real Google account on a phone and a computer: sign in on both, add a market on one, reload the other; cancel
   once; sign out; delete the account.

**Turn it off:** clear `VITE_ACCOUNT_API_URL` and redeploy. Saved data is kept.

## Local development

In a second Google client (or the same one) add the redirect URI `http://localhost:8787/api/v1/auth/google/callback`. Put
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `ACCOUNT_ORIGINS=http://localhost:5173` in `api/.dev.vars`, and
`VITE_ACCOUNT_API_URL=http://localhost:8787/api/v1` in `.env`. Run `npm run db:migrate:local`, then `npm run dev`, and open
`http://localhost:5173` (not `127.0.0.1`, which is another site to the browser).

## Not built yet

**Alert delivery.** Alerts can be saved, edited and switched off, and the page says that no message is sent. `channel = 'email'`
records a wish only. Delivery needs:
- an evaluator after each import in `api/src/scheduled.ts`, comparing new verified rates with active alerts;
- a `user_alert_deliveries` table, unique per alert and report, so a rate is never announced twice;
- an email provider or Web Push, with retries, an unsubscribe link and explicit consent;
- tests with a real inbox. Remove the "Messages are not sent yet" notice only after that.

**Subscriptions.** Nothing is sold or locked. When needed, keep entitlements in their own table keyed by `users.id`
(for example `user_entitlements`), written only by a payment provider's verified webhook, and checked apart from sign-in.

**Another sign-in provider.** `user_identities` holds one row per provider account; add a module like `google.ts` and its two routes.

## Analytics

`frontend/src/services/track.ts` can send only these names, with an optional reason (`menu`, `markets`, `alerts`, `reports`):
`signin_cta_clicked`, `google_auth_started`, `signin_completed`, `signin_failed`, `my_markets_opened`, `favourite_added`,
`favourite_removed`, `alert_setup_started`, `alert_setup_completed`, `report_saved`. Names, emails, ids, markets and prices are never sent.
If the site's tag is a `GTM-` container, add a trigger for these events there.
