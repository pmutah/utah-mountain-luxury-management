import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { BrandMark } from './BrandMark';
import { GuestThemeToggle } from './GuestThemeToggle';
import { HousePage as HouseListing } from './HouseListing';
import { GuideDesk } from './GuideDesk';
import { CanyonConditionsBar } from './CanyonConditionsBar';
import { DirectBookingPromises } from './DirectBookingPromises';
import { HouseCompareMatrix } from './HouseCompareMatrix';
import { isFeatureLive, useSiteControl } from '../lib/site-control-client';
import { PlanningMenu } from './PlanningMenu';
import { experienceHubs } from '../lib/experience-hubs';
import type { DatasetSeason } from '../lib/seasonal-experience';

const CinematicHeroStrip = lazy(() =>
  import('./CinematicHeroStrip').then((m) => ({ default: m.CinematicHeroStrip })),
);
const MountainSoundscape = lazy(() =>
  import('./MountainSoundscape').then((m) => ({ default: m.MountainSoundscape })),
);
const AvailabilityHeatmap = lazy(() =>
  import('./AvailabilityHeatmap').then((m) => ({ default: m.AvailabilityHeatmap })),
);
const TripPlannerWizard = lazy(() =>
  import('./TripPlannerWizard').then((m) => ({ default: m.TripPlannerWizard })),
);
const LuxuryBrochureExport = lazy(() =>
  import('./LuxuryBrochureExport').then((m) => ({ default: m.LuxuryBrochureExport })),
);
const LuxuryConciergeDrawer = lazy(() =>
  import('./LuxuryConciergeDrawer').then((m) => ({ default: m.LuxuryConciergeDrawer })),
);
const SeasonAtmosphereSwitcher = lazy(() =>
  import('./SeasonAtmosphereSwitcher').then((m) => ({ default: m.SeasonAtmosphereSwitcher })),
);
const MountainTerrainExplorer = lazy(() =>
  import('./MountainTerrainExplorer').then((m) => ({ default: m.MountainTerrainExplorer })),
);
const GuestJourneyRail = lazy(() =>
  import('./GuestJourneyRail').then((m) => ({ default: m.GuestJourneyRail })),
);
const LuxuryFloatingBar = lazy(() =>
  import('./LuxuryFloatingBar').then((m) => ({ default: m.LuxuryFloatingBar })),
);
const VenueDistanceMatrix = lazy(() =>
  import('./VenueDistanceMatrix').then((m) => ({ default: m.VenueDistanceMatrix })),
);
const GroupVotePlanner = lazy(() =>
  import('./GroupVotePlanner').then((m) => ({ default: m.GroupVotePlanner })),
);
const MoodAtmosphereStudio = lazy(() =>
  import('./MoodAtmosphereStudio').then((m) => ({ default: m.MoodAtmosphereStudio })),
);
const VoiceFirstNavigator = lazy(() =>
  import('./VoiceFirstNavigator').then((m) => ({ default: m.VoiceFirstNavigator })),
);
const ReturningGuestClub = lazy(() =>
  import('./ReturningGuestClub').then((m) => ({ default: m.ReturningGuestClub })),
);
const CompareVoteStudio = lazy(() =>
  import('./CompareVoteStudio').then((m) => ({ default: m.CompareVoteStudio })),
);
const WeddingBlockStudio = lazy(() =>
  import('./WeddingBlockStudio').then((m) => ({ default: m.WeddingBlockStudio })),
);
const GatheringLayoutPlanner = lazy(() =>
  import('./GatheringLayoutPlanner').then((m) => ({ default: m.GatheringLayoutPlanner })),
);
const ArrivalErrandsPlanner = lazy(() =>
  import('./ArrivalErrandsPlanner').then((m) => ({ default: m.ArrivalErrandsPlanner })),
);
const GameNightDeck = lazy(() =>
  import('./GameNightDeck').then((m) => ({ default: m.GameNightDeck })),
);
const TraditionKeeperStudio = lazy(() =>
  import('./TraditionKeeperStudio').then((m) => ({ default: m.TraditionKeeperStudio })),
);
const CarpoolCoordinatorStudio = lazy(() =>
  import('./CarpoolCoordinatorStudio').then((m) => ({ default: m.CarpoolCoordinatorStudio })),
);
const UtahPassesGuide = lazy(() =>
  import('./UtahPassesGuide').then((m) => ({ default: m.UtahPassesGuide })),
);
const CelebrationVendorsGuide = lazy(() =>
  import('./CelebrationVendorsGuide').then((m) => ({ default: m.CelebrationVendorsGuide })),
);
const GearCareGuideCard = lazy(() =>
  import('./GearCareGuideCard').then((m) => ({ default: m.GearCareGuideCard })),
);
const UtahEventsGuide = lazy(() =>
  import('./UtahEventsGuide').then((m) => ({ default: m.UtahEventsGuide })),
);
const MorningCoffeeGuide = lazy(() =>
  import('./MorningCoffeeGuide').then((m) => ({ default: m.MorningCoffeeGuide })),
);
const KitchenAllergyBoard = lazy(() =>
  import('./KitchenAllergyBoard').then((m) => ({ default: m.KitchenAllergyBoard })),
);
const AltitudeComfortGuide = lazy(() =>
  import('./AltitudeComfortGuide').then((m) => ({ default: m.AltitudeComfortGuide })),
);
const CanyonScavengerStudio = lazy(() =>
  import('./CanyonScavengerStudio').then((m) => ({ default: m.CanyonScavengerStudio })),
);
const IndoorOutingsGuide = lazy(() =>
  import('./IndoorOutingsGuide').then((m) => ({ default: m.IndoorOutingsGuide })),
);
const CanyonAlmanacCard = lazy(() =>
  import('./CanyonAlmanacCard').then((m) => ({ default: m.CanyonAlmanacCard })),
);
const TeenAdventureGuide = lazy(() =>
  import('./TeenAdventureGuide').then((m) => ({ default: m.TeenAdventureGuide })),
);
const BackyardGrillPlanner = lazy(() =>
  import('./BackyardGrillPlanner').then((m) => ({ default: m.BackyardGrillPlanner })),
);
const UtahHarvestGuide = lazy(() =>
  import('./UtahHarvestGuide').then((m) => ({ default: m.UtahHarvestGuide })),
);
const CouplesRetreatGuide = lazy(() =>
  import('./CouplesRetreatGuide').then((m) => ({ default: m.CouplesRetreatGuide })),
);
const UtahLakePaddleGuide = lazy(() =>
  import('./UtahLakePaddleGuide').then((m) => ({ default: m.UtahLakePaddleGuide })),
);
const UtahGolfGuide = lazy(() =>
  import('./UtahGolfGuide').then((m) => ({ default: m.UtahGolfGuide })),
);
const UtahLiveArtsGuide = lazy(() =>
  import('./UtahLiveArtsGuide').then((m) => ({ default: m.UtahLiveArtsGuide })),
);
const WasatchBucketListGuide = lazy(() =>
  import('./WasatchBucketListGuide').then((m) => ({ default: m.WasatchBucketListGuide })),
);
const UtahCyclingGuide = lazy(() =>
  import('./UtahCyclingGuide').then((m) => ({ default: m.UtahCyclingGuide })),
);
const UtahTrailRidesGuide = lazy(() =>
  import('./UtahTrailRidesGuide').then((m) => ({ default: m.UtahTrailRidesGuide })),
);
const UtahVerticalAdventuresGuide = lazy(() =>
  import('./UtahVerticalAdventuresGuide').then((m) => ({ default: m.UtahVerticalAdventuresGuide })),
);
const UtahBloomsFallsGuide = lazy(() =>
  import('./UtahBloomsFallsGuide').then((m) => ({ default: m.UtahBloomsFallsGuide })),
);
const ProvoRiverAnglingGuide = lazy(() =>
  import('./ProvoRiverAnglingGuide').then((m) => ({ default: m.ProvoRiverAnglingGuide })),
);
const UtahSnowPlayGuide = lazy(() =>
  import('./UtahSnowPlayGuide').then((m) => ({ default: m.UtahSnowPlayGuide })),
);
const UtahMuseumsCampusGuide = lazy(() =>
  import('./UtahMuseumsCampusGuide').then((m) => ({ default: m.UtahMuseumsCampusGuide })),
);
const UtahParkExtensionsGuide = lazy(() =>
  import('./UtahParkExtensionsGuide').then((m) => ({ default: m.UtahParkExtensionsGuide })),
);
const UtahRunningFitnessGuide = lazy(() =>
  import('./UtahRunningFitnessGuide').then((m) => ({ default: m.UtahRunningFitnessGuide })),
);
const UtahOhvBackcountryGuide = lazy(() =>
  import('./UtahOhvBackcountryGuide').then((m) => ({ default: m.UtahOhvBackcountryGuide })),
);
const UtahSweetTreatsGuide = lazy(() =>
  import('./UtahSweetTreatsGuide').then((m) => ({ default: m.UtahSweetTreatsGuide })),
);
const UtahDrinksTastingGuide = lazy(() =>
  import('./UtahDrinksTastingGuide').then((m) => ({ default: m.UtahDrinksTastingGuide })),
);
const UtahPicnicOverlooksGuide = lazy(() =>
  import('./UtahPicnicOverlooksGuide').then((m) => ({ default: m.UtahPicnicOverlooksGuide })),
);
const UtahThermalSpringsGuide = lazy(() =>
  import('./UtahThermalSpringsGuide').then((m) => ({ default: m.UtahThermalSpringsGuide })),
);
const UtahLocalShoppingGuide = lazy(() =>
  import('./UtahLocalShoppingGuide').then((m) => ({ default: m.UtahLocalShoppingGuide })),
);
const UtahHeritageTrainsGuide = lazy(() =>
  import('./UtahHeritageTrainsGuide').then((m) => ({ default: m.UtahHeritageTrainsGuide })),
);
const UtahGeologyCavesGuide = lazy(() =>
  import('./UtahGeologyCavesGuide').then((m) => ({ default: m.UtahGeologyCavesGuide })),
);
const UtahScenicLiftsGuide = lazy(() =>
  import('./UtahScenicLiftsGuide').then((m) => ({ default: m.UtahScenicLiftsGuide })),
);
const UtahWildlifeBirdingGuide = lazy(() =>
  import('./UtahWildlifeBirdingGuide').then((m) => ({ default: m.UtahWildlifeBirdingGuide })),
);
const UtahGamedayTournamentsGuide = lazy(() =>
  import('./UtahGamedayTournamentsGuide').then((m) => ({ default: m.UtahGamedayTournamentsGuide })),
);
const UtahCourtsDiscgolfGuide = lazy(() =>
  import('./UtahCourtsDiscgolfGuide').then((m) => ({ default: m.UtahCourtsDiscgolfGuide })),
);
const UtahBoatingMarinasGuide = lazy(() =>
  import('./UtahBoatingMarinasGuide').then((m) => ({ default: m.UtahBoatingMarinasGuide })),
);
const UtahFilmLocationsGuide = lazy(() =>
  import('./UtahFilmLocationsGuide').then((m) => ({ default: m.UtahFilmLocationsGuide })),
);
const UtahFarmsRodeoGuide = lazy(() =>
  import('./UtahFarmsRodeoGuide').then((m) => ({ default: m.UtahFarmsRodeoGuide })),
);
const UtahAerialFlightGuide = lazy(() =>
  import('./UtahAerialFlightGuide').then((m) => ({ default: m.UtahAerialFlightGuide })),
);
const UtahMakerStudiosGuide = lazy(() =>
  import('./UtahMakerStudiosGuide').then((m) => ({ default: m.UtahMakerStudiosGuide })),
);
const CorporateRetreatStudio = lazy(() =>
  import('./CorporateRetreatStudio').then((m) => ({ default: m.CorporateRetreatStudio })),
);
const WorkationGuideCard = lazy(() =>
  import('./WorkationGuideCard').then((m) => ({ default: m.WorkationGuideCard })),
);
const LiveEventOffersStrip = lazy(() =>
  import('./LiveEventOffersStrip').then((m) => ({ default: m.LiveEventOffersStrip })),
);
const GroupChecklistStudio = lazy(() =>
  import('./GroupChecklistStudio').then((m) => ({ default: m.GroupChecklistStudio })),
);
const StayPolicyClarityCard = lazy(() =>
  import('./StayPolicyClarityCard').then((m) => ({ default: m.StayPolicyClarityCard })),
);
const DirectSavingsTrustCard = lazy(() =>
  import('./DirectSavingsTrustCard').then((m) => ({ default: m.DirectSavingsTrustCard })),
);
const CelebrationDiningPlanner = lazy(() =>
  import('./CelebrationDiningPlanner').then((m) => ({ default: m.CelebrationDiningPlanner })),
);
const TripItineraryStudio = lazy(() =>
  import('./TripItineraryStudio').then((m) => ({ default: m.TripItineraryStudio })),
);
const AirportTransferStudio = lazy(() =>
  import('./AirportTransferStudio').then((m) => ({ default: m.AirportTransferStudio })),
);
const RoomAssignmentPlanner = lazy(() =>
  import('./RoomAssignmentPlanner').then((m) => ({ default: m.RoomAssignmentPlanner })),
);
const AccessibilityGuideCard = lazy(() =>
  import('./AccessibilityGuideCard').then((m) => ({ default: m.AccessibilityGuideCard })),
);
const FamilyKidsGuideCard = lazy(() =>
  import('./FamilyKidsGuideCard').then((m) => ({ default: m.FamilyKidsGuideCard })),
);
const PetStayGuideCard = lazy(() =>
  import('./PetStayGuideCard').then((m) => ({ default: m.PetStayGuideCard })),
);
const GroupExpenseSplitter = lazy(() =>
  import('./GroupExpenseSplitter').then((m) => ({ default: m.GroupExpenseSplitter })),
);
import { calendarCanOfferStays, loadQuoteCalendar } from '../lib/booked-nights';
import { applyPublicShare, GROUP_TRIP, groupQuoteLink, groupQuotePending, groupQuoteUnread, groupTripNote, houseIndexSchema, housePageHref, housePageSearch, parseHousePath, publicHouse, publicHouses, publicShare } from '../lib/house-page';
import { cardAmenities, houseFacts, houseProfile } from '../lib/house-catalog';
import { houseGallery, photoSrcSet } from '../lib/house-photos';
import { heldSearchLines, houseCardLines, houseRhythms, partyFitList, searchHouses, stayRuleLines } from '../lib/house-search';
import { eventPlanCompare } from '../lib/event-plan';
import { openingStay } from '../lib/booking-open';
import { denverToday } from '../lib/market/dates';
import type { HouseId } from '../lib/market/types';

const EMPTY_NIGHTS: Record<HouseId, string[]> = { ranch: [], lindon: [], river: [] };

function readHouseQuery() {
  const params = new URLSearchParams(window.location.search);
  return {
    checkIn: params.get('in') ?? '',
    checkOut: params.get('out') ?? '',
    guests: params.get('guests') ?? '',
    children: params.get('children') ?? '',
  };
}

export function HouseSite() {
  const which = parseHousePath(window.location.pathname);
  if (which === 'index') return <HouseIndex />;
  if (!which) {
    return (
      <div className="min-h-screen px-4 py-10 sm:px-8">
        <p className="text-sm">That house is not listed.</p>
        <a className="mt-4 inline-block underline" href="/houses/" data-bot="houses-missing">
          All houses
        </a>
      </div>
    );
  }
  return <HouseListing house={publicHouse(which)} />;
}

/**
 * The house list.
 *
 * Rebuilt as three large photo cards, because this page is the first thing a guest sees and it used to open
 * with a paragraph of booking policy, an ask-the-guide box, and six stacked text panels before any picture.
 * The cards carry the pictures, the size of the house, and the three or four amenities that decide a booking.
 *
 * The date search stays — it is the one thing on a list page that saves a guest a step — but it sits under the
 * cards as a compact bar, and its results annotate the cards rather than replacing them.
 */
function HouseIndex() {
  const houses = publicHouses();
  const share = publicShare('index');
  const siteControl = useSiteControl();
  const initial = readHouseQuery();
  const [stay, setStay] = useState(initial);
  const [groupStudioTab, setGroupStudioTab] = useState<'compare' | 'dates' | 'itinerary' | 'rooms' | 'layout' | 'traditions' | 'games' | 'scavenger' | 'meals' | 'grill' | 'coffee' | 'allergy' | 'harvest' | 'vendors' | 'split' | 'checklist' | 'travel' | 'carpool' | 'errands' | 'passes' | 'gear' | 'events' | 'indoor' | 'almanac' | 'paddle' | 'golf' | 'live_arts' | 'bucket_list' | 'cycling' | 'trail_rides' | 'vertical' | 'blooms_falls' | 'angling' | 'snow_play' | 'museums_campus' | 'park_extensions' | 'running_fitness' | 'ohv_backcountry' | 'sweet_treats' | 'drinks_tasting' | 'picnic_overlooks' | 'thermal_springs' | 'local_shopping' | 'heritage_trains' | 'geology_caves' | 'scenic_lifts' | 'wildlife_birding' | 'gameday_tournaments' | 'courts_discgolf' | 'boating_marinas' | 'film_locations' | 'farms_rodeo' | 'aerial_flight' | 'maker_studios' | 'altitude' | 'mobility' | 'kids' | 'teens' | 'pets' | 'couples' | 'workation' | 'wedding' | 'retreat' | 'policies' | 'direct'>('compare');
  const [held, setHeld] = useState<{ house: HouseId; line: string }[]>([]);
  const [cardLines, setCardLines] = useState<{ house: HouseId; line: string; next: string }[]>([]);
  const [listCalendar, setListCalendar] = useState<'loading' | 'ready' | 'unread'>('loading');
  const [groupNights, setGroupNights] = useState<{
    taken: Record<HouseId, string[]>;
    closed: Record<HouseId, string[]>;
    held: Record<HouseId, string[]>;
  } | null>(null);
  const [terrainSeason, setTerrainSeason] = useState<DatasetSeason | undefined>(undefined);
  const banner = siteControl?.content?.announcementBanner;
  const onListCalendar = useCallback((state: 'loading' | 'ready' | 'unread') => {
    setListCalendar(state);
  }, []);
  const onGroupNights = useCallback((nights: {
    taken: Record<HouseId, string[]>;
    closed: Record<HouseId, string[]>;
    held: Record<HouseId, string[]>;
  } | null) => {
    setGroupNights(nights);
  }, []);
  const groupGuests = /^\d+$/.test(stay.guests) ? Number(stay.guests) : undefined;
  const groupChildren = /^\d+$/.test(stay.children) && Number(stay.children) > 0 ? Number(stay.children) : undefined;
  const sizedGroup = groupGuests !== undefined ? groupTripNote(groupGuests, groupChildren ?? 0) : null;
  const group =
    calendarCanOfferStays(listCalendar) && groupNights
      ? groupQuoteLink(
          stay.checkIn,
          stay.checkOut,
          held,
          {
            asOf: denverToday(),
            taken: groupNights.taken,
            closed: groupNights.closed,
            held: groupNights.held,
          },
          groupGuests !== undefined ? { guests: groupGuests, children: groupChildren } : undefined,
        )
      : null;
  const dated = housePageSearch(stay.checkIn, stay.checkOut);
  const cardNote = dated ? 'These house links keep the dates. They do not hold them. Nothing is charged yet.' : '';
  useEffect(() => applyPublicShare(share), [share.title, share.description, share.url]);

  return (
    <div className="min-h-screen" data-bot="houses-index">
      <p className="sr-only" data-bot="page-share">{share.title}</p>
      {houseIndexSchema().map((schema) => (
        <script
          key={String(schema['@type'])}
          type="application/ld+json"
          data-bot={`houses-schema-${String(schema['@type']).toLowerCase()}`}
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      <header className="border-b border-[var(--uml-line)] bg-[var(--uml-bg)] text-[var(--uml-ink)]">
        {banner?.enabled && banner.text ? (
          <div
            className="border-b border-[var(--uml-line)] bg-[var(--uml-gold)]/15 px-4 py-2 text-center text-xs text-[var(--uml-ink)]"
            data-bot="site-announcement-banner"
          >
            {banner.href ? (
              <a href={banner.href} className="underline">
                {banner.text}
              </a>
            ) : (
              banner.text
            )}
          </div>
        ) : null}
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <a href="/houses/" className="flex items-center gap-2">
            <BrandMark />
            <span className="font-display text-xl">Utah Mountain Luxury</span>
          </a>
          <nav aria-label="Explore sections" className="hidden items-center gap-4 text-xs uppercase tracking-[0.15em] text-[var(--uml-muted)] md:flex">
            <a href="#houses-grid" className="hover:text-[var(--uml-ink)] transition-colors">Houses</a>
            <a href="#live-canyon" className="hover:text-[var(--uml-ink)] transition-colors">Live Canyon</a>
            <a href={isFeatureLive(siteControl, 'availability-heatmap') ? '#availability-heatmap' : '#check-dates'} className="hover:text-[var(--uml-ink)] transition-colors">Calendar</a>
            <a href={isFeatureLive(siteControl, 'luxury-trip-planner') ? '#trip-wizard' : '#group-consensus'} className="hover:text-[var(--uml-ink)] transition-colors">Planner</a>
            {isFeatureLive(siteControl, 'destination-seo-hubs-cutover') && <a href="/experiences/" className="hover:text-[var(--uml-ink)] transition-colors">Experiences</a>}
            <a href="#compare-houses" className="hover:text-[var(--uml-ink)] transition-colors">Compare</a>
            <a href="#ask-guide" className="hover:text-[var(--uml-ink)] transition-colors">Guide</a>
          </nav>
          <GuestThemeToggle />
          <p className="hidden text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)] sm:block">
            Book direct · Provo Canyon &amp; Utah Valley
          </p>
        </div>
      </header>

      <div className="relative overflow-hidden border-b border-[var(--uml-line)] bg-[var(--uml-bg)] text-[var(--uml-ink)]">
        <img
          src="/houses/river.jpg"
          alt="Architectural rendering of the River House"
          className="absolute inset-0 h-full w-full object-cover opacity-20"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(to bottom, color-mix(in srgb, var(--uml-bg) 78%, transparent), var(--uml-bg))',
          }}
        />
        <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-8 sm:px-6 sm:pt-12">
          <nav
            aria-label="Explore sections"
            className="mb-4 flex gap-3 overflow-x-auto text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)] md:hidden"
            data-bot="houses-section-jump"
          >
            <a href="#houses-grid" className="shrink-0">Houses</a>
            <a href="#check-dates" className="shrink-0">Dates</a>
            <a href="#compare-houses" className="shrink-0">Compare</a>
            <a href="#ask-guide" className="shrink-0">Guide</a>
          </nav>
          <h1 className="max-w-3xl font-display text-4xl leading-tight sm:text-6xl">
            Three houses for the people you travel with.
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-[var(--uml-muted)] sm:text-base">
            A riverside lodge in Provo Canyon, a group house with a game room in Lindon, and a family home across from the
            Lindon Aquatics Center. Book direct — no platform fee, and a person answers.
          </p>
          <p className="mt-2 text-[11px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            Architectural rendering of the River House
          </p>
          <section id="check-dates" className="mt-6 scroll-mt-20" data-bot="houses-search-wrap">
            <h2 className="font-display text-2xl">Have dates in mind?</h2>
            <p className="mt-1 text-sm text-[var(--uml-muted)]">
              Enter them here and each house below will say whether it fits.
            </p>
            <HouseFinder onStay={setStay} onHeld={setHeld} onCards={setCardLines} onCalendar={onListCalendar} onNights={onGroupNights} />
          </section>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:px-6">
        <Suspense fallback={null}>
          {isFeatureLive(siteControl, 'cinematic-ux-motion-system') ? (
            <GuestJourneyRail
              page="index"
              datesChosen={Boolean(stay.checkIn && stay.checkOut)}
              guestsChosen={Boolean(groupGuests)}
              className="mb-6"
            />
          ) : null}
          {isFeatureLive(siteControl, 'autonomous-marketing-engine') && <LiveEventOffersStrip house="all" />}
        </Suspense>

        {/* The cards. One per house, picture first. */}
        <div id="houses-grid" className="mt-8 scroll-mt-20 grid gap-6 lg:grid-cols-3">
          {houses.map((house) => {
            const profile = houseProfile(house.id);
            const facts = houseFacts(house.id);
            const photos = houseGallery(house.id);
            const status = cardLines.find((row) => row.house === house.id);
            const hold = held.find((row) => row.house === house.id);
            return (
              <a
                key={house.id}
                href={housePageHref(house.id, stay.checkIn, stay.checkOut, stay.guests, stay.children)}
                data-bot={`houses-card-${house.id}`}
                className="group uml-panel flex flex-col overflow-hidden rounded-3xl transition hover:-translate-y-0.5"
              >
                <div className="relative overflow-hidden">
                  <img
                    src={photos[0]?.src ?? house.photo.src}
                    {...photoSrcSet(photos[0]?.src ?? house.photo.src, '(min-width: 1024px) 33vw, 100vw')}
                    alt={house.name}
                    className="h-56 w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                    loading={house.id === 'river' ? 'eager' : 'lazy'}
                    decoding="async"
                  />
                  {photos[0]?.caption ? (
                    <figcaption
                      className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-4 pb-2 pt-8 text-[11px] text-white/85"
                      data-bot="houses-card-caption"
                      data-house={house.id}
                    >
                      {photos[0].caption}
                    </figcaption>
                  ) : null}
                  <span className="absolute right-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-white/85">
                    {photos.length} photos
                  </span>
                </div>
                <div className="flex flex-1 flex-col px-5 py-4">
                  <p className="font-display text-3xl leading-tight">{house.name.replace('The ', '')}</p>
                  <p className="mt-1 text-xs text-[var(--uml-muted)]">{profile.tagline}</p>
                  <ul className="mt-3 flex flex-wrap gap-1.5" data-bot="houses-card-amenities" data-house={house.id}>
                    {cardAmenities(house.id).map((item) => (
                      <li key={item} className="rounded-full border border-[var(--uml-line)] px-2.5 py-1 text-[11px]">
                        {item}
                      </li>
                    ))}
                  </ul>
                  <ul className="mt-3 space-y-0.5 text-xs text-[var(--uml-muted)]" data-bot="houses-card-facts" data-house={house.id}>
                    {facts.slice(0, 3).map((fact) => (
                      <li key={fact.label} data-bot="houses-card-fact">
                        {fact.label} {fact.value}
                      </li>
                    ))}
                  </ul>
                  {status?.line ? (
                    <p className="mt-3 text-sm" data-bot="houses-card-status" data-house={house.id}>
                      {status.line}
                    </p>
                  ) : hold?.line ? (
                    <p className="mt-3 text-sm" data-bot="houses-card-held" data-house={house.id}>
                      {hold.line}
                    </p>
                  ) : null}
                  <span className="mt-auto inline-block pt-4 text-xs uppercase tracking-[0.16em] text-[var(--uml-gold)]" data-bot="houses-card-cta">
                    View the house →
                  </span>
                </div>
              </a>
            );
          })}
        </div>

        {cardNote ? (
          <p className="mt-4 text-sm" data-bot="houses-card-note">
            {cardNote}
          </p>
        ) : null}

        <DirectBookingPromises />

        <div id="live-canyon" className="mt-8 scroll-mt-20">
          <CanyonConditionsBar targetDate={stay.checkIn} />
        </div>

        <div id="compare-houses" className="scroll-mt-20">
          <HouseCompareMatrix
            checkIn={stay.checkIn}
            checkOut={stay.checkOut}
            guests={stay.guests}
            childrenCount={stay.children}
          />
        </div>

        {(groupGuests === undefined || sizedGroup) && (
        <section className="uml-panel mt-10 rounded-3xl px-6 py-5" data-bot="houses-group">
          <p className="uml-kicker">Bringing both sides of the family</p>
          <p className="mt-2 max-w-2xl text-sm">{sizedGroup ?? GROUP_TRIP}</p>
          {listCalendar === 'loading' ? (
            <span className="mt-4 inline-block" data-bot="houses-group-quote" data-quoted="no">
              {groupQuotePending().label}
            </span>
          ) : group ? (
            <a
              className="uml-gold-btn mt-4 inline-block rounded-full px-5 py-3 text-xs uppercase tracking-[0.16em]"
              href={group.quoted || !dated ? group.href : undefined}
              data-bot="houses-group-quote"
              data-quoted={group.quoted ? 'yes' : 'no'}
            >
              {group.label}
            </a>
          ) : (
            <span className="mt-4 inline-block" data-bot="houses-group-quote" data-quoted="no">
              {groupQuoteUnread().label}
            </span>
          )}
        </section>
        )}

        <section id="ask-guide" className="mt-10 scroll-mt-20" data-bot="houses-guide">
          <GuideDesk
            stay={
              stay.checkIn && stay.checkOut
                ? { checkIn: stay.checkIn, checkOut: stay.checkOut, guests: groupGuests ?? null, children: groupChildren }
                : null
            }
          />
        </section>

        <Suspense fallback={null}>
          {isFeatureLive(siteControl, 'availability-heatmap') ? (
            <section id="availability-heatmap" className="mt-12 scroll-mt-20">
              <AvailabilityHeatmap
                house="all"
                calendar={listCalendar === 'ready' ? 'live' : listCalendar === 'loading' ? 'loading' : 'off'}
                taken={groupNights?.taken ?? EMPTY_NIGHTS}
                closed={groupNights?.closed ?? EMPTY_NIGHTS}
                held={groupNights?.held ?? EMPTY_NIGHTS}
                selectedCheckIn={stay.checkIn || undefined}
                selectedCheckOut={stay.checkOut || undefined}
                onPickStay={(pick) => {
                  window.location.href = housePageHref(pick.house, pick.checkIn, pick.checkOut, stay.guests, stay.children);
                }}
              />
            </section>
          ) : null}

          {isFeatureLive(siteControl, 'luxury-trip-planner') ? (
            <section id="trip-wizard" className="mt-12 scroll-mt-20">
              <TripPlannerWizard
                onApplyDates={(pick) => {
                  window.location.href = housePageHref(
                    pick.house,
                    pick.checkIn ?? '',
                    pick.checkOut ?? '',
                    String(pick.guests),
                    pick.children > 0 ? String(pick.children) : '',
                  );
                }}
              />
            </section>
          ) : null}

          {isFeatureLive(siteControl, 'cinematic-timeline-soundscape') ? (
            <section id="canyon-story" className="mt-12 space-y-6 scroll-mt-20">
              <CinematicHeroStrip house="river" checkIn={stay.checkIn || undefined} />
              <MountainSoundscape preset="provo-river" />
            </section>
          ) : null}

          {isFeatureLive(siteControl, 'canyon-3d-map-seasons') ? (
            <section id="canyon-3d-explorer" className="mt-12 space-y-6 scroll-mt-20">
              <SeasonAtmosphereSwitcher
                house="all"
                checkIn={stay.checkIn || undefined}
                onSeasonChange={(next) => setTerrainSeason(next)}
              />
              <MountainTerrainExplorer house="river" season={terrainSeason} />
            </section>
          ) : null}

          {isFeatureLive(siteControl, 'canyon-3d-map-seasons') ? (
            <section id="venue-matrix" className="mt-12 scroll-mt-20">
              <VenueDistanceMatrix />
            </section>
          ) : null}

            <section id="group-consensus" className="mt-12 space-y-6 scroll-mt-20" data-bot="group-planning-studios">
              <PlanningMenu title="Plan together" bot="group-studio-tab"
                value={groupStudioTab} onSelect={setGroupStudioTab}
                shortcuts={['compare', 'dates', 'itinerary', 'rooms']}
                choices={[
                    ['compare', 'Compare & Vote Houses'],
                    ['dates', 'Group Dates & Split-Pay'],
                    ['itinerary', 'Multi-Day Trip Builder'],
                    ['rooms', 'Bedroom & Family Chart'],
                    ['layout', 'Gathering Zones & Weather'],
                    ['traditions', 'Reunion Traditions & Run-of-Show'],
                    ['games', 'Game-Night Bracket'],
                    ['scavenger', 'Canyon Scavenger Bingo'],
                    ['meals', 'Group Meals & Cook Rotation'],
                    ['grill', 'Backyard Grill & Cookout'],
                    ['coffee', 'Morning Coffee & Bakeries'],
                    ['allergy', 'Kitchen Allergy & Cooler Split'],
                    ['harvest', 'Farmers Markets & U-Pick Orchards'],
                    ['vendors', 'Celebration Cake, Florals & Catering'],
                    ['split', 'Cent-Exact Cost Split'],
                    ['checklist', 'Grocery & Gear Split'],
                    ['travel', 'SLC vs PVU & AWD'],
                    ['errands', 'Arrival Errands & Stops'],
                    ['carpool', 'Carpool, AWD & EV Chargers'],
                    ['passes', 'Utah Permits & Passes'],
                    ['gear', 'Ski, Wader & Bike Gear Care'],
                    ['events', '12-Month Utah Events'],
                    ['indoor', 'Rainy-Day Indoor Outings'],
                    ['almanac', 'Canyon History Almanac'],
                    ['altitude', 'Altitude, Sleep & Hydration'],
                    ['mobility', 'Seniors & Strollers'],
                    ['kids', 'Toddlers & Kids Safety'],
                    ['teens', 'Teens & Young Adults'],
                    ['couples', 'Couples & Anniversaries'],
                    ['paddle', 'Lakes & Paddleboards'],
                    ['golf', 'Mountain Golf & Disc Golf'],
                    ['live_arts', 'Live Music & Amphitheaters'],
                    ['bucket_list', 'Hot Springs & Scenic Trains'],
                    ['cycling', 'Cycling & River Parkway'],
                    ['trail_rides', 'Horseback & Winter Sleighs'],
                    ['vertical', 'Ziplines & Rock Climbing'],
                    ['blooms_falls', 'Waterfalls, Wildflowers & Foliage'],
                    ['angling', 'Provo River Fly Fishing'],
                    ['snow_play', 'Tubing, Skating & Snow Play'],
                    ['museums_campus', 'Museums & BYU Campus'],
                    ['park_extensions', 'National Park & Mighty 5 Trips'],
                    ['running_fitness', 'Running & Morning Fitness'],
                    ['ohv_backcountry', 'OHV, UTV & Snowmobile Trails'],
                    ['sweet_treats', 'Cocoa, Bakeries & Sweet Treats'],
                    ['drinks_tasting', 'Breweries, Zero-Proof & DABS'],
                    ['picnic_overlooks', 'Canyon Picnics & Sunset Overlooks'],
                    ['thermal_springs', 'Hot Springs & Geothermal Craters'],
                    ['local_shopping', 'Local Boutiques & Art Galleries'],
                    ['heritage_trains', 'Heber Creeper & Heritage Sites'],
                    ['geology_caves', 'Timpanogos Cave, Fossils & Geology'],
                    ['scenic_lifts', 'Scenic Gondolas & Mountain Coasters'],
                    ['wildlife_birding', 'Birding, Wildlife & Wetlands'],
                    ['gameday_tournaments', 'BYU Game Day & Youth Tournaments'],
                    ['courts_discgolf', 'Pickleball, Tennis & Disc Golf'],
                    ['boating_marinas', 'Boating & Marinas'],
                    ['film_locations', 'Film Locations & Movie Night'],
                    ['farms_rodeo', 'Family Farms & Rodeos'],
                    ['aerial_flight', 'Paragliding, Balloons & Gliders'],
                    ['maker_studios', 'Artisan Workshops & Maker Studios'],
                    ['pets', 'Dog-Friendly & Trails'],
                    ['workation', 'Remote Work & Timezones'],
                    ['wedding', 'Wedding Room Blocks'],
                    ['retreat', 'Executive Offsite'],
                    ['policies', 'House Rules & Hold'],
                    ['direct', 'Direct vs OTA Trust'],
                ] as const}
              />
              {groupStudioTab === 'compare' && <CompareVoteStudio />}
              {groupStudioTab === 'dates' && (
                <GroupVotePlanner
                  scope="together"
                  onSelectWinningDates={(pick) => {
                    const target = pick.scope === 'together' ? 'river' : pick.scope;
                    window.location.href = housePageHref(target, pick.checkIn, pick.checkOut, stay.guests, stay.children);
                  }}
                />
              )}
              {groupStudioTab === 'rooms' && <RoomAssignmentPlanner house="together" />}
              {groupStudioTab === 'layout' && <GatheringLayoutPlanner house="together" />}
              {groupStudioTab === 'traditions' && <TraditionKeeperStudio house="together" />}
              {groupStudioTab === 'games' && <GameNightDeck house="together" />}
              {groupStudioTab === 'vendors' && <CelebrationVendorsGuide house="together" />}
              {groupStudioTab === 'itinerary' && <TripItineraryStudio house="together" />}
              {groupStudioTab === 'meals' && <CelebrationDiningPlanner house="together" />}
              {groupStudioTab === 'split' && <GroupExpenseSplitter house="together" />}
              {groupStudioTab === 'checklist' && <GroupChecklistStudio house="together" />}
              {groupStudioTab === 'travel' && <AirportTransferStudio house="together" />}
              {groupStudioTab === 'errands' && <ArrivalErrandsPlanner house="together" />}
              {groupStudioTab === 'carpool' && <CarpoolCoordinatorStudio house="together" />}
              {groupStudioTab === 'passes' && <UtahPassesGuide house="together" />}
              {groupStudioTab === 'gear' && <GearCareGuideCard house="together" />}
              {groupStudioTab === 'events' && <UtahEventsGuide house="together" />}
              {groupStudioTab === 'coffee' && <MorningCoffeeGuide house="together" />}
              {groupStudioTab === 'allergy' && <KitchenAllergyBoard house="together" />}
              {groupStudioTab === 'altitude' && <AltitudeComfortGuide house="together" />}
              {groupStudioTab === 'scavenger' && <CanyonScavengerStudio house="together" />}
              {groupStudioTab === 'indoor' && <IndoorOutingsGuide house="together" />}
              {groupStudioTab === 'almanac' && <CanyonAlmanacCard house="together" />}
              {groupStudioTab === 'teens' && <TeenAdventureGuide house="together" />}
              {groupStudioTab === 'grill' && <BackyardGrillPlanner house="together" />}
              {groupStudioTab === 'harvest' && <UtahHarvestGuide house="together" />}
              {groupStudioTab === 'couples' && <CouplesRetreatGuide house="together" />}
              {groupStudioTab === 'paddle' && <UtahLakePaddleGuide house="together" />}
              {groupStudioTab === 'golf' && <UtahGolfGuide house="together" />}
              {groupStudioTab === 'live_arts' && <UtahLiveArtsGuide house="together" />}
              {groupStudioTab === 'bucket_list' && <WasatchBucketListGuide house="together" />}
              {groupStudioTab === 'cycling' && <UtahCyclingGuide house="together" />}
              {groupStudioTab === 'trail_rides' && <UtahTrailRidesGuide house="together" />}
              {groupStudioTab === 'vertical' && <UtahVerticalAdventuresGuide house="together" />}
              {groupStudioTab === 'blooms_falls' && <UtahBloomsFallsGuide house="together" />}
              {groupStudioTab === 'angling' && <ProvoRiverAnglingGuide house="together" />}
              {groupStudioTab === 'snow_play' && <UtahSnowPlayGuide house="together" />}
              {groupStudioTab === 'museums_campus' && <UtahMuseumsCampusGuide house="together" />}
              {groupStudioTab === 'park_extensions' && <UtahParkExtensionsGuide house="together" />}
              {groupStudioTab === 'running_fitness' && <UtahRunningFitnessGuide house="together" />}
              {groupStudioTab === 'ohv_backcountry' && <UtahOhvBackcountryGuide house="together" />}
              {groupStudioTab === 'sweet_treats' && <UtahSweetTreatsGuide house="together" />}
              {groupStudioTab === 'drinks_tasting' && <UtahDrinksTastingGuide house="together" />}
              {groupStudioTab === 'picnic_overlooks' && <UtahPicnicOverlooksGuide house="together" />}
              {groupStudioTab === 'thermal_springs' && <UtahThermalSpringsGuide house="together" />}
              {groupStudioTab === 'local_shopping' && <UtahLocalShoppingGuide house="together" />}
              {groupStudioTab === 'heritage_trains' && <UtahHeritageTrainsGuide house="together" />}
              {groupStudioTab === 'geology_caves' && <UtahGeologyCavesGuide house="together" />}
              {groupStudioTab === 'scenic_lifts' && <UtahScenicLiftsGuide house="together" />}
              {groupStudioTab === 'wildlife_birding' && <UtahWildlifeBirdingGuide house="together" />}
              {groupStudioTab === 'gameday_tournaments' && <UtahGamedayTournamentsGuide house="together" />}
              {groupStudioTab === 'courts_discgolf' && <UtahCourtsDiscgolfGuide house="together" />}
              {groupStudioTab === 'boating_marinas' && <UtahBoatingMarinasGuide house="together" />}
              {groupStudioTab === 'film_locations' && <UtahFilmLocationsGuide house="together" />}
              {groupStudioTab === 'farms_rodeo' && <UtahFarmsRodeoGuide house="together" />}
              {groupStudioTab === 'aerial_flight' && <UtahAerialFlightGuide house="together" />}
              {groupStudioTab === 'maker_studios' && <UtahMakerStudiosGuide house="together" />}
              {groupStudioTab === 'mobility' && <AccessibilityGuideCard house="together" />}
              {groupStudioTab === 'kids' && <FamilyKidsGuideCard />}
              {groupStudioTab === 'pets' && <PetStayGuideCard />}
              {groupStudioTab === 'workation' && <WorkationGuideCard house="together" />}
              {groupStudioTab === 'wedding' && <WeddingBlockStudio house="compound" />}
              {groupStudioTab === 'retreat' && <CorporateRetreatStudio />}
              {groupStudioTab === 'policies' && <StayPolicyClarityCard house="together" />}
              {groupStudioTab === 'direct' && <DirectSavingsTrustCard house="together" />}
            </section>

          {isFeatureLive(siteControl, 'moonshot-luxury-innovations') ? (
            <section id="mood-voice-studio" className="mt-12 space-y-6 scroll-mt-20">
              <VoiceFirstNavigator />
              <MoodAtmosphereStudio house="river" />
            </section>
          ) : null}

          {isFeatureLive(siteControl, 'destination-seo-hubs-cutover') ? (
            <section id="destination-hubs" className="mt-12 scroll-mt-20" data-bot="houses-experience-hubs">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="uml-kicker">Provo Canyon &amp; Wasatch Guides</p>
                  <h2 className="mt-1 font-display text-3xl sm:text-4xl">Plan by season &amp; occasion</h2>
                </div>
                <a href="/experiences/" className="text-xs uppercase tracking-[0.16em] text-[var(--uml-gold)] underline">
                  All destination guides →
                </a>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {experienceHubs().map((hub) => (
                  <a
                    key={hub.slug}
                    href={`/experiences/${hub.slug}/`}
                    className="uml-panel rounded-3xl p-5 transition hover:-translate-y-0.5"
                    data-bot={`houses-hub-${hub.slug}`}
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--uml-gold)]">
                      {hub.kicker}
                    </p>
                    <p className="mt-2 font-display text-2xl leading-snug text-[var(--uml-ink)]">{hub.headline}</p>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--uml-muted)]">{hub.lede}</p>
                  </a>
                ))}
              </div>
            </section>
          ) : null}

          <ReturningGuestClub house="river" />
          {isFeatureLive(siteControl, 'pdf-luxury-brochure') ? (
            <section id="collection-lookbook" className="mt-12 space-y-8 scroll-mt-20">
              <LuxuryBrochureExport house="all" />
            </section>
          ) : null}
        </Suspense>
      </div>

      <Suspense fallback={null}>
        {isFeatureLive(siteControl, 'cinematic-ux-motion-system') ? (
          <LuxuryFloatingBar
            page="index"
            checkIn={stay.checkIn || undefined}
            checkOut={stay.checkOut || undefined}
            guests={groupGuests ?? null}
            datesChosen={Boolean(stay.checkIn && stay.checkOut)}
            guestsChosen={Boolean(groupGuests)}
          />
        ) : null}
        {isFeatureLive(siteControl, 'ask-nora-concierge') ? (
          <LuxuryConciergeDrawer
            checkIn={stay.checkIn || undefined}
            checkOut={stay.checkOut || undefined}
            guests={groupGuests}
            children={groupChildren}
          />
        ) : null}
      </Suspense>

      <footer className="border-t border-white/10 px-4 py-6 sm:px-6" data-bot="houses-footer">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-xs text-[var(--uml-muted)]">
          <nav aria-label="House policies" className="flex gap-3">
            <a href="/terms" data-bot="houses-terms" className="underline">Terms</a>
            <a href="/privacy" data-bot="houses-privacy" className="underline">Privacy</a>
            <a href="/accessibility" data-bot="houses-accessibility" className="underline">Accessibility</a>
          </nav>
          <p>Questions go to utahmountainluxury@gmail.com.</p>
        </div>
      </footer>
    </div>
  );
}

function HouseFinder({
  onStay,
  onHeld,
  onCards,
  onCalendar,
  onNights,
}: {
  onStay: (stay: { checkIn: string; checkOut: string; guests: string; children: string }) => void;
  onHeld: (rows: { house: HouseId; line: string }[]) => void;
  onCards: (rows: { house: HouseId; line: string; next: string }[]) => void;
  onCalendar: (state: 'loading' | 'ready' | 'unread') => void;
  onNights: (nights: {
    taken: Record<HouseId, string[]>;
    closed: Record<HouseId, string[]>;
    held: Record<HouseId, string[]>;
  } | null) => void;
}) {
  const initial = readHouseQuery();
  const today = denverToday();
  const blank = !initial.checkIn && !initial.checkOut;
  const seed = openingStay('river', today);
  const [checkIn, setCheckIn] = useState(blank ? seed.checkIn : initial.checkIn);
  const [checkOut, setCheckOut] = useState(blank ? seed.checkOut : initial.checkOut);
  const checkInNow = useRef(checkIn);
  const checkOutNow = useRef(checkOut);
  checkInNow.current = checkIn;
  checkOutNow.current = checkOut;
  const [guests, setGuests] = useState(initial.guests);
  const [children, setChildren] = useState(initial.children);
  useEffect(() => {
    onStay({ checkIn, checkOut, guests, children });
  }, [checkIn, checkOut, guests, children, onStay]);
  const [asked, setAsked] = useState(Boolean(initial.checkIn && initial.checkOut && initial.guests));
  const [searchRevision, setSearchRevision] = useState(0);
  const [calendar, setCalendar] = useState<'loading' | 'ready' | 'unread'>('loading');
  const [taken, setTaken] = useState(EMPTY_NIGHTS);
  const [closed, setClosed] = useState(EMPTY_NIGHTS);
  const [calendarHeld, setCalendarHeld] = useState(EMPTY_NIGHTS);

  useEffect(() => {
    let cancel = false;
    const dropUnverifiedSeed = () => {
      if (blank && checkInNow.current === seed.checkIn && checkOutNow.current === seed.checkOut) {
        setCheckIn('');
        setCheckOut('');
      }
    };
    loadQuoteCalendar(searchRevision > 0 || Boolean(initial.checkIn && initial.checkOut))
      .then((result) => {
        if (cancel) return;
        if (!result) {
          setCalendar('unread');
          dropUnverifiedSeed();
          return;
        }
        setTaken(result.nights);
        setClosed(result.closed);
        setCalendarHeld(result.held);
        setCalendar('ready');
        if (blank && checkInNow.current === seed.checkIn && checkOutNow.current === seed.checkOut) {
          const next = openingStay('river', today, result.nights.river ?? [], result.closed.river ?? [], result.held.river ?? []);
          if (next.checkIn !== checkInNow.current || next.checkOut !== checkOutNow.current) {
            setCheckIn(next.checkIn);
            setCheckOut(next.checkOut);
          }
        }
      })
      .catch(() => {
        if (!cancel) {
          setCalendar('unread');
          dropUnverifiedSeed();
        }
      });
    return () => {
      cancel = true;
    };
  }, [searchRevision]);

  function ask(event: FormEvent) {
    event.preventDefault();
    setCalendar('loading');
    setSearchRevision((revision) => revision + 1);
    setAsked(true);
    const params = new URLSearchParams();
    if (checkIn) params.set('in', checkIn);
    if (checkOut) params.set('out', checkOut);
    if (guests) params.set('guests', guests);
    if (children) params.set('children', children);
    const query = params.toString();
    window.history.replaceState(null, '', query ? `/houses/?${query}` : '/houses/');
  }

  const guestCount = /^\d+$/.test(guests) ? Number(guests) : null;
  const childCount = /^\d+$/.test(children) ? Number(children) : undefined;
  const calendarReady = calendarCanOfferStays(calendar);
  const result =
    asked && calendarReady && guestCount !== null && checkIn && checkOut
      ? searchHouses(checkIn, checkOut, guestCount, childCount, taken, denverToday(), () => 'unknown', closed, calendarHeld)
      : null;
  const held =
    calendarReady && !result && checkIn && checkOut
      ? heldSearchLines(checkIn, checkOut, taken, denverToday(), closed, calendarHeld)
      : [];
  const heldKey = held.map((row) => row.line).join('|');
  useEffect(() => {
    onHeld(
      calendarCanOfferStays(calendar) && checkIn && checkOut
        ? heldSearchLines(checkIn, checkOut, taken, denverToday(), closed, calendarHeld)
        : [],
    );
  }, [calendar, checkIn, checkOut, taken, closed, calendarHeld, onHeld, heldKey]);
  const cardKey = houseCardLines(
    checkIn,
    checkOut,
    taken,
    denverToday(),
    closed,
    guestCount ?? undefined,
    guestCount !== null ? childCount : undefined,
    calendarHeld,
  )
    .map((row) => row.line)
    .join('|');
  useEffect(() => {
    onCards(
      calendarCanOfferStays(calendar)
        ? houseCardLines(
            checkIn,
            checkOut,
            taken,
            denverToday(),
            closed,
            guestCount ?? undefined,
            guestCount !== null ? childCount : undefined,
            calendarHeld,
          )
        : [],
    );
  }, [calendar, checkIn, checkOut, taken, closed, calendarHeld, guestCount, childCount, onCards, cardKey]);
  useEffect(() => {
    onCalendar(calendar);
    onNights(calendarCanOfferStays(calendar) ? { taken, closed, held: calendarHeld } : null);
  }, [calendar, taken, closed, calendarHeld, onCalendar, onNights]);
  const rhythms = asked && checkIn && checkOut ? houseRhythms(checkIn, checkOut) : [];
  const fit = asked && calendar === 'unread' && guestCount !== null ? partyFitList(guestCount, childCount) : null;
  const rules =
    asked && calendar === 'unread' && checkIn && checkOut
      ? stayRuleLines(checkIn, checkOut, guestCount ?? undefined, childCount, denverToday())
      : [];
  return (
    <form className="uml-panel mt-4 rounded-3xl px-5 py-4" data-bot="houses-search" onSubmit={ask}>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="text-[11px] uppercase tracking-[0.12em] text-[var(--uml-muted)]">
          Check-in
          <input
            type="date"
            required
            value={checkIn}
            onChange={(event) => setCheckIn(event.target.value)}
            className="mt-1 rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)]"
            data-bot="houses-search-in"
          />
        </label>
        <label className="text-[11px] uppercase tracking-[0.12em] text-[var(--uml-muted)]">
          Check-out
          <input
            type="date"
            required
            value={checkOut}
            onChange={(event) => setCheckOut(event.target.value)}
            className="mt-1 rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)]"
            data-bot="houses-search-out"
          />
        </label>
        <label className="text-[11px] uppercase tracking-[0.12em] text-[var(--uml-muted)]">
          Guests
          <input
            type="number"
            min={1}
            required
            value={guests}
            onChange={(event) => setGuests(event.target.value)}
            className="mt-1 w-20 rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm"
            data-bot="houses-search-guests"
          />
        </label>
        <label className="text-[11px] uppercase tracking-[0.12em] text-[var(--uml-muted)]">
          Children
          <input
            type="number"
            min={0}
            value={children}
            onChange={(event) => setChildren(event.target.value)}
            className="mt-1 w-20 rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm"
            data-bot="houses-search-children"
          />
        </label>
        <button type="submit" disabled={calendar === 'loading'} className="uml-gold-btn rounded-full px-4 py-2.5 text-[11px] uppercase tracking-[0.14em]" data-bot="houses-search-submit">
          Check these dates
        </button>
      </div>
      {asked && calendar === 'loading' && <p className="mt-3 text-sm">Reading the calendar.</p>}
      {calendar !== 'loading' && (
        <div className="mt-3 space-y-2 text-sm" data-bot="houses-event-plan" data-calendar={calendar}>
          <p data-bot="houses-event-note">
            {calendarReady
              ? 'Upcoming events. A booked start is named and is not linked.'
              : 'The calendar could not be read, so these events are not linked.'}
          </p>
          {calendarReady
            ? eventPlanCompare(denverToday(), { taken, closed, held: calendarHeld }).map((row) => (
            <div key={row.label} data-bot="houses-event-row">
              <p>{row.label}</p>
              {row.houses.map((house) => (
                <p key={house.house} data-bot="houses-event-house" data-house={house.house}>
                  {house.absent ? (
                    `${house.name} is not on this event.`
                  ) : house.hold ? (
                    `${house.name}: ${house.hold}`
                  ) : house.nights == null || !house.checkIn || !house.checkOut ? (
                    `${house.name} cannot quote a start.`
                  ) : (
                    <a
                      href={housePageHref(house.house, house.checkIn, house.checkOut, guests, children)}
                      data-bot="houses-event-link"
                      data-house={house.house}
                    >
                      {house.name}, {house.nights === 1 ? '1 night' : `${house.nights} nights`}. This link does not hold the dates.
                    </a>
                  )}
                </p>
              ))}
            </div>
          ))
            : null}
        </div>
      )}
      {asked && calendar === 'unread' && (
        <p className="mt-3 text-sm" data-bot="houses-search-unread">
          The calendar could not be read. This page will not say a house is open.
        </p>
      )}
      {fit && fit.rows.length > 0 && (
        <div className="mt-3 space-y-1 text-sm" data-bot="houses-search-fit">
          {fit.rows.map((row) => (
            <p key={row.house} data-bot="houses-fit-row" data-house={row.house} data-fits={row.fits ? 'yes' : 'no'}>
              {row.line}
            </p>
          ))}
          {fit.together && <p data-bot="houses-fit-together">{fit.together}</p>}
        </div>
      )}
      {rules.length > 0 && (
        <div className="mt-3 space-y-1 text-sm" data-bot="houses-search-rules">
          {rules.map((row) => (
            <p key={row.house} data-bot="houses-rule-row" data-house={row.house}>
              {row.line}
            </p>
          ))}
        </div>
      )}
      {rhythms.length > 0 && (
        <div className="mt-3 space-y-3 text-sm" data-bot="houses-search-rhythm">
          {rhythms.map((row) => (
            <div key={row.house} data-bot="houses-rhythm-row" data-house={row.house}>
              <p className="font-display text-xl">{row.name}</p>
              {row.lines.map((line) => (
                <p key={line} className="text-[var(--uml-muted)]">
                  {line}
                </p>
              ))}
            </div>
          ))}
        </div>
      )}
      {held.length > 0 && (
        <div className="mt-3 space-y-1 text-sm" data-bot="houses-search-held">
          {held.map((row) => (
            <p key={row.house} data-bot="houses-held-row" data-house={row.house}>
              {row.line}
            </p>
          ))}
        </div>
      )}
      {asked && calendar === 'ready' && guestCount === null && <p className="mt-3 text-sm">Add the number of overnight guests.</p>}
      {result && (
        <div className="mt-3 space-y-2 text-sm">
          {result.event && <p data-bot="houses-search-event">{result.event}</p>}
          {result.rows.map((row) => (
            <p key={row.house}>
              <a href={row.ok ? row.href : undefined} data-bot="houses-search-row" data-house={row.house} data-ok={row.ok ? 'yes' : 'no'}>
                {row.line}
              </a>
            </p>
          ))}
          {result.together && (
            <p>
              <a href={result.together.ok ? result.together.href : undefined} data-bot="houses-search-together" data-ok={result.together.ok ? 'yes' : 'no'}>
                {result.together.line}
              </a>
            </p>
          )}
        </div>
      )}
    </form>
  );
}
