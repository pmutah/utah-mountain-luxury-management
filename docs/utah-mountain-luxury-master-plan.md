# UtahMountainLuxury.com — Flagship Luxury Transformation & Autonomous Build Plan

**Status (December 12, 2026):** Paused at the owner's request after the current batch. The wave labels below describe the original plan, not production deployment status.

**Primary Objective:** Transform **UtahMountainLuxury.com** (migrating from the barebones 4-page Hospitable Direct template to our flagship custom React + Cloudflare Pages storefront in `wilhite-portfolio/web/`) into a category-defining ultra-luxury mountain hospitality experience rivaling Aman, Onefinestay, Cuvée, and Auberge Resorts.

---

## 1. Current-State Audit (Live `utahmountainluxury.com` vs. `wilhite-portfolio/web`)

### Live `https://utahmountainluxury.com` (Currently Hospitable Direct / Caddy)
- **Pages:** Only 4 URLs in sitemap (`/`, `/property/provo-riverhouse-6-king-beds-sleeps-24`, `/property/6-king-bedrooms-sleeps-20-8-rooms-bikes-hottub`, `/property/the-lindon-house`).
- **Brand & Copy Defects:**
  - Homepage `<title>` reads `Home | Provo Riverhouse` — conflates one property with the entire brand.
  - Uses default Hospitable favicon (`hospitable-symbol.svg`).
  - Stale promotional text used as H1/title on River House (`BYU vs Indiana playoff Friday Dec 18...`).
  - Conflicting capacity copy (`sleeps-24` in URL vs `24 guests` in Hospitable widget vs `sleeps 22` in body; Ranch slug says `sleeps-20` vs `16 guests` in header).
- **SEO & Performance Gaps:**
  - Homepage has **zero** `<meta name="description">` and **zero** JSON-LD structured data.
  - Head preloads **20 hero images** at `quality=value:30` via Filestack CDN, hurting LCP/bandwidth.
  - No destination/experience SEO landing pages (Sundance ski, Provo River fly-fishing, Utah weddings, family reunions).
- **Guest Experience & Luxury Gaps:**
  - Generic template layout with zero 3D/spatial tours, no interactive mountain map, no live weather/snow/river conditions, no AI concierge, no availability heatmap, no virtual staging, no scroll storytelling, and no group trip planner.

### Custom Flagship Storefront (`wilhite-portfolio/web` → `wilhite-portfolio.pages.dev/houses/`)
- **Strong Foundation Already Built:**
  - Direct-only booking flow (`DirectReserveCard`) with 30-minute date hold, zero card upfront, Utah lodging tax estimate, Airbnb fee-savings comparison, split-pay calculator, and River House 3-wing modular booking (`RiverWingMap`).
  - Live NWS weather + USGS Provo River gauge #10163000 (`CanyonConditionsBar`), UDOT road cams (`CanyonCameras`), Utah resort snow (`SnowReport`), deterministic NOAA sunrise/alpenglow/moon calculator (`mountain-alpenglow.ts`).
  - Curated self-hosted WebP photo sets (`640w`/`1280w`), Cinema Ken-Burns gallery (`HouseGallery`), interactive sleeping chart (`GroupRoomPlanner`), 4-season `.ics` itinerary exporter (`UtahItineraryStudio`), side-by-side matchmaker (`HouseCompareMatrix`), and deterministic guide search (`GuideDesk`).
  - Strict automated engineering invariants (`check-route-guards.cjs`, `sleeps-truth`, `booking-page-copy`, `bundle-split`, `guest-site-speed-and-search`).
- **Missing Flagship Differentiators (What Turns It Into a World-Class Luxury Brand):**
  - No interactive **3D architectural property tour / dollhouse**.
  - Mountain map is a small flat 2D SVG rather than an **interactive 3D topographic canyon terrain explorer**.
  - No **site-wide 4-season dynamic weather & atmosphere switcher** (let winter/summer/fall/spring guests preview the estate and canyon in their travel season).
  - Pre-booking concierge (`GuideDesk`) is a static keyword box rather than a **live conversational AI Concierge ("Ask Nora")** floating everywhere.
  - No **12-month visual availability & seasonal value heatmap** (with multi-house River+Ranch compound windows).
  - Hero & listing storytelling lack **cinematic scroll-driven choreography**, 24-hour alpenglow day-in-the-life timeline, and ambient mountain soundscapes.
  - No **virtual staging / twilight & event-setup visualizer studio**.
  - No **personalized multi-step Trip-Planning Wizard & shareable Family Trip Brief**.
  - No **destination SEO hubs** or production **`utahmountainluxury.com` cutover redirect & canonical architecture**.

---

## 2. Hard Invariants (Every Autonomous Iteration MUST Preserve)
1. **Truth & Capacity:** Read guest capacities ONLY from `SLEEPS`, `SLEEPS_TOGETHER`, and `RIVER_UNIT_DETAIL`. Never invent testimonials, square footage, or amenities.
2. **Honest Booking Copy:** Never say "Book now", "Instantly book", "Confirm booking", "pay now", or "we will charge" on direct-request surfaces. Always state: no card upfront, 30-minute hold while our local Utah team confirms.
3. **Honest Pricing & Availability:** Never show static `$` prices on marketing/guide surfaces; never claim dates are "open" when `loadQuoteCalendar()` fails or is loading.
4. **Zero Secret Leaks:** Never expose door codes, Wi-Fi passwords, phone numbers (`801`), private stay tokens, or `aggregateRating` in public UI, JSON-LD, or API responses.
5. **Security & Guards:** Every new API route under `web/functions/api/` MUST be classified in `web/scripts/check-route-guards.cjs`, allowed explicitly in `web/functions/_middleware.ts`, and use guarded JSON parsing.
6. **Performance:** Lazy-load heavy interactive visualizers/3D components so initial bundle size stays fast; keep WebP variant parity; honor `prefers-reduced-motion`.
7. **Verification Gate per Loop Iteration:**
   - `npm run check:guards`
   - `npm run check:types`
   - Targeted `tsx --test` for every new/touched test file + core guest-site tests (`booking-page-copy`, `bundle-split`, `guest-site-speed-and-search`, `wave4-features`, `house-page`)
   - `npm run build` (clean Vite production bundle)

---

## 3. Prioritized Autonomous Build Queue

### Wave 1 — Flagship Core Experiences (IN PROGRESS — Parallel `grok-4.7-xhigh` Sprint)
| # | Feature | Owner | Status | Key Deliverables |
|---|---|---|---|---|
| **1** | **Immersive 3D Architectural Property Tour & Spatial Explorer** | Grok 4.7 (`grok-4.7-xhigh`) | `IN_PROGRESS` | `SpatialHouseTour.tsx`, `src/lib/spatial-tour.ts`, `src/lib/spatial-tour.test.ts` — interactive 3D Canvas/isometric rotatable dollhouse for River (3 wings + river + sauna/tub), Ranch (3 levels + casita + pergola), Lindon (2 levels + balcony + pool view), floor slicer, clickable room hotspots jumping to curated photos & bed specs, panoramic drift mode. |
| **2** | **Interactive 3D Topographic Canyon Map & Dynamic 4-Season Atmosphere Engine** | Grok 4.7 (`grok-4.7-xhigh`) | `IN_PROGRESS` | `MountainTerrainExplorer.tsx`, `SeasonAtmosphereSwitcher.tsx`, `src/lib/mountain-terrain.ts`, `src/lib/seasonal-experience.ts`, tests — interactive 3D elevation relief terrain (Utah Lake 4,489 ft → Mt. Timpanogos 11,752 ft), drag orbit/tilt, live USGS Provo River flow animation, dynamic snowline/foliage/river seasonal switcher + packing/highlight engine. |
| **3** | **Real-Time 12-Month Availability, Seasonal Value & Compound Heatmap** | Grok 4.7 (`grok-4.7-xhigh`) | `IN_PROGRESS` | `AvailabilityHeatmap.tsx`, `src/lib/availability-heatmap.ts`, `src/lib/availability-heatmap.test.ts` — 6/12-month live heatmap with Demand/Value/20%-Off/Event/Both-Houses-Compound filters and 1-click date population into `DirectReserveCard`. |
| **4** | **Live Pre-Booking AI Concierge ("Ask Nora") — Floating Drawer + Edge API** | Grok 4.7 (`grok-4.7-xhigh`) | `IN_PROGRESS` | `LuxuryConciergeDrawer.tsx`, `web/functions/api/public/concierge.ts`, `src/lib/public-concierge.ts`, `src/lib/public-concierge.test.ts` — conversational AI concierge grounded in published catalog + live NWS/USGS + calendar with xAI/Gemini LLM + deterministic fallback, strict anti-leak guardrails, quick luxury chips & deep links. |

### Wave 2 — Cinematic Storytelling, Virtual Staging & Personalized Trip Studio (QUEUED NEXT)
| # | Feature | Status | Key Deliverables |
|---|---|---|---|
| **5** | **Cinematic Scroll-Driven Storytelling & 24-Hour Alpenglow Timeline + Ambient Mountain Soundscape** | `QUEUED` | `CinematicHero.tsx`, `DayInTheLifeTimeline.tsx`, `MountainSoundscape.tsx` — Apple/Aman scroll-choreographed parallax reveals, live telemetry hero glass bar, interactive 24-hour golden-hour scrubber synced to `computeMountainLight()`, synthesized Web Audio Provo River / fireside ambiance (muted by default). |
| **6** | **Virtual Staging, Day-to-Twilight Grader & Event-Setup Visualizer Studio** | `QUEUED` | `VirtualStagingStudio.tsx`, `src/lib/virtual-staging.ts` — interactive split-curtain Day ↔ Twilight / Winter ↔ Summer visual comparison + Group Mode stager (20-Seat Reunion Dining, Sundance Ski Après, Executive Retreat, Intimate Wing Stay) with honest photo/rendering labeling. |
| **7** | **Personalized Luxury Trip-Planning Wizard & Collaborative Family Trip Brief** | `QUEUED` | `TripPlannerWizard.tsx`, `src/lib/trip-planner.ts` — 4-step matchmaker scoring River / Ranch / Lindon / River Wings / River+Ranch Compound, auto-populating Sleeping Chart + Itinerary + Split-Pay + shareable URL & printable Luxury Trip Brief. |

### Wave 3 — Flagship SEO, Domain Cutover & Ultra-Luxury Editorial Polish (QUEUED)
| # | Feature | Status | Key Deliverables |
|---|---|---|---|
| **8** | **Editorial Destination Hubs & `utahmountainluxury.com` Domain Cutover Architecture** | `QUEUED` | `/experiences/sundance-ski`, `/experiences/provo-canyon-reunions`, `/experiences/utah-wedding-stays`, `/experiences/provo-river-fly-fishing` + Hospitable `/property/*` → `/houses/*` redirect layer + `utahmountainluxury.com` canonical/sitemap/OG readiness. |
| **9** | **Magazine-Grade Visual Amenity Showcase & Culinary / Wellness Concierge** | `QUEUED` | Visual categorized amenity cards (Hydrotherapy & Wellness, Dual-Kitchen Culinary & Chef Prep, 850 sq ft Heated Game Garage, Starlink 500 Mbps & 3 EV Chargers) + interactive Distance & Drive-Time Radar. |
| **10** | **Direct-vs-OTA Transparent Savings Waterfall, Mobile Luxury Polish & Full Visual QA** | `QUEUED` | Interactive visual savings breakdown, responsive polish across dark Alpine Pine & light Fresh Snow themes, browser screenshot verification, Lighthouse/Core Web Vitals tuning. |

### Wave 4 — Continuous Self-Sustaining Creative Expansion (QUEUED BEYOND WAVE 3)
- Interactive 3D Starfield & Night-Sky Constellation Viewer over Vivian Park (synced to live moon illumination & date).
- Interactive Private Chef / Grocery Pre-Stocking & Gear Outfitters Planner (ski rentals, Provo River fly-fishing guides, UTVs, Deer Creek boats).
- Interactive Multi-Generational Accessibility & Mobility Map (step-free routes, ground-floor king suites, stroller/toddler zones).
- Dynamic Per-House Luxury Lookbook PDF Generator (client-side via existing `pdf-lib` dependency — zero backend cost!).
- Smart "Returning Guest & Referral" concierge personalization + seasonal email/SMS teaser cards.

---

## 4. Autonomous Loop Execution Log
- **Pass 0 (2026-12-12 16:40 MT):** Completed live audit of `utahmountainluxury.com` and full architecture review of `wilhite-portfolio/web/`. Created standing continuous goal via `CreateGoal`. Launching **Wave 1 (Iterations 1–4)** concurrently on **Grok 4.7 (`grok-4.7-xhigh`)**.
