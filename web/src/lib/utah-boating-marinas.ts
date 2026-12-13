/**
 * Utah Valley and Wasatch Back pontoon, marina, sailing, and reservoir days.
 *
 * Sleep caps come only from `SLEEPS` and `SLEEPS_TOGETHER`. A paired stay is the
 * River House plus the Ranch House. The Lindon House is never added to that
 * cap. Check-in and checkout are the published `houseStay` clocks. Quiet hours
 * are the published `quietHoursSentence`. HouseId is the same stay id those
 * modules use.
 *
 * Marina links are Google Maps searches. Published copy does not invent a
 * rental rate, a launch fee, a fuel price, a boat capacity, a marina hour, a
 * phone number, a street address, a rating, or a booking pitch. Pure functions
 * never touch the DOM. Plans persist under `uml-utah-boating-marinas-v1:<house>`.
 */

import { quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

export type { HouseId };

export const BOATING_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type BoatingHouseScope = HouseId | 'together';

export const BOATING_WINDOWS = [
  'winter_ice_and_closed_ramps',
  'spring_cold_water_shock_watch',
  'summer_prime_marina_season',
  'autumn_crisp_sunset_cruises',
] as const;
export type BoatingWindow = (typeof BOATING_WINDOWS)[number];

export const BOATING_STYLES = [
  'mountain_reservoir_pontoon',
  'valley_lake_sailing',
  'wake_watersports',
  'family_marina_launch',
] as const;
export type BoatingStyle = (typeof BOATING_STYLES)[number];

export const BOATING_MARINA_IDS = [
  'deer-creek',
  'jordanelle-hailstone',
  'lindon-marina',
  'utah-lake-state-park',
  'american-fork-harbor',
] as const;
export type BoatingMarinaId = (typeof BOATING_MARINA_IDS)[number];

export const BOATING_PACK_IDS = ['jackets', 'tow', 'towels', 'swimwear', 'layers', 'sun', 'mussels', 'forecast'] as const;
export type BoatingPackId = (typeof BOATING_PACK_IDS)[number];
export type BoatingPacks = Record<BoatingPackId, boolean>;

export const BOATING_STORAGE_PREFIX = 'uml-utah-boating-marinas-v1';
export const BOATING_STORAGE_VERSION = 1;
export const BOATING_STORAGE_LIMIT = 20000;
export const BOATING_NOTE_LIMIT = 800;
export const DEFAULT_BOATING_GROUP = 4;

export const BOATING_SHEET_TITLE = 'Boating & Marina Day Sheet';
export const BOATING_GUIDE_KICKER = 'Pontoons, marinas, and sailing';
export const BOATING_GUIDE_HEADING = 'Utah Valley and Wasatch Back pontoon, marina, sailing, and reservoir days';
export const BOATING_GUIDE_DECK =
  'A practical day plan for multi-gen families and reunion groups who want a pontoon cruise, a wake boat, a sail, or a full-service marina launch on Deer Creek, Jordanelle, and Utah Lake.';
export const BOATING_COPY_LABEL = 'Copy Boating & Marina Day Sheet';
export const BOATING_RESET_LABEL = 'Reset this house';
export const BOATING_CALM_LABEL = 'Calm morning, beginner water';

/** Omitted or out-of-range months fall back to prime marina season. */
export const BOATING_WINDOW_FALLBACK: BoatingWindow = 'summer_prime_marina_season';

export const BOATING_SAFETY_TITLE = 'Utah Boating Safety, Weather & Quagga-Mussel Law';
export const BOATING_SAFETY_NOTICE =
  'Utah law requires U.S. Coast Guard-approved life jackets for every passenger aboard (with children required to wear them on deck), a sober designated boat operator (BUI laws strictly enforced), and mandatory rental/boater education checks. Utah Lake and mountain reservoirs build steep wind chop and sudden afternoon lightning quickly, so watch forecasts and head back to the marina early. Trailered watercraft must comply with Utah DWR Clean-Drain-Dry and quagga-mussel decontamination rules, and check Utah DEQ water-quality advisories before swimming.';

export const WINTER_RAMP_NOTICE =
  'Winter ice and closed launch ramps are the honest plan for Deer Creek, Jordanelle, and Utah Lake. Do not treat a frozen or closed ramp as open water. Scenic shoreline walks replace pontoon, wake, and sailing days until launch ramps reopen.';

export const SPRING_COLD_NOTICE =
  'Spring mountain-reservoir water temperatures stay cold enough for cold-water shock even when the canyon air feels mild. Deer Creek and Jordanelle are the cold-water watch in this window. Keep a life jacket on and keep the cruise short.';

export const BOATING_HOUSE_LABEL: Record<BoatingHouseScope, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'River House + Ranch House',
};

export const BOATING_HOUSE_TITLE: Record<BoatingHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Lindon foothills Ranch House',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and Ranch House',
};

export const BOATING_WINDOW_COPY: Record<BoatingWindow, { label: string; detail: string }> = {
  winter_ice_and_closed_ramps: {
    label: 'Winter ice and closed ramps',
    detail: `December through March is the winter ice and closed-ramp window. ${WINTER_RAMP_NOTICE}`,
  },
  spring_cold_water_shock_watch: {
    label: 'Spring cold-water watch',
    detail: `April and May are the spring cold-water shock watch. ${SPRING_COLD_NOTICE} Utah Lake can still build steep wind chop on a mild afternoon.`,
  },
  summer_prime_marina_season: {
    label: 'Summer prime marina season',
    detail:
      'June through August is prime marina season for pontoons, wake boats, and sailing. Afternoon wind chop and lightning still build on Utah Lake and the mountain reservoirs, so head back to the marina early.',
  },
  autumn_crisp_sunset_cruises: {
    label: 'Autumn crisp sunset cruises',
    detail:
      'September through November is the crisp sunset cruise window. Bring layers for the ride back from Utah Lake or Deer Creek. A clear forecast still matters because afternoon wind and lightning do not wait for a calendar.',
  },
};

export const BOATING_STYLE_COPY: Record<BoatingStyle, { label: string; detail: string }> = {
  mountain_reservoir_pontoon: {
    label: 'Mountain reservoir pontoon',
    detail:
      'Alpine reservoir water for a pontoon cruise. Deer Creek and Island Marina are the Wasatch Back pontoon day, minutes up Provo Canyon. Afternoon canyon wind still builds.',
  },
  valley_lake_sailing: {
    label: 'Valley lake sailing',
    detail:
      'Calm-morning and sunset sailing on Utah Lake. Lindon Marina is the close valley launch. The lake still builds steep wind chop later in the day.',
  },
  wake_watersports: {
    label: 'Wake watersports',
    detail:
      'Wide wake zones for a wake boat. Jordanelle at Hailstone is the spacious Wasatch Back reservoir in this guide. It is not the calm-morning beginner list.',
  },
  family_marina_launch: {
    label: 'Family marina launch',
    detail:
      'Launch-ramp days for a family pontoon or a rented boat. Utah Lake State Park in Provo and American Fork Boat Harbor on the north shore are the valley launches in this guide.',
  },
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

const HOUSE_STAGING: Record<BoatingHouseScope, string> = {
  river:
    'Provo Canyon River House. Just minutes up US-189 from Deer Creek Reservoir. Dry tow ropes, life vests, and beach towels in the heated game garage. Warm up after mountain-lake breezes in the hot tub or the barrel sauna within published canyon quiet hours.',
  ranch:
    'Lindon foothills Ranch House. Right near Lindon Marina and Utah Lake State Park, with easy Provo Canyon access to Deer Creek. Rinse lake gear by the fenced yard, then relax around the pergola hot tub, the brick fireplace, the game room with its pool table and arcade, or the detached casita.',
  lindon:
    'Lindon House. Minutes from Lindon Marina and Utah Lake. Pack morning snacks at the kitchen and coffee station, air out towels on the covered porch and in the fenced yard, and unwind inside by the stone fireplace.',
  together:
    'This stay pairs the Provo Canyon River House with the Ranch House. The Lindon House is not part of this stay. At the River House, just minutes up US-189 from Deer Creek Reservoir, dry tow ropes, life vests, and beach towels in the heated game garage, and warm up after mountain-lake breezes in the hot tub or the barrel sauna within published canyon quiet hours. At the Ranch House in the Lindon foothills, right near Lindon Marina and Utah Lake State Park, with easy Provo Canyon access to Deer Creek, rinse lake gear by the fenced yard, then relax around the pergola hot tub, the brick fireplace, the game room with its pool table and arcade, or the detached casita.',
};

const PACK_LABEL: Record<BoatingHouseScope, Record<BoatingPackId, string>> = {
  river: {
    jackets: 'U.S. Coast Guard-approved life jackets for every passenger, dried in the heated game garage',
    tow: 'Tow ropes dried in the heated game garage',
    towels: 'Beach towels dried in the heated game garage',
    swimwear: 'Swimwear for the hot tub, the barrel sauna, and the marina day',
    layers: 'Layers for mountain-lake breezes before the hot tub or the barrel sauna',
    sun: 'Sun protection for a mountain-reservoir day',
    mussels: 'Clean-Drain-Dry supplies for trailered watercraft before the next reservoir',
    forecast: 'A forecast check for wind chop and afternoon lightning',
  },
  ranch: {
    jackets: 'U.S. Coast Guard-approved life jackets rinsed by the fenced yard',
    tow: 'Tow ropes rinsed by the fenced yard',
    towels: 'Beach towels for the pergola hot tub after the marina',
    swimwear: 'Swimwear for the pergola hot tub and the marina day',
    layers: 'Layers for the brick fireplace and the game room after the lake',
    sun: 'Sun protection for Utah Lake and Deer Creek',
    mussels: 'Clean-Drain-Dry supplies before a boat moves between Utah Lake and a mountain reservoir',
    forecast: 'A forecast check before a Provo Canyon run to Deer Creek',
  },
  lindon: {
    jackets: 'Life jackets and life vests for the off-site lake and marina day only',
    tow: 'Tow ropes for the off-site lake and marina day only',
    towels: 'Towels aired on the covered porch after the off-site marina day',
    swimwear: 'Swimwear for the off-site lake and marina day only',
    layers: 'Layers for the stone fireplace after the marina',
    sun: 'Sun protection for the off-site marina day',
    mussels: 'Clean-Drain-Dry supplies before a boat leaves Utah Lake',
    forecast: 'A forecast check before the off-site marina day',
  },
  together: {
    jackets: 'Life jackets for the River House heated game garage and the Ranch House fenced yard',
    tow: 'Tow ropes dried in the River House heated game garage or rinsed by the Ranch House fenced yard',
    towels: 'Beach towels for the River House heated game garage and the Ranch House pergola hot tub',
    swimwear: 'Swimwear for the River House hot tub and barrel sauna and the Ranch House pergola hot tub',
    layers: 'Layers for the River House barrel sauna and the Ranch House brick fireplace and game room',
    sun: 'Sun protection for Deer Creek and Utah Lake',
    mussels: 'Clean-Drain-Dry supplies before a boat moves between Deer Creek and Utah Lake',
    forecast: 'A forecast check for canyon wind and valley lightning',
  },
};

const WRONG_AMENITY: Record<BoatingHouseScope, readonly string[]> = {
  river: [
    'fenced lawn',
    'fenced yard',
    'pool table',
    'arcade cabinet',
    'arcade',
    'detached casita',
    'casita',
    'timber pergola',
    'pergola',
    'covered front porch',
    'covered porch',
    'stone fireplace',
    'brick fireplace',
    'coffee station',
    'game room',
    'lindon house',
    'ranch house',
  ],
  ranch: [
    'barrel sauna',
    'sauna',
    'riverbank',
    'river frontage',
    'riverfront',
    'river front',
    'river bank',
    'heated game garage',
    'game garage',
    'covered front porch',
    'covered porch',
    'stone fireplace',
    'coffee station',
    'lindon house',
  ],
  lindon: [
    'hot tub',
    'barrel sauna',
    'sauna',
    'game room',
    'heated game garage',
    'game garage',
    'timber pergola',
    'pergola',
    'detached casita',
    'casita',
    'pool table',
    'arcade cabinet',
    'arcade',
    'brick fireplace',
    'riverbank',
    'river frontage',
    'riverfront',
    'river front',
    'river bank',
  ],
  together: ['lindon house', 'covered front porch', 'covered porch', 'stone fireplace', 'coffee station'],
};

export type BoatingMarina = {
  id: BoatingMarinaId;
  name: string;
  area: string;
  style: BoatingStyle;
  calmMorning: boolean;
  summary: string;
  mapsQuery: string;
  mapsUrl: string;
};

type MarinaSeed = Omit<BoatingMarina, 'mapsUrl'>;

const MARINA_SEEDS: readonly MarinaSeed[] = [
  {
    id: 'deer-creek',
    name: 'Deer Creek Reservoir and Island Marina',
    area: 'Wasatch Back, Provo Canyon',
    style: 'mountain_reservoir_pontoon',
    calmMorning: false,
    summary:
      'Mountain-ringed alpine reservoir on the Wasatch Back, minutes up Provo Canyon from the River House. Island Marina is the launch for pontoons, wake boats, and sailing. Afternoon canyon wind still builds on this water.',
    mapsQuery: 'Deer Creek Reservoir Island Marina Utah',
  },
  {
    id: 'jordanelle-hailstone',
    name: 'Jordanelle State Park Hailstone Marina',
    area: 'Heber Valley, Park City corridor',
    style: 'wake_watersports',
    calmMorning: false,
    summary:
      'Spacious modern Wasatch Back reservoir in the Heber Valley and the Park City corridor. Hailstone Marina is the full-service slip marina, with wide open wake zones. This is not calm-morning beginner water.',
    mapsQuery: 'Jordanelle State Park Hailstone Marina Utah',
  },
  {
    id: 'lindon-marina',
    name: 'Lindon Marina',
    area: 'Utah Lake, Lindon',
    style: 'valley_lake_sailing',
    calmMorning: true,
    summary:
      'Closest valley launch and calm sunset sailing access on Utah Lake in Lindon, minutes from the Ranch House and the Lindon House. Afternoon wind chop still builds, so a calm morning is the kinder start.',
    mapsQuery: 'Lindon Marina Utah Lake',
  },
  {
    id: 'utah-lake-state-park',
    name: 'Utah Lake State Park Marina',
    area: 'Utah Lake, Provo',
    style: 'family_marina_launch',
    calmMorning: true,
    summary:
      'Central Utah Valley marina in Provo, with launch ramps and a wide freshwater horizon on Utah Lake. A family launch day still needs a forecast check before the afternoon wind arrives.',
    mapsQuery: 'Utah Lake State Park Marina Provo',
  },
  {
    id: 'american-fork-harbor',
    name: 'American Fork Boat Harbor',
    area: 'Utah Lake north shore',
    style: 'family_marina_launch',
    calmMorning: true,
    summary:
      'Northern valley launch on the Utah Lake north shore near Lindon and Lehi. A beginner harbor day still follows the same life-jacket, wind, and Clean-Drain-Dry rules as the other marinas.',
    mapsQuery: 'American Fork Boat Harbor Utah Lake',
  },
];

export function boatingMapsSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim())}`;
}

export const BOATING_MARINAS: readonly BoatingMarina[] = MARINA_SEEDS.map((seed) => ({
  ...seed,
  mapsUrl: boatingMapsSearchUrl(seed.mapsQuery),
}));

const MARINA_IDS = new Set<string>(BOATING_MARINAS.map((marina) => marina.id));

const MARINA_ORDER: Record<BoatingHouseScope, readonly BoatingMarinaId[]> = {
  river: ['deer-creek', 'jordanelle-hailstone', 'lindon-marina', 'utah-lake-state-park', 'american-fork-harbor'],
  ranch: ['lindon-marina', 'utah-lake-state-park', 'american-fork-harbor', 'deer-creek', 'jordanelle-hailstone'],
  lindon: ['lindon-marina', 'utah-lake-state-park', 'american-fork-harbor', 'deer-creek', 'jordanelle-hailstone'],
  together: ['deer-creek', 'lindon-marina', 'jordanelle-hailstone', 'utah-lake-state-park', 'american-fork-harbor'],
};

const CLOSE_MARINAS: Record<BoatingHouseScope, readonly BoatingMarinaId[]> = {
  river: ['deer-creek'],
  ranch: ['lindon-marina', 'deer-creek'],
  lindon: ['lindon-marina'],
  together: ['deer-creek', 'lindon-marina'],
};

export type BoatingState = {
  v: number;
  house: BoatingHouseScope;
  marinaIds: string[];
  group: number;
  style: BoatingStyle;
  window: BoatingWindow;
  calmMorning: boolean;
  packs: BoatingPacks;
  note: string;
};

export type BoatingGearLine = {
  id: BoatingPackId;
  label: string;
  count: number;
};

export type BoatingStayFact = {
  house: HouseId;
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type BoatingPlan = {
  house: BoatingHouseScope;
  window: BoatingWindow;
  style: BoatingStyle;
  calmMorning: boolean;
  group: number;
  maxGroup: number;
  gear: readonly BoatingGearLine[];
  staging: string;
  rhythm: string;
  rules: string;
  windowDetail: string;
  styleDetail: string;
  rampNote: string;
  coldNote: string;
};

export type BoatingStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export type LoadedBoatingPlan = {
  saved: boolean;
  state: BoatingState;
};

export function resolveBoatingHouse(value: unknown): BoatingHouseScope {
  if (typeof value === 'string' && (BOATING_HOUSES as readonly string[]).includes(value)) return value as BoatingHouseScope;
  return 'together';
}

export function boatingHouses(house: unknown): readonly HouseId[] {
  const scope = resolveBoatingHouse(house);
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

function classifyMonth(month: unknown): BoatingWindow | null {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return null;
  if (month === 12 || month <= 3) return 'winter_ice_and_closed_ramps';
  if (month <= 5) return 'spring_cold_water_shock_watch';
  if (month <= 8) return 'summer_prime_marina_season';
  return 'autumn_crisp_sunset_cruises';
}

export function monthToBoatingWindow(month?: number): BoatingWindow {
  return classifyMonth(month) ?? BOATING_WINDOW_FALLBACK;
}

export function resolveBoatingWindow(value: unknown, month?: number): BoatingWindow {
  if (typeof value === 'string' && (BOATING_WINDOWS as readonly string[]).includes(value)) return value as BoatingWindow;
  return monthToBoatingWindow(month);
}

export function defaultBoatingStyle(month?: number): BoatingStyle {
  if (monthToBoatingWindow(month) === 'autumn_crisp_sunset_cruises') return 'valley_lake_sailing';
  return 'mountain_reservoir_pontoon';
}

export function resolveBoatingStyle(value: unknown, month?: number): BoatingStyle {
  if (typeof value === 'string' && (BOATING_STYLES as readonly string[]).includes(value)) return value as BoatingStyle;
  return defaultBoatingStyle(month);
}

export function maxBoatingGroup(house: unknown): number {
  const scope = resolveBoatingHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampBoatingGroup(house: unknown, group: unknown): number {
  const cap = maxBoatingGroup(house);
  const count = asCount(group);
  if (count === null) return 1;
  const whole = Math.trunc(count);
  if (whole < 1) return 1;
  if (whole > cap) return cap;
  return whole;
}

export function boatingStayFacts(house: unknown): readonly BoatingStayFact[] {
  return boatingHouses(house).map((id) => {
    const stay = houseStay(id);
    return {
      house: id,
      checkIn: stay.checkIn,
      checkOut: stay.checkOut,
      quietHours: quietHoursSentence(id),
    };
  });
}

export function publishedBoatingRhythm(house: unknown): string {
  const facts = boatingStayFacts(house);
  const clocks = facts.map((fact) => `${HOUSE_NAME[fact.house]} check-in ${fact.checkIn}. Checkout ${fact.checkOut}.`);
  const quiet = facts
    .map((fact) => fact.quietHours)
    .filter((line, index, all) => line.length > 0 && all.indexOf(line) === index);
  return [...clocks, ...quiet].join(' ');
}

export function houseBoatingStaging(house: unknown): string {
  return HOUSE_STAGING[resolveBoatingHouse(house)];
}

export function houseBoatingRules(house: unknown): string {
  const scope = resolveBoatingHouse(house);
  return `${houseBoatingStaging(scope)} ${publishedBoatingRhythm(scope)}`;
}

/**
 * Winter ramp honesty follows the calendar when the month is a closed-ramp
 * month, and it also follows a winter window the guest picked in another
 * month. Spring cold-water honesty works the same way for April and May.
 */
export function boatingRampNote(window: unknown, month?: number): string {
  const picked = resolveBoatingWindow(window, month);
  const bucket = classifyMonth(month);
  const effective = bucket === 'winter_ice_and_closed_ramps' ? bucket : picked;
  if (effective === 'winter_ice_and_closed_ramps') return WINTER_RAMP_NOTICE;
  return '';
}

export function boatingColdNote(window: unknown, month?: number): string {
  const picked = resolveBoatingWindow(window, month);
  const bucket = classifyMonth(month);
  const effective = bucket === 'spring_cold_water_shock_watch' ? bucket : picked;
  if (effective === 'spring_cold_water_shock_watch') return SPRING_COLD_NOTICE;
  return '';
}

export function boatingEmptyMarinaNote(style: unknown, calmMorning: unknown): string {
  const picked = resolveBoatingStyle(style);
  if (calmMorning === true && (picked === 'mountain_reservoir_pontoon' || picked === 'wake_watersports')) {
    return 'Calm-morning beginner water hides alpine wind and open wake zones. Deer Creek and Jordanelle stay off this list until the toggle is off. Valley lake sailing and family launch ramps stay available on their own filters.';
  }
  if (calmMorning === true) {
    return 'No calm-morning beginner marina in this guide matches that water style. Turn the toggle off, or choose valley lake sailing or a family marina launch.';
  }
  return 'No marina in this guide matches that water style.';
}

export function boatingPackLabel(house: unknown, id: BoatingPackId): string {
  return PACK_LABEL[resolveBoatingHouse(house)][id];
}

/** Packing labels stay factual for the house. Counts follow the clamped group. */
export function boatingGearLines(house: unknown, group: unknown): BoatingGearLine[] {
  const scope = resolveBoatingHouse(house);
  const count = clampBoatingGroup(scope, group);
  return BOATING_PACK_IDS.map((id) => ({ id, label: boatingPackLabel(scope, id), count }));
}

export function buildBoatingPlan(
  house: unknown,
  group: unknown,
  window: unknown,
  style: unknown,
  calmMorning: unknown,
  month?: number,
): BoatingPlan {
  const scope = resolveBoatingHouse(house);
  const pickedWindow = resolveBoatingWindow(window, month);
  const pickedStyle = resolveBoatingStyle(style, month);
  const calm = calmMorning === true;
  const count = clampBoatingGroup(scope, group);
  const staging = houseBoatingStaging(scope);
  const rhythm = publishedBoatingRhythm(scope);
  return {
    house: scope,
    window: pickedWindow,
    style: pickedStyle,
    calmMorning: calm,
    group: count,
    maxGroup: maxBoatingGroup(scope),
    gear: boatingGearLines(scope, count),
    staging,
    rhythm,
    rules: `${staging} ${rhythm}`,
    windowDetail: BOATING_WINDOW_COPY[pickedWindow].detail,
    styleDetail: BOATING_STYLE_COPY[pickedStyle].detail,
    rampNote: boatingRampNote(pickedWindow, month),
    coldNote: boatingColdNote(pickedWindow, month),
  };
}

export function boatingMarina(id: string): BoatingMarina | undefined {
  return BOATING_MARINAS.find((marina) => marina.id === id);
}

export function isNearBoatingMarina(house: unknown, id: string): boolean {
  return (CLOSE_MARINAS[resolveBoatingHouse(house)] as readonly string[]).includes(id);
}

export function orderedBoatingMarinas(house: unknown, style: unknown, calmMorning: unknown): BoatingMarina[] {
  const scope = resolveBoatingHouse(house);
  const picked = resolveBoatingStyle(style);
  const calm = calmMorning === true;
  const order = MARINA_ORDER[scope];
  return BOATING_MARINAS.filter((marina) => marina.style === picked && (!calm || marina.calmMorning)).sort(
    (left, right) => orderRank(order, left.id) - orderRank(order, right.id),
  );
}

export function boatingStorageKey(house: unknown): string {
  return `${BOATING_STORAGE_PREFIX}:${resolveBoatingHouse(house)}`;
}

export function defaultBoatingPacks(): BoatingPacks {
  return {
    jackets: false,
    tow: false,
    towels: false,
    swimwear: false,
    layers: false,
    sun: false,
    mussels: false,
    forecast: false,
  };
}

export function defaultBoatingState(house: unknown, month?: number): BoatingState {
  const scope = resolveBoatingHouse(house);
  return {
    v: BOATING_STORAGE_VERSION,
    house: scope,
    marinaIds: [],
    group: clampBoatingGroup(scope, DEFAULT_BOATING_GROUP),
    style: defaultBoatingStyle(month),
    window: monthToBoatingWindow(month),
    calmMorning: false,
    packs: defaultBoatingPacks(),
    note: '',
  };
}

/** Drop any sentence that carries a secret, a phone, a price, a rating, a booking pitch, or the wrong house. */
export function scrubBoatingNote(house: unknown, value: unknown, max = BOATING_NOTE_LIMIT): string {
  const scope = resolveBoatingHouse(house);
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max >= 0 ? max : BOATING_NOTE_LIMIT;
  if (limit === 0) return '';
  const source = value.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ');
  const kept = splitSentences(source).filter((sentence) => !sentenceBlocked(sentence, scope));
  const cleaned = tidy(kept.join(' '));
  if (!/[A-Za-z0-9]/.test(cleaned)) return '';
  return cleaned.slice(0, limit).trim();
}

export function prepareBoatingState(input: unknown, month?: number): BoatingState {
  const scope = resolveBoatingHouse(readField(input, 'house'));
  const base = defaultBoatingState(scope, month);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return base;
  const groupField = readField(input, 'group');
  return {
    v: BOATING_STORAGE_VERSION,
    house: scope,
    marinaIds: normalizeMarinaIds(readField(input, 'marinaIds')),
    group: clampBoatingGroup(scope, groupField === undefined ? base.group : groupField),
    style: resolveBoatingStyle(readField(input, 'style'), month),
    window: resolveBoatingWindow(readField(input, 'window'), month),
    calmMorning: readField(input, 'calmMorning') === true,
    packs: normalizePacks(readField(input, 'packs')),
    note: scrubBoatingNote(scope, readField(input, 'note')),
  };
}

export function toggleBoatingMarina(state: BoatingState, id: string): BoatingState {
  if (!MARINA_IDS.has(id)) return state;
  const marinaIds = state.marinaIds.includes(id) ? state.marinaIds.filter((item) => item !== id) : [...state.marinaIds, id];
  return { ...state, marinaIds };
}

export function toggleBoatingPack(state: BoatingState, id: string): BoatingState {
  if (!isPackId(id)) return state;
  return { ...state, packs: { ...state.packs, [id]: !state.packs[id] } };
}

export function formatBoatingSheet(input?: unknown, month?: number): string {
  const state = prepareBoatingState(input, month);
  const plan = buildBoatingPlan(state.house, state.group, state.window, state.style, state.calmMorning, month);
  const saved = state.marinaIds.flatMap((id) => {
    const marina = boatingMarina(id);
    return marina ? [marina] : [];
  });
  const lines = [
    BOATING_SHEET_TITLE,
    `House: ${BOATING_HOUSE_TITLE[state.house]}`,
    `Stay: ${plan.rhythm}`,
    '',
    'House staging',
    plan.staging,
    '',
    `Window: ${BOATING_WINDOW_COPY[state.window].label}`,
    plan.windowDetail,
  ];
  if (plan.rampNote) lines.push(plan.rampNote);
  if (plan.coldNote) lines.push(plan.coldNote);
  lines.push(
    '',
    `Water style: ${BOATING_STYLE_COPY[state.style].label}`,
    plan.styleDetail,
    '',
    `Calm morning, beginner water: ${plan.calmMorning ? 'yes' : 'no'}`,
    '',
    `Group: ${plan.group}`,
    `Overnight cap: ${plan.maxGroup}`,
    '',
    'Packing counts',
  );
  for (const line of plan.gear) lines.push(`${line.label}: ${line.count}`);
  lines.push('', 'Packing checklist');
  for (const id of BOATING_PACK_IDS) {
    lines.push(`${boatingPackLabel(state.house, id)}: ${state.packs[id] ? 'packed' : 'not yet'}`);
  }
  lines.push('', 'Saved marinas');
  if (saved.length === 0) lines.push('None saved yet.');
  else {
    for (const marina of saved) {
      lines.push(`- ${marina.name}`, `  ${marina.area}`, `  ${marina.summary}`, `  Map: ${marina.mapsUrl}`);
    }
  }
  lines.push('', BOATING_SAFETY_TITLE, BOATING_SAFETY_NOTICE, '', 'Group note', state.note || 'None yet.');
  return lines.join('\n');
}

export function loadBoatingPlan(
  storage: BoatingStorage | null | undefined,
  house: unknown,
  month?: number,
): LoadedBoatingPlan {
  const scope = resolveBoatingHouse(house);
  const fallback = defaultBoatingState(scope, month);
  if (!storage) return { saved: false, state: fallback };
  let raw: string | null;
  try {
    raw = storage.getItem(boatingStorageKey(scope));
  } catch {
    return { saved: false, state: fallback };
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > BOATING_STORAGE_LIMIT) {
    return { saved: false, state: fallback };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { saved: false, state: fallback };
    const record = parsed as Record<string, unknown>;
    if (record.v !== BOATING_STORAGE_VERSION || record.house !== scope) return { saved: false, state: fallback };
    return { saved: true, state: prepareBoatingState(record, month) };
  } catch {
    return { saved: false, state: fallback };
  }
}

export function saveBoatingPlan(
  storage: BoatingStorage | null | undefined,
  input: unknown,
  month?: number,
): BoatingState {
  const state = prepareBoatingState(input, month);
  if (!storage) return state;
  const payload = JSON.stringify(state);
  if (payload.length > BOATING_STORAGE_LIMIT) return state;
  try {
    storage.setItem(boatingStorageKey(state.house), payload);
  } catch {
    // The planner still works on screen when storage is blocked.
  }
  return state;
}

export function resetBoatingPlan(
  storage: BoatingStorage | null | undefined,
  house: unknown,
  month?: number,
): BoatingState {
  const scope = resolveBoatingHouse(house);
  const next = defaultBoatingState(scope, month);
  if (!storage) return next;
  try {
    storage.removeItem(boatingStorageKey(scope));
  } catch {
    // The screen still returns to a clean plan for this house.
  }
  return next;
}

function orderRank(order: readonly string[], id: string): number {
  const found = order.indexOf(id);
  return found === -1 ? order.length : found;
}

function readField(input: unknown, key: string): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  return (input as Record<string, unknown>)[key];
}

function normalizeMarinaIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !MARINA_IDS.has(item) || ids.includes(item)) continue;
    ids.push(item);
  }
  return ids;
}

function normalizePacks(value: unknown): BoatingPacks {
  const packs = defaultBoatingPacks();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return packs;
  const record = value as Record<string, unknown>;
  for (const id of BOATING_PACK_IDS) packs[id] = record[id] === true;
  return packs;
}

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

function isPackId(value: string): value is BoatingPackId {
  return (BOATING_PACK_IDS as readonly string[]).includes(value);
}

function escapeRegExp(phrase: string): string {
  return phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function amenityPattern(house: BoatingHouseScope): RegExp {
  const phrases = [...WRONG_AMENITY[house]].sort((left, right) => right.length - left.length).map(escapeRegExp);
  return new RegExp(`\\b(?:${phrases.join('|')})\\b`, 'i');
}

function phonePattern(): RegExp {
  return /(?:\+?1[-.\s]+)?(?:\(\d{3}\)|\b\d{3}\b)[-.\s]+\d{3}[-.\s]+\d{4}\b|\b801[-.\s]/;
}

function pricePattern(): RegExp {
  const dollar = `\\${String.fromCharCode(36)}`;
  return new RegExp(
    `(?:${dollar}\\s*\\d[\\d,]*(?:\\.\\d+)?|\\b\\d[\\d,]*(?:\\.\\d{2})?\\s*(?:dollars|usd)\\b|${dollar})`,
    'i',
  );
}

function bookingPattern(): RegExp {
  const parts = [
    ['book', 'now'],
    ['instantly', 'book'],
    ['instant', 'book'],
    ['pay', 'now'],
    ['we', 'will', 'charge'],
  ].map((words) => words.join('\\s+'));
  parts.push("we['’]\\s*ll\\s+charge");
  return new RegExp(`\\b(?:${parts.join('|')})\\b`, 'i');
}

function secretPattern(): RegExp {
  return /\b(?:door|entry|gate|access|lockbox|lock)\s*codes?\b(?:\s*(?:is|was|:|#)?\s*[A-Za-z0-9-]{2,})?|\b(?:wi-?fi|wifi)\b(?:\s*(?:password|passcode|network|code))?(?:\s*(?:is|was|:|#)?\s*\S+)?|\b(?:passwords?|passcodes?|secrets?)\b(?:\s*(?:is|was|:|#)?\s*\S+)?|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
}

function clockPattern(): RegExp {
  return /\b\d{1,2}:\d{2}\s*(?:a\.m\.|p\.m\.|am|pm)?\b|\b\d{1,2}\s*(?:a\.m\.|p\.m\.|am|pm)\b/i;
}

function datePattern(): RegExp {
  return /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i;
}

function ratingPattern(): RegExp {
  return /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b|\bstar\s+ratings?\b|\brated\s+\d/i;
}

function sentenceBlocked(sentence: string, house: BoatingHouseScope): boolean {
  return (
    amenityPattern(house).test(sentence) ||
    phonePattern().test(sentence) ||
    pricePattern().test(sentence) ||
    bookingPattern().test(sentence) ||
    secretPattern().test(sentence) ||
    clockPattern().test(sentence) ||
    datePattern().test(sentence) ||
    ratingPattern().test(sentence)
  );
}

function splitSentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function tidy(text: string): string {
  return text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.!?])/g, (_space, mark: string) => mark)
    .trim();
}
