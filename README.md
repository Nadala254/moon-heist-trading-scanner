# Moon Heist · Copilot Scanner

React + TypeScript + Tailwind (Vite). Deriv OAuth redirect login, Demo/Real switching, WebSocket trading, draggable AI badge, installable PWA, Play Store (TWA) ready.

## Fill these placeholders
| Where | Placeholder |
| --- | --- |
| `.env` (copy `.env.example`) | `VITE_DERIV_APP_ID`, `VITE_REDIRECT_URL` |
| `index.html`, `public/robots.txt`, `public/sitemap.xml` | `YOUR-DOMAIN.com` |
| `public/.well-known/assetlinks.json` | `package_name`, `sha256_cert_fingerprints` |

## Run
```
npm install
cp .env.example .env   # then edit
npm run dev            # local test
npm run build          # output in dist/ (deploy over HTTPS)
```
Register your app at https://api.deriv.com/dashboard. Its registered Redirect URL must equal `VITE_REDIRECT_URL`. Deriv has been changing its API and login flow, so check their current docs: `src/services/oauth.ts` reads the classic redirect (`acct1/token1/cur1`, `VRTC` = Demo, `CR` = Real).

## How it is organised
- `services/derivSocket.ts`: WebSocket client (requests and streaming subscriptions)
- `services/oauth.ts`: login URL, redirect parsing, session storage of accounts
- `context/DerivContext.tsx`: connection, authorize, balance, account switching (defaults to Demo)
- `hooks/useCopilotEngine.ts`: trading state machine (GT Rotator, GT Under, Match 5 on R_25), stake recovery, parity recovery, stop loss, take profit, max runs
- `hooks/moonHeist.ts`: Moon Heist 1 rules and a live market scanner
- `hooks/useDraggable.ts`, `components/AIBadge.tsx`: draggable badge (6px tap threshold, 12px margin, saved in localStorage)
- `components/RealConfirm.tsx`: confirmation before a session may trade on a Real account

## Safety notes
- Always test on Demo. DIGITMATCH wins about 10% of the time; recovery multiplies stakes after losses.
- OAuth tokens are kept in `sessionStorage` only and removed from the address bar after login.
- Stopping a session mid-trade leaves the open contract running on Deriv.

## Chrome install and Google indexing
1. Deploy over HTTPS. Chrome offers "Install app" once `manifest.json` and `sw.js` are served.
2. Add the site in Google Search Console, verify it, then submit `https://YOUR-DOMAIN.com/sitemap.xml` and request indexing.

## Google Play (Trusted Web Activity)
1. Deploy and confirm Lighthouse shows the PWA as installable.
2. `npm i -g @bubblewrap/cli`, then `bubblewrap init --manifest https://YOUR-DOMAIN.com/manifest.json` and `bubblewrap build` (produces an `.aab`).
3. Create the app in Play Console and upload the `.aab`. Turn on Play App Signing.
4. Copy the **SHA-256 certificate fingerprint** of the app signing key (Play Console, Setup, App signing) into `assetlinks.json` with your package name, and redeploy so it is served at `https://YOUR-DOMAIN.com/.well-known/assetlinks.json`.
5. Check the link at https://developers.google.com/digital-asset-links/tools/generator.
6. Read Google Play's Financial Services policy before submitting. Apps that offer trading products like binary options may be restricted or rejected, and some regions require licensing. I did not verify the current policy.
