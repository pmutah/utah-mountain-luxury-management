# Code quality and bundle hygiene audit

Utah Mountain Luxury storefront (`web/`). Snapshot taken 12 December 2026 while Waves 1–7 were still landing. Line numbers below match the tree at the typecheck that follows; a file another builder is saving can move by a few lines.

This audit does not revert or edit existing source. The only new files are this report and `web/src/lib/luxury-invariants.test.ts`.

## Suite result

Command, from `web/`:

```powershell
npx tsx --test src/lib/luxury-invariants.test.ts
```

**8 passed, 3 failed.** The failures are product bugs, not a broken harness. Fix the three call sites below and the same command should go green. The suite re-reads the tree every run, skips a file that does not parse yet, and already covers modules that were not on disk when this report was written.

Last run scanned **24** of the 27 named wave modules. Still absent, so not judged:

- `GroupVotePlanner`
- `CanyonPackingStudio`
- `ReturningGuestClub`

Nothing was skipped for a syntax error.

### What already holds

- Guest copy in the landed wave modules does not say “Book now”, “Instantly book”, “Confirm booking”, “pay now”, or “we will charge”.
- No landed marketing module invents `aggregateRating`.
- No landed marketing module hardcodes an `801-` number, or names `doorCode` / `wifiPassword` without the stay gate. `GuestStayPwaShell` and `guest-pwa.ts` may name those fields because they go through `gatedAccessCopy`, which returns null until the server opens the window. A quoted secret (`doorCode: '4821'`) still fails.
- Canvas and `img` tags in wave modules have an accessible name, or sit inside an element that does.
- No function reflects `Origin` into `Access-Control-Allow-Origin`. `functions/_lib/data.ts` echoes an origin only after `ALLOWED_ORIGINS.includes`. `functions/api/public/cam.ts` sends `*` on a public camera frame and does not send `Access-Control-Allow-Credentials`.
- `tsc -p tsconfig.app.json` is clean except the one unused import in the next section. `noUnusedLocals` is on, so application source (tests excluded) has no other dead imports right now.

## P0 — fix before the next deploy

### 1. `PATCH /api/operations/tasks` still parses JSON naked

`functions/api/operations/tasks.ts` line 44:

```ts
const body = (await request.json()) as { id: string; status?: string; notes?: string };
```

The POST handler in the same file already uses `readJsonBody`. A truncated body on PATCH throws, and the worker answers with Cloudflare’s HTML 500 instead of a 400. The older sweep in `functions/_lib/json-body.test.ts` stays green because it treats a file as guarded when **any** call uses `readJsonBody`. This suite checks each call.

**Fix:** use the same `readJsonBody` early-return the POST already uses. Do not wrap only the POST.

## P1 — storefront discipline the suite is now failing

### 2. Fresh Snow: `VivianParkStarfield` never reads the theme

`src/components/VivianParkStarfield.tsx` paints the sky, the ridges, and the chrome with raw hex (`#070b14`, `#f7edd4`, `#e6d7a8`, and others) and never mentions `--uml-` or a `snow` / `data-theme` branch. Alpine Pine and Fresh Snow both swap `--uml-ink` and `--uml-bg` in `src/index.css`. A night dome can keep hex **inside the canvas**. The labels, buttons, and panel should use `var(--uml-gold)`, `var(--uml-ink)`, and `var(--uml-card)`, or an explicit alpine/snow pair the way `SpatialHouseTour` does.

A comment that merely mentions `--uml-` does not pass. The token has to be in code. The test strips comments before it looks.

### 3. Reduced motion: two smooth scrolls ignore the preference

`prefers-reduced-motion` is already honored on the canvas and CSS-animation modules (starfield, terrain, season switcher, soundscape, hero, timeline, staging, savings waterfall, mood studio). These two call `scrollIntoView({ behavior: 'smooth' })` and never read the media query:

- `src/components/LuxuryConciergeDrawer.tsx` around the hash-link scroll (the `activate` helper)
- `src/components/MultiGenMobilityMap.tsx` in `askNora` (both the concierge field and the fallback question)

`DayInTheLifeTimeline` already does this correctly: `behavior: reduced ? 'auto' : 'smooth'`. Match that. `MoodAtmosphereStudio` imports `prefersReducedMotion` and never calls it (`tsc` TS6133 on that import). Its stylesheet does listen for the media query, so delete the unused import rather than pretending the import is the guard.

### 4. House page downloads every luxury chunk on first paint

`isFeatureLive` in `src/lib/site-control-client.ts` defaults the fallback to **true**. `HouseListing` passes `true` for every wave island (spatial tour, twilight, timeline, terrain, heatmap, savings, amenities, mobility, outfitters, starfield, brochure, journey rail). Before site-control loads, and whenever a flag is missing, all of those `lazy()` modules start downloading.

`LuxuryBrochureExport` statically imports `brochure-pdf`, which statically imports `pdf-lib`. The brochure card is mounted with the house page, so `pdf-lib` is in that chunk even when the guest never downloads a lookbook. `OwnerLetterButton` already defers this: `import('../lib/owner-letter')` inside the click handler. Do the same inside `LuxuryBrochureExport`’s submit handler.

`HouseListing` also wraps each new section in `border-white/10`. Fresh Snow’s page background is `#f6f3ec`, so those rules are nearly invisible. The wave components themselves use `border-[var(--uml-line)]`. The wrappers in `HouseListing` should too.

Do not static-import `StayApp`, `HouseListing`, or `LuxuryBrochureExport` from `App.tsx`. Those routes are already `lazy()`. `StayApp.tsx` is about 68 KB of source and is the known guest-guide chunk.

## P2 — typecheck and dead code

`npx tsc -p tsconfig.app.json --noEmit` and `npx tsc -p tsconfig.functions.json --noEmit` both exit 2.

| Error | What to do |
| --- | --- |
| `src/components/MoodAtmosphereStudio.tsx` — `prefersReducedMotion` is unused | Remove the import, or actually call it. The CSS media query is what honors reduced motion today. |
| `functions/_lib/marketing-engine.ts` in `toggleCampaignStatus` — `campaign.status === 'active'` cannot happen | The line above stores `'learning'` whenever the caller passes `'active'`, so the status type no longer includes `'active'`. Turn the offer on with `campaign.status === 'learning'` only, or stop rewriting `'active'` into `'learning'` if active is a real status. |

`npm test` runs `check:types` before the node tests, so these two errors block the full script even after the invariant failures are fixed.

`src/components/CinematicSectionReveal.tsx` is a finished reveal primitive (it already bails out for reduced motion) and nothing in the app imports it. `luxury-ux.test.ts` only reads the file as text. Either wrap house sections with it, or leave it until a page mounts it. Do not delete it while `luxury-ux.test.ts` still pins its behavior.

`src/lib/house-page.ts` imports `PROPERTIES` from `src/lib/api.ts` (about 64 KB, and the host fetch client). The guest listing reaches that module through the house page. Rollup can drop unused exports today because the module’s top level only resolves `API_URL`. Move `PROPERTIES` and `formatCurrency` into a leaf module so a later side effect in `api.ts` cannot ship to guests.

## P3 — size watchlist, not a delete list

Source bytes, not gzip. A Vite production build was not taken: other waves were still writing files, so a `dist/` snapshot would be stale. These are the heavy modules and how they load.

| Source | About | How it loads |
| --- | --- | --- |
| `src/components/StayApp.tsx` | 68 KB | Lazy from `App.tsx`. Keep it that way. |
| `src/lib/api.ts` | 64 KB | Static from the dashboard and, via `house-page.ts`, on the guest graph. See P2. |
| `src/components/MarketBoard.tsx` | 60 KB | Lazy dashboard tab. |
| `src/components/DirectReserveCard.tsx` | 51 KB | Static inside lazy `HouseListing`. It is the quote card, so it belongs on that page. |
| `src/lib/spatial-tour.ts` | 47 KB | Only through lazy `SpatialHouseTour`. |
| `src/components/VivianParkStarfield.tsx` plus `night-sky.ts` | 35 KB plus the catalog | Lazy, but mounted on first paint while the flag defaults to true. See P1. |
| `src/lib/brochure-pdf.ts` plus `pdf-lib` | 31 KB plus the PDF library | Eager inside the brochure chunk. Defer to click. See P1. |

Server modules (`functions/_lib/pricing-doctrine.ts`, `smart-home.ts`, `muse/governance.ts`, `agent/site-map.ts`, `agent/execute-tool.ts`, each roughly 43–53 KB) do not ship in the guest bundle.

`MountainTerrainExplorer`’s `<canvas>` has no `aria-hidden`. The parent region is labeled and the pins are buttons, so the accessibility test passes. Add `aria-hidden="true"` on the canvas so a screen reader does not announce a second unnamed graphic.

## What not to “clean up”

- Do not remove `doorCode` from `GuestStayPwaShell`. The render path is `gatedAccessCopy`. Stripping the field would hide a code the guest is supposed to see after unlock.
- Do not change `corsHeaders` in `functions/_lib/data.ts` to a reflected `Origin`, and do not add credentials to the camera `*` header.
- Named `lucide-react` imports are already tree-shaken by Vite. Do not switch them to `import * as icons`.
- `functions/api/public/cam.ts` sending `Access-Control-Allow-Origin: *` is a public image with no cookie. That is not origin reflection.

## Re-run

```powershell
cd web
npx tsx --test src/lib/luxury-invariants.test.ts
npx tsc -p tsconfig.app.json --pretty false --noEmit
npx tsc -p tsconfig.functions.json --pretty false --noEmit
```
