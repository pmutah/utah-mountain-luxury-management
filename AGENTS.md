# Utah Mountain Luxury Management (this repo)

Live dashboard: `https://wilhite-portfolio.pages.dev`  
Code: `web/` (Vite + Cloudflare Pages Functions).

## Model router

Chat sessions pick a Cursor model before answering. From the repo root: `npx tsx model-router/src/cli.ts --prompt "<the request>"`. Follow the printed `cursorModel`, and hand the task to a subagent on that model when it is not the one already running. Only two models are active: Composer 2.5 for simple chores, and Grok 4.7 Extra High for everything else, including partner math, tax, construction, pricing, promotions, revenue, listings, Airbnb, VRBO, competition, strategy, and ordinary questions. Escalation is disabled. The Gemini fallback lists in `web/functions` are the app's API retries, not this router.

## Browser agents / Grokbots

Do **not** fight the top nav chips if clicks are intercepted. Use:

- Hash: `#/overview` `#/report` `#/report/documents` `#/guests` `#/ranch` `#/lindon` `#/river` `#/river/build` `#/ours`
- `window.UML.navigate("river")`, `UML.navigate("construction")` (opens River → Build costs), `UML.setMonth("YYYY-MM")`, `UML.state()`, `UML.help()`
- Selectors: `[data-bot="nav-river"]`, `[data-bot="nav-construction"]` (Build costs chip), `[data-bot="login-password"]`, `[data-bot="expense-save"]`, `[data-bot="share-links"]` then `[data-bot="copy-share-river"]`, `[data-bot="copy-share-ranch"]`, or `[data-bot="copy-share-lindon"]`
- Map: `GET /api/agent/map` and `/llms.txt`

`html` exposes `data-uml-tab`, `data-uml-month`, `data-uml-report`, `data-uml-river`.

## Product facts

- Properties: Ranch + River are 50/50 after a 20% management fee to Brandon. Lindon is Brandon’s.
- Construction **partner spend** (Todd vs Brandon & Stephanie, receipt photos/PDFs, phases) is **only** on the construction project — not on rental house expense forms.
- In-app Co-host (`POST /api/agent/chat`) and Construction Manager (`POST /api/agent/construction/chat`) already take actions via tools.
- Gallery links to send a guest: `https://wilhite-portfolio.pages.dev/properties/river/`, `https://wilhite-portfolio.pages.dev/properties/ranch/`, and `https://wilhite-portfolio.pages.dev/properties/lindon/`. Tool `property_share_links` returns those. `utahmountainluxury.com` does not serve them. `/properties/river-house/` is not a page. To email one, draft it with `gmail_service` action `draft_reply`.
- Meta Muse and Amanda (Grok bot): `GET /api/muse/openapi.json` and `GET /api/amanda/openapi.json`. `GET/POST /api/muse/tools` and `/api/amanda/tools` with `Authorization: Bearer` `MUSE_BOT_SECRET` or `AMANDA_BOT_SECRET`. That bearer operates every `/api/*` route. Tool `dashboard_request` calls any path. Browser pass: `GET /api/muse/enter?token=` or `/api/amanda/enter?token=` (30-day cookie).
- **Parity rule:** any capability added to the dashboard UI ships with an equivalent agent-tool action in the same release, and the OpenAPI spec is regenerated to match. No UI-only capabilities. A tool that accepts a field must apply it or error; silent field drops are bugs.

## Auth

Cookie session via `POST /api/auth/login`. Local `wrangler pages dev` often has no password. Do not commit secrets or Cloudflare token scripts.

## Phone (Remote Machine)

The Cursor phone app lists this repo when a personal My Machines worker is running for this checkout on the same Windows PC that already serves Performance Motors DMS (`dms-pc` on `DESKTOP-1EAS993`).

On that PC, from this clone:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\start-remote-machine.ps1
```

The worker name is `uml-pc`. On the phone: Cursor → Remote Machine → `uml-pc`. If that PC's Cursor CLI is not signed in yet, run `agent login` there with the same Cursor account, then run the script again. The script uses its own data directory and leaves the DMS workers running.
