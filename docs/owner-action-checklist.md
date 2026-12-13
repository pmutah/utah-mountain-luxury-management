# UtahMountainLuxury.com — Owner Action Checklist (Everything AI Cannot Buy, Wire, or Sign)

Everything listed below is organized by category and priority so you know **exact accounts, subscriptions, hardware, DNS changes, and legal steps** needed on your side to turn every subsystem 100% live.

---

## 0. Good News First — Subsystems That Cost $0/mo & Need ZERO Setup From You
These run natively in our Cloudflare Pages storefront with **zero paid third-party subscriptions**:
- **3D Architectural Property Tour & Dollhouse** (`SpatialHouseTour`) — pure browser Canvas/3D, $0/mo
- **3D Topographic Provo Canyon Map & 4-Season Engine** (`MountainTerrainExplorer`) — procedural terrain + free NWS/USGS/Open-Meteo feeds, $0/mo
- **12-Month Availability & Compound Heatmap** (`AvailabilityHeatmap`) — reads your existing KV/iCal calendar, $0/mo
- **24-Hour Alpenglow Timeline & Synthesized Mountain Soundscape** — NOAA astronomy + Web Audio API, $0/mo
- **Virtual Staging & Day-to-Twilight Studio** + **Trip-Planning Wizard** + **Amenity Showcase** + **Savings Waterfall** + **Multi-Gen Mobility Map** + **3D Vivian Park Starfield** — 100% browser-native, $0/mo
- **Client-Side PDF Luxury Lookbook Generator** — uses `pdf-lib` right inside the guest's browser, $0/mo (zero server fees)
- **Live Weather, Sundance Snowpack, UDOT Road Cams & USGS Provo River Gauge** — public keyless APIs, $0/mo

---

## 1. Domain, DNS & Hosting Cutover (**P0 — Required to Go Live**)

| Item | Why It's Needed | Approx. Cost | Action Required From You |
|---|---|---|---|
| **Cloudflare Pages Custom Domain (`utahmountainluxury.com` & `www.utahmountainluxury.com`)** | Replaces the old 4-page Hospitable Direct site with our flagship custom storefront + SEO hubs + 301 redirects from `/property/*`. | **$0/mo** (Cloudflare Free) or **$20/mo** (Pro if you want extra WAF/image resizing) | 1. In Cloudflare Pages → `wilhite-portfolio` → **Custom Domains**, add `utahmountainluxury.com` and `www.utahmountainluxury.com`.<br>2. At your domain registrar, point nameservers to Cloudflare (or CNAME to `wilhite-portfolio.pages.dev`).<br>3. Disconnect/cancel the Hospitable Direct custom domain mapping once SSL is green. |
| **Cloudflare Pages Paid Plan / KV & D1 Headroom** | Earlier production hit Cloudflare Free's daily KV read cap (100k/day). Paid Workers/Pages unlocks millions of reads + Cron Triggers for the 24/7 autonomous marketing engine. | **$5/mo** (Cloudflare Workers Paid) | Upgrade Cloudflare account to the **$5/mo** Workers Paid plan and create a **Cloudflare Pages Deploy Hook URL** → save as `CF_DEPLOY_HOOK_URL` env var so Muse & Amanda can trigger 1-click deploys. |
| **Cloudflare Turnstile (Bot Protection)** | Stops spam on direct booking holds & Ask Nora public concierge. | **$0/mo** | Confirm `TURNSTILE_SITE_KEY` & `TURNSTILE_SECRET_KEY` are set in Cloudflare Pages env for `utahmountainluxury.com`. |
| **Google Search Console + Bing Webmaster Tools** | Submit our new `/sitemap.xml` (houses + 4 destination SEO hubs) the day DNS cuts over so rankings transfer cleanly from old Hospitable URLs. | **$0** | Verify `utahmountainluxury.com` via DNS TXT record and submit `https://utahmountainluxury.com/sitemap.xml`. |

---

## 2. Accounts, API Keys & Subscriptions (**P1 — Activates Live AI, Voice, Marketing & Analytics**)

| Item | Why It's Needed | Approx. Cost | Action Required From You |
|---|---|---|---|
| **AI Model API Key (`GEMINI_API_KEY` or `XAI_API_KEY` / `OPENAI_API_KEY`)** | Powers **Ask Nora** (pre-booking + 24/7 on-stay Ultimate Butler), Muse/Amanda `/api/muse/do` & `/api/amanda/do`, and autonomous ad copywriting. | **~$20–$80/mo** usage-based | Ensure funded API key (`GEMINI_API_KEY` and/or `XAI_API_KEY`) is stored in Cloudflare Pages secrets with billing alerts set. |
| **Muse & Amanda Secrets (`MUSE_BOT_SECRET`, `AMANDA_BOT_SECRET`)** | Authenticates Muse and Amanda with absolute full-site governance, smart home, and dashboard control. | **$0** | Verify both secrets are set in Cloudflare Pages env and entered into Muse + Amanda's Grokbot / API configs. |
| **Transactional & Campaign Email (Resend or Postmark + Domain DKIM/SPF)** | Sends booking confirmations, stay links, pre-arrival packets, and autonomous event marketing campaigns (earlier Gmail OAuth token expired). | **$0–$20/mo** (Resend Free up to 3k/mo; Pro $20/mo for 50k/mo) | Sign up at [resend.com](https://resend.com), verify `utahmountainluxury.com` SPF/DKIM/DMARC DNS records, and store `RESEND_API_KEY` in Cloudflare Pages / Universal Connector Hub. (Or reconnect `pmutah@gmail.com` Gmail OAuth inside the dashboard.) |
| **Twilio SMS (Already Active on PM Account)** | Morning host digest, urgent Nora escalations, optional guest arrival texts. | **~$15–$30/mo** usage + A2P 10DLC ($2–$15/mo) | Confirm `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `UML_TWILIO_SMS_FROM` are set in Cloudflare Pages env and A2P 10DLC brand/campaign is registered for Utah Mountain Luxury. |
| **Hospitable API (`HOSPITABLE_PAT`)** | Keeps Airbnb / VRBO / Booking.com calendars & reservations synced with the direct site and occupancy engine. | Existing Hospitable plan (**~$40–$99/mo**) | Keep active; paste `HOSPITABLE_PAT` into Cloudflare env / Universal Connector Hub. |
| **Google Ads Account + Developer Token** | Lets the 24/7 Autonomous Marketing Engine run search/PMax ads targeting BYU football visitors, Sundance skiers, and Utah reunion planners. | **Ad spend you choose** (owner global cap, e.g. $500–$2,500/mo) | Create Google Ads account + payment method, obtain API OAuth credentials + developer token, plug into **Integrations Hub → Google Ads**, and set your hard monthly/daily global spend cap. |
| **Meta Business Manager (Facebook & Instagram Ads)** | Lets the Autonomous Marketing Engine run lookalike/event-fan social campaigns (e.g., visiting college football fanbases, wedding/reunion planners). | **Ad spend you choose** (shared under your global cap) | Create Meta Business Portfolio + Ad Account + Pixel, generate System User Access Token (`META_ADS_ACCESS_TOKEN`), plug into **Integrations Hub → Meta Ads**. |
| **Web Analytics (Cloudflare Web Analytics or PostHog / GA4)** | Measures conversion rates across 3D tour, heatmap, trip wizard, and direct booking holds. | **$0/mo** (Cloudflare Web Analytics / GA4 / PostHog free tier) | Enable Cloudflare Web Analytics on `utahmountainluxury.com` (1 click) and optionally paste GA4 / PostHog key into **Integrations Hub → Analytics**. |

---

## 3. Smart Home Hardware & Cloud Bridges (**P1–P2 — Activates Live Property Control**)

| Item | Why It's Needed | Approx. Cost | Action Required From You |
|---|---|---|---|
| **Seam Account (`SEAM_API_KEY`)** | Unified STR API for smart locks (auto-generating check-in/check-out PINs + remote lock/unlock) and smart thermostats across all 3 houses. | **~$5/device/mo** (Seam Starter/Pro; free dev sandbox to start) | Create account at [seam.co](https://www.seam.co), link your Schlage/Yale/August & Ecobee/Nest accounts, paste `SEAM_API_KEY` into Cloudflare env & Integrations Hub. |
| **Home Assistant Hub per Property (Green / Yellow / Mini PC + Nabu Casa Remote)** | Local-first controller at River House, Ranch House, and Lindon House for Wi-Fi/Matter/Lutron/Hue lights, dimmers, hot tub, sauna, fireplace, and instant STR scenes. | **~$100–$150 one-time per house** (Home Assistant Green) + **$6.50/mo** (Nabu Casa cloud URL) | Plug one Home Assistant Green into each house's router (or start with River House first), pair local lights/switches/spa, create Long-Lived Access Token → set `HOME_ASSISTANT_URL` & `HOME_ASSISTANT_TOKEN`. |
| **Smart Locks (per exterior door + River's 3 modular wing entries)** | Required for remote lock/unlock by Muse/Amanda and wing-isolated guest PINs (especially River House's Main Lodge, Rec Wing, and Garage Suite!). | **~$250–$320/lock** (Schlage Encode / Encode Plus Wi-Fi or Yale Assure Lock 2 Wi-Fi) | Install on River House (Main entry + Rec Wing entry + Garage Suite entry = 3–4 locks), Ranch House (1–2 locks), Lindon House (1–2 locks), and connect to Seam. |
| **Smart Thermostats (per HVAC zone)** | Allows Muse, Amanda, Nora, and stay guests to read/set temps and automatically run Pre-Arrival Warmup & Post-Checkout Eco scenes. | **~$180–$250/thermostat** (Ecobee Smart Thermostat Enhanced/Premium — best Seam + Home Assistant support) | Install per HVAC zone across River, Ranch, and Lindon and link to Seam / Home Assistant. |
| **Smart Lighting, Dimmers & Spa/Sauna Relays** | Enables lighting scenes ("Alpenglow Terrace", "Night Lockup") and hot tub/sauna status control. | **~$60–$80/switch** (Lutron Caséta Starter Kit ~$100 + dimmers, or Kasa/Shelly Matter Wi-Fi dimmers ~$20–$35 each) | Install on priority areas first: great room, kitchen, porch/terrace, Riverfront exterior lights, and sauna/hot-tub smart switch where code permits. |
| **Optional: SmartThings / Tuya Accounts** | Only needed if existing appliances/lights at Ranch or Lindon already run on Samsung SmartThings or Smart Life/Tuya. | **$0/mo** | Paste `SMARTTHINGS_PAT` or `TUYA_CLIENT_ID`/`SECRET` into **Integrations Hub**. |

---

## 4. Payments, Nora Purchasing Card & Legal / Compliance (**P1–P2**)

| Item | Why It's Needed | Approx. Cost | Action Required From You |
|---|---|---|---|
| **Stripe Account + Stripe Issuing (Virtual Spend Card for Nora)** | Gives **Ask Nora** a real, programmable, cap-enforced virtual debit/credit card (with hard server-side + card-network spend limits) for guest-confirmed Amazon, Walmart, Uber Eats, and grocery orders — AND handles direct booking card payments if you enable direct card checkout later. | **2.9% + 30¢** per booking charge; **Stripe Issuing virtual cards ~$0.10–$0.25/card** (no monthly fee on standard Issuing) | 1. Enable **Stripe Issuing** on your Utah Mountain Luxury Stripe account (requires business verification/EIN).<br>2. Fund Issuing balance with your chosen reserve (e.g. $500–$1,000).<br>3. Save `STRIPE_SECRET_KEY` / `STRIPE_ISSUING_KEY` in Cloudflare env.<br>*(Alternative: fund a dedicated Mercury / Ramp / Robinhood virtual card with a strict monthly cap.)* |
| **Merchant Business Accounts (Amazon Business, Walmart+, Uber for Business / Instacart)** | Lets Nora fulfill guest-confirmed orders quickly with free delivery to Vivian Park / Lindon addresses. | **Amazon Business Prime ~$179/yr**, **Walmart+ ~$98/yr**, **Uber One ~$99/yr** | Create/link business accounts for Utah Mountain Luxury, save delivery addresses for all 3 properties (with gate/porch drop instructions), and connect API/webhook credentials in **Integrations Hub**. |
| **Utah Transient Room Tax (TRT) & Sales Tax Registration** | Direct bookings made on `utahmountainluxury.com` (unlike Airbnb/VRBO) require you to collect & remit Utah County / Lindon / Provo Canyon sales + TRT tax directly. | Tax remittance only (collected from guests) | Verify your Utah State Tax Commission TAP sales & transient room tax account covers direct bookings for all 3 properties and confirm exact tax rate per property. |
| **Direct Booking Rental Agreement, Privacy Policy & Refund/Damage Terms** | Protects you on direct bookings, guest-confirmed Nora purchases (reimbursement/pass-through billing terms), and smart-lock/exterior-camera disclosure. | **$0–$500** (review existing `/terms` & `/privacy` pages + attorney check if desired) | Review `/terms`, `/privacy`, and e-sign rental agreement templates; disclose any exterior security cameras/noise monitors (Minut) and how Nora concierge purchases are billed or included in the guest's stay allowance. |
| **Email & SMS Marketing Compliance (CAN-SPAM / TCPA)** | Required before the Autonomous Marketing Engine sends outbound email or SMS campaigns to event audiences. | **$0** | Use **opted-in lists, past guests, waitlist signups, or licensed/compliant ad targeting** (Google Ads / Meta Ads reach visiting sports fanbases legally without cold-spamming scraped personal emails!). Ensure physical mailing address & 1-click unsubscribe appear in all email footers. |

---

## 5. Fast-Track Priority Order (Do These 5 First for Maximum Impact)
1. **Upgrade Cloudflare to Workers Paid ($5/mo)** + set `CF_DEPLOY_HOOK_URL` and confirm `GEMINI_API_KEY`, `MUSE_BOT_SECRET`, `AMANDA_BOT_SECRET` are live.
2. **Point `utahmountainluxury.com` DNS to Cloudflare Pages** + submit `/sitemap.xml` to Google Search Console.
3. **Connect Resend ($0–$20/mo) with `utahmountainluxury.com` DKIM/SPF** so booking receipts, stay portals, and outreach emails deliver reliably.
4. **Create Seam + 1 Home Assistant Green at The River House** (Schlage Encode locks on the 3 wings + Ecobee thermostats) to bring Smart Home + Muse/Amanda/Nora live control online.
5. **Turn on Stripe Issuing + Google Ads / Meta Ads accounts** and set your global monthly caps inside the dashboard so Nora Purchasing & the 24/7 Autonomous Marketing Engine go from sandbox to live execution!
