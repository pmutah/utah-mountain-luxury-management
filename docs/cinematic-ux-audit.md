# Cinematic UX audit — Utah Mountain Luxury guest journey

Audit of the public storefront and the guest stay, read from `HouseSite.tsx`, `HouseListing.tsx`, `DirectReserveCard.tsx`, `PropertyLanding.tsx`, `StayApp.tsx`, `HouseGallery.tsx`, and `web/src/index.css`. The new modules at the end are the response. They do not replace the pages; the orchestrator mounts them.

The houses already tell the truth about sleep counts (`SLEEPS` in `src/lib/house-stay.ts`, surfaced as `house.sleeps` and in `DirectBookingPromises`). The hold is already honest in the small print: “No card now. A request holds these nights for 30 minutes while we reply.” The work is to make that one sentence the only loud action, and to give the eye a rhythm worthy of the canyon.

## Information architecture

The collection (`HouseSite` → `HouseIndex`) and a house (`HouseListing` → `HousePage`) are two different essays jammed into the same card grammar.

**Collection.** The file’s own comment says the page was rebuilt so photographs come first and the date search sits under the cards. The render does the opposite. `#check-dates` and `HouseFinder` live inside the hero, and `#houses-grid` starts after that block. A first visit meets a date form, then three cards, then `DirectBookingPromises` (four equal panels), `CanyonConditionsBar`, `HouseCompareMatrix`, a both-houses quote, and `GuideDesk`. Five decision tools follow the three houses. A guest who only wanted to see the River House has to walk through a dashboard.

**House.** `HousePage` is closer to a listing people know: mosaic, facts, story, rooms, map, rules, and a sticky request card. The reading column still fronts the tools. `#availability` (open-date finder plus a second month) sits above “About this house.” River then adds a wing map, and the column continues through amenities, area, itinerary, rules, reviews, and FAQ. The story is `text-sm` in `--uml-muted`, so the prose that should carry the house is the quietest type on the page. The price card is the loudest.

**Property landing.** `PropertyLanding` is a third, shorter essay: locked-dark header, full-bleed hero, a 4:3 grid, one centered paragraph, then `#book`. It is the right length. Its verbs belong to a checkout (`Book Now`, “Book this stay”) while the form itself says the stay is a request and nothing is charged.

**Stay app.** `StayApp` is a phone column (`max-w-md`) with a real job: directions, Nora, the house, the area. `arrivalJourney` already draws an operational checklist (`data-bot="stay-journey"`) of Done / Now / Later. That list is the on-stay script. It is not a map of the public site, and the public site never points at it. After checkout, the same chrome remains; “Getting in” switches to an after-phase explanation, still inside the dark card stack.

**Recommended cadence** (what `editorialSectionOrder` returns):

| Surface | Order |
| --- | --- |
| `/houses/` | One promise → three photographs → one date bar → one comparison → a canyon strip → both houses → Nora last |
| `/houses/:id/` | Mosaic → two paragraphs → a fact strip → the hold → rooms → amenities → place → rules beside the request |

Nora stays last on the collection. On a house, the itinerary stays folded inside “Place” until someone asks. The stay app’s checklist stays the operational list; `GuestJourneyRail` is the cross-site ribbon and does not replace `stay-journey`.

## Navigation flow

A house page currently runs four wayfinding systems at once:

1. Sticky header: back, theme, and a gold **Reserve** (`data-bot="house-reserve-jump"`). On a phone that button opens the sheet instead of scrolling.
2. House switcher pills (`data-bot="house-switcher"`), which correctly keep the dates. Their hit area is `py-1`, under a 44px thumb.
3. A desktop section row, plus a second sticky row under it on small screens (`data-bot="house-section-jump"`, `top: 88px`). The phone row drops Canyon and Itinerary, so the two navs disagree.
4. A fixed bottom bar (`data-bot="house-mobile-bar"`) whose button also says **Reserve**. Nora’s launcher is nudged to `bottom-20` so it can clear that bar.

The collection repeats “Explore sections” in the header (from `md`) and again in the hero (below `md`). “Book direct · Provo Canyon & Utah Valley” is a slogan, not a destination.

Nothing on the public pages answers “where am I in this trip?” The stay app answers a different question (“what do I do today?”) only after a token exists.

`GuestJourneyRail` is the missing ribbon: Discover → Match House → 30-Min Hold → Prepare Stay → Canyon Arrival. Each step is a link. `resolveNextBestAction` marks the current one.

The single next step, by situation:

| Where | What the guest has | The one action |
| --- | --- | --- |
| Collection | No dates, no party | Explore houses → `#houses-grid` |
| Collection | Dates, no party | Add your party → `#check-dates` |
| Collection | Dates and a party, no house yet | Match a house → `#compare-houses` |
| Collection | Dates, a party, and a house | Hold your dates · No card upfront → `/houses/:id/#reserve` |
| House | Dates missing | Choose your dates → `#dates` |
| House | Dates and a party | The hold, on `#reserve` |
| Property landing | Same rules, aimed at `#book` | |
| Stay app | Arrival notes open | Prepare your arrival |
| Stay app | Arrival notes done | Open your stay |

`HouseFinder` seeds dates from `openingStay` whenever the URL is empty, then pushes that stay into the cards. Those dates are visible, and they are still not a hold. Pass `datesChosen: true` when both fields are non-empty, including that seed. The resolver still withholds the hold until a house and a party exist. Card copy already says the links do not hold the dates. The dock must keep saying that.

On a phone, `#reserve` should open the existing reserve sheet. The dock does not invent a second form.

## Typography and visual hierarchy

The pairing is right: Cormorant Garamond for display, Outfit for interface. The scale is not. Heroes jump from `text-4xl` to `text-5xl` to `text-6xl` at breakpoints, and every house section is the same `font-display text-3xl`, so “House rules” weighs the same as the house name’s neighbors. Kickers (`uml-kicker`, 10px, tracking `0.22em`) are used so often they stop being a whisper.

Story paragraphs on the house page are 14px and muted. On a wide column they also run past a comfortable measure. Luxury reading here wants the new tokens:

- `--uml-display-hero` — fluid, about 2.85rem to 6.25rem, line-height 0.94
- `--uml-display-section` — fluid section titles, clearly under the hero
- `--uml-editorial-measure` — 38rem, with body copy in `--uml-ink` at about 1.05–1.2rem

Gold is a button and a hairline, not the color of the paragraph. Small uppercase chrome can stay muted: `#8fa39c` on `#07110f` and `#5e6f6a` on `#f6f3ec` both clear WCAG AA for normal text. The snow gold `#8c6b2f` on `#f6f3ec` is the tight pair (about 4.3:1). It is safe as a button fill with `#fffdf8` ink, and as a 2px focus ring. It is the wrong color for an 11px label. The ribbon’s current step therefore uses ink text and a gold border. Alpine gold `#d4b56a` on `#07110f` is about 9.8:1 and can carry a short label in the dark theme; the components still prefer ink so both themes share one rule.

Focus is already gold on some controls (`focus-visible:outline-[var(--uml-gold)]`). The collection date inputs have a border and no visible focus ring. `.uml-focus-ring` is the shared keyboard ring for the dock and the ribbon.

## Alpine Pine and Fresh Snow

The token split in `index.css` is the design system and it should stay:

| | Alpine Pine (`:root`) | Fresh Snow (`html[data-theme="snow"]`) |
| --- | --- | --- |
| Ground | `#07110f` | `#f6f3ec` |
| Ink | `#f4f1ea` | `#1c2b27` |
| Gold | `#d4b56a` / ink `#1a1408` | `#8c6b2f` / ink `#fffdf8` |
| Glacier | `#3d8f8a` | `#2e7a76` |
| Muted | `#8fa39c` | `#5e6f6a` |

`GuestThemeToggle` already cycles noir, snow, and auto through `applyTheme`. The dock reuses that button so there is one theme, not a second switch.

Surfaces that ignore the tokens:

- House sections divide with `border-white/10`. On pine that is a soft light line. On snow it is a white line on cream, so the chapter breaks disappear.
- Card captions and the photo-count chip use `bg-black/55` and `text-white`, which is correct on a photograph and wrong as a pattern for panels.
- `body::before` lays a light film grain at 3.5% opacity. On pine it is texture. On snow it is barely there, or it reads as dust.
- Season hooks (`data-season="fall|river|ski"`) retint gold or glacier globally, including snow, with no snow-specific pair.
- `PropertyLanding` sets `PAGE_STYLE` to `#07110f` and paints the header and hero gradient with the same hex, so Fresh Snow cannot reach that page.
- `.guest-survey` in `index.css` sets `background: #07110f`, and `StayApp` then hardcodes `#f6f1e8`, `#d4b56a`, and `border-white/10`. The stay app is Alpine Pine even when the guest chose snow on the listing. Warnings in `amber-300` assume that dark ground.

`luxury-cinema.css` does not replace `--uml-gold` or `--uml-glacier`. It adds the type scale, a hairline, and dock colors that follow `var(--uml-bg)` with explicit pine and snow fallbacks (`#07110f` / `#f6f3ec`). Snow dock text is `#1c2b27` on a `#fffdf8` glass. Pine dock text is the existing ink on a dark glass. Glacier is the progress track; gold is the fill.

## Photography and aspect rhythm

Three crops are in use, and they do not agree.

- Collection cards are `h-56` (224px) at the full card width. The crop changes with the column. A phone card and a desktop third are different pictures of the same file. Hover scale is `group-hover:scale-[1.03]` with no `prefers-reduced-motion` guard. The card also lifts (`hover:-translate-y-0.5`).
- `HouseGallery` lead is `h-72` on a phone and `sm:h-full` inside a 4-column, 2-row mosaic. The four thumbs are `h-[9.5rem]` and `hidden` below `sm`, so a phone sees one frame. That is a strong choice. The thumb height is not a ratio, so the desktop mosaic’s top and bottom rows only match because the lead stretches.
- `PropertyLanding` is the consistent one: `aspect-[4/3]` for every cell, including the empty “Photo” slot. The hero is `min-h-[72vh]` and full-bleed, which is the cinematic frame the house page’s title block currently withholds (the title sits above the mosaic, and the header comment says the mosaic is the hero).

The index hero puts `/houses/river.jpg` at `opacity-20` under a gradient, and prints “Architectural rendering of the River House.” Keep that sentence. Raise the photograph. A rendering shown as a faint texture feels like a stock wash; the same rendering, large and captioned, is honest.

The gallery reel already has a 5.2s ken burns (`.uml-ken-burns`) and `index.css` correctly sets `animation: none` under reduced motion. The card and mosaic hovers do not. New hover polish lives on `.uml-ken-frame` and is inside `prefers-reduced-motion: no-preference` only.

Aspect helpers for anything the orchestrator wraps next:

- `.uml-aspect-cinema` — 16 / 9, heroes
- `.uml-aspect-editorial` — 4 / 5, a single portrait in a story
- `.uml-aspect-mosaic` — 3 / 2, gallery cells
- `.uml-aspect-card` — 5 / 4, the three house cards, so the crop stops depending on column width

`ParallaxPhotoFrame` moves the image with `translate3d` and a slight scale, at most 14px, and only while the frame is near the viewport. Reduced motion clears the inline transform and the stylesheet sets the photo back to `height: 100%`.

## Friction, first visit through the morning after

**First visit.** The hero asks for dates before it shows a house. The submit says “Check these dates,” which is honest, and then the form also lists upcoming events. The guest came to look. `Explore houses` scrolls to the grid. The dock hides while `[data-bot="houses-search"]` is on screen, so the date form and the dock never shout together.

**Comparison.** Three cards, then four promise tiles, then canyon telemetry, then a matrix, then a group quote. The promise row already contains the right hold sentence (“30-minute hold · No card upfront”) and the right sleep line (built from `SLEEPS` / `SLEEPS_TOGETHER`). It should be one quiet strip after a house is chosen, not a second homepage. Until a party exists, the next step is not “match.” It is “add your party” or “choose your dates.”

**Date hold.** This is the sharpest break in the voice.

- Header and mobile bar: **Reserve**.
- Card step button: **Reserve / Hold dates**.
- Submit: **Request to book** (`data-bot="stay-request"`).
- Under it, at 11px: the true product. No card. Thirty minutes. A person replies.
- The card’s headline is the dollar figure. The mobile bar repeats the dollar figure, or the house name when there is no quote.
- A second calendar sits in the story column (`#availability`) and a third picker opens inside the card. Tapping a night fills dates and, correctly, does not hold them. The interface still looks like three ways to buy.
- `PropertyLanding` says **Book Now** twice (`data-bot="property-book-now"` and the hero link). The section title is “Book this stay.” The submit is “Send request,” and the failure copy already says nothing was charged.

The dock’s primary action on that step is exactly `Hold your dates · No card upfront`. The reassurance is exactly `Request a 30-minute hold · No card upfront`. Those strings are `HOLD_CTA` and `HOLD_REASSURANCE`. They are the words to put on the header button and the property hero when the orchestrator wires the pages. The price can stay in the card. It should not be the only words in the thumb’s reach.

**Pre-arrival.** The request-sent state offers “See the request” and says nothing has been charged. It does not introduce the stay app, the preference form, or the canyon. The ribbon’s next bead is Prepare Stay. With a stay link, `stayHref` is that link. Without one, the public jump is `#ask-guide`, because Nora and the guide are what exist before a token.

**On-stay.** The app is the right shape for a phone: one column, 44px-class actions, Nora in the tab bar and again as “Ask Nora.” It is visually a different property from the listing (locked `#07110f`, no snow theme, no safe-area padding on the tab bar). The operational checklist is doing real work (agreement, arrival, codes). Leave it. The ribbon above it is only “you are in Canyon Arrival,” so a guest who opens the public site from a saved house still sees the same five words.

**After the stay.** The after-phase copy in “Getting in” explains the code window and who to call. The tab bar does not change, so the page still feels like arrival morning. The ribbon at 100% (“Canyon Arrival” complete, “Open your stay”) is as far as this system goes. A farewell line belongs in the stay app’s after-phase, not in a new booking button.

## Motion and mobile ergonomics

What already moves: nav color at 160ms, card lift, photo scale on hover, gallery ken burns, Nora’s ping, the reel progress bar. Reduced motion is handled for the reel classes only.

What the cinema sheet adds, all `transform` / `opacity`:

- `.uml-reveal` / `.uml-reveal-visible` / `.uml-reveal-pending`, with delay classes `.uml-reveal-d1` through `.uml-reveal-d6`
- Variants `fade-up`, `curtain` (a `scale3d` from the top, not a clip), `parallax-frame`, `editorial-stagger` (direct children, 80ms apart)
- Gold sheen on `.uml-gold-shimmer` via a translated gradient
- A 1px pill lift
- Dock show/hide
- `@view-transition { navigation: auto; }` with a 280ms crossfade, cancelled under reduced motion

`CinematicSectionReveal` does not hide anything in the first paint. SSR, a missing `window`, a thrown `IntersectionObserver`, and `prefers-reduced-motion: reduce` all leave the section visible (`.uml-reveal-visible`, never `.uml-reveal-pending`). Below-fold sections are marked pending in a layout effect, then revealed once. If JavaScript never runs, the section was never hidden.

The dock is `z-index: 46`. The current mobile bar is `z-40` and Nora’s drawer is `z-50`, so an open conversation covers the dock and the dock covers the old Reserve bar. Mounting both bars stacks two gold buttons. When the orchestrator adds `LuxuryFloatingBar`, retire `house-mobile-bar` on that view. Add `.uml-has-luxury-dock` on the page so the footer clears `max(7.25rem, safe-area + 5.75rem)`. On the stay app the slot sits `4.4rem` up, above the existing tab bar.

The dock watches the primary form and sets `data-hidden="true"` (plus `inert`) while that form is at least 20% visible:

- Collection: `[data-bot="houses-search"]`
- House: `[data-bot="reserve-card"]`
- Property: `[data-bot="property-book"]`
- Stay: nothing, so the dock can remain; pass `formSelector=""` to force that anywhere

Ask Nora dispatches `uml:open-concierge`, which `LuxuryConciergeDrawer` already listens for, and calls `onAskNora` so the stay app can `setTab('help')`.

Touch targets on the dock, the theme button, and the ribbon links are at least 44px. The ribbon scrolls horizontally and hides its scrollbar. Keyboard focus uses the gold ring.

## What the modules implement

| File | Role |
| --- | --- |
| `web/src/styles/luxury-cinema.css` | Type scale, hairlines, reveal, parallax, ken-burns hover, both-theme glass dock, gold sheen, view transitions, reduced-motion stop |
| `web/src/lib/luxury-ux-flow.ts` | Five stages, `resolveNextBestAction`, `editorialSectionOrder`, `formatQuickSummaryBar`, sleep counts from `SLEEPS` |
| `web/src/components/CinematicSectionReveal.tsx` | `CinematicSectionReveal` and `ParallaxPhotoFrame` |
| `web/src/components/LuxuryFloatingBar.tsx` | Summary, one action, theme, Ask Nora, hides over the open form |
| `web/src/components/GuestJourneyRail.tsx` | The five-step ribbon and its jump links |
| `web/src/lib/luxury-ux.test.ts` | Journey, summary, forbidden phrases, themes, reduced motion, sleep counts |

`formatQuickSummaryBar` is one line: `River House · sleeps ${SLEEPS.river} · Aug 1–5 · 8 guests`, or `Three houses · sleeps ${SLEEPS.river}, ${SLEEPS.ranch}, and ${SLEEPS.lindon}` when no house is chosen. No sleep figure is written as a literal in these modules.

## Orchestrator notes

Import `luxury-cinema.css` on the guest surfaces. Mount `GuestJourneyRail` once under the house header (it replaces the “where am I?” question, not the photo/rooms/dates section row — keep a single section row). Mount `LuxuryFloatingBar` once at the end of the page. Wrap the long chapters in `CinematicSectionReveal` in the order `editorialSectionOrder` names. Give the collection `id="hero"` and `id="houses-group"`, and the house page `id="story"`, `id="facts"`, and `id="rules"`, so the cadence anchors resolve.

Point the header action, the property hero, and the request submit at `HOLD_CTA` / `HOLD_REASSURANCE` when this dock is the thumb people actually hit. Leave the card’s price, tax estimate, and “nothing is charged” sentences in place. Keep the rendering caption on the River photograph.

Do not mount the dock on top of `house-mobile-bar`. Do not feed Nora a second launcher if the drawer’s own button is still on that corner; the dock’s Ask Nora opens the same drawer.
