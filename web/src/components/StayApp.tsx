import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isFeatureLive, useSiteControl } from '../lib/site-control-client';
import { PlanningMenu } from './PlanningMenu';
import { BedDouble, Compass, Home, MessageCircle, CalendarPlus, MapPin, MessageSquare } from 'lucide-react';

const GuestStayPwaShell = lazy(() =>
  import('./GuestStayPwaShell').then((m) => ({ default: m.GuestStayPwaShell })),
);
const StaySmartHomePanel = lazy(() =>
  import('./StaySmartHomePanel').then((m) => ({ default: m.StaySmartHomePanel })),
);
const GuestOrderApprovalPanel = lazy(() =>
  import('./GuestOrderApprovalPanel').then((m) => ({ default: m.GuestOrderApprovalPanel })),
);
const PersonalizedWelcomeReel = lazy(() =>
  import('./PersonalizedWelcomeReel').then((m) => ({ default: m.PersonalizedWelcomeReel })),
);
const StayScrapbookAndDelight = lazy(() =>
  import('./StayScrapbookAndDelight').then((m) => ({ default: m.StayScrapbookAndDelight })),
);
const CanyonPackingStudio = lazy(() =>
  import('./CanyonPackingStudio').then((m) => ({ default: m.CanyonPackingStudio })),
);
const ReturningGuestClub = lazy(() =>
  import('./ReturningGuestClub').then((m) => ({ default: m.ReturningGuestClub })),
);
const CanyonDiningGuide = lazy(() =>
  import('./CanyonDiningGuide').then((m) => ({ default: m.CanyonDiningGuide })),
);
const CanyonLogisticsDesk = lazy(() =>
  import('./CanyonLogisticsDesk').then((m) => ({ default: m.CanyonLogisticsDesk })),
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
const DepartureCheckoutAssistant = lazy(() =>
  import('./DepartureCheckoutAssistant').then((m) => ({ default: m.DepartureCheckoutAssistant })),
);
const PreArrivalIntakeStudio = lazy(() =>
  import('./PreArrivalIntakeStudio').then((m) => ({ default: m.PreArrivalIntakeStudio })),
);
const ScenicDrivesStudio = lazy(() =>
  import('./ScenicDrivesStudio').then((m) => ({ default: m.ScenicDrivesStudio })),
);
const EveningRitualGuide = lazy(() =>
  import('./EveningRitualGuide').then((m) => ({ default: m.EveningRitualGuide })),
);
const WellnessRecoveryGuide = lazy(() =>
  import('./WellnessRecoveryGuide').then((m) => ({ default: m.WellnessRecoveryGuide })),
);
const HouseHowToDeck = lazy(() =>
  import('./HouseHowToDeck').then((m) => ({ default: m.HouseHowToDeck })),
);
const CanyonPhotoSpotsGuide = lazy(() =>
  import('./CanyonPhotoSpotsGuide').then((m) => ({ default: m.CanyonPhotoSpotsGuide })),
);
const CanyonProvisionsGuide = lazy(() =>
  import('./CanyonProvisionsGuide').then((m) => ({ default: m.CanyonProvisionsGuide })),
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
import { api, type GuidePlace, type StayGuide, type StayThreadMessage } from '../lib/api';
import { guestArrivalLine } from '../lib/arrival';
import { preferenceCardLines, preferenceCardNote, preferencePartyCount } from '../lib/preference-choices';
import { guestDepartureLine } from '../lib/departure';
import { partStayEntranceLine, partHouseNotes, partStayCapacityLine, partStayFrom, partStayLabel, partStayLine } from '../lib/part-stay';
import { loadQuoteCalendar } from '../lib/booked-nights';
import { arrivalJourney, checkoutNightIsFree, nightBeforeIsFree, rightNow, stayCalendarHold, stayCountdown } from '../lib/journey';
import { tripGate, hoursToCheckIn } from '../lib/platform/guest-ops';
import { addDays, denverToday } from '../lib/market/dates';
import { computeMountainLight } from '../lib/mountain-alpenglow';
import { nightAsk } from '../lib/market/rates';
import type { HouseId } from '../lib/market/types';
import { checkoutDoneCount, checkoutSteps, loadCheckoutChecks, saveCheckoutChecks } from '../lib/stay-checkout';
import { agreementReadComplete, agreementTopics, loadAgreementRead, markAgreementTopic } from '../lib/stay-agreement';
import { guestRuleLines } from '../lib/house-rules';
import { codesReady, loadRuleAck, saveRuleAck } from '../lib/stay-rules';
import { stayMessageNote, stayMessageSchedule } from '../lib/guest-timeline';
import { phoneStayIcs } from '../lib/stay-ics';
import { photoSrcSet, stayPhotoCaption } from '../lib/house-photos';
import { tripSheet, type TripPlace } from '../lib/stay-sheet';
import { houseStay, keptGuideLine, mergeHouseCheckout, nearbyGroups, stayAreaPlaces, stayHouseNotes, STAY_EMERGENCY } from '../lib/house-stay';
import { guestOffers, loadGroceryList, loadUpsellRequests, saveGroceryList, saveUpsellRequests, toggleUpsell, type UpsellId } from '../lib/upsells';
import { postStayRequest } from '../lib/stay-request-client';
import { ArriveReady } from './ArriveReady';
import { HouseDays } from './HouseDays';
import { houseDayPaper } from '../lib/house-day';
import { denverHour, quietNowLine } from '../lib/stay-rhythm';
import { AppIcon } from './AppIcon';
import { GuestConcierge } from './GuestConcierge';
import { StayGuideSearch } from './StayGuideSearch';
import { GuestPreferenceForm } from './GuestPreferenceForm';
import { StayPass } from './StayPass';
import { CanyonPocketMap } from './CanyonPocketMap';
import { HouseGallery } from './HouseGallery';
import { HouseFloorLayout } from './HouseFloorLayout';
import {
  formatRoomPlanShare,
  loadRoomAssignments,
  saveRoomAssignments,
  stayAssignableRooms,
} from '../lib/stay-room-plan';

type Tab = 'stay' | 'house' | 'area' | 'help';

const TABS: Array<{ id: Tab; label: string; icon: typeof Home }> = [
  { id: 'stay', label: 'Your stay', icon: Home },
  { id: 'house', label: 'The house', icon: BedDouble },
  { id: 'area', label: 'The area', icon: Compass },
  { id: 'help', label: 'Nora', icon: MessageCircle },
];

const PLACE_KINDS: Array<{ id: GuidePlace['kind'] | 'all'; label: string }> = [
  { id: 'all', label: 'Everything' },
  { id: 'ski', label: 'Ski' },
  { id: 'food', label: 'Eat' },
  { id: 'outdoors', label: 'Outdoors' },
  { id: 'family', label: 'Family' },
  { id: 'rentals', label: 'Rentals' },
  { id: 'essentials', label: 'Good to know' },
];

function longDate(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function PlaceGroups({ places, bot }: { places: TripPlace[]; bot: string }) {
  return (
    <div className="mt-2 space-y-2 text-sm" data-bot={bot}>
      {nearbyGroups(places).map((group) => (
        <div key={group.kind} data-bot={`${bot}-${group.kind}`}>
          <p className="text-xs uppercase tracking-[0.16em]">{group.label}</p>
          <ul className="mt-1 space-y-1">
            {group.places.map((place) => (
              <li key={`${place.name}-${place.note}`}>
                <a href={place.href} target="_blank" rel="noreferrer">
                  {place.name}
                </a>
                {place.area ? `, ${place.area}` : ''}. {place.note}
                {place.site ? ` ${place.site}` : ''}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function mapsLink(query: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-3xl border border-white/10 bg-white/[0.04] p-5 ${className}`}>{children}</section>;
}

function Kicker({ children }: { children: ReactNode }) {
  return <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#d4b56a]">{children}</p>;
}

function CopyValue({ label, value, big = false }: { label: string; value: string; big?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-end justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs uppercase tracking-widest text-white/45">{label}</p>
        <p className={`${big ? 'guest-display text-5xl tracking-wider' : 'text-lg'} break-all text-[#f6f1e8]`}>{value}</p>
      </div>
      <button
        type="button"
        className="shrink-0 rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/70"
        onClick={() => {
          void navigator.clipboard?.writeText(value).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          });
        }}
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

function Lines({ text }: { text: string }) {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  if (lines.length <= 1) return <p className="leading-relaxed text-[#d7cfc3]">{text}</p>;
  return (
    <ol className="list-decimal space-y-1.5 pl-5 leading-relaxed text-[#d7cfc3]">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ol>
  );
}

function isDirectVideo(url: string) {
  return /\.(mp4|webm|mov)(\?|$)/i.test(url);
}

type StayWeather = {
  ok: boolean;
  label: string;
  days: Array<{ name: string; high: number | null; low: number | null; short: string; precip: number | null }>;
  snow48: number | null;
  alerts: Array<{ event: string; headline: string }>;
  line: string;
  advisory: string;
  river?: { ok: boolean; line?: string; reason?: string } | null;
};

/**
 * The forecast for the house this stay is at.
 *
 * Nothing renders until the read answers, and a failed read renders one plain sentence rather than a temperature. The advisory is
 * the part that matters: a winter warning over Provo Canyon is worth knowing before a guest drives up in a rental car.
 */
function WeatherCard({
  token,
  houseId,
  checkIn,
}: {
  token: string;
  houseId: HouseId | null;
  checkIn: string;
}) {
  const [weather, setWeather] = useState<StayWeather | null>(null);
  const [off, setOff] = useState(false);
  const light = houseId ? computeMountainLight(checkIn, houseId) : null;
  useEffect(() => {
    let cancel = false;
    fetch(`/api/stay-guide/${encodeURIComponent(token)}/conditions`)
      .then((res) => (res.ok ? (res.json() as Promise<StayWeather>) : Promise.reject(new Error(String(res.status)))))
      .then((body) => {
        if (!cancel) setWeather(body);
      })
      .catch(() => {
        if (!cancel) setOff(true);
      });
    return () => {
      cancel = true;
    };
  }, [token]);

  if (off) return null;
  if (!weather) return null;
  if (!weather.ok && weather.alerts.length === 0) {
    return (
      <Card>
        <Kicker>Weather</Kicker>
        <p className="mt-2 text-sm text-[#d7cfc3]" data-bot="stay-weather-off">
          The forecast could not be read just now. That does not mean the weather is clear — check a forecast before you drive.
        </p>
      </Card>
    );
  }
  const days = weather.days.slice(0, 3);
  return (
    <Card>
      <Kicker>Weather</Kicker>
      <ul className="mt-3 space-y-2 text-sm" data-bot="stay-weather">
        {days.map((day) => (
          <li key={day.name} className="flex items-baseline justify-between gap-3">
            <span className="text-[#f6f1e8]">{day.name}</span>
            <span className="text-white/60">
              {day.short}
              {day.high !== null ? ` · ${day.high}°` : ''}
              {day.low !== null ? ` / ${day.low}°` : ''}
            </span>
          </li>
        ))}
      </ul>
      {weather.snow48 !== null && weather.snow48 > 0 && (
        <p className="mt-3 text-sm text-[#d7cfc3]" data-bot="stay-weather-snow">
          {weather.snow48} in of snow is forecast in the mountains over the next 48 hours.
        </p>
      )}
      {weather.advisory && (
        <p className="mt-2 text-sm font-bold text-[#d4b56a]" data-bot="stay-weather-advisory">
          {weather.advisory}
        </p>
      )}
      {weather.river ? (
        <p className="mt-2 text-sm text-[#d7cfc3]" data-bot="stay-river-flow">
          {weather.river.ok ? weather.river.line : weather.river.reason}
        </p>
      ) : null}
      {light ? (
        <p className="mt-2 text-xs text-[#d7cfc3]" data-bot="stay-alpenglow">
          {light.alpenglowLine} · {light.moon.name} ({light.moon.illuminationPct}%). {light.moon.stargazingNote}.
        </p>
      ) : null}
      {weather.line && days.length === 0 && (
        <p className="mt-2 text-sm text-[#d7cfc3]">{weather.line}</p>
      )}
      <p className="mt-2 text-xs text-white/45">
        From the National Weather Service. This is not a road report, and it does not say whether the canyon is open.
      </p>
    </Card>
  );
}

export function StayApp({ token }: { token: string }) {
  const controls = useSiteControl();
  const [compact, setCompact] = useState(false);
  const preview = new URLSearchParams(window.location.search).get('preview') === '1';
  const [data, setData] = useState<StayGuide | null>(null);
  const [off, setOff] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('stay');
  const [areaTool, setAreaTool] = useState<'logistics' | 'itinerary' | 'travel' | 'carpool' | 'errands' | 'passes' | 'gear' | 'events' | 'indoor' | 'almanac' | 'paddle' | 'golf' | 'live_arts' | 'bucket_list' | 'cycling' | 'trail_rides' | 'vertical' | 'blooms_falls' | 'angling' | 'snow_play' | 'museums_campus' | 'park_extensions' | 'running_fitness' | 'ohv_backcountry' | 'sweet_treats' | 'drinks_tasting' | 'picnic_overlooks' | 'thermal_springs' | 'local_shopping' | 'heritage_trains' | 'geology_caves' | 'scenic_lifts' | 'wildlife_birding' | 'gameday_tournaments' | 'courts_discgolf' | 'boating_marinas' | 'film_locations' | 'farms_rodeo' | 'aerial_flight' | 'maker_studios' | 'rooms' | 'layout' | 'traditions' | 'games' | 'scavenger' | 'meals' | 'grill' | 'coffee' | 'allergy' | 'harvest' | 'vendors' | 'altitude' | 'mobility' | 'kids' | 'teens' | 'pets' | 'couples' | 'workation' | 'ski' | 'river' | 'trails' | 'nature' | 'drives' | 'excursions' | 'photos' | 'darksky' | 'snowday' | 'provisions' | 'evenings' | 'wellness' | 'dining' | 'adventures' | 'culture' | 'checklist' | 'packing' | 'safety'>('logistics');
  const [thread, setThread] = useState<StayThreadMessage[]>([]);
  const [kind, setKind] = useState<GuidePlace['kind'] | 'all'>('all');
  const [chosenDay, setChosenDay] = useState<{ title: string; lines: string[] } | null>(null);
  const [quoteNights, setQuoteNights] = useState<{ taken: string[]; closed: string[] } | null>(null);
  const [nightsStatus, setNightsStatus] = useState<'loading' | 'ready' | 'unread'>('loading');
  const [requested, setRequested] = useState<UpsellId[]>(() => loadUpsellRequests(token));
  const [groceryList, setGroceryList] = useState(() => loadGroceryList(token));
  const [deskLine, setDeskLine] = useState<string | null>(null);
  const [rulesRead, setRulesRead] = useState(() => loadRuleAck(token));
  const [readyFor, setReadyFor] = useState<string | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [agreementRead, setAgreementRead] = useState<string[]>(() => loadAgreementRead(token));
  const [checkoutOn, setCheckoutOn] = useState<boolean[]>(() => loadCheckoutChecks(token));
  const [roomPlan, setRoomPlan] = useState<Record<string, string>>(() => loadRoomAssignments(token));
  const [copiedRooms, setCopiedRooms] = useState(false);
  const [seenHost, setSeenHost] = useState(0);
  const [arrivalWindow, setArrivalWindow] = useState('');
  const [departureWindow, setDepartureWindow] = useState('');
  const [preferenceLines, setPreferenceLines] = useState<string[] | null>(null);
  const [partyGuests, setPartyGuests] = useState<number | undefined>(undefined);
  const [partyChildren, setPartyChildren] = useState<number | undefined>(undefined);
  const accessReady = readyFor === token;

  useEffect(() => {
    let cancel = false;
    void api
      .getPublicStayPreference(token)
      .then((pref) => {
        if (cancel) return;
        const raw = pref.answers?.arrivalWindow ?? '';
        const leave = pref.answers?.earlyLate ?? '';
        setArrivalWindow(guestArrivalLine(raw) ? raw : '');
        setDepartureWindow(guestDepartureLine(leave) ? leave : '');
        setPreferenceLines(preferenceCardLines(pref.propertyId, pref.answers));
        const party = preferencePartyCount(pref.answers ?? undefined);
        if (party) {
          setPartyGuests(party.guests);
          setPartyChildren(party.children);
        }
      })
      .catch(() => {
        if (!cancel) {
          setArrivalWindow('');
          setDepartureWindow('');
          setPreferenceLines([]);
        }
      });
    return () => {
      cancel = true;
    };
  }, [token]);

  useEffect(() => {
    setRulesRead(loadRuleAck(token));
    setAgreementRead(loadAgreementRead(token));
    setRoomPlan(loadRoomAssignments(token));
  }, [token]);

  useEffect(() => {
    if (!data || loadedFor !== token || accessReady) return;
    const opened = agreementReadComplete(data.propertyId, agreementRead);
    const ready = codesReady({
      unlocked: data.access.unlocked,
      acknowledged: rulesRead,
      agreementRead: opened,
    });
    if (ready) setReadyFor(token);
  }, [data, loadedFor, token, accessReady, agreementRead, rulesRead]);

  useEffect(() => {
    let cancel = false;
    api
      .getStayGuide(token, preview, accessReady)
      .then((result) => {
        if (cancel) return;
        if (result.guestName === undefined) setOff(true);
        else {
          setData(result);
          setLoadedFor(token);
        }
      })
      .catch((err: unknown) => {
        if (!cancel) setError(err instanceof Error ? err.message : 'This link is not valid.');
      });
    return () => {
      cancel = true;
    };
  }, [token, preview, accessReady]);

  useEffect(() => {
    if (!data) return;
    const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    const previous = link?.href;
    if (link) link.href = `/api/stay-guide/${encodeURIComponent(token)}/manifest`;
    document.title = 'Your stay · Utah Mountain Luxury';
    return () => {
      if (link && previous) link.href = previous;
    };
  }, [token, data]);

  useEffect(() => {
    if (!data) return;
    let stop = false;
    const tick = () => {
      void api.getStayThread(token, preview).then((result) => {
        if (!stop) setThread(result.messages);
      }).catch(() => undefined);
    };
    tick();
    const id = window.setInterval(tick, 3000);
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [token, preview, data]);

  useEffect(() => {
    if (!data) return;
    const house = data.propertyId;
    if (house !== 'ranch' && house !== 'lindon' && house !== 'river') {
      setNightsStatus('unread');
      return;
    }
    if (typeof data.nightBeforeFree === 'boolean' && typeof data.checkoutNightFree === 'boolean') {
      setNightsStatus('ready');
      return;
    }
    let cancel = false;
    loadQuoteCalendar()
      .then((calendar) => {
        if (cancel) return;
        if (!calendar) {
          setNightsStatus('unread');
          return;
        }
        setQuoteNights({
          taken: calendar.nights[house] ?? [],
          closed: [...calendar.closed[house], ...calendar.held[house]],
        });
        setNightsStatus('ready');
      })
      .catch(() => {
        if (!cancel) setNightsStatus('unread');
      });
    return () => {
      cancel = true;
    };
  }, [data]);

  const hostReply = [...thread].reverse().find((message) => message.from === 'host') ?? null;
  const hostCount = thread.filter((message) => message.from === 'host').length;

  useEffect(() => {
    if (tab === 'stay') setSeenHost(hostCount);
  }, [tab, hostCount]);

  const kinds = useMemo(() => {
    const list =
      data && (data.propertyId === 'ranch' || data.propertyId === 'lindon' || data.propertyId === 'river')
        ? stayAreaPlaces(data.propertyId, data.guide.places)
        : [];
    return PLACE_KINDS.filter((item) => item.id === 'all' || list.some((place) => place.kind === item.id));
  }, [data]);

  if (off && preview) {
    return (
      <div className="min-h-screen bg-[#07110f] text-[#d7cfc3] flex items-center justify-center p-6">
        <div className="max-w-sm text-center space-y-4" data-bot="stay-preview-login">
          <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-[#d4b56a]">Owner preview</p>
          <p className="leading-relaxed">
            This house&rsquo;s guest app is still off, so the preview needs your dashboard login. Log in, then open this
            link again in the same browser.
          </p>
          <a href="/" className="inline-block rounded-full bg-[#d4b56a] px-5 py-2.5 text-sm font-semibold text-black">
            Log in to the dashboard
          </a>
        </div>
      </div>
    );
  }
  if (off) return <GuestPreferenceForm token={token} />;
  if (error) {
    return (
      <div className="guest-survey flex min-h-screen items-center justify-center p-6 text-[#d7cfc3]">
        <p className="max-w-sm text-center">{error}</p>
      </div>
    );
  }
  if (!data) {
    return (
      <div className="guest-survey flex min-h-screen flex-col items-center justify-center gap-5 bg-[#07110f] text-[#d7cfc3]">
        <AppIcon />
        <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-[#d4b56a]">Utah Mountain Luxury</p>
      </div>
    );
  }

  const { guide, access } = data;
  const first = data.guestName.split(' ')[0] || data.guestName;
  const house = data.propertyName.replace(/^The /, '');
  /*
   * A stay in part of the Riverhouse. `wholeHouse` is true for every stay recorded before the house was sold in parts,
   * so nothing changes for those guests — the part lines are simply null.
   */
  const partStay = partStayFrom(data.units);
  const partLine = partStayLine(partStay);
  const partCapacity = partStayCapacityLine(partStay);
  const partLabel = partStayLabel(partStay);
  const partEntrance = partStayEntranceLine(partStay);
  const places = stayAreaPlaces(data.propertyId, guide.places).filter((place) => kind === 'all' || place.kind === kind);
  const phone = guide.contactPhone.replace(/[^\d+]/g, '');
  const houseId: HouseId | null =
    data.propertyId === 'ranch' || data.propertyId === 'lindon' || data.propertyId === 'river' ? data.propertyId : null;
  const shownRules = houseId
    ? guestRuleLines(houseId, guide.houseRules)
    : guide.houseRules.trim() && !guide.houseRules.includes('$') && !/door\s*code|wi-?fi|password/i.test(guide.houseRules)
      ? [guide.houseRules.trim()]
      : [];
  const publishedStay = houseId ? houseStay(houseId) : null;
  const shownArrival = keptGuideLine(guide.arrival, publishedStay?.arrival ?? '');
  const shownParking = keptGuideLine(guide.parking, publishedStay?.parking ?? '');
  const shownEmergency = keptGuideLine(guide.emergency, STAY_EMERGENCY);
  const fromCalendar =
    houseId && quoteNights
      ? {
          early:
            !nightAsk(houseId, addDays(data.checkIn, -1)).closed &&
            nightBeforeIsFree(data.checkIn, quoteNights.taken, quoteNights.closed),
          late:
            !nightAsk(houseId, data.checkOut).closed &&
            checkoutNightIsFree(data.checkOut, quoteNights.taken, quoteNights.closed),
        }
      : null;
  const guideNights =
    typeof data.nightBeforeFree === 'boolean' && typeof data.checkoutNightFree === 'boolean';
  const nightBeforeFree = typeof data.nightBeforeFree === 'boolean' ? data.nightBeforeFree : fromCalendar ? fromCalendar.early : null;
  const checkoutNightFree = typeof data.checkoutNightFree === 'boolean' ? data.checkoutNightFree : fromCalendar ? fromCalendar.late : null;
  const agreementOpened = agreementReadComplete(data.propertyId, agreementRead);
  const showCodes = codesReady({
    unlocked: access.unlocked,
    acknowledged: rulesRead,
    agreementRead: agreementOpened,
  });
  const leaving = mergeHouseCheckout(data.propertyId, checkoutSteps(guide.checkout));
  const leavingDone = checkoutDoneCount(leaving, checkoutOn);
  /*
   * A real countdown to this stay's check-in.
   *
   * The steps card used to pass `48` regardless of the date, so "within 24 hours" could never be true and the hours shown in
   * any copy were fiction. This reads the stay's own date and the house's own published time. A date the helper cannot parse
   * yields `null`, and the card then shows no countdown rather than a plausible wrong one.
   */
  const checkInHours = hoursToCheckIn({ now: new Date(), checkIn: data.checkIn, checkInTime: guide.checkInTime });
  const offers = guestOffers({
    house: data.propertyId,
    phase: access.phase,
    nightBeforeFree,
    checkoutNightFree,
  });
  const steps = arrivalJourney({
    asOf: denverToday(),
    checkIn: data.checkIn,
    checkOut: data.checkOut,
    opensOn: access.opensOn,
    preferencesDone: data.preferencesDone,
    hasSurvey: data.hasSurvey,
    checkInTime: guide.checkInTime,
    checkOutTime: guide.checkOutTime,
    phase: access.phase,
    nightBeforeFree,
    checkoutNightFree,
    departure: departureWindow,
    house: data.propertyId,
    agreementRead: agreementReadComplete(data.propertyId, agreementRead),
  });
  const sheet = tripSheet({
    house,
    checkIn: data.checkIn,
    checkOut: data.checkOut,
    checkInTime: guide.checkInTime,
    checkOutTime: guide.checkOutTime,
    address: guide.address,
    arrival: shownArrival,
    guestArrival: arrivalWindow,
    guestDeparture: departureWindow,
    laterLeaveOpen: checkoutNightFree === null ? undefined : checkoutNightFree,
    nightBeforeFree,
    parking: shownParking,
    rules: shownRules.join(' '),
    houseId: data.propertyId,
    notes: partHouseNotes(partStay, stayHouseNotes(data.propertyId, guide.sections)),
    nearby: stayAreaPlaces(data.propertyId, guide.places),
    emergency: shownEmergency,
    checkout: leaving,
  });

  const photoCaption = stayPhotoCaption(data.propertyId);
  const compactAvailable = isFeatureLive(controls, 'guest-pwa-side-2');
  const moonshot = isFeatureLive(controls, 'moonshot-luxury-innovations');
  const smartHome = isFeatureLive(controls, 'unified-smart-home') && !preview && <StaySmartHomePanel token={token} />;
  const approvals = isFeatureLive(controls, 'nora-butler-purchasing') && !preview && <GuestOrderApprovalPanel token={token} />;
  const concierge = (
    <GuestConcierge token={token} preview={preview} house={data.propertyId}
      checkIn={data.checkIn} checkOut={data.checkOut}
      guests={partyGuests ?? data.partyGuests} children={partyChildren ?? data.partyChildren} />
  );
  if (compact && compactAvailable && houseId) {
    return (
      <div className="guest-survey min-h-screen" data-bot="stay-app">
        <button className="uml-nav mx-auto block py-3" onClick={() => { setCompact(false); setTab('stay'); }}>
          Full stay guide · entry details &amp; host messages
        </button>
        <Suspense fallback={<p role="status">Opening your pocket guide…</p>}>
          <GuestStayPwaShell key={token} token={token} house={houseId} guestName={data.guestName}
            checkIn={data.checkIn} checkOut={data.checkOut} asOf={denverToday()} units={data.units}
            access={{ ...access, unlocked: showCodes, acknowledged: rulesRead, agreementRead: agreementOpened }}
            guestConcierge={concierge} smartHome={smartHome} orderApproval={approvals}
            onRebook={({ checkIn, checkOut }) => {
              window.location.assign(`/houses/${houseId}/?in=${encodeURIComponent(checkIn)}&out=${encodeURIComponent(checkOut)}`);
            }}
          />
        </Suspense>
      </div>
    );
  }
  return (
    <div className="guest-survey min-h-screen pb-24 text-[#f6f1e8]" data-bot="stay-app">
      <header className="relative h-64 overflow-hidden">
        <img src={`/houses/${data.propertyId}.jpg`} {...photoSrcSet(`/houses/${data.propertyId}.jpg`, '(min-width: 448px) 448px, 100vw')} alt={photoCaption || house} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/30 to-[#07110f]" />
        <div className="relative mx-auto flex h-full max-w-md flex-col justify-end px-5 pb-5">
          <Kicker>Utah Mountain Luxury</Kicker>
          <h1 className="guest-display mt-2 text-4xl">Welcome, {first}</h1>
          <p className="mt-1 text-sm text-white/70">
            {partLabel ? `${partLabel} · ${house}` : house} · {longDate(data.checkIn)} – {longDate(data.checkOut)}
          </p>
          {/*
            A guest who booked part of the Riverhouse must be told so before they arrive. Without this the phone read as
            a whole-house booking — and a guest who expects 24 beds and 7 suites walks into the Garage Suite annoyed.
            The line also says the rest of the house may be someone else's, without ever naming them.
          */}
          {partCapacity ? (
            <p className="mt-1 text-xs text-[#d4b56a]" data-bot="stay-part-capacity">
              {partCapacity}
            </p>
          ) : null}
          {photoCaption ? (
            <p className="mt-1 text-xs text-white/70" data-bot="stay-photo-caption">
              {photoCaption}
            </p>
          ) : null}
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-4 px-5 pt-4">
        {compactAvailable && houseId && (
          <button type="button" className="uml-nav w-full py-3" onClick={() => setCompact(true)}>
            Open pocket guide
          </button>
        )}
        {partLine && (
          <p
            className="rounded-2xl border border-[#d4b56a]/30 bg-[#d4b56a]/10 px-4 py-3 text-sm leading-relaxed text-[#f6f1e8]"
            data-bot="stay-part-line"
            data-units={partStay.units.join(',')}
          >
            {partLine}
            {/*
              Which entrance is a question this app cannot answer - there is one code for the building and no unit-level
              door recorded - so the guest is sent to a person before they drive up, rather than left to try doors.
            */}
            {partEntrance && (
              <span className="mt-2 block text-[#d4b56a]" data-bot="stay-part-entrance">
                {partEntrance}
              </span>
            )}
          </p>
        )}
        {hostReply && (
          <p className="rounded-2xl bg-[#d4b56a]/15 px-4 py-3 text-sm leading-relaxed text-[#f6f1e8]" data-bot="stay-host-note">
            <span className="mb-1 block text-[10px] font-semibold uppercase tracking-widest text-[#d4b56a]">Brandon</span>
            {hostReply.text}
          </p>
        )}
        {access.preview && (
          <p className="rounded-2xl bg-[#d4b56a]/15 px-4 py-2 text-sm text-[#d4b56a]">
            {!data.enabled
              ? `Owner preview. The ${house} guest app is off, so guests only see the preference form. Turn it on in Guests → Guest app.`
              : showCodes
                ? `Owner preview. Codes are showing early. The guest sees them on ${longDate(access.opensOn)}.`
                : `Owner preview. The door code stays hidden until the house rules are read and each stay-agreement topic is opened on this phone. The guest sees the code on ${longDate(access.opensOn)}.`}
          </p>
        )}

        {tab === 'stay' && (
          <>
            <Card>
              <Kicker>On arrival</Kicker>
              <div className="mt-3 grid grid-cols-2 gap-2" data-bot="stay-quick-actions">
                <a
                  href={mapsLink(guide.address)}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-[#d4b56a] px-3 py-3 text-sm font-semibold text-black"
                >
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  Directions
                </a>
                <a
                  href={`sms:${phone}`}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 px-3 py-3 text-sm"
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  Text us
                </a>
                <button
                  type="button"
                  onClick={() => setTab('help')}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 px-3 py-3 text-sm"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Ask Nora
                </button>
                <button
                  type="button"
                  className="flex items-center justify-center gap-2 rounded-2xl border border-white/15 px-3 py-3 text-sm"
                  data-bot="stay-quick-calendar"
                  onClick={() => {
                    const file = phoneStayIcs(data.propertyId, data.checkIn, data.checkOut);
                    if (!file) return;
                    const blob = new Blob([file.text], { type: 'text/calendar' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = file.filename;
                    link.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                  Calendar
                </button>
              </div>
            </Card>
            <details className="rounded-3xl border border-white/10 bg-white/[0.04] p-5">
              <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-[0.28em] text-[#d4b56a]">
                Offline pass / print
              </summary>
              <div className="mt-3">
                <StayPass
                  token={token}
                  house={data.propertyId}
                  address={guide.address}
                  checkIn={data.checkIn}
                  checkOut={data.checkOut}
                  checkInTime={guide.checkInTime}
                  checkOutTime={guide.checkOutTime}
                  parking={shownParking}
                  emergency={shownEmergency}
                />
              </div>
            </details>
            {!data.preferencesDone && access.phase === 'before' && (
              <a href={`/stay/${encodeURIComponent(token)}/preferences`} className="block">
                <Card className="border-[#d4b56a]/40">
                  <Kicker>Before you arrive</Kicker>
                  <p className="mt-2 text-lg">Tell us about your group</p>
                  <p className="mt-1 text-sm text-white/60">Rooms, groceries, celebrations. We set the house around it.</p>
                </Card>
              </a>
            )}
            {preferenceLines && (
              <Card>
                <Kicker>Preference card</Kicker>
                <p className="mt-2 text-sm leading-relaxed text-[#d7cfc3]" data-bot="stay-preference-card-note">
                  {preferenceCardNote(preferenceLines.length)}
                </p>
                {preferenceLines.length > 0 && (
                  <ul className="mt-3 space-y-2 text-sm" data-bot="stay-preference-card">
                    {preferenceLines.map((line) => (
                      <li key={line} data-bot="stay-preference-line">
                        {line}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )}

            <button
              type="button"
              onClick={() => setTab('help')}
              className="flex w-full items-center justify-between rounded-[28px] border border-[#d4b56a]/40 bg-[#d4b56a]/10 px-5 py-4 text-left"
              data-bot="stay-ask-nora"
            >
              <span>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.28em] text-[#d4b56a]">Concierge</span>
                <span className="mt-1 block text-lg text-[#f6f1e8]">Ask Nora</span>
              </span>
              <span className="text-sm text-[#d4b56a]">Chat</span>
            </button>
            <Card>
              <Kicker>Your trip</Kicker>
              <p className="mt-3 text-sm leading-relaxed text-[#f6f1e8]" data-bot="stay-now">
                {rightNow(steps)}
              </p>
              {stayCountdown(denverToday(), data.checkIn, data.checkOut, 'phone') ? (
                <p className="mt-3 text-sm leading-relaxed text-[#d7cfc3]" data-bot="stay-countdown">
                  {stayCountdown(denverToday(), data.checkIn, data.checkOut, 'phone')}
                </p>
              ) : null}
              {stayCalendarHold(data.storageReads === 'paused', quoteNights !== null || guideNights, nightsStatus === 'loading' && !guideNights) ? (
                <p className="mt-3 text-sm leading-relaxed text-[#d7cfc3]" data-bot="stay-calendar-hold">
                  {stayCalendarHold(data.storageReads === 'paused', quoteNights !== null || guideNights, nightsStatus === 'loading' && !guideNights)}
                </p>
              ) : null}
              <p className="mt-3 text-sm leading-relaxed text-[#d7cfc3]" data-bot="stay-phone-quiet">
                {quietNowLine(data.propertyId, denverHour(), 'phone')}
              </p>
              <ArriveReady house={data.propertyId} where="phone" />
              <HouseDays house={data.propertyId} where="phone" onChoose={setChosenDay} />
              <ol className="mt-4 space-y-4" data-bot="stay-journey">
                {steps.map((step) => (
                  <li key={step.id} data-bot={`stay-step-${step.id}`}>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#d4b56a]">
                      {step.state === 'done' ? 'Done' : step.state === 'now' ? 'Now' : 'Later'}
                    </p>
                    <p className="mt-1 text-lg">{step.title}</p>
                    <p className="text-sm leading-relaxed text-[#d7cfc3]">{step.detail}</p>
                    {step.id === 'agree' && step.state !== 'later' && (
                      <div className="mt-3 max-h-48 space-y-3 overflow-y-auto pr-1" data-bot="stay-agreement-summary">
                        {agreementTopics(data.propertyId).map((topic) => (
                          <div key={topic.id} data-bot="stay-agreement-topic" data-topic={topic.id}>
                            <p className="text-sm text-[#f6f1e8]">{topic.title}</p>
                            <p className="text-sm leading-relaxed text-[#d7cfc3]">{topic.detail}</p>
                          </div>
                        ))}
                        <p className="text-xs text-white/50">Reading this does not sign the agreement.</p>
                      </div>
                    )}
                    {step.id === 'early' && (
                      <button
                        type="button"
                        className="mt-3 rounded-full border border-[#d4b56a]/50 px-4 py-2 text-xs uppercase tracking-[0.16em] text-[#d4b56a]"
                        data-bot="stay-ask-early"
                        onClick={() => setTab('help')}
                      >
                        Ask Nora
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            </Card>
            <Card>
              <Kicker>Notes</Kicker>
              <p className="mt-2 text-sm leading-relaxed text-[#d7cfc3]" data-bot="stay-phone-messages-note">
                {stayMessageNote()}
              </p>
              <ul className="mt-4 space-y-3" data-bot="stay-phone-messages">
                {stayMessageSchedule(data.propertyId, { checkIn: data.checkIn, checkOut: data.checkOut }).map((row) => (
                  <li key={row.id} data-bot="stay-phone-message" data-message={row.id}>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#d4b56a]">{row.when}</p>
                    <p className="mt-1 text-sm text-[#f6f1e8]">{row.subject}</p>
                  </li>
                ))}
              </ul>
            </Card>
            <Card>
              <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#d4b56a]">Trip sheet</p>
              <p className="mt-2 text-sm leading-relaxed text-[#d7cfc3]" data-bot="stay-sheet-when">
                {sheet.when}
              </p>
              {sheet.event && (
                <p className="mt-2 text-sm" data-bot="stay-sheet-event">
                  {sheet.event}
                </p>
              )}
              {sheet.guestArrival && (
                <p className="mt-2 text-sm" data-bot="stay-sheet-named-arrival">
                  {sheet.guestArrival}
                </p>
              )}
              {sheet.guestDeparture && (
                <p className="mt-2 text-sm" data-bot="stay-sheet-named-departure">
                  {sheet.guestDeparture}
                </p>
              )}
              {sheet.earlyRule && (
                <p className="mt-2 text-sm" data-bot="stay-sheet-early-rule">
                  {sheet.earlyRule}
                </p>
              )}
              {sheet.checkoutRule && (
                <p className="mt-2 text-sm" data-bot="stay-sheet-checkout-rule">
                  {sheet.checkoutRule}
                </p>
              )}
              {sheet.photo ? (
                <p className="mt-2 text-sm" data-bot="stay-sheet-photo">
                  {sheet.photo}
                </p>
              ) : null}
              {sheet.address && (
                <p className="mt-2 text-sm" data-bot="stay-sheet-address">
                  <a href={mapsLink(sheet.address)} data-bot="stay-sheet-map" target="_blank" rel="noreferrer">
                    {sheet.address}
                  </a>
                </p>
              )}
              {sheet.nearby.length > 0 && <PlaceGroups places={sheet.nearby} bot="stay-sheet-nearby" />}
              {sheet.notes.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm" data-bot="stay-sheet-notes">
                  {sheet.notes.map((note) => (
                    <li key={note.title}>
                      {note.title}. {note.body}
                    </li>
                  ))}
                </ul>
              )}
              {sheet.emergency && (
                <p className="mt-2 text-sm" data-bot="stay-sheet-emergency">
                  {sheet.emergency}
                </p>
              )}
              {sheet.arrival && (
                <p className="mt-2 text-sm" data-bot="stay-sheet-arrival">
                  {sheet.arrival}
                </p>
              )}
              {sheet.parking && (
                <p className="mt-2 text-sm" data-bot="stay-sheet-parking">
                  {sheet.parking}
                </p>
              )}
              {sheet.rules && (
                <p className="mt-2 text-sm" data-bot="stay-sheet-rules">
                  {sheet.rules}
                </p>
              )}
              <p className="mt-2 text-sm" data-bot="stay-sheet-agreement">
                {sheet.agreement}
              </p>
              {sheet.checkout.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm" data-bot="stay-sheet-checkout">
                  {sheet.checkout.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-sm text-white/60" data-bot="stay-sheet-private">
                {sheet.privateNote}
              </p>
              <button
                type="button"
                className="mt-4 rounded-full border border-[#d4b56a]/50 px-4 py-2 text-xs uppercase tracking-[0.16em] text-[#d4b56a]"
                data-bot="stay-print"
                data-print-hide
                onClick={() => window.print()}
              >
                Print
              </button>
            </Card>
            <div className="stay-sheet-source" data-bot="stay-sheet">
              <p className="text-xs uppercase tracking-widest">Trip sheet</p>
              <h2 className="text-3xl">{sheet.house}</h2>
              <p>{sheet.when}</p>
              {chosenDay && houseDayPaper(chosenDay, 'phone').map((line) => (
                <p key={line} data-bot="stay-sheet-print-day">{line}</p>
              ))}
              {sheet.event && <p data-bot="stay-sheet-print-event">{sheet.event}</p>}
              {sheet.guestArrival && <p data-bot="stay-sheet-print-arrival-time">{sheet.guestArrival}</p>}
              {sheet.guestDeparture && <p data-bot="stay-sheet-print-departure-time">{sheet.guestDeparture}</p>}
              {sheet.earlyRule && <p data-bot="stay-sheet-print-early-rule">{sheet.earlyRule}</p>}
              {sheet.checkoutRule && <p data-bot="stay-sheet-print-checkout-rule">{sheet.checkoutRule}</p>}
              {sheet.photo ? <p data-bot="stay-sheet-print-photo">{sheet.photo}</p> : null}
              {sheet.address && <p data-bot="stay-sheet-print-address">{sheet.address}</p>}
              {sheet.nearby.length > 0 && <PlaceGroups places={sheet.nearby} bot="stay-sheet-print-nearby" />}
              <p>{sheet.privateNote}</p>
              {sheet.notes.length > 0 && (
                <ul data-bot="stay-sheet-print-notes">
                  {sheet.notes.map((note) => (
                    <li key={note.title}>
                      {note.title}. {note.body}
                    </li>
                  ))}
                </ul>
              )}
              {sheet.emergency && <p data-bot="stay-sheet-print-emergency">{sheet.emergency}</p>}
              {sheet.arrival && <p data-bot="stay-sheet-print-arrival">{sheet.arrival}</p>}
              {sheet.parking && <p data-bot="stay-sheet-print-parking">{sheet.parking}</p>}
              {sheet.rules && <p data-bot="stay-sheet-print-rules">{sheet.rules}</p>}
              <p data-bot="stay-sheet-print-agreement">{sheet.agreement}</p>
              {sheet.checkout.length > 0 && (
                <ul data-bot="stay-sheet-print-checkout">
                  {sheet.checkout.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              )}
            </div>
            {offers.length > 0 && (
              <Card>
                <Kicker>Add-ons</Kicker>
                <p className="mt-2 text-sm text-white/60">
                  Request only. Nothing is charged from this page, and Brandon is not texted. The booking is not moved.
                </p>
                <ul className="mt-4 space-y-3" data-bot="stay-upsells">
                  {offers.map((offer) => {
                    const on = requested.includes(offer.id);
                    return (
                      <li key={offer.id} className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-lg">{offer.name}</p>
                            <p className="text-sm leading-relaxed text-[#d7cfc3]">{offer.detail}</p>
                            <p className="mt-1 text-sm text-[#d4b56a]">${offer.price}</p>
                          </div>
                          <button
                            type="button"
                            className="shrink-0 rounded-full border border-[#d4b56a]/50 px-4 py-2 text-xs uppercase tracking-[0.16em] text-[#d4b56a]"
                            data-bot={`stay-upsell-${offer.id}`}
                            aria-pressed={on}
                            onClick={() => {
                              const next = toggleUpsell(requested, offer.id);
                              setRequested(next);
                              saveUpsellRequests(token, next);
                              const note = offer.id === 'groceries' ? groceryList : undefined;
                              void postStayRequest(token, offer.id, next.includes(offer.id), note).then(setDeskLine);
                            }}
                          >
                            {on ? 'Requested' : 'Request'}
                          </button>
                        </div>
                        {offer.id === 'groceries' && on && (
                          <label className="block text-sm">
                            Grocery list
                            <textarea
                              className="mt-2 min-h-24 w-full rounded-2xl border border-white/15 bg-transparent px-4 py-3 text-[#f6f1e8]"
                              data-bot="stay-grocery-list"
                              value={groceryList}
                              placeholder="Milk, eggs, coffee"
                              onChange={(event) => {
                                const next = event.target.value.slice(0, 400);
                                setGroceryList(next);
                                saveGroceryList(token, next);
                              }}
                              onBlur={(event) => {
                                if (!requested.includes('groceries')) return;
                                void postStayRequest(token, 'groceries', true, event.currentTarget.value).then(setDeskLine);
                              }}
                            />
                            <span className="mt-2 block text-xs text-white/50" data-bot="stay-grocery-note">
                              This list stays on this phone until the desk accepts it. Nothing is ordered or charged.
                            </span>
                          </label>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {deskLine ? (
                  <p className="mt-3 text-sm text-[#d7cfc3]" data-bot="stay-upsell-desk">
                    {deskLine}
                  </p>
                ) : null}
              </Card>
            )}
            <Card>
              <Kicker>Check-in steps</Kicker>
              {/*
                The two steps this site actually runs.

                This card used to pass a literal forty-eight hours, an always-false one-time code, and an always-off early
                night, so the countdown was the same on every stay, the early check-in offer never appeared, and the
                ID/deposit steps said "Still open" to every guest even though Stripe Identity and a deposit processor are not
                connected. The real hours are computed from this stay's check-in date and the house's own check-in time, the
                early night comes from the calendar, and an unconnected step is named as not set up rather than left looking
                like the guest's fault.
              */}
              {(() => {
                const gate = tripGate({
                  details: data.hasSurvey === true || data.preferencesDone,
                  agreement: rulesRead && agreementOpened,
                  idVerified: false,
                  depositSettled: false,
                  hoursUntilCheckIn: checkInHours,
                  otpOk: false,
                  nightBeforeFree: nightBeforeFree === true,
                });
                return (
                  <>
                    <ul className="mt-3 space-y-2 text-sm" data-bot="stay-checkin-steps">
                      {gate.steps.map((step) => (
                        <li key={step.id} data-done={step.done ? 'yes' : 'no'}>
                          {step.done ? 'Done. ' : 'Still open. '}
                          {step.note}
                        </li>
                      ))}
                    </ul>
                    {gate.notSetUp.length > 0 && (
                      <p className="mt-2 text-xs text-white/55" data-bot="stay-checkin-not-set-up">
                        This site does not run an ID check or collect a deposit, so there is nothing here for you to finish. The
                        house will arrange anything else with you directly.
                      </p>
                    )}
                    {gate.earlyCheckInOffer && (
                      <p className="mt-2 text-xs text-[#d7cfc3]" data-bot="stay-early-offer">
                        The night before your arrival is open. Ask us about arriving a night early — that night is not added to
                        your stay unless we both agree.
                      </p>
                    )}
                  </>
                );
              })()}
              <p className="mt-2 text-xs text-white/60">The door code on this page still follows the time window and the house rules. These steps do not hide a code that window already opened, and they do not open a lock.</p>
            </Card>
            <Card>
              <Kicker>Getting in</Kicker>
              {access.phase === 'after' ? (
                /*
                 * The code closes at noon on checkout day, an hour after the 11:00 AM checkout guests are given. That
                 * buffer is deliberate, but a guest still collecting their bags at 12:01 was thanked for their stay and
                 * given nothing else — no code, no explanation, nobody to call. The line now says what happened and who
                 * to reach.
                 */
                <div className="mt-3 space-y-2">
                  <p className="text-[#d7cfc3]">Thank you for staying with us. We hope to see you again.</p>
                  <p className="text-sm text-white/60" data-bot="stay-door-closed">
                    The door code closed at noon on your checkout day. If you are still at the house and need in, call us
                    and we will open it for you.
                  </p>
                </div>
              ) : showCodes ? (
                <div className="mt-4 space-y-5" data-bot="stay-door">
                  {/*
                    Every door this guest is entitled to, not just the first.

                    A part booking can hold two parts, and the route sends them all in `access.doorCodes`. This drew only
                    `access.doorCode` — the first code — so a guest with the Garage Suite and the Main Lodge was given one door
                    and left to guess the other. A single-house stay still has exactly one entry, so it reads the same.
                  */}
                  {(() => {
                    const doors = access.doorCodes ?? [];
                    if (doors.length > 0) {
                      return doors.map((row) => (
                        <CopyValue
                          key={row.label}
                          label={doors.length > 1 ? row.label : 'Door code'}
                          value={row.code}
                          big
                        />
                      ));
                    }
                    if (access.doorCode) return <CopyValue label="Door code" value={access.doorCode} big />;
                    // A part whose code is not set yet: call us, and do not try another entrance.
                    if (access.doorMissing) {
                      return (
                        <p className="text-[#d7cfc3]" data-bot="stay-door-missing">
                          {access.doorMissing}
                        </p>
                      );
                    }
                    return (
                      <p className="text-[#d7cfc3]">Your door code is on its way. Text us if it is not here by check-in.</p>
                    );
                  })()}
                  {access.doorNotes && <p className="text-sm text-white/60">{access.doorNotes}</p>}
                  {access.wifiName && <CopyValue label="Wi-Fi network" value={access.wifiName} />}
                  {access.wifiPassword && <CopyValue label="Wi-Fi password" value={access.wifiPassword} />}
                </div>
              ) : (
                <div className="mt-3 space-y-3" data-bot="stay-rules-gate">
                  <p className="text-sm leading-relaxed text-[#d7cfc3]">
                    {access.unlocked && rulesRead && !agreementOpened
                      ? 'The door code and Wi-Fi stay off this phone until you agree to the stay terms below. Agreeing does not sign the agreement.'
                      : access.unlocked
                        ? 'The door code is ready after you read the house rules and agree to the stay terms. Agreeing does not sign the agreement.'
                        : `Your door code and Wi-Fi appear here on ${longDate(access.opensOn)}, the day before check-in, after you read the house rules and agree to the stay terms. Agreeing does not sign the agreement.`}
                  </p>
                  <ul className="space-y-2 text-sm leading-relaxed text-[#f6f1e8]" data-bot="stay-rules-lines">
                    {shownRules.map((line) => (
                      <li key={line} data-bot="stay-rule-line">
                        {line}
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-white/50">
                    This stays on this phone. It does not sign the stay agreement, and it does not change the reservation.
                  </p>
                  <button
                    type="button"
                    className="rounded-full border border-[#d4b56a]/50 px-4 py-2 text-xs uppercase tracking-[0.16em] text-[#d4b56a]"
                    data-bot="stay-rules-read"
                    onClick={() => {
                      setRulesRead(true);
                      saveRuleAck(token, true);
                      const ids = agreementTopics(data.propertyId).map((topic) => topic.id);
                      let next: string[] = [];
                      for (const id of ids) next = markAgreementTopic(token, id);
                      setAgreementRead(next);
                    }}
                  >
                    I agree &amp; unlock door code
                  </button>
                </div>
              )}
            </Card>

            {/*
              The weather for the drive up.

              A separate, small card that asks the stay-token route for the forecast for this house, so a slow weather service
              never delays the page a guest actually opened. Its absence is honest: before it answers, and if it fails, nothing
              is shown — no invented temperature, and never a claim that the pass is clear.
            */}
            <WeatherCard token={token} houseId={houseId} checkIn={data.checkIn} />

            <Card>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs uppercase tracking-widest text-white/45">Check-in</p>
                  <p className="text-lg">{guide.checkInTime}</p>
                  <p className="text-sm text-white/55">{longDate(data.checkIn)}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-widest text-white/45">Checkout</p>
                  <p className="text-lg">{guide.checkOutTime}</p>
                  <p className="text-sm text-white/55">{longDate(data.checkOut)}</p>
                </div>
              </div>
              {phoneStayIcs(data.propertyId, data.checkIn, data.checkOut) && (
                <button
                  type="button"
                  className="mt-4 text-sm text-[#d4b56a] underline"
                  data-bot="stay-phone-calendar"
                  data-prep={phoneStayIcs(data.propertyId, data.checkIn, data.checkOut)?.text.includes('These steps are from the published guide') ? 'yes' : 'no'}
                  data-leave={phoneStayIcs(data.propertyId, data.checkIn, data.checkOut)?.text.includes('Before leaving:') ? 'yes' : 'no'}
                  onClick={() => {
                    const file = phoneStayIcs(data.propertyId, data.checkIn, data.checkOut);
                    if (!file) return;
                    const blob = new Blob([file.text], { type: 'text/calendar' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = file.filename;
                    link.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  Add these dates to a calendar. This file is the stay on this phone. It does not change the reservation.
                </button>
              )}
              <a
                href={mapsLink(guide.address)}
                target="_blank"
                rel="noreferrer"
                className="mt-4 block rounded-2xl bg-[#d4b56a] px-4 py-3 text-center text-sm font-semibold text-black"
              >
                Directions to {guide.address}
              </a>
              {shownArrival && (
                <p className="mt-4 text-sm leading-relaxed text-[#d7cfc3]" data-bot="stay-arrival">
                  {shownArrival}
                </p>
              )}
              {shownParking && (
                <p className="mt-2 text-sm leading-relaxed text-white/60" data-bot="stay-parking">
                  {shownParking}
                </p>
              )}
            </Card>

            <Card>
              <Kicker>Before you leave</Kicker>
              {leaving.length === 0 ? (
                <p className="mt-3 text-sm text-[#d7cfc3]">Checkout notes will show here when the house has them.</p>
              ) : (
                <>
                  <p className="mt-2 text-sm text-white/60">
                    {leavingDone} of {leaving.length}. Checks stay on this phone. They do not change the reservation.
                  </p>
                  <ul className="mt-4 space-y-3" data-bot="stay-checkout">
                    {leaving.map((step, index) => (
                      <li key={`${index}-${step}`}>
                        <label className="flex items-start gap-3 text-sm leading-relaxed text-[#d7cfc3]">
                          <input
                            type="checkbox"
                            className="mt-1"
                            data-bot="stay-checkout-step"
                            checked={checkoutOn[index] === true}
                            onChange={() => {
                              const next = leaving.map((_, item) => (item === index ? checkoutOn[item] !== true : checkoutOn[item] === true));
                              setCheckoutOn(next);
                              saveCheckoutChecks(token, next);
                            }}
                          />
                          {step}
                        </label>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
            {houseId ? (
              <Suspense fallback={null}>
                <DepartureCheckoutAssistant
                  house={houseId}
                  checkOutDate={data.checkOut}
                  guestName={data.guestName}
                />
                <PreArrivalIntakeStudio
                  house={houseId}
                  guestName={data.guestName}
                />
                {moonshot && <PersonalizedWelcomeReel house={houseId} />}
                {moonshot && <StayScrapbookAndDelight
                  token={token}
                  house={houseId}
                  guestName={data.guestName}
                  checkIn={data.checkIn}
                  checkOut={data.checkOut}
                />}
                <ReturningGuestClub
                  house={houseId}
                  guestName={data.guestName}
                  lastCheckIn={data.checkIn}
                  lastCheckOut={data.checkOut}
                />
              </Suspense>
            ) : null}
            <Card>
              <Kicker>Come back direct</Kicker>
              <p className="mt-2 text-sm leading-relaxed text-[#d7cfc3]">
                The next stay can be requested on our site. No platform fee, and a person answers.
              </p>
              <a
                href="/houses/"
                className="mt-3 inline-block rounded-full bg-[#d4b56a] px-4 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-black"
                data-bot="stay-book-again"
              >
                Book again
              </a>
            </Card>
          </>
        )}

        {tab === 'house' && (
          <>
            <Card>
              <Kicker>{house}</Kicker>
              <p className="guest-display mt-2 text-3xl">{guide.headline}</p>
            </Card>
            <Suspense fallback={null}>
              {smartHome}
              {houseId ? <HouseHowToDeck house={houseId} /> : null}
            </Suspense>
            {houseId && partStay.wholeHouse ? (
              <Card>
                <Kicker>Photos &amp; floor tour</Kicker>
                <div className="mt-3">
                  <HouseGallery house={houseId} dense />
                </div>
              </Card>
            ) : null}
            {houseId ? (
              <Card>
                <Kicker>Who sleeps where</Kicker>
                <p className="mt-2 text-sm leading-relaxed text-[#d7cfc3]">
                  Assign bedrooms across your group and copy the plan to your family chat. Notes stay on this phone and
                  do not change the reservation.
                </p>
                {(() => {
                  const assignable = stayAssignableRooms(houseId, data.units);
                  return (
                    <div className="mt-4 space-y-3" data-bot="stay-room-planner">
                      {assignable.map((room) => (
                        <div
                          key={room.name}
                          className="rounded-2xl border border-white/10 bg-white/[0.03] p-3"
                          data-bot="stay-room-card"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="text-sm font-semibold text-[#f6f1e8]">{room.name}</p>
                            <span className="text-[11px] uppercase tracking-wider text-white/50">{room.where}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-white/65">
                            {room.beds}
                            {room.note ? ` · ${room.note}` : ''}
                          </p>
                          <input
                            type="text"
                            aria-label={`Assign ${room.name}`}
                            data-bot="stay-room-input"
                            value={roomPlan[room.name] ?? ''}
                            placeholder="e.g. Grandparents, Mark & Sarah, Kids"
                            onChange={(event) => {
                              const next = { ...roomPlan, [room.name]: event.target.value };
                              setRoomPlan(next);
                              saveRoomAssignments(token, next);
                            }}
                            className="mt-2 w-full rounded-xl border border-white/15 bg-black/25 px-3 py-1.5 text-xs text-[#f6f1e8] placeholder:text-white/35"
                          />
                        </div>
                      ))}
                      <button
                        type="button"
                        data-bot="stay-room-copy"
                        onClick={() => {
                          const text = formatRoomPlanShare({
                            houseName: data.propertyName,
                            checkIn: data.checkIn,
                            checkOut: data.checkOut,
                            rooms: assignable,
                            assignments: roomPlan,
                          });
                          void navigator.clipboard?.writeText(text).then(() => {
                            setCopiedRooms(true);
                            window.setTimeout(() => setCopiedRooms(false), 1800);
                          });
                        }}
                        className="w-full rounded-full border border-[#d4b56a]/60 px-4 py-2 text-xs uppercase tracking-[0.16em] text-[#d4b56a]"
                      >
                        {copiedRooms ? 'Copied bedroom plan' : 'Copy bedroom plan for group chat'}
                      </button>
                    </div>
                  );
                })()}
                {partStay.wholeHouse ? (
                  <div className="mt-4">
                    <HouseFloorLayout house={houseId} />
                  </div>
                ) : null}
              </Card>
            ) : null}
            <StayGuideSearch house={data.propertyId} checkIn={data.checkIn} checkOut={data.checkOut} />
            {guide.videos.length > 0 && (
              <Card>
                <Kicker>How-to videos</Kicker>
                <div className="mt-3 space-y-4">
                  {guide.videos.map((video) =>
                    isDirectVideo(video.url) ? (
                      <div key={video.url}>
                        <p className="mb-2 text-sm">{video.title}</p>
                        <video src={video.url} controls playsInline preload="metadata" className="w-full rounded-2xl" />
                      </div>
                    ) : (
                      <a key={video.url} href={video.url} target="_blank" rel="noreferrer" className="block text-[#d4b56a] underline">
                        {video.title}
                      </a>
                    ),
                  )}
                </div>
              </Card>
            )}
            {partHouseNotes(partStay, stayHouseNotes(data.propertyId, guide.sections)).map((section) => (
              <Card key={section.title}>
                <p className="text-lg" data-bot="stay-house-note">
                  {section.title}
                </p>
                <div className="mt-2 text-sm">
                  <Lines text={section.body} />
                </div>
              </Card>
            ))}
            <Card>
              <Kicker>House rules</Kicker>
              <ul className="mt-2 space-y-2 text-sm leading-relaxed text-[#d7cfc3]" data-bot="stay-house-rules">
                {shownRules.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </Card>
          </>
        )}

        {tab === 'area' && (
          <>
            {houseId ? <CanyonPocketMap house={houseId} /> : null}
            {houseId ? (
              <div className="space-y-3" data-bot="stay-area-concierge">
                  <PlanningMenu title="Explore the area" bot="stay-area-tool"
                    value={areaTool} onSelect={setAreaTool}
                    shortcuts={['logistics', 'itinerary', 'dining', 'safety']}
                    choices={[
                        ['logistics', 'Arrival & Ski'],
                        ['itinerary', 'Day-by-Day Builder'],
                        ['travel', 'SLC vs PVU & AWD'],
                        ['errands', 'Arrival Errands'],
                        ['carpool', 'Carpool & EV'],
                        ['passes', 'Permits & Passes'],
                        ['gear', 'Gear Station'],
                        ['events', 'Utah Events'],
                        ['indoor', 'Indoor Plan B'],
                        ['almanac', 'Canyon History'],
                        ['rooms', 'Bedroom Chart'],
                        ['layout', 'Gathering Zones'],
                        ['traditions', 'Traditions'],
                        ['games', 'Game Night'],
                        ['scavenger', 'Scavenger Bingo'],
                        ['meals', 'Group Meals'],
                        ['grill', 'Grill & Cookout'],
                        ['coffee', 'Coffee & Bakeries'],
                        ['allergy', 'Allergy & Coolers'],
                        ['harvest', 'Markets & Orchards'],
                        ['vendors', 'Celebration Vendors'],
                        ['altitude', 'Altitude & Sleep'],
                        ['mobility', 'Seniors & Strollers'],
                        ['kids', 'Toddlers & Kids'],
                        ['teens', 'Teens & Crew'],
                        ['couples', 'Couples Retreat'],
                        ['paddle', 'Lakes & Paddle'],
                        ['golf', 'Golf & Disc Golf'],
                        ['live_arts', 'Music & Theater'],
                        ['bucket_list', 'Springs & Trains'],
                        ['cycling', 'Cycling & E-Bikes'],
                        ['trail_rides', 'Trail & Sleigh Rides'],
                        ['vertical', 'Ziplines & Climbing'],
                        ['blooms_falls', 'Falls, Blooms & Foliage'],
                        ['angling', 'Provo River Angling'],
                        ['snow_play', 'Tubing & Snow Play'],
                        ['museums_campus', 'Museums & BYU'],
                        ['park_extensions', 'National Parks'],
                        ['running_fitness', 'Running & Fitness'],
                        ['ohv_backcountry', 'OHV & Snowmobile'],
                        ['sweet_treats', 'Bakeries & Sweet Treats'],
                        ['drinks_tasting', 'Sips & DABS Guide'],
                        ['picnic_overlooks', 'Picnics & Overlooks'],
                        ['thermal_springs', 'Hot Springs & Craters'],
                        ['local_shopping', 'Shopping & Galleries'],
                        ['heritage_trains', 'Heber Train & Heritage'],
                        ['geology_caves', 'Caves & Fossils'],
                        ['scenic_lifts', 'Gondolas & Coasters'],
                        ['wildlife_birding', 'Birding & Wildlife'],
                        ['gameday_tournaments', 'BYU Game Day & Youth Tournaments'],
                        ['courts_discgolf', 'Pickleball, Tennis & Disc Golf'],
                        ['boating_marinas', 'Boating & Marinas'],
                        ['film_locations', 'Film Locations & Movie Night'],
                        ['farms_rodeo', 'Family Farms & Rodeos'],
                        ['aerial_flight', 'Paragliding, Balloons & Gliders'],
                        ['maker_studios', 'Artisan Workshops & Maker Studios'],
                        ['pets', 'Dogs & Watershed'],
                        ['workation', 'Remote Work & Clocks'],
                        ['ski', 'Ski Week'],
                        ['river', 'Provo River'],
                        ['trails', 'Trails, Bike & Golf'],
                        ['nature', 'Wildlife & Foliage'],
                        ['drives', 'Scenic Drives'],
                        ['excursions', 'Day Trips & Parks'],
                        ['photos', 'Photo Spots'],
                        ['darksky', 'Dark Sky & Moon'],
                        ['snowday', 'Storm & Indoor'],
                        ['provisions', 'Coffee & Provisions'],
                        ['evenings', 'Evening Hearth'],
                        ['wellness', 'Altitude & Spa Reset'],
                        ['dining', 'Dining'],
                        ['adventures', 'Family Plans'],
                        ['culture', 'Sundance Arts'],
                        ['checklist', 'Group Gear'],
                        ['packing', 'Packing'],
                        ['safety', 'Safety & Medical'],
                    ] as const}
                  />
                  <Suspense fallback={null}>
                    {areaTool === 'logistics' && <CanyonLogisticsDesk house={houseId} checkIn={data.checkIn} />}
                    {areaTool === 'itinerary' && <TripItineraryStudio house={houseId} />}
                    {areaTool === 'travel' && <AirportTransferStudio house={houseId} />}
                    {areaTool === 'errands' && <ArrivalErrandsPlanner house={houseId} />}
                    {areaTool === 'carpool' && <CarpoolCoordinatorStudio house={houseId} />}
                    {areaTool === 'passes' && <UtahPassesGuide house={houseId} />}
                    {areaTool === 'gear' && <GearCareGuideCard house={houseId} />}
                    {areaTool === 'events' && <UtahEventsGuide house={houseId} />}
                    {areaTool === 'coffee' && (
                      <MorningCoffeeGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'allergy' && <KitchenAllergyBoard house={houseId} />}
                    {areaTool === 'altitude' && (
                      <AltitudeComfortGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'scavenger' && <CanyonScavengerStudio house={houseId} />}
                    {areaTool === 'indoor' && (
                      <IndoorOutingsGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'almanac' && <CanyonAlmanacCard house={houseId} />}
                    {areaTool === 'teens' && (
                      <TeenAdventureGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'grill' && <BackyardGrillPlanner house={houseId} />}
                    {areaTool === 'harvest' && (
                      <UtahHarvestGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'couples' && (
                      <CouplesRetreatGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'paddle' && (
                      <UtahLakePaddleGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'golf' && (
                      <UtahGolfGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'live_arts' && (
                      <UtahLiveArtsGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'bucket_list' && (
                      <WasatchBucketListGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'cycling' && (
                      <UtahCyclingGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'trail_rides' && (
                      <UtahTrailRidesGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'vertical' && (
                      <UtahVerticalAdventuresGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'blooms_falls' && (
                      <UtahBloomsFallsGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'angling' && (
                      <ProvoRiverAnglingGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'snow_play' && (
                      <UtahSnowPlayGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'museums_campus' && (
                      <UtahMuseumsCampusGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'park_extensions' && (
                      <UtahParkExtensionsGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'running_fitness' && (
                      <UtahRunningFitnessGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'ohv_backcountry' && (
                      <UtahOhvBackcountryGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'sweet_treats' && (
                      <UtahSweetTreatsGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'drinks_tasting' && (
                      <UtahDrinksTastingGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'picnic_overlooks' && (
                      <UtahPicnicOverlooksGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'thermal_springs' && (
                      <UtahThermalSpringsGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'local_shopping' && (
                      <UtahLocalShoppingGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'heritage_trains' && (
                      <UtahHeritageTrainsGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'geology_caves' && (
                      <UtahGeologyCavesGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'scenic_lifts' && (
                      <UtahScenicLiftsGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'wildlife_birding' && (
                      <UtahWildlifeBirdingGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'gameday_tournaments' && (
                      <UtahGamedayTournamentsGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'courts_discgolf' && (
                      <UtahCourtsDiscgolfGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'boating_marinas' && (
                      <UtahBoatingMarinasGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'film_locations' && (
                      <UtahFilmLocationsGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'farms_rodeo' && (
                      <UtahFarmsRodeoGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'aerial_flight' && (
                      <UtahAerialFlightGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'maker_studios' && (
                      <UtahMakerStudiosGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'rooms' && <RoomAssignmentPlanner house={houseId} />}
                    {areaTool === 'layout' && <GatheringLayoutPlanner house={houseId} />}
                    {areaTool === 'traditions' && <TraditionKeeperStudio house={houseId} />}
                    {areaTool === 'games' && <GameNightDeck house={houseId} />}
                    {areaTool === 'meals' && <CelebrationDiningPlanner house={houseId} />}
                    {areaTool === 'vendors' && <CelebrationVendorsGuide house={houseId} />}
                    {areaTool === 'mobility' && <AccessibilityGuideCard house={houseId} />}
                    {areaTool === 'kids' && <FamilyKidsGuideCard house={houseId} />}
                    {areaTool === 'pets' && <PetStayGuideCard house={houseId} />}
                    {areaTool === 'workation' && <WorkationGuideCard house={houseId} />}
                    {areaTool === 'ski' && <SkiTripConcierge house={houseId} />}
                    {areaTool === 'river' && <ProvoRiverGuideStudio house={houseId} />}
                    {areaTool === 'trails' && <WarmSeasonTrailsGuide house={houseId} />}
                    {areaTool === 'nature' && (
                      <CanyonNatureGuide
                        house={houseId}
                        month={data.checkIn ? Number(data.checkIn.slice(5, 7)) || undefined : undefined}
                      />
                    )}
                    {areaTool === 'drives' && <ScenicDrivesStudio house={houseId} />}
                    {areaTool === 'excursions' && <UtahExcursionsGuide house={houseId} />}
                    {areaTool === 'photos' && <CanyonPhotoSpotsGuide house={houseId} />}
                    {areaTool === 'darksky' && <DarkSkyAlmanacCard house={houseId} dateIso={data.checkIn} />}
                    {areaTool === 'snowday' && <SnowDayCompanionCard house={houseId} />}
                    {areaTool === 'provisions' && <CanyonProvisionsGuide house={houseId} />}
                    {areaTool === 'evenings' && <EveningRitualGuide house={houseId} />}
                    {areaTool === 'wellness' && <WellnessRecoveryGuide house={houseId} />}
                    {areaTool === 'dining' && <CanyonDiningGuide house={houseId} />}
                    {areaTool === 'adventures' && <FamilyAdventureDeck house={houseId} />}
                    {areaTool === 'culture' && <SundanceCultureGuide house={houseId} />}
                    {areaTool === 'checklist' && <GroupChecklistStudio house={houseId} />}
                    {areaTool === 'packing' && <CanyonPackingStudio house={houseId} />}
                  {areaTool === 'safety' && <CanyonSafetyGuide house={houseId} />}
                </Suspense>
              </div>
            ) : null}
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
              {kinds.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setKind(item.id)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${
                    kind === item.id ? 'bg-[#d4b56a] text-black' : 'border border-white/15 text-white/70'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {places.map((place) => (
              <Card key={`${place.kind}-${place.name}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-lg">{place.name}</p>
                    {place.area && <p className="text-xs uppercase tracking-widest text-white/45">{place.area}</p>}
                  </div>
                  <a
                    href={place.url ?? mapsLink(`${place.name} ${place.area ?? ''} Utah`)}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 rounded-full border border-white/15 px-3 py-1.5 text-xs text-white/70"
                  >
                    {place.url ? 'Website' : 'Map'}
                  </a>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#d7cfc3]">{place.note}</p>
              </Card>
            ))}
            <p className="px-1 text-xs text-white/40">Hours change, especially Sundays. Check before you drive.</p>
          </>
        )}

        {tab === 'help' && (
          <>
            {concierge}
            <Suspense fallback={null}>
              {approvals}
            </Suspense>
            <Card>
              <Kicker>Reach us</Kicker>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <a href={`sms:${phone}`} className="rounded-2xl bg-[#d4b56a] px-4 py-3 text-center text-sm font-semibold text-black">
                  Text us
                </a>
                <a href={`tel:${phone}`} className="rounded-2xl border border-white/15 px-4 py-3 text-center text-sm">
                  Call {guide.contactPhone}
                </a>
              </div>
              <a href={`mailto:${guide.contactEmail}`} className="mt-3 block text-center text-sm text-white/60 underline">
                {guide.contactEmail}
              </a>
            </Card>
            <Card>
              <Kicker>Emergency</Kicker>
              <p className="mt-2 text-sm leading-relaxed text-[#d7cfc3]" data-bot="stay-emergency">
                {shownEmergency}
              </p>
            </Card>
            <Card>
              <Kicker>Keep this on your phone</Kicker>
              <p className="mt-2 text-sm leading-relaxed text-white/60">
                iPhone: tap Share, then Add to Home Screen. Android: tap the menu, then Install app. It opens right back to
                your stay.
              </p>
            </Card>
          </>
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 border-t border-white/10 bg-[#07110f]/95 backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {TABS.map((item) => {
            const Icon = item.icon;
            const unread = item.id === 'stay' && hostCount > seenHost;
            return (
              <button
                key={item.id}
                type="button"
                data-bot={`stay-tab-${item.id}`}
                onClick={() => {
                  setTab(item.id);
                  window.scrollTo({ top: 0 });
                }}
                className={`relative flex flex-col items-center gap-1 py-3 text-[10px] uppercase tracking-widest ${tab === item.id ? 'text-[#d4b56a]' : 'text-white/50'}`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
                {unread ? (
                  <span className="absolute right-4 top-2 h-2 w-2 rounded-full bg-[#d4b56a]" data-bot="stay-host-unread" />
                ) : null}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
