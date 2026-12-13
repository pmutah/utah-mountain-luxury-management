/**
 * Wasatch hot springs, scenic trains, and bucket-list planner.
 *
 * Sleep caps come from `SLEEPS` and `SLEEPS_TOGETHER`. Together is the River
 * House plus Utah Mountain Ranch only. It does not add the Lindon House.
 * Map links are Google Maps searches. This module does not quote a price, a
 * phone number, a clock time, a calendar date, a rating, or a street address.
 *
 * Pure functions never touch the DOM. Plans go through a Storage-shaped
 * adapter under `uml-wasatch-bucket-v1:<house>`.
 */

import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';

export const BUCKET_STORAGE_PREFIX = 'uml-wasatch-bucket-v1';
export const BUCKET_STORAGE_VERSION = 1;
export const MAX_BUCKET_STORAGE_CHARS = 8000;
export const MAX_BUCKET_NOTE = 320;

export const BUCKET_SAFETY_NOTICE =
  'High-elevation Utah canyon roads (Alpine Loop, Diamond Fork upper gate, Kyhv Peak) close seasonally for snow and reopen on UDOT/USFS schedules; natural hot springs carry thermal and water-safety risks (never submerge your head, watch slick rock, and verify official trail/ticket availability via the map link before departing).';

export const BUCKET_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type BucketHouseScope = (typeof BUCKET_HOUSES)[number];

export const BUCKET_SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type BucketSeason = (typeof BUCKET_SEASONS)[number];

export const BUCKET_EFFORT_FILTERS = ['all', 'easy_scenic', 'moderate_hike', 'geothermal_rail'] as const;
export type BucketEffortFilter = (typeof BUCKET_EFFORT_FILTERS)[number];
export type BucketEffort = Exclude<BucketEffortFilter, 'all'>;

export const BUCKET_HOUSE_LABEL: Record<BucketHouseScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River + Ranch Together',
};

export const BUCKET_SEASON_LABEL: Record<BucketSeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
};

export const BUCKET_SEASON_BLURB: Record<BucketSeason, string> = {
  summer:
    'High-elevation loops and cave tours are typically open. Confirm current UDOT, USFS, and NPS status before you leave.',
  autumn: 'Peak Alpine Loop aspen color and crisp geothermal soaks. Confirm the road status before a snow-gate.',
  winter:
    'Lower-canyon gems stay on the list: Heber Valley Railroad, Homestead Crater, and a snow view of Bridal Veil Falls. Alpine Loop and Timpanogos Cave are flagged for winter closure.',
  spring: 'Snowmelt waterfalls roar in the lower canyon. High-elevation gates are still waiting on plow-out.',
};

export const BUCKET_EFFORT_LABEL: Record<BucketEffortFilter, string> = {
  all: 'All',
  easy_scenic: 'Easy scenic',
  moderate_hike: 'Moderate hike',
  geothermal_rail: 'Geothermal and rail',
};

export const BUCKET_SHEET_TITLE = 'Utah Mountain Hot Springs, Scenic Trains & Wasatch Bucket-List';

const HOUSE_CUES: Record<BucketHouseScope, { launch: string; recovery: string }> = {
  river: {
    launch:
      'Provo Canyon River House is the closest launch pad to Bridal Veil Falls, the Heber Valley Railroad, Homestead Crater, and the Provo Canyon side of Alpine Loop.',
    recovery:
      'Dry boots and swimsuits inside the heated game garage, then unwind in the hot tub or the barrel sauna back at the river.',
  },
  ranch: {
    launch:
      'Utah Mountain Ranch, on the Lindon foothills, has rapid access to American Fork Canyon for Timpanogos Cave and the west side of Alpine Loop, plus a quick highway jump south toward Diamond Fork.',
    recovery:
      'Rinse hiking boots by the fenced yard, soak in the pergola hot tub, or gather in the game room with the pool table and arcade and the detached casita.',
  },
  lindon: {
    launch: 'Lindon House is an easy foothill jump to American Fork Canyon, the Provo Canyon mouth, and the valley corridors.',
    recovery: 'Dry trail shoes on the covered porch, relax by the stone fireplace, and grill dinner in the fenced yard.',
  },
  together: {
    launch:
      'River + Ranch Together is the Provo Canyon River House and Utah Mountain Ranch only. Launch canyon and Heber excursions from the River House, including Bridal Veil Falls, the Heber Valley Railroad, Homestead Crater, and the Provo Canyon side of Alpine Loop. Launch American Fork Canyon and southern valley excursions from the Ranch, including Timpanogos Cave, the west side of Alpine Loop, and Diamond Fork.',
    recovery:
      'At the River House, dry boots and swimsuits in the heated game garage, then unwind in the hot tub or the barrel sauna back at the river. At the Ranch, rinse hiking boots by the fenced yard, soak in the pergola hot tub, or gather in the game room with the pool table and arcade and the detached casita.',
  },
};

const UNIVERSAL_SCRUB: readonly string[] = [
  '\\bwe\\s+will\\s+charge\\b',
  '\\binstantly\\s+book\\b',
  '\\binstant\\s+book\\b',
  '\\bbook\\s+now\\b',
  '\\bpay\\s+now\\b',
  '\\bdoor\\s*codes?\\b(?:\\s+is)?(?:\\s+\\S+)?',
  '\\bwi[\\s-]?fi\\b(?:\\s+password)?(?:\\s+is)?(?:\\s+\\S+)?',
  '\\bpasswords?\\b(?:\\s+is)?(?:\\s+\\S+)?',
  '\\+1[-.\\s]?\\(\\d{3}\\)\\s*\\d{3}[-.\\s]\\d{4}',
  '\\+1[-.\\s]?\\d{3}[-.\\s]\\d{3}[-.\\s]\\d{4}',
  '\\(\\d{3}\\)\\s*\\d{3}[-.\\s]\\d{4}',
  '\\b\\d{3}[-.\\s]\\d{3}[-.\\s]\\d{4}\\b',
  '\\$\\s*\\d[\\d,]*(?:\\.\\d+)?',
  '\\$',
];

const AMENITY_SCRUB: Record<BucketHouseScope, readonly string[]> = {
  river: [
    '\\bfenced\\s+yard\\b',
    '\\bpool\\s+table\\b',
    '\\barcade\\b',
    '\\bdetached\\s+casita\\b',
    '\\bcasitas?\\b',
    '\\bpergola\\b',
    '\\bgame\\s+room\\b',
    '\\bstone\\s+fireplace\\b',
    '\\bcovered(?:\\s+front)?\\s+porch\\b',
    '\\bLindon\\s+House\\b',
  ],
  ranch: [
    '\\bbarrel\\s+sauna\\b',
    '\\bsauna\\b',
    '\\b(?:heated\\s+)?game\\s+garage\\b',
    '\\briver\\s*front(?:age)?\\b',
    '\\bseptic\\b',
    '\\bEV\\s+chargers?\\b',
    '\\bstone\\s+fireplace\\b',
    '\\bcovered(?:\\s+front)?\\s+porch\\b',
    '\\bLindon\\s+House\\b',
  ],
  lindon: [
    '\\bbarrel\\s+sauna\\b',
    '\\bhot\\s+tub\\b',
    '\\bsauna\\b',
    '\\b(?:heated\\s+)?game\\s+garage\\b',
    '\\bgame\\s+room\\b',
    '\\bpool\\s+table\\b',
    '\\barcade\\b',
    '\\bdetached\\s+casita\\b',
    '\\bcasitas?\\b',
    '\\bpergola\\b',
    '\\briver\\s*front(?:age)?\\b',
    '\\bseptic\\b',
    '\\bEV\\s+chargers?\\b',
  ],
  together: ['\\bLindon\\s+House\\b', '\\bstone\\s+fireplace\\b', '\\bcovered(?:\\s+front)?\\s+porch\\b'],
};

const PUBLIC_CHECKS: readonly { id: string; pattern: RegExp }[] = [
  { id: 'price', pattern: /\$/ },
  { id: 'phone', pattern: /\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/ },
  { id: 'area-code', pattern: /\b(?:801|435)[-.)\s]/ },
  { id: 'clock', pattern: /\b\d{1,2}:\d{2}\b/ },
  { id: 'ampm', pattern: /\b\d{1,2}\s*(?:a\.?m\.?|p\.?m\.?)\b/i },
  { id: 'hours', pattern: /\b(?:open|closed)\s+(?:daily|at|from|until)\b/i },
  { id: 'calendar-date', pattern: /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}\b/i },
  { id: 'stars', pattern: /\b\d(?:\.\d)?\s*stars?\b/i },
  { id: 'rated', pattern: /\brated\s+\d/i },
  { id: 'review-score', pattern: /\b\d\s*\/\s*5\b/ },
  { id: 'book-now', pattern: /\bbook\s+now\b/i },
  { id: 'instantly-book', pattern: /\binstantly\s+book\b/i },
  { id: 'instant-book', pattern: /\binstant\s+book\b/i },
  { id: 'pay-now', pattern: /\bpay\s+now\b/i },
  { id: 'charge', pattern: /\bwe\s+will\s+charge\b/i },
  { id: 'street', pattern: /\b\d{1,6}\s+[A-Za-z0-9.'-]+(?:\s+[A-Za-z0-9.'-]+){0,3}\s+(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Boulevard|Blvd)\b/ },
];

export type BucketStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type WasatchBucketExperience = {
  id: string;
  title: string;
  area: string;
  effort: BucketEffort;
  summary: string;
  planningNote: string;
  gateSeasons: readonly BucketSeason[];
  gateNote: string;
  mapsQuery: string;
  mapsUrl: string;
};

export type BucketListState = {
  v: typeof BUCKET_STORAGE_VERSION;
  house: BucketHouseScope;
  savedIds: string[];
  completedIds: string[];
  guests: number;
  effort: BucketEffortFilter;
  season: BucketSeason;
  note: string;
};

export type BucketGateCaution = {
  id: string;
  title: string;
  badge: string;
  note: string;
};

export type BucketPlanSummary = {
  house: BucketHouseScope;
  houseLabel: string;
  season: BucketSeason;
  seasonLabel: string;
  guests: number;
  sleepCap: number;
  selectedCount: number;
  selectedIds: readonly string[];
  gateCautions: readonly BucketGateCaution[];
  dayPace: string;
  launch: string;
  recovery: string;
  safetyNotice: string;
};

export type BucketSheetInput = {
  house?: unknown;
  savedIds?: unknown;
  completedIds?: unknown;
  guests?: unknown;
  season?: unknown;
  note?: unknown;
};

type ExperienceSeed = Omit<WasatchBucketExperience, 'mapsUrl'>;

const SEEDS: readonly ExperienceSeed[] = [
  {
    id: 'heber-valley-railroad',
    title: 'Heber Valley Railroad',
    area: 'Heber City',
    effort: 'geothermal_rail',
    summary: 'Historic scenic steam and diesel train through the canyon, running up Provo Canyon past Deer Creek.',
    planningNote: 'A lower-canyon gem that stays on the winter list. Confirm the live listing on the map search before you leave.',
    gateSeasons: [],
    gateNote: '',
    mapsQuery: 'Heber Valley Railroad Heber City Utah',
  },
  {
    id: 'homestead-crater',
    title: 'Homestead Crater Geothermal Dome',
    area: 'Midway',
    effort: 'geothermal_rail',
    summary: 'Naturally heated mineral soak inside a volcanic limestone dome in Midway.',
    planningNote:
      'Plan a reservation ahead of the visit. Confirm availability on the map search. Never submerge your head in geothermal water.',
    gateSeasons: [],
    gateNote: '',
    mapsQuery: 'Homestead Crater Midway Utah',
  },
  {
    id: 'bridal-veil-parkway',
    title: 'Bridal Veil Falls & Provo River Parkway',
    area: 'Provo Canyon',
    effort: 'easy_scenic',
    summary: 'Towering double-cataract waterfall and the paved Provo River Parkway through Provo Canyon.',
    planningNote: 'A lower-canyon walk with a snow view of the falls in winter. Rock and pavement can be icy. Confirm the path on the map search.',
    gateSeasons: [],
    gateNote: '',
    mapsQuery: 'Bridal Veil Falls Provo River Parkway Utah',
  },
  {
    id: 'alpine-loop-cascade',
    title: 'Alpine Loop Scenic Byway & Cascade Springs',
    area: 'American Fork Canyon / Provo Canyon',
    effort: 'easy_scenic',
    summary: 'Iconic mountain loop and the terraced spring boardwalk at Cascade Springs, between American Fork Canyon and Provo Canyon.',
    planningNote:
      'Strictly seasonal from late spring through autumn, before the winter snow-gate. Autumn is peak aspen color when the road is open. Confirm current UDOT and USFS status.',
    gateSeasons: ['winter', 'spring'],
    gateNote: 'High-elevation snow-gate. The Alpine Loop waits on UDOT and USFS plow-out and stays closed through winter.',
    mapsQuery: 'Alpine Loop Scenic Byway Cascade Springs Utah',
  },
  {
    id: 'timpanogos-cave',
    title: 'Timpanogos Cave National Monument',
    area: 'American Fork Canyon',
    effort: 'moderate_hike',
    summary: 'Paved, steep climb to a guided alpine cave tour in American Fork Canyon.',
    planningNote:
      'Strictly a warm-season outing. Reservations are required through Recreation.gov. Confirm National Park Service status on the map search before you leave.',
    gateSeasons: ['winter', 'spring'],
    gateNote: 'Warm-season cave tour. Winter closure is the usual pattern, and spring reopening follows the National Park Service schedule.',
    mapsQuery: 'Timpanogos Cave National Monument American Fork Canyon Utah',
  },
  {
    id: 'fifth-water',
    title: 'Fifth Water Hot Springs',
    area: 'Diamond Fork Canyon',
    effort: 'moderate_hike',
    summary: 'Forested backcountry hike to terraced geothermal pools in Diamond Fork Canyon.',
    planningNote:
      'The upper road has a seasonal winter gate. Wet rock is slippery. Never submerge your head in natural geothermal water. Confirm the trail and the gate on the map search.',
    gateSeasons: ['winter', 'spring'],
    gateNote:
      'Diamond Fork upper gate closes seasonally for snow and reopens on the USFS schedule. Wet rock is slippery. Never submerge your head in natural geothermal water.',
    mapsQuery: 'Fifth Water Hot Springs Diamond Fork Canyon Utah',
  },
  {
    id: 'midway-village',
    title: 'Midway Swiss-Inspired Village & Crater Valley Loop',
    area: 'Midway',
    effort: 'easy_scenic',
    summary: 'Swiss-inspired mountain village, bakeries, and the scenic dairy corridor through Crater Valley in Midway.',
    planningNote: 'A valley stroll that stays on the list in winter. Confirm which shops are welcoming visitors on the map search.',
    gateSeasons: [],
    gateNote: '',
    mapsQuery: 'Midway Utah Crater Valley Swiss village',
  },
  {
    id: 'kyhv-peak',
    title: 'Squaw Peak / Kyhv Peak Overlook',
    area: 'Provo Canyon',
    effort: 'easy_scenic',
    summary: 'Panoramic overlook of Utah Valley and Mount Timpanogos. Maps may still list the older Squaw Peak name; the overlook is Kyhv Peak.',
    planningNote: 'Seasonal road access. Confirm the UDOT gate on the map search before the drive.',
    gateSeasons: ['winter', 'spring'],
    gateNote: 'Seasonal overlook road. Winter snow closes the climb to Kyhv Peak until UDOT reopens it.',
    mapsQuery: 'Kyhv Peak Overlook Provo Canyon Utah',
  },
];

export function bucketMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query: query.trim() });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export const WASATCH_BUCKET_EXPERIENCES: readonly WasatchBucketExperience[] = SEEDS.map((seed) => ({
  ...seed,
  mapsUrl: bucketMapsSearchUrl(seed.mapsQuery),
}));

const EXPERIENCE_IDS = new Set(WASATCH_BUCKET_EXPERIENCES.map((item) => item.id));

export function normalizeBucketHouse(value: unknown): BucketHouseScope {
  return BUCKET_HOUSES.find((item) => item === value) ?? 'together';
}

export function normalizeBucketSeason(value: unknown): BucketSeason {
  return BUCKET_SEASONS.find((item) => item === value) ?? 'summer';
}

export function normalizeBucketEffort(value: unknown): BucketEffortFilter {
  return BUCKET_EFFORT_FILTERS.find((item) => item === value) ?? 'all';
}

export function monthToBucketSeason(month?: number): BucketSeason {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return 'summer';
  if (month >= 6 && month <= 8) return 'summer';
  if (month === 9 || month === 10) return 'autumn';
  if (month === 4 || month === 5) return 'spring';
  return 'winter';
}

export function bucketSleepCap(house: unknown): number {
  const scope = normalizeBucketHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function bucketHouseLabel(house: unknown): string {
  return BUCKET_HOUSE_LABEL[normalizeBucketHouse(house)];
}

export function houseLaunchCue(house: unknown): string {
  return HOUSE_CUES[normalizeBucketHouse(house)].launch;
}

export function houseRecoveryCue(house: unknown): string {
  return HOUSE_CUES[normalizeBucketHouse(house)].recovery;
}

export function bucketStorageKey(house: unknown): string {
  return `${BUCKET_STORAGE_PREFIX}:${normalizeBucketHouse(house)}`;
}

function defaultGuests(house: BucketHouseScope): number {
  return Math.min(4, bucketSleepCap(house));
}

export function clampBucketGuests(house: unknown, guests: unknown): number {
  const cap = bucketSleepCap(house);
  if (typeof guests !== 'number' || !Number.isFinite(guests)) return 1;
  const whole = Math.trunc(guests);
  if (whole < 1) return 1;
  if (whole > cap) return cap;
  return whole;
}

export function emptyBucketState(house: unknown, month?: number): BucketListState {
  const scope = normalizeBucketHouse(house);
  return {
    v: BUCKET_STORAGE_VERSION,
    house: scope,
    savedIds: [],
    completedIds: [],
    guests: defaultGuests(scope),
    effort: 'all',
    season: monthToBucketSeason(month),
    note: '',
  };
}

function sanitizeIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !EXPERIENCE_IDS.has(item) || seen.has(item)) continue;
    seen.add(item);
    ids.push(item);
  }
  return ids;
}

export function toggleBucketId(ids: readonly string[], id: string): string[] {
  const clean = sanitizeIds(ids);
  if (!EXPERIENCE_IDS.has(id)) return clean;
  return clean.includes(id) ? clean.filter((item) => item !== id) : [...clean, id];
}

export function experiencesForEffort(effort: unknown): readonly WasatchBucketExperience[] {
  const filter = normalizeBucketEffort(effort);
  if (filter === 'all') return WASATCH_BUCKET_EXPERIENCES;
  return WASATCH_BUCKET_EXPERIENCES.filter((item) => item.effort === filter);
}

export function gateBadgeLabel(season: unknown): string {
  const active = normalizeBucketSeason(season);
  if (active === 'winter') return 'Winter snow-gate';
  if (active === 'spring') return 'Awaiting plow-out';
  return 'Seasonal road-gate';
}

export function experienceGateBadge(experience: WasatchBucketExperience, season: unknown): string | null {
  const active = normalizeBucketSeason(season);
  if (!experience.gateSeasons.includes(active)) return null;
  return gateBadgeLabel(active);
}

function dayPaceLine(count: number): string {
  const rule = 'Plan one anchor excursion per day so the group still enjoys the house.';
  if (count <= 0) return rule;
  const noun = count === 1 ? 'day' : 'days';
  return `${count} anchor ${noun}. ${rule}`;
}

function readGuests(house: BucketHouseScope, value: unknown): number {
  if (value === undefined) return defaultGuests(house);
  return clampBucketGuests(house, value);
}

function applyScrub(value: string, sources: readonly string[]): string {
  let next = value;
  for (const source of sources) {
    next = next.replace(new RegExp(source, 'gi'), ' ');
  }
  return next;
}

export function scrubBucketNote(value: unknown, house: unknown): string {
  const scope = normalizeBucketHouse(house);
  const raw = typeof value === 'string' ? value : '';
  const cleaned = raw.replace(/[\u0000-\u001F\u007F\u00A0]/g, ' ');
  const stripped = applyScrub(applyScrub(cleaned, UNIVERSAL_SCRUB), AMENITY_SCRUB[scope]);
  return stripped.replace(/\s+/g, ' ').trim().slice(0, MAX_BUCKET_NOTE);
}

export function bucketPublicViolations(text: string): string[] {
  return PUBLIC_CHECKS.filter((check) => check.pattern.test(text)).map((check) => check.id);
}

export function summarizeBucketPlan(
  house: unknown,
  savedIds: unknown,
  guests: unknown,
  season: unknown,
): BucketPlanSummary {
  const scope = normalizeBucketHouse(house);
  const activeSeason = normalizeBucketSeason(season);
  const selectedIds = sanitizeIds(savedIds);
  const ordered = WASATCH_BUCKET_EXPERIENCES.filter((item) => selectedIds.includes(item.id));
  const gateCautions = ordered.flatMap((experience) => {
    const badge = experienceGateBadge(experience, activeSeason);
    if (!badge) return [];
    return [{ id: experience.id, title: experience.title, badge, note: experience.gateNote }];
  });
  return {
    house: scope,
    houseLabel: bucketHouseLabel(scope),
    season: activeSeason,
    seasonLabel: BUCKET_SEASON_LABEL[activeSeason],
    guests: clampBucketGuests(scope, guests),
    sleepCap: bucketSleepCap(scope),
    selectedCount: ordered.length,
    selectedIds: ordered.map((item) => item.id),
    gateCautions,
    dayPace: dayPaceLine(ordered.length),
    launch: houseLaunchCue(scope),
    recovery: houseRecoveryCue(scope),
    safetyNotice: BUCKET_SAFETY_NOTICE,
  };
}

function listedExperiences(savedIds: unknown, completedIds: unknown): readonly WasatchBucketExperience[] {
  const saved = new Set(sanitizeIds(savedIds));
  const completed = new Set(sanitizeIds(completedIds));
  return WASATCH_BUCKET_EXPERIENCES.filter((item) => saved.has(item.id) || completed.has(item.id));
}

export function formatBucketListSheet(input: BucketSheetInput = {}): string {
  const house = normalizeBucketHouse(input.house);
  const season = normalizeBucketSeason(input.season);
  const guests = input.guests === undefined ? defaultGuests(house) : clampBucketGuests(house, input.guests);
  const saved = new Set(sanitizeIds(input.savedIds));
  const completed = new Set(sanitizeIds(input.completedIds));
  const note = scrubBucketNote(input.note, house);
  const summary = summarizeBucketPlan(house, input.savedIds, guests, season);
  const listed = listedExperiences(input.savedIds, input.completedIds);
  const lines: string[] = [
    BUCKET_SHEET_TITLE,
    `House: ${summary.houseLabel}`,
    `Season: ${summary.seasonLabel}`,
    `Guests: ${summary.guests}`,
    `Sleep cap: ${summary.sleepCap}`,
    `Day pace: ${summary.dayPace}`,
    '',
    'Saved and checked',
    'Icons: ★ saved must-do, ✓ checked off',
  ];
  if (listed.length === 0) {
    lines.push('None yet.');
  }
  for (const experience of listed) {
    const icons = [saved.has(experience.id) ? '★' : '', completed.has(experience.id) ? '✓' : ''].filter(Boolean).join(' ');
    lines.push(`${icons} ${experience.title}`);
    const badge = experienceGateBadge(experience, season);
    if (badge) lines.push(`  Caution: ${badge}. ${experience.gateNote}`);
    lines.push(`Map: ${experience.mapsUrl}`);
  }
  lines.push('', 'Seasonal road-gate cautions');
  if (summary.gateCautions.length === 0) {
    lines.push('None in the saved list.');
  }
  for (const caution of summary.gateCautions) {
    lines.push(`- ${caution.title}: ${caution.badge}. ${caution.note}`);
  }
  lines.push('', 'Launch', summary.launch, '', 'Recovery', summary.recovery, '', 'Wish', note || 'none', '', 'Seasonal Road-Gate & Natural-Water Safety', BUCKET_SAFETY_NOTICE);
  return lines.join('\n');
}

function parseBucketState(raw: string, house: BucketHouseScope): BucketListState | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (record.v !== BUCKET_STORAGE_VERSION) return null;
    if (record.house !== house) return null;
    return {
      v: BUCKET_STORAGE_VERSION,
      house,
      savedIds: sanitizeIds(record.savedIds),
      completedIds: sanitizeIds(record.completedIds),
      guests: readGuests(house, record.guests),
      effort: normalizeBucketEffort(record.effort),
      season: normalizeBucketSeason(record.season),
      note: scrubBucketNote(record.note, house),
    };
  } catch {
    return null;
  }
}

export function loadBucketState(store: BucketStorage | null | undefined, house: unknown): BucketListState {
  const scope = normalizeBucketHouse(house);
  const empty = emptyBucketState(scope);
  if (!store) return empty;
  try {
    const raw = store.getItem(bucketStorageKey(scope));
    if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_BUCKET_STORAGE_CHARS) return empty;
    return parseBucketState(raw, scope) ?? empty;
  } catch {
    return empty;
  }
}

export function saveBucketState(store: BucketStorage | null | undefined, state: BucketListState): BucketListState {
  const house = normalizeBucketHouse(state.house);
  const clean: BucketListState = {
    v: BUCKET_STORAGE_VERSION,
    house,
    savedIds: sanitizeIds(state.savedIds),
    completedIds: sanitizeIds(state.completedIds),
    guests: state.guests === undefined ? defaultGuests(house) : clampBucketGuests(house, state.guests),
    effort: normalizeBucketEffort(state.effort),
    season: normalizeBucketSeason(state.season),
    note: scrubBucketNote(state.note, house),
  };
  if (!store) return clean;
  try {
    store.setItem(bucketStorageKey(house), JSON.stringify(clean));
  } catch {
    return clean;
  }
  return clean;
}

export function resetBucketState(store: BucketStorage | null | undefined, house: unknown): BucketListState {
  const scope = normalizeBucketHouse(house);
  if (store) {
    try {
      store.removeItem(bucketStorageKey(scope));
    } catch {
      return emptyBucketState(scope);
    }
  }
  return emptyBucketState(scope);
}
