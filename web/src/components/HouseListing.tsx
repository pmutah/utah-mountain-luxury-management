import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { quoteStay } from '../lib/quote';
import { formatWhole } from '../lib/luxury';
import { BrandMark } from './BrandMark';
import { HouseGallery } from './HouseGallery';
import { HouseAmenities, HouseHighlights, HouseRooms } from './HouseStory';
import { HouseFloorLayout } from './HouseFloorLayout';
import { GroupRoomPlanner } from './GroupRoomPlanner';
import { DirectReserveCard } from './DirectReserveCard';
import { StayMonth } from './StayMonth';
import { HouseReviews, HouseFaq } from './HouseSocialProof';
import { GuestThemeToggle } from './GuestThemeToggle';
import { CanyonPocketMap } from './CanyonPocketMap';
import { CanyonConditionsBar } from './CanyonConditionsBar';
import { UtahItineraryStudio } from './UtahItineraryStudio';
import { RiverWingMap } from './RiverWingMap';
import { OpenDatesFinder } from './OpenDatesFinder';
import { isFeatureLive, useSiteControl } from '../lib/site-control-client';
import { PlanningMenu } from './PlanningMenu';
import { CinematicSectionReveal } from './CinematicSectionReveal';
import type { DatasetSeason } from '../lib/seasonal-experience';

const SpatialHouseTour = lazy(() =>
  import('./SpatialHouseTour').then((m) => ({ default: m.SpatialHouseTour })),
);
const VirtualStagingStudio = lazy(() =>
  import('./VirtualStagingStudio').then((m) => ({ default: m.VirtualStagingStudio })),
);
const DayInTheLifeTimeline = lazy(() =>
  import('./DayInTheLifeTimeline').then((m) => ({ default: m.DayInTheLifeTimeline })),
);
const MountainSoundscape = lazy(() =>
  import('./MountainSoundscape').then((m) => ({ default: m.MountainSoundscape })),
);
const AvailabilityHeatmap = lazy(() =>
  import('./AvailabilityHeatmap').then((m) => ({ default: m.AvailabilityHeatmap })),
);
const SavingsWaterfall = lazy(() =>
  import('./SavingsWaterfall').then((m) => ({ default: m.SavingsWaterfall })),
);
const LuxuryAmenityShowcase = lazy(() =>
  import('./LuxuryAmenityShowcase').then((m) => ({ default: m.LuxuryAmenityShowcase })),
);
const MultiGenMobilityMap = lazy(() =>
  import('./MultiGenMobilityMap').then((m) => ({ default: m.MultiGenMobilityMap })),
);
const OutfitterConcierge = lazy(() =>
  import('./OutfitterConcierge').then((m) => ({ default: m.OutfitterConcierge })),
);
const VivianParkStarfield = lazy(() =>
  import('./VivianParkStarfield').then((m) => ({ default: m.VivianParkStarfield })),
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
const PropertyLookbookBanner = lazy(() =>
  import('./PropertyLookbookBanner').then((m) => ({ default: m.PropertyLookbookBanner })),
);
const GroupVotePlanner = lazy(() =>
  import('./GroupVotePlanner').then((m) => ({ default: m.GroupVotePlanner })),
);
const MoodAtmosphereStudio = lazy(() =>
  import('./MoodAtmosphereStudio').then((m) => ({ default: m.MoodAtmosphereStudio })),
);
const ArPropertyPreview = lazy(() =>
  import('./ArPropertyPreview').then((m) => ({ default: m.ArPropertyPreview })),
);
const PersonalizedWelcomeReel = lazy(() =>
  import('./PersonalizedWelcomeReel').then((m) => ({ default: m.PersonalizedWelcomeReel })),
);
const CanyonPackingStudio = lazy(() =>
  import('./CanyonPackingStudio').then((m) => ({ default: m.CanyonPackingStudio })),
);
const CanyonDiningGuide = lazy(() =>
  import('./CanyonDiningGuide').then((m) => ({ default: m.CanyonDiningGuide })),
);
const CanyonLogisticsDesk = lazy(() =>
  import('./CanyonLogisticsDesk').then((m) => ({ default: m.CanyonLogisticsDesk })),
);
const LiveEventOffersStrip = lazy(() =>
  import('./LiveEventOffersStrip').then((m) => ({ default: m.LiveEventOffersStrip })),
);
const FamilyAdventureDeck = lazy(() =>
  import('./FamilyAdventureDeck').then((m) => ({ default: m.FamilyAdventureDeck })),
);
const SundanceCultureGuide = lazy(() =>
  import('./SundanceCultureGuide').then((m) => ({ default: m.SundanceCultureGuide })),
);
const SkiTripConcierge = lazy(() =>
  import('./SkiTripConcierge').then((m) => ({ default: m.SkiTripConcierge })),
);
const CanyonSafetyGuide = lazy(() =>
  import('./CanyonSafetyGuide').then((m) => ({ default: m.CanyonSafetyGuide })),
);
const GroupChecklistStudio = lazy(() =>
  import('./GroupChecklistStudio').then((m) => ({ default: m.GroupChecklistStudio })),
);
const ProvoRiverGuideStudio = lazy(() =>
  import('./ProvoRiverGuideStudio').then((m) => ({ default: m.ProvoRiverGuideStudio })),
);
const PreArrivalIntakeStudio = lazy(() =>
  import('./PreArrivalIntakeStudio').then((m) => ({ default: m.PreArrivalIntakeStudio })),
);
const ScenicDrivesStudio = lazy(() =>
  import('./ScenicDrivesStudio').then((m) => ({ default: m.ScenicDrivesStudio })),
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
const TripItineraryStudio = lazy(() =>
  import('./TripItineraryStudio').then((m) => ({ default: m.TripItineraryStudio })),
);
const GroupExpenseSplitter = lazy(() =>
  import('./GroupExpenseSplitter').then((m) => ({ default: m.GroupExpenseSplitter })),
);
const EveningRitualGuide = lazy(() =>
  import('./EveningRitualGuide').then((m) => ({ default: m.EveningRitualGuide })),
);
const WellnessRecoveryGuide = lazy(() =>
  import('./WellnessRecoveryGuide').then((m) => ({ default: m.WellnessRecoveryGuide })),
);
const CanyonPhotoSpotsGuide = lazy(() =>
  import('./CanyonPhotoSpotsGuide').then((m) => ({ default: m.CanyonPhotoSpotsGuide })),
);
const CanyonProvisionsGuide = lazy(() =>
  import('./CanyonProvisionsGuide').then((m) => ({ default: m.CanyonProvisionsGuide })),
);
const UtahExcursionsGuide = lazy(() =>
  import('./UtahExcursionsGuide').then((m) => ({ default: m.UtahExcursionsGuide })),
);
const WarmSeasonTrailsGuide = lazy(() =>
  import('./WarmSeasonTrailsGuide').then((m) => ({ default: m.WarmSeasonTrailsGuide })),
);
const CanyonNatureGuide = lazy(() =>
  import('./CanyonNatureGuide').then((m) => ({ default: m.CanyonNatureGuide })),
);
const AirportTransferStudio = lazy(() =>
  import('./AirportTransferStudio').then((m) => ({ default: m.AirportTransferStudio })),
);
const DarkSkyAlmanacCard = lazy(() =>
  import('./DarkSkyAlmanacCard').then((m) => ({ default: m.DarkSkyAlmanacCard })),
);
const SnowDayCompanionCard = lazy(() =>
  import('./SnowDayCompanionCard').then((m) => ({ default: m.SnowDayCompanionCard })),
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
const WorkationGuideCard = lazy(() =>
  import('./WorkationGuideCard').then((m) => ({ default: m.WorkationGuideCard })),
);
const PetStayGuideCard = lazy(() =>
  import('./PetStayGuideCard').then((m) => ({ default: m.PetStayGuideCard })),
);
import { calendarCanOfferStays, loadQuoteCalendar, type PublicUnit } from '../lib/booked-nights';
import { applyPublicShare, groupTripNote, housePageSearch, publicShare, readHouseDates, readHouseParty, type PublicHouse } from '../lib/house-page';
import { readStayLink } from '../lib/stay-link';
import { houseProfile, houseFacts } from '../lib/house-catalog';
import { houseGallery } from '../lib/house-photos';
import { bookingRules } from '../lib/booking-rules';
import { houseExtraSchema, houseSafetyLine, houseLicenseLine } from '../lib/house-page';
import { houseRules } from '../lib/house-rules';
import { partyFits } from '../lib/house-stay';
import { bothHouseMonthNote, housePageCalendar } from '../lib/compound';
import { openingStay } from '../lib/booking-open';
import { denverToday } from '../lib/market/dates';
import type { RiverUnitId } from '../lib/river-units';
import type { UpsellId } from '../lib/upsells';
import type { YearPace } from '../lib/market/fill';
import type { HouseId } from '../lib/market/types';

const EMPTY_NIGHTS: Record<HouseId, string[]> = { ranch: [], lindon: [], river: [] };
const EMPTY_LIST: string[] = [];
const EMPTY_APPROVED: Record<HouseId, Array<{ date: string; guest: number }>> = { ranch: [], lindon: [], river: [] };
const EMPTY_HOST_BASES: Record<HouseId, Record<string, number>> = { ranch: {}, lindon: {}, river: {} };
/** The switcher's labels. Short enough to sit three-wide on a phone beside the Reserve button. */
const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];
const SHORT_NAME: Record<HouseId, string> = { river: 'River', ranch: 'Ranch', lindon: 'Lindon' };

/**
 * A house as a guest sees it: pictures first, then what the house is, then the booking card.
 *
 * This is deliberately one screen wide — Airbnb and VRBO both put the photos and the price beside each other
 * because that is how a guest decides. The old page stacked a photo, a searchable guide, a pre-arrival
 * checklist, a message timeline, and a separate quote page; a guest had to leave the house they liked to see
 * a price. Now the price sits on the page, and the extra material lives where it belongs: the guest app after
 * booking, and the printable guide for a stay already confirmed.
 */
export function HousePage({ house }: { house: PublicHouse }) {
  const siteControl = useSiteControl();
  const [terrainSeason, setTerrainSeason] = useState<DatasetSeason | undefined>(undefined);
  /*
   * A shared quote link can carry more than dates: the add-ons that were checked, an arrival time, a later checkout,
   * and whether the stay is a party. `/book/?house=…` links already sent by email, the gap-fill studio, and the group
   * quote all use those keys, so the listing reads them with the same parser rather than a second hand-written one.
   */
  const link = readStayLink(typeof window === 'undefined' ? '' : window.location.search);
  const opened = readHouseDates(typeof window === 'undefined' ? '' : window.location.search);
  const party = readHouseParty(typeof window === 'undefined' ? '' : window.location.search);
  const today = denverToday();
  const linkedStay = opened.checkIn !== '' && opened.checkOut !== '';
  const seed = openingStay(house.id, today);
  const [checkIn, setCheckIn] = useState(linkedStay ? opened.checkIn : seed.checkIn);
  const [checkOut, setCheckOut] = useState(linkedStay ? opened.checkOut : seed.checkOut);
  const checkInNow = useRef(checkIn);
  const checkOutNow = useRef(checkOut);
  checkInNow.current = checkIn;
  checkOutNow.current = checkOut;
  const [guests, setGuests] = useState(party.guests);
  const [children, setChildren] = useState(party.children);
  const [dogs, setDogs] = useState('');
  const [addons, setAddons] = useState<UpsellId[]>(link.addons ?? []);
  const [arrival, setArrival] = useState<string | null>(link.arrive ?? null);
  const [departure, setDeparture] = useState<string | null>(link.leave ?? null);
  const [eventStay, setEventStay] = useState(link.event === true);
  const [calendar, setCalendar] = useState<'loading' | 'live' | 'off'>('loading');
  const [taken, setTaken] = useState(EMPTY_NIGHTS);
  const [closed, setClosed] = useState(EMPTY_NIGHTS);
  /*
   * Nights another guest is finishing a request for. They are not booked, but they are also not this guest's to ask
   * for: `POST /api/book` refuses them with a 409 while the hold lives. The rebuilt page dropped this list, so a held
   * night rendered as free and the guest only found out after filling in the form — the same defect the calendar's own
   * `held` field exists to prevent.
   */
  const [held, setHeld] = useState(EMPTY_NIGHTS);
  const [approved, setApproved] = useState(EMPTY_APPROVED);
  const [hostBases, setHostBases] = useState(EMPTY_HOST_BASES);
  const [paceMap, setPaceMap] = useState<Record<HouseId, YearPace>>({ ranch: 'unknown', lindon: 'unknown', river: 'unknown' });
  const [units, setUnits] = useState<PublicUnit[] | null | undefined>(undefined);
  const [chosenParts, setChosenParts] = useState<RiverUnitId[]>([]);

  useEffect(() => {
    if (house.id !== 'river') setChosenParts([]);
  }, [house.id]);

  useEffect(() => {
    let cancel = false;
    loadQuoteCalendar()
      .then((result) => {
        if (cancel) return;
        if (!result) {
          setUnits(null);
          setCalendar('off');
          if (!linkedStay && checkInNow.current === seed.checkIn && checkOutNow.current === seed.checkOut) {
            setCheckIn('');
            setCheckOut('');
          }
          return;
        }
        setTaken(result.nights);
        setClosed(result.closed);
        setHeld(result.held);
        setApproved(result.approved ?? EMPTY_APPROVED);
        setHostBases(result.hostBases ?? EMPTY_HOST_BASES);
        setPaceMap(result.pace);
        setUnits(result.units ?? null);
        setCalendar('live');
        if (calendarCanOfferStays('live') && !linkedStay && checkInNow.current === seed.checkIn && checkOutNow.current === seed.checkOut) {
          const next = openingStay(
            house.id,
            today,
            result.nights[house.id] ?? [],
            result.closed[house.id] ?? [],
            result.held[house.id] ?? [],
          );
          if (next.checkIn !== checkInNow.current || next.checkOut !== checkOutNow.current) {
            setCheckIn(next.checkIn);
            setCheckOut(next.checkOut);
          }
        }
      })
      .catch(() => {
        if (!cancel) {
          setUnits(null);
          setCalendar('off');
          if (!linkedStay && checkInNow.current === seed.checkIn && checkOutNow.current === seed.checkOut) {
            setCheckIn('');
            setCheckOut('');
          }
        }
      });
    return () => {
      cancel = true;
    };
  }, []);

  const pageSearch = housePageSearch(checkIn, checkOut, guests, children);
  const share = publicShare(house.id);
  const profile = houseProfile(house.id);
  const facts = houseFacts(house.id);
  const photoCount = houseGallery(house.id).length;
  const guestCount = /^\d+$/.test(guests) ? Number(guests) : null;
  const childCount = /^\d+$/.test(children) ? Number(children) : null;
  const dogCount = /^\d+$/.test(dogs) ? Number(dogs) : null;
  const mobileQuote = useMemo(() => {
    if (calendar !== 'live' || chosenParts.length > 0) return null;
    const quoted = quoteStay(house.id, checkIn, checkOut, taken[house.id] ?? [], {
      asOf: today,
      pace: paceMap[house.id] ?? 'unknown',
      closed: [...(closed[house.id] ?? []), ...(held[house.id] ?? [])],
      sheet: approved[house.id] ?? [],
      hostBases: hostBases[house.id] ?? {},
      ...(guestCount !== null ? { guests: guestCount, ...(childCount !== null ? { children: childCount } : {}) } : {}),
      ...(dogCount !== null ? { dogs: dogCount } : {}),
    });
    return quoted.ok ? quoted.stayTotal : null;
  }, [calendar, chosenParts.length, house.id, checkIn, checkOut, taken, today, paceMap, closed, held, approved, hostBases, guestCount, childCount, dogCount]);
  const finderBlocked = useMemo(
    () => [...(closed[house.id] ?? []), ...(held[house.id] ?? [])],
    [closed, held, house.id],
  );

  useEffect(() => applyPublicShare(pageSearch ? { ...share, url: `${share.url}${pageSearch}` } : share), [share.title, share.description, share.url, pageSearch]);
  useEffect(() => {
    /*
     * Keep the address in step with the stay, and keep everything the address already said.
     *
     * This used to replace the whole query with just the dates, which on `/book/?house=ranch` **dropped the house** — so
     * reloading a Ranch quote silently showed the River House, and a link copied from the address bar pointed at the
     * wrong house. On a house page it left a bare `?in=…` query on a path that does not read one.
     *
     * The dates are merged into the existing parameters instead of replacing them, and the house key is written only on
     * `/book/`, which is the one page that reads it.
     */
    const params = new URLSearchParams(window.location.search);
    const stay = new URLSearchParams(pageSearch.startsWith('?') ? pageSearch.slice(1) : pageSearch);
    for (const key of ['in', 'out', 'guests', 'children']) {
      const value = stay.get(key);
      if (value) params.set(key, value);
      else params.delete(key);
    }
    const onBookPath = window.location.pathname === '/book' || window.location.pathname.startsWith('/book/');
    if (onBookPath) params.set('house', house.id);
    const query = params.toString();
    const next = `${window.location.pathname}${query ? `?${query}` : ''}`;
    if (`${window.location.pathname}${window.location.search}` === next) return;
    window.history.replaceState(null, '', next);
  }, [pageSearch, house.id]);

  const rules = useMemo(() => houseRules(house.id), [house.id]);
  const safety = houseSafetyLine();
  const license = houseLicenseLine();
  const [activeSection, setActiveSection] = useState<string>('photos');
  const [reserveSheet, setReserveSheet] = useState(false);
  const [requestedTab, setConciergeTab] = useState<
    'outfitters' | 'itinerary' | 'ski' | 'river' | 'trails' | 'paddle' | 'golf' | 'live_arts' | 'bucket_list' | 'cycling' | 'trail_rides' | 'vertical' | 'blooms_falls' | 'angling' | 'snow_play' | 'museums_campus' | 'park_extensions' | 'running_fitness' | 'ohv_backcountry' | 'sweet_treats' | 'drinks_tasting' | 'picnic_overlooks' | 'thermal_springs' | 'local_shopping' | 'heritage_trains' | 'geology_caves' | 'scenic_lifts' | 'wildlife_birding' | 'gameday_tournaments' | 'courts_discgolf' | 'boating_marinas' | 'film_locations' | 'farms_rodeo' | 'aerial_flight' | 'maker_studios' | 'passes' | 'gear' | 'events' | 'indoor' | 'almanac' | 'nature' | 'drives' | 'excursions' | 'travel' | 'carpool' | 'errands' | 'rooms' | 'layout' | 'traditions' | 'games' | 'scavenger' | 'meals' | 'grill' | 'coffee' | 'allergy' | 'harvest' | 'vendors' | 'altitude' | 'mobility' | 'kids' | 'teens' | 'pets' | 'couples' | 'workation' | 'photos' | 'darksky' | 'snowday' | 'provisions' | 'evenings' | 'wellness' | 'logistics' | 'prearrival' | 'adventures' | 'dining' | 'culture' | 'checklist' | 'packing' | 'safety' | 'policies' | 'direct'
  >('itinerary');
  const chefEnabled = isFeatureLive(siteControl, 'private-chef-outfitters');
  const conciergeTab = requestedTab === 'outfitters' && !chefEnabled ? 'itinerary' : requestedTab;

  useEffect(() => {
    const ids = ['photos', 'rooms', 'amenities', 'canyon', 'itinerary', 'faq', 'availability'];
    const onScroll = () => {
      const offset = window.scrollY + 140;
      let current = 'photos';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= offset) current = id;
      }
      setActiveSection(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="min-h-screen" data-bot="house-page" data-house={house.id}>
      <p className="sr-only" data-bot="page-share">{share.title}</p>
      <script type="application/ld+json" data-bot="house-schema" dangerouslySetInnerHTML={{ __html: JSON.stringify(house.schema) }} />
      {houseExtraSchema(house.id).map((schema) => (
        <script
          key={String(schema['@type'])}
          type="application/ld+json"
          data-bot={`house-schema-${String(schema['@type']).toLowerCase()}`}
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}

      {/* A slim header, not a hero: the photo mosaic is the hero. */}
      <header className="sticky top-0 z-30 border-b border-[var(--uml-line)] bg-[color-mix(in_srgb,var(--uml-bg)_94%,transparent)] text-[var(--uml-ink)] backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 py-3 sm:px-6">
          <div className="flex items-center justify-between gap-2">
          <a href="/houses/" className="flex min-w-0 items-center gap-2 text-sm" data-bot="house-back">
            <BrandMark />
            <span className="hidden sm:inline">All houses</span>
          </a>
          <div className="flex shrink-0 items-center gap-2">
          <GuestThemeToggle />
          <a
            href="#dates"
            className="uml-gold-btn rounded-full px-4 py-2 text-[11px] uppercase tracking-[0.14em]"
            data-bot="house-reserve-jump"
            onClick={(event) => {
              if (window.matchMedia('(max-width: 1023px)').matches) {
                event.preventDefault();
                setReserveSheet(true);
              }
            }}
          >
            Reserve
          </a>
          </div>
          </div>
          {/*
            The house switcher. It matters most on `/book/`, which is where every shared quote link lands: a guest sent
            a River quote may be deciding between all three, and before this the only way to look at another house was
            to go back to the list and lose their dates. The links carry the stay, so switching houses keeps it.
          */}
          <nav className="mt-2 flex items-center gap-1 overflow-x-auto" aria-label="Switch house" data-bot="house-switcher">
            {HOUSES.map((id) => (
              <a
                key={id}
                href={`/houses/${id}/${housePageSearch(checkIn, checkOut, guests, children)}`}
                aria-current={id === house.id ? 'page' : undefined}
                data-bot={`house-switch-${id}`}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] uppercase tracking-[0.1em] ${
                  id === house.id
                    ? 'bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]'
                    : 'border border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]'
                }`}
              >
                {SHORT_NAME[id]}
              </a>
            ))}
          </nav>
          <nav className="mt-2 hidden items-center gap-3 overflow-x-auto text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] lg:flex" aria-label="Listing sections">
            {(
              [
                ['photos', 'Photos'],
                ['rooms', 'Rooms'],
                ['amenities', 'Amenities'],
                ['canyon', 'Canyon & Map'],
                ['itinerary', 'Itinerary'],
                ['faq', 'FAQ'],
                ['availability', 'Dates'],
              ] as const
            ).map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                className={`transition-colors hover:text-[var(--uml-ink)] ${
                  activeSection === id ? 'text-[var(--uml-gold)] font-semibold' : ''
                }`}
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <nav
        className="sticky top-[88px] z-20 flex gap-3 overflow-x-auto border-b border-[var(--uml-line)] bg-[color-mix(in_srgb,var(--uml-bg)_94%,transparent)] px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)] backdrop-blur lg:hidden"
        aria-label="Listing sections"
        data-bot="house-section-jump"
      >
        {(
          [
            ['photos', 'Photos'],
            ['rooms', 'Rooms'],
            ['amenities', 'Amenities'],
            ['availability', 'Dates'],
            ['faq', 'FAQ'],
          ] as const
        ).map(([id, label]) => (
          <a key={id} href={`#${id}`} className="shrink-0">
            {label}
          </a>
        ))}
      </nav>

      {/*
        A phone bar. On a narrow screen the booking card sits far below the photos, and the header's Reserve button
        scrolls away with the header. This keeps the way to book reachable while a guest reads the rooms.
        The figure is the same whole-house quote the card uses, and only when the calendar is live and no River part
        is chosen — a part stay must not be shown the house total. The bar hides while the reserve sheet is open so
        it does not cover the request button.
      */}
      <div
        className={`fixed inset-x-0 bottom-0 z-40 items-center justify-between gap-3 border-t border-[var(--uml-line)] bg-[color-mix(in_srgb,var(--uml-bg)_94%,transparent)] px-4 py-3 text-[var(--uml-ink)] backdrop-blur lg:hidden ${
          reserveSheet ? 'hidden' : 'flex'
        }`}
        data-bot="house-mobile-bar"
      >
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">
            {mobileQuote !== null ? formatWhole(mobileQuote) : house.name}
          </p>
          <p className="text-[11px] text-[var(--uml-muted)]">
            {checkIn && checkOut
              ? `${checkIn} – ${checkOut}${chosenParts.length > 0 ? ' · part of the house' : ''}`
              : `Sleeps ${house.sleeps}`}
          </p>
        </div>
        <button
          type="button"
          className="uml-gold-btn shrink-0 rounded-full px-5 py-2.5 text-[11px] uppercase tracking-[0.14em]"
          data-bot="house-mobile-reserve"
          onClick={() => setReserveSheet(true)}
        >
          Reserve
        </button>
      </div>

      <div className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6">
        {/* Title block, above the fold and above the pictures. */}
        <div className="mb-4">
          <h1 className="font-display text-4xl leading-tight sm:text-5xl">{house.name}</h1>
          <p className="mt-1 text-sm text-[var(--uml-muted)]">{profile.tagline}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--uml-muted)]">
            <span>{profile.scale}</span>
            <span aria-hidden="true">·</span>
            <a href={house.map} data-bot="house-map" className="underline">{house.address}</a>
            {photoCount > 1 ? (
              <>
                <span aria-hidden="true">·</span>
                <span data-bot="house-photo-count">{photoCount} photos</span>
              </>
            ) : null}
          </div>
        </div>

        <div id="photos" className="scroll-mt-20">
          <HouseGallery house={house.id} />
        </div>

        <div className="mt-5 space-y-4">
          <CanyonConditionsBar house={house.id} targetDate={checkIn} />
          <Suspense fallback={null}>
            {isFeatureLive(siteControl, 'autonomous-marketing-engine') && <LiveEventOffersStrip
              house={house.id}
              onPickDates={(pick) => {
                setCheckIn(pick.checkIn);
                setCheckOut(pick.checkOut);
              }}
            />}
          </Suspense>
        </div>

        <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
          {/* The left column is the story. */}
          <div className="min-w-0">
            <section data-bot="house-facts-row" className="flex flex-wrap gap-2">
              {facts.map((fact) => (
                <span key={fact.label} className="rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs">
                  <span className="text-[var(--uml-muted)]">{fact.label}</span> {fact.value}
                </span>
              ))}
            </section>

            <section className="mt-8" data-bot="house-highlights-wrap">
              <HouseHighlights house={house.id} />
            </section>

            <section id="availability" className="mt-8 scroll-mt-24 border-t border-white/10 pt-6" data-bot="house-availability">
              <h2 className="font-display text-3xl">Availability</h2>
              <p className="mt-1 text-sm text-[var(--uml-muted)]">
                Open stays and the month sit here. The total stays in the reserve card.
              </p>
              {calendar === 'live' && chosenParts.length === 0 && (
                <OpenDatesFinder
                  house={house.id}
                  asOf={today}
                  pace={paceMap[house.id] ?? 'unknown'}
                  taken={taken[house.id] ?? EMPTY_LIST}
                  blocked={finderBlocked}
                  guests={guestCount ?? undefined}
                  children={childCount ?? undefined}
                  checkIn={checkIn}
                  onPick={(stay) => {
                    setCheckIn(stay.checkIn);
                    setCheckOut(stay.checkOut);
                  }}
                />
              )}
              <div className="uml-panel mt-4 rounded-3xl p-5" data-bot="house-pick-dates">
                <p className="uml-kicker">Pick from the calendar</p>
                <p className="mt-1 text-xs text-[var(--uml-muted)]">
                  Prices are per night, before tax. A booked or closed night cannot start a stay.
                </p>
                {/*
                  A month drawn from an unread calendar is worse than no month: every night looks free, and a guest
                  can tap a date this page has no idea about. The panel says so instead.
                */}
                {calendar === 'live' ? (
                  (() => {
                    const closedAndHeld: Record<HouseId, string[]> = {
                      ranch: [...(closed.ranch ?? []), ...(held.ranch ?? [])],
                      lindon: [...(closed.lindon ?? []), ...(held.lindon ?? [])],
                      river: [...(closed.river ?? []), ...(held.river ?? [])],
                    };
                    const monthCal = housePageCalendar(house.id, guestCount, true, taken, closedAndHeld);
                    const bookingParts = house.id === 'river' && chosenParts.length > 0;
                    const showPrices =
                      !bookingParts &&
                      !monthCal.both &&
                      (guestCount === null || partyFits(house.id, guestCount, childCount ?? undefined).ok);
                    return (
                      <div className="mt-3">
                        <StayMonth
                          house={monthCal.house}
                          taken={monthCal.both ? monthCal.taken : taken[house.id] ?? []}
                          blocked={monthCal.both ? monthCal.closed : [...(closed[house.id] ?? []), ...(held[house.id] ?? [])]}
                          sheet={approved[monthCal.house] ?? []}
                          hostBases={hostBases[monthCal.house] ?? {}}
                          checkIn={checkIn}
                          checkOut={checkOut}
                          pace={paceMap[monthCal.house] ?? 'unknown'}
                          quoted
                          prices={showPrices}
                          onPick={(stay) => {
                            setCheckIn(stay.checkIn);
                            setCheckOut(stay.checkOut);
                          }}
                        />
                        {monthCal.both && (
                          <p className="mt-2 text-xs text-[var(--uml-muted)]" data-bot="house-both-month-note">
                            {bothHouseMonthNote()}
                          </p>
                        )}
                      </div>
                    );
                  })()
                ) : (
                  <p className="mt-3 text-xs text-[var(--uml-muted)]" data-bot="house-calendar-off">
                    {calendar === 'loading'
                      ? 'Reading the calendar.'
                      : 'The calendar could not be read, so no night on this page is marked open or booked. Enter your dates above and send a request — a person will confirm them.'}
                  </p>
                )}
              </div>
            </section>

            <section className="mt-8 border-t border-white/10 pt-6" data-bot="house-story">
              <h2 className="font-display text-3xl">About this house</h2>
              {profile.story.map((paragraph) => (
                <p key={paragraph.slice(0, 40)} className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="house-story-p">
                  {paragraph}
                </p>
              ))}
              {house.opening ? <p className="mt-3 text-sm" data-bot="house-opening">{house.opening}</p> : null}
            </section>

            <section id="rooms" className="mt-8 scroll-mt-20 border-t border-white/10 pt-6">
              <h2 className="font-display text-3xl">Where you&rsquo;ll sleep</h2>
              <p className="mt-1 text-sm text-[var(--uml-muted)]">
                Sleeps {house.sleeps}. Every room below is a real bed, not an air mattress.
              </p>
              <HouseRooms house={house.id} />
              {/*
                The rooms say how many beds; the diagram says who is near whom. A group choosing a house for three
                generations is asking the second question, and a list cannot answer it quickly.
              */}
              <div className="mt-5">
                <HouseFloorLayout house={house.id} />
              </div>
              <GroupRoomPlanner
                house={house.id}
                houseName={house.name}
                checkIn={checkIn}
                checkOut={checkOut}
                units={house.id === 'river' && chosenParts.length > 0 ? chosenParts : undefined}
              />
            </section>

            {house.id === 'river' ? (
              <section className="mt-8 border-t border-white/10 pt-6">
                <RiverWingMap
                  checkIn={checkIn}
                  checkOut={checkOut}
                  selected={chosenParts}
                  units={units === undefined ? undefined : units}
                  onChange={setChosenParts}
                />
              </section>
            ) : null}

            <section id="amenities" className="mt-8 scroll-mt-20 border-t border-white/10 pt-6">
              <h2 className="font-display text-3xl">What this house has</h2>
              <div className="mt-4">
                <HouseAmenities house={house.id} />
              </div>
            </section>

            <section id="canyon" className="mt-8 scroll-mt-20 border-t border-white/10 pt-6">
              <h2 className="font-display text-3xl">The area</h2>
              <p className="mt-2 text-sm text-[var(--uml-muted)]">{profile.setting}</p>
              <div className="mt-4">
                <CanyonPocketMap house={house.id} />
              </div>
              {house.nearby.map((group) => (
                <div key={group.kind} className="mt-5" data-bot="house-nearby">
                  <p className="uml-kicker">{group.label}</p>
                  <ul className="mt-1.5 space-y-1.5 text-sm">
                    {group.places.map((place) => (
                      <li key={place.name}>
                        <a href={place.href} className="underline">{place.name}</a>
                        {place.site ? ` · ${place.site}` : ''} — {place.note}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>

            <Suspense fallback={null}>
              {isFeatureLive(siteControl, 'cinematic-ux-motion-system') ? (
                <GuestJourneyRail
                  page="house"
                  houseId={house.id}
                  datesChosen={Boolean(checkIn && checkOut)}
                  guestsChosen={Boolean(guestCount)}
                  className="mt-6"
                />
              ) : null}
            </Suspense>

            <section id="itinerary" className="mt-8 scroll-mt-20 border-t border-white/10 pt-6">
              <UtahItineraryStudio house={house.id} houseName={house.name} checkIn={checkIn} />
            </section>

            <Suspense fallback={null}>
              {isFeatureLive(siteControl, 'spatial-3d-tour') ? (
                <CinematicSectionReveal id="spatial-tour" enabled={isFeatureLive(siteControl, 'cinematic-ux-motion-system') && siteControl?.design?.cinematicMotionEnabled !== false} className="mt-8 space-y-6 scroll-mt-20 border-t border-[var(--uml-line)] pt-6">
                  <SpatialHouseTour house={house.id} />
                </CinematicSectionReveal>
              ) : null}
              {isFeatureLive(siteControl, 'moonshot-luxury-innovations') ? (
                <section className="mt-8 space-y-6">
                  <ArPropertyPreview house={house.id} />
                  <MoodAtmosphereStudio house={house.id} />
                  <PersonalizedWelcomeReel house={house.id} />
                </section>
              ) : null}

              {isFeatureLive(siteControl, 'virtual-staging-twilight') ? (
                <section id="twilight-studio" className="mt-8 scroll-mt-20 border-t border-white/10 pt-6">
                  <VirtualStagingStudio house={house.id} />
                </section>
              ) : null}

              {isFeatureLive(siteControl, 'cinematic-timeline-soundscape') ? (
                <section id="day-timeline" className="mt-8 space-y-6 scroll-mt-20 border-t border-white/10 pt-6">
                  <DayInTheLifeTimeline house={house.id} checkIn={checkIn || undefined} />
                  <MountainSoundscape preset={house.id === 'river' ? 'provo-river' : house.id === 'ranch' ? 'fireside' : 'alpine-breeze'} />
                </section>
              ) : null}

              {isFeatureLive(siteControl, 'canyon-3d-map-seasons') ? (
                <section id="canyon-terrain" className="mt-8 space-y-6 scroll-mt-20 border-t border-white/10 pt-6">
                  <SeasonAtmosphereSwitcher
                    house={house.id}
                    checkIn={checkIn || undefined}
                    onSeasonChange={(next) => setTerrainSeason(next)}
                  />
                  <MountainTerrainExplorer house={house.id} season={terrainSeason} />
                </section>
              ) : null}

              {isFeatureLive(siteControl, 'availability-heatmap') ? (
                <section id="year-heatmap" className="mt-8 scroll-mt-20 border-t border-white/10 pt-6">
                  <AvailabilityHeatmap
                    house={house.id}
                    calendar={calendar}
                    taken={taken}
                    closed={closed}
                    held={held}
                    approved={approved}
                    pace={paceMap}
                    asOf={denverToday()}
                    selectedCheckIn={checkIn || undefined}
                    selectedCheckOut={checkOut || undefined}
                    showPrices={false}
                    onPickStay={(pick) => {
                      setCheckIn(pick.checkIn);
                      setCheckOut(pick.checkOut);
                    }}
                  />
                </section>
              ) : null}

              {isFeatureLive(siteControl, 'savings-waterfall') && checkIn && checkOut ? (
                <section id="savings-waterfall" className="mt-8 scroll-mt-20 border-t border-white/10 pt-6">
                  <SavingsWaterfall
                    house={house.id}
                    checkIn={checkIn}
                    checkOut={checkOut}
                    taken={taken[house.id]}
                    closed={[...(closed[house.id] ?? []), ...(held[house.id] ?? [])]}
                    asOf={denverToday()}
                    pace={paceMap[house.id]}
                    sheet={approved[house.id]}
                    guests={guestCount ?? house.sleeps}
                    children={childCount ?? undefined}
                    dogs={dogCount ?? undefined}
                    calendarLive={calendar === 'live'}
                  />
                </section>
              ) : null}

              {isFeatureLive(siteControl, 'visual-amenity-showcase') ? (
                <section id="wellness-showcase" className="mt-8 scroll-mt-20 border-t border-white/10 pt-6">
                  <LuxuryAmenityShowcase house={house.id} />
                </section>
              ) : null}

              {isFeatureLive(siteControl, 'multigen-mobility-map') ? (
                <section id="mobility-map" className="mt-8 scroll-mt-20 border-t border-white/10 pt-6">
                  <MultiGenMobilityMap house={house.id} />
                </section>
              ) : null}

              {isFeatureLive(siteControl, 'luxury-trip-planner') ? (
                <section id="group-consensus" className="mt-8 space-y-6 scroll-mt-20 border-t border-[var(--uml-line)] pt-6">
                  <GroupVotePlanner
                    scope={house.id}
                    quoteCents={mobileQuote !== null ? Math.round(mobileQuote * 100) : null}
                    onSelectWinningDates={(pick) => {
                      setCheckIn(pick.checkIn);
                      setCheckOut(pick.checkOut);
                    }}
                  />
                  <GroupExpenseSplitter
                    house={house.id}
                    quotedTotalCents={mobileQuote !== null ? Math.round(mobileQuote * 100) : null}
                  />
                </section>
              ) : null}

                <section id="outfitters" className="mt-8 space-y-5 scroll-mt-20 border-t border-[var(--uml-line)] pt-6" data-bot="canyon-concierge-hub">
                  <PlanningMenu title="Canyon concierge" bot="concierge-tab"
                    value={conciergeTab} onSelect={setConciergeTab}
                    shortcuts={['itinerary', 'ski', 'river', 'dining']}
                    hidden={chefEnabled ? undefined : 'outfitters'}
                    choices={[
                        ['outfitters', 'Chef & Outfitters'],
                        ['itinerary', 'Day-by-Day Builder'],
                        ['ski', 'Ski Week'],
                        ['river', 'Provo River'],
                        ['trails', 'Trails, Bike & Golf'],
                        ['nature', 'Wildlife & Foliage'],
                        ['drives', 'Scenic Drives'],
                        ['excursions', 'Day Trips & Parks'],
                        ['travel', 'SLC vs PVU & AWD'],
                        ['errands', 'Arrival Errands & Stops'],
                        ['carpool', 'Carpool, AWD & EV'],
                        ['passes', 'Permits & Passes'],
                        ['gear', 'Gear Care & Staging'],
                        ['events', '12-Month Events Almanac'],
                        ['indoor', 'Rainy-Day Indoor Plan B'],
                        ['almanac', 'Canyon History Almanac'],
                        ['rooms', 'Bedroom Chart'],
                        ['layout', 'Gathering & Weather Plan'],
                        ['traditions', 'Reunion Traditions'],
                        ['games', 'Game-Night Bracket'],
                        ['scavenger', 'Scavenger & Bingo'],
                        ['meals', 'Group Meals & Cook Rotation'],
                        ['grill', 'Grill & Cookout'],
                        ['coffee', 'Coffee & Bakeries'],
                        ['allergy', 'Allergy & Cooler Split'],
                        ['harvest', 'Markets & Orchards'],
                        ['vendors', 'Cake, Florals & Catering'],
                        ['altitude', 'Altitude & Dry-Air Comfort'],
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
                        ['photos', 'Photo Spots'],
                        ['darksky', 'Dark Sky & Moon'],
                        ['snowday', 'Storm & Indoor'],
                        ['provisions', 'Coffee & Provisions'],
                        ['evenings', 'Evening Hearth'],
                        ['wellness', 'Altitude & Spa Reset'],
                        ['logistics', 'Arrival & Ski'],
                        ['prearrival', 'Pre-Arrival & Nora'],
                        ['adventures', 'Family Adventures'],
                        ['dining', 'Canyon Dining'],
                        ['culture', 'Sundance Arts'],
                        ['checklist', 'Grocery & Carpool'],
                        ['packing', 'Packing List'],
                        ['safety', 'Mountain Safety'],
                        ['policies', 'House Rules & Hold'],
                        ['direct', 'Direct vs OTA Trust'],
                    ] as const}
                  />
                  {conciergeTab === 'outfitters' && <OutfitterConcierge house={house.id} guests={guestCount ?? undefined} />}
                  {conciergeTab === 'itinerary' && <TripItineraryStudio house={house.id} />}
                  {conciergeTab === 'ski' && <SkiTripConcierge house={house.id} />}
                  {conciergeTab === 'river' && <ProvoRiverGuideStudio house={house.id} />}
                  {conciergeTab === 'trails' && <WarmSeasonTrailsGuide house={house.id} />}
                  {conciergeTab === 'nature' && (
                    <CanyonNatureGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'drives' && <ScenicDrivesStudio house={house.id} />}
                  {conciergeTab === 'excursions' && <UtahExcursionsGuide house={house.id} />}
                  {conciergeTab === 'travel' && <AirportTransferStudio house={house.id} />}
                  {conciergeTab === 'errands' && <ArrivalErrandsPlanner house={house.id} />}
                  {conciergeTab === 'carpool' && <CarpoolCoordinatorStudio house={house.id} />}
                  {conciergeTab === 'passes' && <UtahPassesGuide house={house.id} />}
                  {conciergeTab === 'gear' && <GearCareGuideCard house={house.id} />}
                  {conciergeTab === 'events' && <UtahEventsGuide house={house.id} />}
                  {conciergeTab === 'coffee' && (
                    <MorningCoffeeGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'allergy' && <KitchenAllergyBoard house={house.id} />}
                  {conciergeTab === 'altitude' && (
                    <AltitudeComfortGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'scavenger' && <CanyonScavengerStudio house={house.id} />}
                  {conciergeTab === 'indoor' && (
                    <IndoorOutingsGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'almanac' && <CanyonAlmanacCard house={house.id} />}
                  {conciergeTab === 'teens' && (
                    <TeenAdventureGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'grill' && <BackyardGrillPlanner house={house.id} />}
                  {conciergeTab === 'harvest' && (
                    <UtahHarvestGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'couples' && (
                    <CouplesRetreatGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'paddle' && (
                    <UtahLakePaddleGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'golf' && (
                    <UtahGolfGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'live_arts' && (
                    <UtahLiveArtsGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'bucket_list' && (
                    <WasatchBucketListGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'cycling' && (
                    <UtahCyclingGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'trail_rides' && (
                    <UtahTrailRidesGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'vertical' && (
                    <UtahVerticalAdventuresGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'blooms_falls' && (
                    <UtahBloomsFallsGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'angling' && (
                    <ProvoRiverAnglingGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'snow_play' && (
                    <UtahSnowPlayGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'museums_campus' && (
                    <UtahMuseumsCampusGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'park_extensions' && (
                    <UtahParkExtensionsGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'running_fitness' && (
                    <UtahRunningFitnessGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'ohv_backcountry' && (
                    <UtahOhvBackcountryGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'sweet_treats' && (
                    <UtahSweetTreatsGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'drinks_tasting' && (
                    <UtahDrinksTastingGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'picnic_overlooks' && (
                    <UtahPicnicOverlooksGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'thermal_springs' && (
                    <UtahThermalSpringsGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'local_shopping' && (
                    <UtahLocalShoppingGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'heritage_trains' && (
                    <UtahHeritageTrainsGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'geology_caves' && (
                    <UtahGeologyCavesGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'scenic_lifts' && (
                    <UtahScenicLiftsGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'wildlife_birding' && (
                    <UtahWildlifeBirdingGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'gameday_tournaments' && (
                    <UtahGamedayTournamentsGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'courts_discgolf' && (
                    <UtahCourtsDiscgolfGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'boating_marinas' && (
                    <UtahBoatingMarinasGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'film_locations' && (
                    <UtahFilmLocationsGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'farms_rodeo' && (
                    <UtahFarmsRodeoGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'aerial_flight' && (
                    <UtahAerialFlightGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'maker_studios' && (
                    <UtahMakerStudiosGuide
                      house={house.id}
                      month={checkIn ? Number(checkIn.slice(5, 7)) || undefined : undefined}
                    />
                  )}
                  {conciergeTab === 'rooms' && <RoomAssignmentPlanner house={house.id} />}
                  {conciergeTab === 'layout' && <GatheringLayoutPlanner house={house.id} />}
                  {conciergeTab === 'traditions' && <TraditionKeeperStudio house={house.id} />}
                  {conciergeTab === 'games' && <GameNightDeck house={house.id} />}
                  {conciergeTab === 'meals' && <CelebrationDiningPlanner house={house.id} />}
                  {conciergeTab === 'vendors' && <CelebrationVendorsGuide house={house.id} />}
                  {conciergeTab === 'mobility' && <AccessibilityGuideCard house={house.id} />}
                  {conciergeTab === 'kids' && <FamilyKidsGuideCard house={house.id} />}
                  {conciergeTab === 'pets' && <PetStayGuideCard house={house.id} />}
                  {conciergeTab === 'workation' && <WorkationGuideCard house={house.id} />}
                  {conciergeTab === 'photos' && <CanyonPhotoSpotsGuide house={house.id} />}
                  {conciergeTab === 'darksky' && (
                    <DarkSkyAlmanacCard house={house.id} dateIso={checkIn || undefined} />
                  )}
                  {conciergeTab === 'snowday' && <SnowDayCompanionCard house={house.id} />}
                  {conciergeTab === 'provisions' && <CanyonProvisionsGuide house={house.id} />}
                  {conciergeTab === 'evenings' && <EveningRitualGuide house={house.id} />}
                  {conciergeTab === 'wellness' && <WellnessRecoveryGuide house={house.id} />}
                  {conciergeTab === 'logistics' && <CanyonLogisticsDesk house={house.id} checkIn={checkIn || undefined} />}
                  {conciergeTab === 'prearrival' && <PreArrivalIntakeStudio house={house.id} />}
                  {conciergeTab === 'adventures' && <FamilyAdventureDeck house={house.id} />}
                  {conciergeTab === 'dining' && <CanyonDiningGuide house={house.id} />}
                  {conciergeTab === 'culture' && <SundanceCultureGuide house={house.id} />}
                  {conciergeTab === 'checklist' && <GroupChecklistStudio house={house.id} />}
                  {conciergeTab === 'packing' && <CanyonPackingStudio house={house.id} />}
                  {conciergeTab === 'safety' && <CanyonSafetyGuide house={house.id} />}
                  {conciergeTab === 'policies' && <StayPolicyClarityCard house={house.id} />}
                  {conciergeTab === 'direct' && (
                    <DirectSavingsTrustCard
                      house={house.id}
                      directQuoteCents={mobileQuote !== null ? Math.round(mobileQuote * 100) : null}
                    />
                  )}
                </section>

              {isFeatureLive(siteControl, 'vivian-park-starfield') ? (
                <section id="night-sky" className="mt-8 scroll-mt-20 border-t border-white/10 pt-6">
                  <VivianParkStarfield house={house.id} date={checkIn || undefined} />
                </section>
              ) : null}

              {isFeatureLive(siteControl, 'pdf-luxury-brochure') ? (
                <section id="house-lookbook" className="mt-8 space-y-6 scroll-mt-20 border-t border-white/10 pt-6">
                  <PropertyLookbookBanner house={house.id} holdHref="#dates" />
                  <LuxuryBrochureExport house={house.id} />
                </section>
              ) : null}
            </Suspense>

            <section className="mt-8 border-t border-white/10 pt-6" data-bot="house-rules">
              <h2 className="font-display text-3xl">House rules</h2>
              <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                {rules.map((rule) => (
                  <li key={rule.id} className="flex items-start gap-2">
                    <span aria-hidden="true" className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[var(--uml-gold)]" />
                    <span>{rule.text}</span>
                  </li>
                ))}
              </ul>
              <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2" data-bot="house-booking-rules">
                {bookingRules(house.id).map((rule) => (
                  <li key={rule} className="text-[var(--uml-muted)]">{rule}</li>
                ))}
              </ul>
              {house.notes.map((note) => (
                <p key={note.title} className="mt-3 text-sm">
                  <span className="uml-kicker">{note.title}</span> {note.body}
                </p>
              ))}
              {safety ? <p className="mt-3 text-sm" data-bot="house-safety">{safety}</p> : null}
              {license ? <p className="mt-2 text-sm" data-bot="house-license">{license}</p> : null}
              <p className="mt-3 text-sm">{house.emergency}</p>
            </section>

            <HouseReviews house={house.id} />
            <div id="faq" className="scroll-mt-20">
              <HouseFaq house={house.id} />
            </div>
          </div>

          {reserveSheet ? (
            <button
              type="button"
              aria-label="Close reserve"
              className="fixed inset-0 z-40 bg-black/50 lg:hidden"
              onClick={() => setReserveSheet(false)}
            />
          ) : null}
          {/* The right column is the decision. It stays in view while the story scrolls. */}
          <aside
            id="dates"
            className={`scroll-mt-20 lg:sticky lg:top-20 ${
              reserveSheet
                ? 'max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-50 max-lg:max-h-[88vh] max-lg:overflow-y-auto max-lg:rounded-t-3xl max-lg:border max-lg:border-white/10 max-lg:bg-[var(--uml-bg)] max-lg:p-3 max-lg:pb-6 max-lg:shadow-2xl'
                : ''
            }`}
          >
            {reserveSheet ? (
              <button
                type="button"
                className="mb-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] lg:hidden"
                onClick={() => setReserveSheet(false)}
              >
                Close
              </button>
            ) : null}
            <DirectReserveCard
              house={house.id}
              checkIn={checkIn}
              checkOut={checkOut}
              guests={guests}
              children={children}
              dogs={dogs}
              addons={addons}
              arrival={arrival}
              departure={departure}
              eventStay={eventStay}
              onCheckIn={setCheckIn}
              onCheckOut={setCheckOut}
              onGuests={setGuests}
              onChildren={setChildren}
              onDogs={setDogs}
              onAddons={setAddons}
              onArrival={setArrival}
              onDeparture={setDeparture}
              onEvent={setEventStay}
              taken={taken}
              closed={closed}
              held={held}
              approved={approved}
              hostBases={hostBases}
              pace={paceMap}
              calendar={calendar}
              units={units === undefined ? undefined : units}
              chosenParts={chosenParts}
              onChosenParts={(next) => setChosenParts(next as RiverUnitId[])}
            />
            {groupTripNote(guestCount, childCount) ? (
              <p className="mt-3 text-xs text-[var(--uml-muted)]" data-bot="house-group-note">
                {groupTripNote(guestCount, childCount)}
              </p>
            ) : null}
          </aside>
        </div>
      </div>

      <footer className="border-t border-white/10 px-4 pb-24 pt-6 sm:px-6 lg:pb-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-xs text-[var(--uml-muted)]">
          <nav aria-label="House policies" className="flex gap-3">
            <a href="/terms" data-bot="house-terms" className="underline">Terms</a>
            <a href="/privacy" data-bot="house-privacy" className="underline">Privacy</a>
            <a href="/accessibility" data-bot="house-accessibility" className="underline">Accessibility</a>
          </nav>
          <p>Questions go to utahmountainluxury@gmail.com.</p>
        </div>
      </footer>

      <Suspense fallback={null}>
        {isFeatureLive(siteControl, 'cinematic-ux-motion-system') ? (
          <LuxuryFloatingBar
            page="house"
            houseId={house.id}
            checkIn={checkIn || undefined}
            checkOut={checkOut || undefined}
            guests={guestCount ?? null}
            datesChosen={Boolean(checkIn && checkOut)}
            guestsChosen={Boolean(guestCount)}
          />
        ) : null}
        {isFeatureLive(siteControl, 'ask-nora-concierge') ? (
          <LuxuryConciergeDrawer
            house={house.id}
            checkIn={checkIn || undefined}
            checkOut={checkOut || undefined}
            guests={guestCount ?? undefined}
            children={childCount ?? undefined}
          />
        ) : null}
      </Suspense>
    </div>
  );
}
