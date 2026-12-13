/**
 * Provo River fly fishing, shoreline access, and licensing planner.
 *
 * Sleep caps come only from `SLEEPS` and `SLEEPS_TOGETHER`. Together is the
 * River House plus the Ranch House. The Lindon House is a separate stay.
 * Check-in and check-out are read from `houseStay`. Quiet hours are read from
 * `quietHoursSentence` — `house-stay` publishes the clock inside house rules,
 * not as its own export. `HouseId` is the same stay id `house-stay` uses; that
 * module does not re-export it.
 *
 * Map links are Google search URLs. Published copy does not invent a fee, a
 * phone number, a street address, a shop hour, a rating, or a booking pitch.
 * Pure functions never touch the DOM. Plans persist under
 * `uml-provo-river-angling-v1:<house>`.
 */

import { quietHoursSentence } from './house-rules';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import type { HouseId } from './market/types';

export type { HouseId };
export type AnglingHouseScope = HouseId | 'together';

export const ANGLING_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export const ANGLING_SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type AnglingSeason = (typeof ANGLING_SEASONS)[number];

export const ANGLING_STYLES = ['beginner_guided', 'self_guided_wade', 'shore_family', 'dawn_patrol'] as const;
export type AnglingStyle = (typeof ANGLING_STYLES)[number];

export const ANGLING_REACH_IDS = ['lower-provo', 'middle-provo', 'reservoir-shore', 'high-canyon'] as const;
export type AnglingReachId = (typeof ANGLING_REACH_IDS)[number];

export const ANGLING_CHECK_IDS = [
  'license',
  'flow',
  'wading_belt',
  'grippy_soles',
  'partner',
  'clean_drain_dry',
  'wet_hands',
  'redds',
  'public_access',
  'layers',
  'soak',
] as const;
export type AnglingCheckId = (typeof ANGLING_CHECK_IDS)[number];
export type AnglingChecklist = Record<AnglingCheckId, boolean>;

/** Missing or out-of-range months land on the summer canyon window. */
export const ANGLING_SEASON_FALLBACK: AnglingSeason = 'summer';
export const ANGLING_DEFAULT_STYLE: AnglingStyle = 'shore_family';
export const ANGLING_DEFAULT_ANGLERS = 4;

export const ANGLING_STORAGE_PREFIX = 'uml-provo-river-angling-v1';
export const ANGLING_STORAGE_VERSION = 1;
export const ANGLING_STORAGE_LIMIT = 20000;
export const ANGLING_NOTE_LIMIT = 800;

export const ANGLING_SHEET_TITLE = "Angler's Day Sheet";
export const ANGLING_GUIDE_KICKER = 'Guest angling planner';
export const ANGLING_GUIDE_HEADING = 'Provo River fly fishing, shoreline access, and licensing';
export const ANGLING_COPY_LABEL = "Copy Angler's Day Sheet";
export const ANGLING_RESET_LABEL = 'Reset this house';

export const ANGLING_LICENSE_NOTICE =
  'Utah DWR Fishing License: A Utah fishing license is required for anglers aged 12+ on Utah public waters. Verify current license options, creel and artificial-fly regulations, and seasonal closures directly with the Utah Division of Wildlife Resources at wildlife.utah.gov.';

export const ANGLING_WADING_NOTICE =
  'Water Flow and Wading Safety: High spring runoff currents can be swift and dangerously cold. Check live river-flow conditions before wading, wear a wading belt and grippy soles, never wade alone in fast water, and watch for cold-water shock year-round on tailwaters.';

export const ANGLING_STEWARDSHIP_NOTICE =
  'Clean, Drain, Dry and Redd Stewardship: Respect Utah aquatic invasive species with Clean, Drain, Dry gear checks. Practice gentle wet-hand catch-and-release, and avoid stepping on gravel spawning beds (redds) in fall and spring.';

export const ANGLING_NOTICES = [ANGLING_LICENSE_NOTICE, ANGLING_WADING_NOTICE, ANGLING_STEWARDSHIP_NOTICE] as const;

export const ANGLING_HOUSE_LABEL: Record<AnglingHouseScope, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
  together: 'River House + Ranch House',
};

export type AnglingSeasonGuide = {
  id: AnglingSeason;
  label: string;
  span: string;
  detail: string;
};

export const ANGLING_SEASON_GUIDE: Record<AnglingSeason, AnglingSeasonGuide> = {
  winter: {
    id: 'winter',
    label: 'Winter',
    span: 'December through February',
    detail:
      'Winter midday tailwater windows are the honest plan. Banks ice up, so step carefully and skip a dark start. High-canyon roads are a summer route and stay out of the winter plan. Cold-water shock is a year-round tailwater risk.',
  },
  spring: {
    id: 'spring',
    label: 'Spring',
    span: 'March through May',
    detail:
      'High spring runoff currents can be swift and dangerously cold. Treat wading as a caution and use the Deer Creek or Jordanelle shoreline as the backup. Give gravel spawning beds room in spring.',
  },
  summer: {
    id: 'summer',
    label: 'Summer',
    span: 'June through August',
    detail:
      'Summer on the canyon is an early-morning and evening rhythm, before the day heats up. High-canyon streams are a summer option only, and only with the seasonal-access caveat: confirm the high road is open before you drive.',
  },
  autumn: {
    id: 'autumn',
    label: 'Autumn',
    span: 'September through November',
    detail:
      'Autumn brings cooler flows. Spawning-bed stewardship comes first: do not step on gravel redds. High-canyon access is seasonal and can close as snow returns.',
  },
};

export type AnglingStyleGuide = {
  id: AnglingStyle;
  label: string;
  detail: string;
};

export const ANGLING_STYLE_GUIDE: Record<AnglingStyle, AnglingStyleGuide> = {
  beginner_guided: {
    id: 'beginner_guided',
    label: 'Beginner guided',
    detail:
      'A first day on public water with a Utah-licensed guide you arrange yourself. Confirm the license, creel, and artificial-fly rules on the Utah Division of Wildlife Resources site. This stay does not sell trips.',
  },
  self_guided_wade: {
    id: 'self_guided_wade',
    label: 'Self-guided wade',
    detail:
      'Experienced wading on public water. Wear a wading belt and grippy soles, check the live river flow before you step in, and never wade alone in fast water.',
  },
  shore_family: {
    id: 'shore_family',
    label: 'Shore and family',
    detail:
      'Bank and shoreline fishing for a mixed group. Keep children out of fast current. Anglers aged 12 and older still need a Utah fishing license. Stay on public access points.',
  },
  dawn_patrol: {
    id: 'dawn_patrol',
    label: 'Dawn patrol',
    detail:
      'An early canyon start, and a summer evening window when the day runs hot. Winter banks ice up, so use the midday tailwater window instead of a dark start. Quiet hours still apply back at the house.',
  },
};

export type AnglingReach = {
  id: AnglingReachId;
  name: string;
  area: string;
  summary: string;
  seasonNote: string;
  mapQuery: string;
  mapUrl: string;
};

export type AnglingCheckItem = {
  id: AnglingCheckId;
  label: string;
  detail: string;
};

export type AnglingStayClock = {
  checkIn: string;
  checkOut: string;
  quietHours: string;
};

export type AnglingStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

export type AnglingPlan = {
  v: typeof ANGLING_STORAGE_VERSION;
  house: AnglingHouseScope;
  season: AnglingSeason;
  style: AnglingStyle;
  reachIds: AnglingReachId[];
  anglers: number;
  checklist: AnglingChecklist;
  note: string;
};

export type LoadedAnglingPlan = {
  saved: boolean;
  plan: AnglingPlan;
};

const STAY_IDS: Record<AnglingHouseScope, readonly HouseId[]> = {
  river: ['river'],
  ranch: ['ranch'],
  lindon: ['lindon'],
  together: ['river', 'ranch'],
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

const CHECK_COPY: Record<Exclude<AnglingCheckId, 'soak'>, { label: string; detail: string }> = {
  license: {
    label: 'Utah DWR license plan',
    detail:
      'Anglers aged 12 and older need a Utah fishing license on public water. Verify options, creel, and artificial-fly rules at wildlife.utah.gov.',
  },
  flow: {
    label: 'Live flow checked',
    detail: 'Read the live river flow before anyone wades. High spring runoff can be swift and dangerously cold.',
  },
  wading_belt: {
    label: 'Wading belt',
    detail: 'One wading belt for each angler who steps into the current.',
  },
  grippy_soles: {
    label: 'Grippy soles',
    detail: 'Grippy soles for slick rock and icy banks.',
  },
  partner: {
    label: 'Wade with a partner',
    detail: 'Never wade alone in fast water.',
  },
  clean_drain_dry: {
    label: 'Clean, Drain, Dry',
    detail: 'Utah aquatic invasive species check. Clean, drain, and dry gear before the next water.',
  },
  wet_hands: {
    label: 'Wet-hand release',
    detail: 'Gentle wet-hand catch-and-release. Keep the fish in the water.',
  },
  redds: {
    label: 'Redd stewardship',
    detail: 'Stay off gravel spawning beds in fall and spring.',
  },
  public_access: {
    label: 'Public access only',
    detail: 'Signed corridors and public access points. Never cross neighboring private lots.',
  },
  layers: {
    label: 'Dry layers',
    detail: 'A dry layer for cold-water shock on tailwaters, in every season.',
  },
};

const WRONG_AMENITY: Record<AnglingHouseScope, readonly string[]> = {
  river: [
    'fenced lawn',
    'fenced yard',
    'pool table',
    'arcade cabinet',
    'arcade',
    'detached casita',
    'casita',
    'pergola hot tub',
    'pergola',
    'covered front porch',
    'covered porch',
    'stone fireplace',
    'brick fireplace hearth',
    'brick fireplace',
    'game room',
    'barbecue grill',
    'lindon house',
  ],
  ranch: [
    'barrel sauna',
    'sauna',
    'river frontage',
    'riverfront',
    'river bank',
    'riverbank',
    'electric vehicle charger',
    'electric vehicle',
    'ev chargers',
    'ev charger',
    'septic',
    'heated game garage',
    'game garage',
    'main lodge',
    'recreation wing',
    'covered front porch',
    'covered porch',
    'stone fireplace',
    'game room',
    'lindon house',
  ],
  lindon: [
    'swimming suit',
    'swim suit',
    'swimsuit',
    'swimwear',
    'pergola hot tub',
    'hot tub',
    'barrel sauna',
    'sauna',
    'river frontage',
    'riverfront',
    'river bank',
    'riverbank',
    'game room',
    'pool table',
    'arcade cabinet',
    'arcade',
    'heated game garage',
    'game garage',
    'pergola',
    'detached casita',
    'casita',
    'brick fireplace hearth',
    'brick fireplace',
    'septic',
    'electric vehicle charger',
    'electric vehicle',
    'ev chargers',
    'ev charger',
    'main lodge',
    'recreation wing',
  ],
  together: ['lindon house', 'covered front porch', 'covered porch', 'stone fireplace', 'game room', 'barbecue grill'],
};

type ReachSeed = Omit<AnglingReach, 'mapUrl'>;

const REACH_SEEDS: readonly ReachSeed[] = [
  {
    id: 'lower-provo',
    name: 'Lower Provo Canyon public access',
    area: 'Provo Canyon / Vivian Park',
    summary:
      'Public access along the Lower Provo River in Provo Canyon, including the Vivian Park corridor. Stay on signed public access and the parkway corridor. Never cross neighboring private lots.',
    seasonNote: 'A year-round public reach when the flow is safe. Winter favors a midday window. Spring runoff can make wading a poor idea.',
    mapQuery: 'Lower Provo River public access Vivian Park Provo Canyon Utah',
  },
  {
    id: 'middle-provo',
    name: 'Middle Provo tailwater',
    area: 'Below Jordanelle',
    summary:
      'The Middle Provo River tailwater below Jordanelle. The tailwater stays cold year-round. Check the live flow, wear a wading belt and grippy soles, and never wade alone in fast water.',
    seasonNote: 'Winter midday windows are the safer tailwater plan when banks are icy. Cold-water shock is a year-round risk.',
    mapQuery: 'Middle Provo River tailwater below Jordanelle Utah',
  },
  {
    id: 'reservoir-shore',
    name: 'Deer Creek / Jordanelle shoreline',
    area: 'Provo Canyon and Heber valley reservoirs',
    summary:
      'Shoreline fishing at Deer Creek and Jordanelle when the river is high or fast. This is a bank plan. Clean, drain, and dry gear before the next water.',
    seasonNote:
      'The spring runoff backup. Reservoir water stays cold. Confirm current regulations on the Utah Division of Wildlife Resources site.',
    mapQuery: 'Deer Creek Reservoir Jordanelle Reservoir shoreline Utah',
  },
  {
    id: 'high-canyon',
    name: 'High-canyon summer streams',
    area: 'Upper Provo / Mirror Lake Highway',
    summary:
      'Upper Provo and high-mountain streams along the Mirror Lake Highway. Seasonal access only. Snow can close the high road outside the summer window. Confirm the road is open before you drive. This planner does not list hours.',
    seasonNote:
      'Seasonal-access caveat: treat this reach as a summer plan. Autumn can close early. Winter and spring are not the driving plan.',
    mapQuery: 'Upper Provo River Mirror Lake Highway Utah',
  },
];

const REACH_ID_SET = new Set<string>(ANGLING_REACH_IDS);

export function anglingMapSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query: query.trim() });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export const ANGLING_REACHES: readonly AnglingReach[] = REACH_SEEDS.map((seed) => ({
  ...seed,
  mapUrl: anglingMapSearchUrl(seed.mapQuery),
}));

export function resolveAnglingHouse(value: unknown): AnglingHouseScope {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

export function anglingStayHouses(house: unknown): readonly HouseId[] {
  return STAY_IDS[resolveAnglingHouse(house)];
}

export function monthToAnglingSeason(month?: number | null): AnglingSeason {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return ANGLING_SEASON_FALLBACK;
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'autumn';
}

export function resolveAnglingSeason(value: unknown, month?: number | null): AnglingSeason {
  if (value === 'winter' || value === 'spring' || value === 'summer' || value === 'autumn') return value;
  return monthToAnglingSeason(month);
}

export function resolveAnglingStyle(value: unknown): AnglingStyle {
  if (value === 'beginner_guided' || value === 'self_guided_wade' || value === 'shore_family' || value === 'dawn_patrol') {
    return value;
  }
  return ANGLING_DEFAULT_STYLE;
}

export function anglingSleepCap(house: unknown): number {
  const scope = resolveAnglingHouse(house);
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function clampAnglers(house: unknown, anglers: unknown): number {
  const cap = anglingSleepCap(house);
  if (typeof anglers !== 'number' || !Number.isFinite(anglers)) return 1;
  const raw = Math.trunc(anglers);
  if (raw < 1) return 1;
  if (raw > cap) return cap;
  return raw;
}

export function anglingStayClock(house: unknown): AnglingStayClock {
  const ids = anglingStayHouses(house);
  return {
    checkIn: sharedStayValue(ids, (id) => houseStay(id).checkIn),
    checkOut: sharedStayValue(ids, (id) => houseStay(id).checkOut),
    quietHours: sharedStayValue(ids, (id) => quietHoursSentence(id)),
  };
}

export function anglingStayClockLine(house: unknown): string {
  const clock = anglingStayClock(house);
  return `Check-in ${clock.checkIn}. Check-out ${clock.checkOut}. ${clock.quietHours}`;
}

export function anglingBaseCamp(house: unknown): string {
  const scope = resolveAnglingHouse(house);
  if (scope === 'river') {
    return 'The River House is in Provo Canyon at Vivian Park, along the Provo River corridor. Dry rods, waders, and boots in the heated game garage. Warm up after the river in the hot tub and the barrel sauna. Respect canyon quiet hours. Stay on public access points and signed corridors. Never cross neighboring private lots.';
  }
  if (scope === 'ranch') {
    return 'The Ranch House is in the Lindon foothills, a quick drive into Provo Canyon. Soak after the river in the pergola hot tub. Rest in the detached casita or by the brick fireplace hearth. Air rods, waders, and boots on the fenced lawn. Fish from public canyon access and reservoir shorelines.';
  }
  if (scope === 'lindon') {
    return 'The Lindon House is in the Lindon valley, a quick run up Provo Canyon. Rinse and dry rods and boots on the covered porch and in the fenced yard. Warm up inside at the stone fireplace. Fish from public canyon access and reservoir shorelines.';
  }
  return 'This stay pairs the River House and the Ranch House only. The Lindon House is not part of this stay. From the River House in Provo Canyon at Vivian Park, dry rods, waders, and boots in the heated game garage, then warm up in the hot tub and the barrel sauna. Stay on public access points and signed corridors. Never cross neighboring private lots. From the Ranch House in the Lindon foothills, soak in the pergola hot tub, rest in the detached casita or by the brick fireplace hearth, and air gear on the fenced lawn.';
}

export function anglingChecks(house: unknown): readonly AnglingCheckItem[] {
  const scope = resolveAnglingHouse(house);
  return ANGLING_CHECK_IDS.flatMap((id) => {
    if (id === 'soak') {
      const soak = soakCheck(scope);
      return soak ? [soak] : [];
    }
    return [{ id, label: CHECK_COPY[id].label, detail: CHECK_COPY[id].detail }];
  });
}

export function anglingStorageKey(house: unknown): string {
  return `${ANGLING_STORAGE_PREFIX}:${resolveAnglingHouse(house)}`;
}

export function emptyAnglingChecklist(): AnglingChecklist {
  return {
    license: false,
    flow: false,
    wading_belt: false,
    grippy_soles: false,
    partner: false,
    clean_drain_dry: false,
    wet_hands: false,
    redds: false,
    public_access: false,
    layers: false,
    soak: false,
  };
}

export function defaultAnglingPlan(house: unknown, month?: number | null): AnglingPlan {
  const scope = resolveAnglingHouse(house);
  return {
    v: ANGLING_STORAGE_VERSION,
    house: scope,
    season: monthToAnglingSeason(month),
    style: ANGLING_DEFAULT_STYLE,
    reachIds: [],
    anglers: clampAnglers(scope, ANGLING_DEFAULT_ANGLERS),
    checklist: emptyAnglingChecklist(),
    note: '',
  };
}

export function scrubAnglingNote(house: unknown, value: unknown, max = ANGLING_NOTE_LIMIT): string {
  const scope = resolveAnglingHouse(house);
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max >= 0 ? max : ANGLING_NOTE_LIMIT;
  if (limit === 0) return '';
  let text = value.replace(/[\u0000-\u001F\u007F\u200B-\u200D\uFEFF]/g, ' ');
  const dollar = String.fromCharCode(36);
  const rules: RegExp[] = [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /\+\d{10,15}\b/g,
    /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\(\d{3}\)\s*\d{3}[-.\s]\d{4}/g,
    /\b801-\d{0,7}\b/g,
    new RegExp(`${'\\'}${dollar}\\s?\\d[\\d,]*(?:[.,]\\d{2})?`, 'g'),
    /\b\d[\d,]*(?:[.,]\d{2})?\s*(?:dollars|usd)\b/gi,
    /\busd\s*\d[\d,]*(?:[.,]\d{2})?\b/gi,
    new RegExp(`${'\\'}${dollar}`, 'g'),
    /\bwi-?fi\s+pass(?:word|code)\s*[:=]?\s*\S+/gi,
    /\bdoor[-\s]*codes?\s*[:=#]?\s*[A-Z0-9-]{2,16}/gi,
    /\bpass(?:words?|codes?)\s*[:=]?\s*\S+/gi,
    /\bwi-?fi\b/gi,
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

export function prepareAnglingPlan(input: unknown, month?: number | null): AnglingPlan {
  const scope = resolveAnglingHouse(readField(input, 'house'));
  if (!input || typeof input !== 'object' || Array.isArray(input)) return defaultAnglingPlan(scope, month);
  const anglersField = readField(input, 'anglers');
  return {
    v: ANGLING_STORAGE_VERSION,
    house: scope,
    season: resolveAnglingSeason(readField(input, 'season'), month),
    style: resolveAnglingStyle(readField(input, 'style')),
    reachIds: normalizeReachIds(readField(input, 'reachIds')),
    anglers: clampAnglers(scope, anglersField === undefined ? ANGLING_DEFAULT_ANGLERS : anglersField),
    checklist: normalizeChecklist(scope, readField(input, 'checklist')),
    note: scrubAnglingNote(scope, readField(input, 'note')),
  };
}

export function toggleAnglingReach(plan: AnglingPlan, id: string): AnglingPlan {
  if (!REACH_ID_SET.has(id)) return plan;
  const reachId = id as AnglingReachId;
  const reachIds = plan.reachIds.includes(reachId)
    ? plan.reachIds.filter((item) => item !== reachId)
    : [...plan.reachIds, reachId];
  return { ...plan, reachIds };
}

export function toggleAnglingCheck(plan: AnglingPlan, id: string): AnglingPlan {
  if (!(ANGLING_CHECK_IDS as readonly string[]).includes(id)) return plan;
  const checkId = id as AnglingCheckId;
  if (checkId === 'soak' && plan.house === 'lindon') return plan;
  return { ...plan, checklist: { ...plan.checklist, [checkId]: !plan.checklist[checkId] } };
}

export function formatAnglersDaySheet(input?: unknown, month?: number | null): string {
  const plan = prepareAnglingPlan(input, month);
  const season = ANGLING_SEASON_GUIDE[plan.season];
  const style = ANGLING_STYLE_GUIDE[plan.style];
  const cap = anglingSleepCap(plan.house);
  const saved = plan.reachIds.flatMap((id) => {
    const reach = ANGLING_REACHES.find((item) => item.id === id);
    return reach ? [reach] : [];
  });
  const lines = [
    ANGLING_SHEET_TITLE,
    `House: ${ANGLING_HOUSE_LABEL[plan.house]}`,
    `Stay: ${anglingStayClockLine(plan.house)}`,
    'Base camp',
    anglingBaseCamp(plan.house),
    `Season: ${season.label}`,
    season.span,
    season.detail,
    `Style: ${style.label}`,
    style.detail,
    `Anglers: ${plan.anglers}`,
    `Overnight cap: ${cap}`,
    '',
    'Water reaches',
  ];
  if (saved.length === 0) {
    lines.push('None chosen yet.');
  } else {
    for (const reach of saved) {
      lines.push(`- ${reach.name}`, `  ${reach.area}`, `  ${reach.summary}`, `  ${reach.seasonNote}`, `  Map: ${reach.mapUrl}`);
    }
  }
  lines.push('', 'Gear and stewardship');
  for (const item of anglingChecks(plan.house)) {
    lines.push(`- ${item.label}: ${plan.checklist[item.id] ? 'packed' : 'still to pack'}`);
  }
  lines.push('', 'Safety, licensing, and stewardship', ...ANGLING_NOTICES, '', 'Group note', plan.note || 'None yet.');
  return lines.join('\n');
}

export function anglingPublishedCorpus(house: unknown): string {
  const scope = resolveAnglingHouse(house);
  return [
    ANGLING_HOUSE_LABEL[scope],
    ANGLING_GUIDE_HEADING,
    ANGLING_COPY_LABEL,
    ANGLING_RESET_LABEL,
    anglingBaseCamp(scope),
    anglingStayClockLine(scope),
    ...ANGLING_SEASONS.flatMap((id) => [
      ANGLING_SEASON_GUIDE[id].label,
      ANGLING_SEASON_GUIDE[id].span,
      ANGLING_SEASON_GUIDE[id].detail,
    ]),
    ...ANGLING_STYLES.flatMap((id) => [ANGLING_STYLE_GUIDE[id].label, ANGLING_STYLE_GUIDE[id].detail]),
    ...ANGLING_REACHES.flatMap((reach) => [reach.name, reach.area, reach.summary, reach.seasonNote, reach.mapQuery, reach.mapUrl]),
    ...anglingChecks(scope).flatMap((item) => [item.label, item.detail]),
    ...ANGLING_NOTICES,
    formatAnglersDaySheet(defaultAnglingPlan(scope, 1)),
    formatAnglersDaySheet(defaultAnglingPlan(scope, 4)),
    formatAnglersDaySheet(defaultAnglingPlan(scope, 7)),
    formatAnglersDaySheet(defaultAnglingPlan(scope, 10)),
  ].join('\n');
}

export function anglingPublishIssues(text: string): string[] {
  const dollar = String.fromCharCode(36);
  const price = new RegExp(`${'\\'}${dollar}|\\b(?:dollars|usd)\\b`, 'i');
  const phone = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|\b801-\d|\+\d{10,15}\b/;
  const rating = /\b\d(?:\.\d{1,2})?\s*[- ]?\s*stars?\b|\bstar\s+ratings?\b|\brated\s+\d/i;
  const booking = /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i;
  const secret = /\bdoor[-\s]*codes?\b|\bwi-?fi\b|\bpass(?:words?|codes?)\b/i;
  const address = /\b\d{1,5}\s+[A-Za-z0-9.'-]+\s+(?:street|st|avenue|ave|road|rd|drive|dr|circle|cir|lane|ln|way|court|ct)\b/i;
  const shopHours = /\b(?:open daily|closes at|opens at|shop hours|store hours)\b/i;
  const problems: string[] = [];
  if (price.test(text)) problems.push('price');
  if (phone.test(text)) problems.push('phone');
  if (rating.test(text)) problems.push('rating');
  if (booking.test(text)) problems.push('booking');
  if (secret.test(text)) problems.push('secret');
  if (address.test(text)) problems.push('address');
  if (shopHours.test(text)) problems.push('shop-hours');
  return problems;
}

export function loadAnglingPlan(
  storage: AnglingStorage | null | undefined,
  house: unknown,
  month?: number | null,
): LoadedAnglingPlan {
  const scope = resolveAnglingHouse(house);
  const fallback = defaultAnglingPlan(scope, month);
  if (!storage) return { saved: false, plan: fallback };
  let raw: string | null;
  try {
    raw = storage.getItem(anglingStorageKey(scope));
  } catch {
    return { saved: false, plan: fallback };
  }
  if (typeof raw !== 'string' || raw.trim() === '' || raw.length > ANGLING_STORAGE_LIMIT) {
    return { saved: false, plan: fallback };
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { saved: false, plan: fallback };
    const record = parsed as Record<string, unknown>;
    if (record.v !== ANGLING_STORAGE_VERSION || record.house !== scope) return { saved: false, plan: fallback };
    return { saved: true, plan: prepareAnglingPlan(record, month) };
  } catch {
    return { saved: false, plan: fallback };
  }
}

export function saveAnglingPlan(
  storage: AnglingStorage | null | undefined,
  input: unknown,
  month?: number | null,
): AnglingPlan {
  const plan = prepareAnglingPlan(input, month);
  if (!storage) return plan;
  const payload = JSON.stringify(plan);
  if (payload.length > ANGLING_STORAGE_LIMIT) return plan;
  try {
    storage.setItem(anglingStorageKey(plan.house), payload);
  } catch {
    // The planner still works on screen when storage is blocked.
  }
  return plan;
}

export function resetAnglingPlan(
  storage: AnglingStorage | null | undefined,
  house: unknown,
  month?: number | null,
): AnglingPlan {
  const scope = resolveAnglingHouse(house);
  const next = defaultAnglingPlan(scope, month);
  if (!storage) return next;
  try {
    storage.removeItem(anglingStorageKey(scope));
  } catch {
    // The screen still returns to a clean plan for this house.
  }
  return next;
}

function soakCheck(house: AnglingHouseScope): AnglingCheckItem | null {
  if (house === 'lindon') return null;
  if (house === 'river') {
    return {
      id: 'soak',
      label: 'Swimwear for the soak',
      detail: 'A change for the hot tub and barrel sauna warm-up after the river.',
    };
  }
  if (house === 'ranch') {
    return {
      id: 'soak',
      label: 'Swimwear for the soak',
      detail: 'A change for the pergola hot tub after the river.',
    };
  }
  return {
    id: 'soak',
    label: 'Swimwear for the soak',
    detail: 'A change for the River House hot tub and barrel sauna, and for the Ranch House pergola hot tub.',
  };
}

function sharedStayValue(ids: readonly HouseId[], pick: (id: HouseId) => string): string {
  const parts = ids.map((id) => ({ id, value: pick(id).trim() })).filter((part) => part.value.length > 0);
  const unique = [...new Set(parts.map((part) => part.value))];
  if (unique.length === 1) return unique[0] ?? '';
  return parts.map((part) => `${HOUSE_NAME[part.id]} ${part.value}`).join('. ');
}

function readField(input: unknown, key: string): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return undefined;
  return (input as Record<string, unknown>)[key];
}

function normalizeReachIds(value: unknown): AnglingReachId[] {
  if (!Array.isArray(value)) return [];
  const ids: AnglingReachId[] = [];
  for (const item of value) {
    if (typeof item !== 'string' || !REACH_ID_SET.has(item) || ids.includes(item as AnglingReachId)) continue;
    ids.push(item as AnglingReachId);
  }
  return ids;
}

function normalizeChecklist(house: AnglingHouseScope, value: unknown): AnglingChecklist {
  const next = emptyAnglingChecklist();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return next;
  const record = value as Record<string, unknown>;
  for (const id of ANGLING_CHECK_IDS) {
    if (id === 'soak' && house === 'lindon') {
      next.soak = false;
      continue;
    }
    next[id] = record[id] === true;
  }
  return next;
}

function phrasePattern(phrase: string): RegExp {
  const body = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`\\b${body}s?\\b`, 'gi');
}

function cleanSpaces(text: string): string {
  return text.replace(/\s+/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
}
