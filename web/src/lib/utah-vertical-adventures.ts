/**
 * Utah mountain ziplines, rock, high ropes, and vertical-day planner.
 *
 * Sleep caps come only from `SLEEPS` and `SLEEPS_TOGETHER`. A canyon-pair stay
 * is the River House plus Utah Mountain Ranch. The Lindon House is never added
 * to that cap. Sundance and Deer Creek leave from the River House. American
 * Fork Canyon and the valley gyms leave from the Ranch and the Lindon House.
 *
 * Copy stays on map search links. It does not quote a fee, a clock time, a
 * calendar date, a rating, or a booking pitch, and it does not carry a phone
 * number, a street address, a door code, or a Wi-Fi password. Pure functions
 * never touch the DOM. Plans persist under `uml-utah-vertical-v1:<house>`.
 */

import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';

export const VERTICAL_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type VerticalHouseScope = (typeof VERTICAL_HOUSES)[number];

export const VERTICAL_SEASONS = ['summer', 'shoulder', 'winter'] as const;
export type VerticalSeason = (typeof VERTICAL_SEASONS)[number];

export const VERTICAL_DISCIPLINE_MODES = ['zipline_ropes', 'outdoor_crag', 'indoor_gym'] as const;
export type VerticalDisciplineMode = (typeof VERTICAL_DISCIPLINE_MODES)[number];

export const VERTICAL_DISCIPLINES = ['all', ...VERTICAL_DISCIPLINE_MODES] as const;
export type VerticalDiscipline = (typeof VERTICAL_DISCIPLINES)[number];

export const VERTICAL_STORAGE_PREFIX = 'uml-utah-vertical-v1';
export const VERTICAL_STORAGE_VERSION = 1;
export const VERTICAL_STORAGE_LIMIT = 20000;
export const VERTICAL_NOTE_LIMIT = 800;
export const DEFAULT_PARTICIPANTS = 4;
const SEATS_PER_VEHICLE = 4;
const BOTTLES_PER_PERSON = 2;

export const VERTICAL_SHEET_TITLE = 'Utah Mountain Vertical Adventures';
export const VERTICAL_GUIDE_KICKER = 'Vertical adventures';
export const VERTICAL_GUIDE_HEADING = 'Ziplines, high ropes, and canyon rock';
export const VERTICAL_DECK =
  'Minutes from the houses: a mountain-ridge zipline, lines over Deer Creek, limestone and quartzite, and indoor walls for a wet or icy day.';
export const VERTICAL_COPY_LABEL = 'Copy Adventure Sheet';
export const VERTICAL_RESET_LABEL = 'Reset';

/** Omitted or out-of-range months fall back to summer, the peak line season. */
export const VERTICAL_SEASON_FALLBACK: VerticalSeason = 'summer';

export const VERTICAL_SAFETY_NOTICE =
  'Ziplines and aerial parks enforce strict height, weight, age, and closed-toe shoe rules, and they clear the line for lightning. Outdoor rock and ice climbing require certified gear, helmets, and trained belayers or professional local guides. Verify current requirements and Sunday hours via the map link before departing.';

export const VERTICAL_PACK_NOTE =
  'Two bottles per person in dry mountain air. One closed-toe pair and one sun and wind layer per person. Plan about one vehicle for every four people, and at least one vehicle, so helmets and packs ride inside.';

export const CHALK_BELAY_NOTE =
  'Chalk bags stay with trained belayers. Outdoor rock needs certified gear, helmets, and a real belay check.';

export const BEGINNER_GUIDANCE =
  'Beginners stay with guided ziplines, indoor auto-belay, or certified local guides. Leave unguided canyon crags off this plan.';

export const BEGINNER_TOGGLE_HINT =
  'Turn this on when beginners are in the group. Guided ziplines, indoor auto-belay, and certified local guides then come ahead of unguided canyon crags.';

export const VERTICAL_HOUSE_LABEL: Record<VerticalHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River + Ranch Together',
};

export const VERTICAL_HOUSE_TITLE: Record<VerticalHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'Provo Canyon River House and Utah Mountain Ranch',
};

export const SEASON_COPY: Record<VerticalSeason, { label: string; detail: string }> = {
  summer: {
    label: 'Summer',
    detail:
      'June through August is the peak for ziplines, aerial parks, and early-morning shaded canyon crags. Afternoon thunder and lightning clear high lines fast.',
  },
  shoulder: {
    label: 'Shoulder',
    detail:
      'April, May, September, and October bring crisp friction on Rock Canyon and American Fork Canyon rock, with dry sunny zipline weekends.',
  },
  winter: {
    label: 'Winter',
    detail:
      'November through March favors indoor climbing and bouldering gyms, plus safe paved viewing of frozen canyon falls. Summer aerial courses are often closed for the season. Confirm on the map link before you leave.',
  },
};

export const DISCIPLINE_LABEL: Record<VerticalDiscipline, string> = {
  all: 'All vertical',
  zipline_ropes: 'Ziplines and ropes',
  outdoor_crag: 'Outdoor crags',
  indoor_gym: 'Indoor gyms',
};

export const DISCIPLINE_DETAIL: Record<VerticalDiscipline, string> = {
  all: 'Ziplines, aerial parks, canyon crags, indoor gyms, and the winter falls viewpoint.',
  zipline_ropes: 'Guided scenic ziplines and high-ropes courses. Height, weight, closed-toe shoes, and lightning rules apply.',
  outdoor_crag: 'Outdoor rock and the paved ice-viewing stop. Rock and ice need trained belayers or professional local guides.',
  indoor_gym: 'Year-round bouldering and auto-belay for rainy, icy, or winter days.',
};

const HOUSE_INTRO: Record<VerticalHouseScope, string> = {
  river: 'Sundance ZipTour and the Deer Creek ziplines are minutes up Provo Canyon from this house.',
  ranch: 'American Fork Canyon climbing and the Provo and Orem indoor gyms are the close jumps from these foothills.',
  lindon: 'American Fork Canyon, Rock Canyon, and the valley climbing gyms are a short foothill hop from this house.',
  together:
    'Sundance and Deer Creek ziplines leave from the River House. American Fork Canyon and valley gym runs leave from the Ranch.',
};

const HOUSE_STAGING: Record<VerticalHouseScope, string> = {
  river:
    'Provo Canyon River House is the fastest launch to the Sundance ZipTour and the Deer Creek ziplines. Lay ropes, chalk bags, helmets, and packs cleanly inside the heated game garage. Keep chalk dust out of the Main Lodge and the Rec Wing. Soothe forearms and legs in the hot tub or the barrel sauna afterward.',
  ranch:
    'Utah Mountain Ranch on the Lindon foothills is the closest jump to American Fork Canyon climbing and the Orem and Provo indoor gyms. Brush chalk and canyon dust off packs outdoors by the fenced yard. Store gear by the garage and the casita. Relax in the pergola hot tub or the game room, with the pool table and the arcade.',
  lindon:
    'Lindon House is a quick foothill hop to American Fork Canyon, Rock Canyon, and the valley climbing gyms. Shake chalk bags and dry approach shoes in the fenced yard and on the covered porch. Recover by the stone fireplace, and grill dinner on the barbecue grill.',
  together:
    'This stay is the Provo Canyon River House and Utah Mountain Ranch together. The Lindon House is not part of this stay. Launch Sundance and Deer Creek ziplines from the River House. Launch American Fork Canyon and valley gym runs from the Ranch. At the River House, lay ropes, chalk bags, helmets, and packs in the heated game garage, keep chalk dust out of the Main Lodge and the Rec Wing, and recover in the hot tub or the barrel sauna. At the Ranch, brush chalk and canyon dust off packs by the fenced yard, store gear by the garage and the casita, and relax in the pergola hot tub or the game room with the pool table and the arcade.',
};

const WRONG_AMENITY: Record<VerticalHouseScope, readonly string[]> = {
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
    'barbecue grill',
    'barbecue',
    'stone fireplace',
    'brick fireplace',
    'game room',
    'lindon house',
  ],
  ranch: [
    'barrel sauna',
    'sauna',
    'river frontage',
    'riverfront',
    'electric vehicle charger',
    'ev chargers',
    'ev charger',
    'septic',
    'heated game garage',
    'game garage',
    'main lodge',
    'recreation wing',
    'rec wing',
    'covered front porch',
    'covered porch',
    'barbecue grill',
    'barbecue',
    'stone fireplace',
    'brick fireplace',
    'lindon house',
  ],
  lindon: [
    'hot tub',
    'barrel sauna',
    'sauna',
    'septic',
    'electric vehicle charger',
    'ev chargers',
    'ev charger',
    'game room',
    'heated game garage',
    'game garage',
    'timber pergola',
    'pergola',
    'detached casita',
    'casita',
    'main lodge',
    'recreation wing',
    'rec wing',
    'river frontage',
    'riverfront',
    'pool table',
    'arcade cabinet',
    'arcade',
  ],
  together: [
    'lindon house',
    'covered front porch',
    'covered porch',
    'barbecue grill',
    'barbecue',
    'stone fireplace',
    'brick fireplace',
  ],
};

type SpotSeed = {
  id: string;
  name: string;
  area: string;
  discipline: VerticalDisciplineMode;
  tag: string;
  cue: string;
  mapsQuery: string;
};

const SPOT_SEEDS: readonly SpotSeed[] = [
  {
    id: 'sundance-ziptour',
    name: 'Sundance Mountain Resort ZipTour Corridor',
    area: 'North Fork, Provo Canyon',
    discipline: 'zipline_ropes',
    tag: 'Guided zipline',
    cue: 'A mountain-ridge scenic zipline in the North Fork of Provo Canyon, minutes above the River House. Confirm the seasonal operating calendar and the height, weight, and age limits on the map link before you leave. Lightning clears the high line.',
    mapsQuery: 'Sundance Mountain Resort ZipTour Provo Canyon Utah',
  },
  {
    id: 'deer-creek-ropes',
    name: 'Deer Creek Reservoir Zipline & High-Ropes Corridor',
    area: 'Charleston, Heber Valley',
    discipline: 'zipline_ropes',
    tag: 'Aerial park',
    cue: 'Over-water ziplines and aerial challenge courses at Charleston in the Heber Valley, minutes up Provo Canyon from the River House. Height, weight, closed-toe shoes, and lightning rules apply. Confirm them on the map link.',
    mapsQuery: 'Deer Creek Reservoir zipline Charleston Utah',
  },
  {
    id: 'rock-canyon',
    name: 'Rock Canyon Outdoor Crag Corridor',
    area: 'Provo',
    discipline: 'outdoor_crag',
    tag: 'Outdoor crag',
    cue: 'Classic quartzite and limestone in a Provo climbing canyon, with a scenic paved and gravel mouth walk. Outdoor rock requires trained belayers or professional local guides, plus certified gear and helmets.',
    mapsQuery: 'Rock Canyon climbing Provo Utah',
  },
  {
    id: 'af-canyon',
    name: 'American Fork Canyon Limestone Climbing Corridor',
    area: 'American Fork Canyon',
    discipline: 'outdoor_crag',
    tag: 'Outdoor crag',
    cue: 'Renowned summer mountain sport-climbing walls in American Fork Canyon, minutes from Utah Mountain Ranch and Lindon House. Upper-canyon weather and rock drying change with the season. Confirm on the map link.',
    mapsQuery: 'American Fork Canyon sport climbing Utah',
  },
  {
    id: 'valley-gyms',
    name: 'Provo / Orem Indoor Climbing & Bouldering Gyms Corridor',
    area: 'Utah Valley',
    discipline: 'indoor_gym',
    tag: 'Indoor gym',
    cue: 'Year-round air-conditioned bouldering, auto-belay, and a beginner-friendly indoor backup in Provo and Orem for rainy, icy, or winter days. A sound plan when the canyon is wet or the aerial courses are closed for the season.',
    mapsQuery: 'indoor climbing gym Provo Orem Utah',
  },
  {
    id: 'bridal-veil-ice',
    name: 'Bridal Veil Falls Winter Ice-Viewing Corridor',
    area: 'Provo Canyon',
    discipline: 'outdoor_crag',
    tag: 'Winter viewpoint',
    cue: 'A paved lower-canyon viewpoint in Provo Canyon for watching experienced ice climbers in winter. Outdoor ice climbing is for trained and guided climbers with certified gear and helmets. Spectators stay on the pavement.',
    mapsQuery: 'Bridal Veil Falls Provo Canyon Utah',
  },
];

export type VerticalSpot = SpotSeed & { mapsUrl: string };

export function verticalMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query: query.trim() });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export const UTAH_VERTICAL_SPOTS: readonly VerticalSpot[] = SPOT_SEEDS.map((seed) => ({
  ...seed,
  mapsUrl: verticalMapsSearchUrl(seed.mapsQuery),
}));

const SPOT_IDS = new Set(UTAH_VERTICAL_SPOTS.map((spot) => spot.id));

const NEAR_SPOTS: Record<VerticalHouseScope, readonly string[]> = {
  river: ['sundance-ziptour', 'deer-creek-ropes', 'bridal-veil-ice', 'rock-canyon'],
  ranch: ['af-canyon', 'valley-gyms'],
  lindon: ['af-canyon', 'rock-canyon', 'valley-gyms'],
  together: ['sundance-ziptour', 'deer-creek-ropes', 'af-canyon', 'valley-gyms', 'bridal-veil-ice'],
};

export type VerticalAdventureState = {
  v: number;
  house: VerticalHouseScope;
  spotIds: string[];
  participants: number;
  includeBeginners: boolean;
  discipline: VerticalDiscipline;
  season: VerticalSeason;
  note: string;
};

export type VerticalReadinessPlan = {
  house: VerticalHouseScope;
  season: VerticalSeason;
  participants: number;
  maxParticipants: number;
  shoes: number;
  waterBottles: number;
  layers: number;
  vehicles: number;
  includeBeginners: boolean;
  chalkBelayNote: string;
  beginnerGuidance: string;
  seasonCue: string;
};

export type VerticalStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export type LoadedVerticalPlan = {
  saved: boolean;
  state: VerticalAdventureState;
};

export function resolveVerticalHouse(value: unknown): VerticalHouseScope {
  if (typeof value === 'string' && (VERTICAL_HOUSES as readonly string[]).includes(value)) {
    return value as VerticalHouseScope;
  }
  return 'together';
}

export function monthToVerticalSeason(month?: number): VerticalSeason {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return VERTICAL_SEASON_FALLBACK;
  if (month >= 6 && month <= 8) return 'summer';
  if (month === 4 || month === 5 || month === 9 || month === 10) return 'shoulder';
  return 'winter';
}

export function resolveVerticalSeason(value: unknown, month?: number): VerticalSeason {
  if (value === 'summer' || value === 'shoulder' || value === 'winter') return value;
  return monthToVerticalSeason(month);
}

export function resolveVerticalDiscipline(value: unknown): VerticalDiscipline {
  if (typeof value === 'string' && (VERTICAL_DISCIPLINES as readonly string[]).includes(value)) {
    return value as VerticalDiscipline;
  }
  return 'all';
}

export function maxParticipants(house: unknown): number {
  const scope = resolveVerticalHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampParticipants(house: unknown, participants: unknown): number {
  const cap = maxParticipants(house);
  if (typeof participants !== 'number' || !Number.isFinite(participants)) return 1;
  const raw = Math.trunc(participants);
  if (raw < 1) return 1;
  if (raw > cap) return cap;
  return raw;
}

/**
 * Closed-toe shoes and sun/wind layers match the group one-to-one. Water is two
 * bottles per person. Vehicles seat four, with a floor of one car.
 * Beginners are pointed at guided lines, auto-belay, and certified guides.
 */
export function buildVerticalReadinessPlan(
  house: unknown,
  participants: unknown,
  season: unknown,
  includeBeginners: unknown,
): VerticalReadinessPlan {
  const scope = resolveVerticalHouse(house);
  const verticalSeason = resolveVerticalSeason(season);
  const count = clampParticipants(scope, participants);
  const beginners = includeBeginners === true;
  return {
    house: scope,
    season: verticalSeason,
    participants: count,
    maxParticipants: maxParticipants(scope),
    shoes: count,
    waterBottles: count * BOTTLES_PER_PERSON,
    layers: count,
    vehicles: Math.max(1, Math.ceil(count / SEATS_PER_VEHICLE)),
    includeBeginners: beginners,
    chalkBelayNote: CHALK_BELAY_NOTE,
    beginnerGuidance: beginners ? BEGINNER_GUIDANCE : '',
    seasonCue: SEASON_COPY[verticalSeason].detail,
  };
}

export function houseVerticalIntro(house: unknown): string {
  return HOUSE_INTRO[resolveVerticalHouse(house)];
}

export function houseVerticalStaging(house: unknown): string {
  return HOUSE_STAGING[resolveVerticalHouse(house)];
}

export function isNearVerticalSpot(house: unknown, id: string): boolean {
  return NEAR_SPOTS[resolveVerticalHouse(house)].includes(id);
}

export function orderedVerticalSpots(house: unknown, discipline: unknown, includeBeginners?: unknown): VerticalSpot[] {
  const scope = resolveVerticalHouse(house);
  const mode = resolveVerticalDiscipline(discipline);
  const beginners = includeBeginners === true;
  const near = NEAR_SPOTS[scope];
  const ranked = UTAH_VERTICAL_SPOTS.map((spot, index) => ({ spot, index })).filter(({ spot }) =>
    mode === 'all' ? true : spot.discipline === mode,
  );
  ranked.sort((a, b) => {
    const beginnerDelta = beginnerRank(a.spot, beginners) - beginnerRank(b.spot, beginners);
    if (beginnerDelta !== 0) return beginnerDelta;
    return nearRank(near, a.spot.id, a.index) - nearRank(near, b.spot.id, b.index);
  });
  return ranked.map(({ spot }) => spot);
}

export function verticalStorageKey(house: unknown): string {
  return `${VERTICAL_STORAGE_PREFIX}:${resolveVerticalHouse(house)}`;
}

export function defaultVerticalState(house: unknown, month?: number): VerticalAdventureState {
  const scope = resolveVerticalHouse(house);
  return {
    v: VERTICAL_STORAGE_VERSION,
    house: scope,
    spotIds: [],
    participants: clampParticipants(scope, DEFAULT_PARTICIPANTS),
    includeBeginners: false,
    discipline: 'all',
    season: monthToVerticalSeason(month),
    note: '',
  };
}

export function scrubVerticalNote(house: unknown, value: unknown, max = VERTICAL_NOTE_LIMIT): string {
  const scope = resolveVerticalHouse(house);
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max >= 0 ? max : VERTICAL_NOTE_LIMIT;
  if (limit === 0) return '';
  let text = value.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ');
  const dollar = String.fromCharCode(36);
  const rules: RegExp[] = [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /\+\d{10,15}\b/g,
    /(?:\+?1[\s.-]*)?\(?\d{3}\)?[\s.-]*\d{3}[\s.-]*\d{4}\b/g,
    new RegExp(`\\${dollar}\\s?\\d[\\d,]*(?:[.,]\\d{2})?`, 'g'),
    /\b\d[\d,]*(?:[.,]\d{2})?\s*(?:dollars|usd)\b/gi,
    /\busd\s*\d[\d,]*(?:[.,]\d{2})?\b/gi,
    new RegExp(`\\${dollar}`, 'g'),
    /\bwi[-\s]?fi\s+pass(?:word|code)\s*[:=]?\s*\S+/gi,
    /\bdoor[-\s]*codes?\s*[:=#]?\s*[A-Z0-9-]{2,16}/gi,
    /\bpass(?:words?|codes?)\s*[:=]?\s*\S+/gi,
    /\bwi[-\s]?fi\b/gi,
    /\bdoor[-\s]*codes?\b/gi,
    /\bpass(?:words?|codes?)\b/gi,
    /\b(?:book\s+now|instantly\s+book|pay\s+now|we\s+will\s+charge)\b/gi,
    /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b/gi,
    /\bstar\s+ratings?\b/gi,
    /\brated\s+\d(?:\.\d{1,2})?\b/gi,
  ];
  for (const rule of rules) text = text.replace(rule, ' ');
  const phrases = [...WRONG_AMENITY[scope]].sort((a, b) => b.length - a.length);
  for (const phrase of phrases) text = text.replace(phrasePattern(phrase), ' ');
  const cleaned = cleanSpaces(text);
  if (!/[A-Za-z0-9]/.test(cleaned)) return '';
  return cleaned.slice(0, limit).trim();
}

export function prepareVerticalState(input: unknown, month?: number): VerticalAdventureState {
  const scope = resolveVerticalHouse(readField(input, 'house'));
  const base = defaultVerticalState(scope, month);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return base;
  const participantsField = readField(input, 'participants');
  return {
    v: VERTICAL_STORAGE_VERSION,
    house: scope,
    spotIds: normalizeSpotIds(readField(input, 'spotIds')),
    participants: clampParticipants(scope, participantsField === undefined ? base.participants : participantsField),
    includeBeginners: readField(input, 'includeBeginners') === true,
    discipline: resolveVerticalDiscipline(readField(input, 'discipline')),
    season: resolveVerticalSeason(readField(input, 'season'), month),
    note: scrubVerticalNote(scope, readField(input, 'note')),
  };
}

export function toggleVerticalSpot(state: VerticalAdventureState, id: string): VerticalAdventureState {
  if (!SPOT_IDS.has(id)) return state;
  const spotIds = state.spotIds.includes(id) ? state.spotIds.filter((item) => item !== id) : [...state.spotIds, id];
  return { ...state, spotIds };
}

export function formatVerticalAdventureSheet(input?: unknown, month?: number): string {
  const state = prepareVerticalState(input, month);
  const plan = buildVerticalReadinessPlan(state.house, state.participants, state.season, state.includeBeginners);
  const saved = state.spotIds.flatMap((id) => {
    const spot = UTAH_VERTICAL_SPOTS.find((item) => item.id === id);
    return spot ? [spot] : [];
  });
  const lines = [
    VERTICAL_SHEET_TITLE,
    `House: ${VERTICAL_HOUSE_TITLE[state.house]}`,
    `From this stay: ${houseVerticalIntro(state.house)}`,
    `Season: ${SEASON_COPY[state.season].label}`,
    plan.seasonCue,
    `Discipline: ${DISCIPLINE_LABEL[state.discipline]}`,
    DISCIPLINE_DETAIL[state.discipline],
    `Participants: ${plan.participants}`,
    `Overnight cap: ${plan.maxParticipants}`,
    `Beginner safety: ${plan.includeBeginners ? 'on' : 'off'}`,
  ];
  if (plan.beginnerGuidance) lines.push(plan.beginnerGuidance);
  lines.push(
    '',
    'Gear and readiness',
    `Closed-toe athletic shoes: ${plan.shoes}`,
    `Water bottles: ${plan.waterBottles} (two per person in dry mountain air)`,
    `Sun and wind layers: ${plan.layers}`,
    `Carpool vehicles: ${plan.vehicles}`,
    VERTICAL_PACK_NOTE,
    `Chalk and belay: ${plan.chalkBelayNote}`,
    '',
    'Saved spots',
  );
  if (saved.length === 0) {
    lines.push('None saved yet.');
  } else {
    for (const spot of saved) {
      lines.push(`- ${spot.name}`, `  ${spot.area}`, `  ${spot.cue}`, `  Map: ${spot.mapsUrl}`);
    }
  }
  lines.push(
    '',
    'Gear staging and recovery',
    houseVerticalStaging(state.house),
    '',
    'Guided-safety, weight, age, and weather',
    VERTICAL_SAFETY_NOTICE,
    '',
    'Group note',
    state.note || 'None yet.',
  );
  return lines.join('\n');
}

export function loadVerticalPlan(
  storage: VerticalStorage | null | undefined,
  house: unknown,
  month?: number,
): LoadedVerticalPlan {
  const scope = resolveVerticalHouse(house);
  const fallback = defaultVerticalState(scope, month);
  if (!storage) return { saved: false, state: fallback };
  let raw: string | null;
  try {
    raw = storage.getItem(verticalStorageKey(scope));
  } catch {
    return { saved: false, state: fallback };
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > VERTICAL_STORAGE_LIMIT) {
    return { saved: false, state: fallback };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { saved: false, state: fallback };
    const record = parsed as Record<string, unknown>;
    if (record.v !== VERTICAL_STORAGE_VERSION || record.house !== scope) return { saved: false, state: fallback };
    return { saved: true, state: prepareVerticalState(record, month) };
  } catch {
    return { saved: false, state: fallback };
  }
}

export function saveVerticalPlan(
  storage: VerticalStorage | null | undefined,
  input: unknown,
  month?: number,
): VerticalAdventureState {
  const state = prepareVerticalState(input, month);
  if (!storage) return state;
  const payload = JSON.stringify(state);
  if (payload.length > VERTICAL_STORAGE_LIMIT) return state;
  try {
    storage.setItem(verticalStorageKey(state.house), payload);
  } catch {
    // The planner still works on screen when storage is blocked.
  }
  return state;
}

export function resetVerticalPlan(
  storage: VerticalStorage | null | undefined,
  house: unknown,
  month?: number,
): VerticalAdventureState {
  const scope = resolveVerticalHouse(house);
  const next = defaultVerticalState(scope, month);
  if (!storage) return next;
  try {
    storage.removeItem(verticalStorageKey(scope));
  } catch {
    // The screen still returns to a clean plan for this house.
  }
  return next;
}

function beginnerRank(spot: VerticalSpot, beginners: boolean): number {
  if (!beginners) return 0;
  if (spot.discipline === 'zipline_ropes' || spot.discipline === 'indoor_gym') return 0;
  if (spot.id === 'bridal-veil-ice') return 1;
  return 2;
}

function nearRank(near: readonly string[], id: string, index: number): number {
  const found = near.indexOf(id);
  return found === -1 ? near.length + index : found;
}

function readField(input: unknown, key: string): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  return (input as Record<string, unknown>)[key];
}

function normalizeSpotIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !SPOT_IDS.has(item) || ids.includes(item)) continue;
    ids.push(item);
  }
  return ids;
}

function phrasePattern(phrase: string): RegExp {
  const body = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`\\b${body}s?\\b`, 'gi');
}

function cleanSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
}
