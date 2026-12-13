/**
 * Honeymoon, anniversary, and couples' weekend escape plans.
 *
 * Sleep counts come from `SLEEPS` and `SLEEPS_TOGETHER`. Check-in, check-out,
 * and quiet hours come from the published stay and `quietHoursSentence`.
 * Heat, hearth, yard, and river lines are cited from the house catalog, so a
 * sauna stays on the River House, a pergola stays on the Ranch, and the Lindon
 * House never grows a soak.
 *
 * Corridor cards are map searches. They do not invent a menu, a street address,
 * a phone number, a price, a star rating, or a set of shop hours. The sheet is
 * a note for the couple. It does not hold a table.
 *
 * Persistence goes through a Storage-shaped adapter and swallows quota and
 * privacy errors. Corrupt JSON is ignored.
 */

import { houseProfile } from './house-catalog';
import { quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

export const COUPLES_RETREAT_STORAGE_PREFIX = 'uml-couples-retreat-v1';
export const COUPLES_STORAGE_MAX = 8000;

export const COUPLES_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type CouplesHouse = (typeof COUPLES_HOUSES)[number];

export const COUPLES_THEMES = [
  'mountain_wellness',
  'canyon_dining_and_art',
  'winter_fireside_ski',
  'scenic_drives_and_trails',
] as const;
export type CouplesTheme = (typeof COUPLES_THEMES)[number];

export const COUPLES_SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type CouplesSeason = (typeof COUPLES_SEASONS)[number];

export const COUPLES_THEME_LABEL: Record<CouplesTheme, string> = {
  mountain_wellness: 'Mountain wellness',
  canyon_dining_and_art: 'Canyon dining & art',
  winter_fireside_ski: 'Winter fireside & ski',
  scenic_drives_and_trails: 'Scenic drives & trails',
};

export const COUPLES_SEASON_LABEL: Record<CouplesSeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
};

export const COUPLES_HOUSE_LABEL: Record<CouplesHouse, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River House + Utah Mountain Ranch',
};

export const MILESTONE_LIMIT = 48;
export const NOTE_LIMIT = 240;

export const COUPLES_SHEET_HEADING = "Couples' Weekend Escape Sheet";

export const COUPLES_SHEET_CLOSING =
  'This sheet is a planning note for a honeymoon, anniversary, or couples weekend. It does not hold a table.';

export const COUPLES_SUNDAY_NOTICE =
  'Most local restaurants close on Sundays. Many Utah bakeries and shops do the same or shorten the day. Plan Sunday meals ahead or cook at the house, and confirm the live listing before a Sunday date night.';

export const COUPLES_MAPS_HONESTY = 'Map search only. No hours, menu, or price are listed here.';

export const DEFAULT_COUPLES_HOUSE: CouplesHouse = 'river';
export const DEFAULT_COUPLES_THEME: CouplesTheme = 'mountain_wellness';

const STORAGE_VERSION = 1;
const SOAK_HOUSES: readonly CouplesHouse[] = ['river', 'ranch', 'together'];
const PACE: Record<CouplesTheme, readonly [number, number, number]> = {
  mountain_wellness: [34, 62, 28],
  canyon_dining_and_art: [36, 84, 32],
  winter_fireside_ski: [30, 88, 26],
  scenic_drives_and_trails: [38, 76, 30],
};

export type CouplesRetreatStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type CouplesRetreatInput = {
  house?: unknown;
  theme?: unknown;
  season?: unknown;
  month?: unknown;
  checkedIds?: unknown;
  milestone?: unknown;
  note?: unknown;
};

export type CouplesRetreatDraft = {
  house: CouplesHouse;
  theme: CouplesTheme;
  season: CouplesSeason;
  checkedIds: readonly string[];
  milestone: string;
  note: string;
};

export type CouplesDayId = 'arrival' | 'signature' | 'departure';

export type CouplesDay = {
  id: CouplesDayId;
  index: 1 | 2 | 3;
  title: string;
  kicker: string;
  body: string;
  pace: number;
};

export type CouplesStopKind = 'dining' | 'overlook' | 'spa' | 'bakery' | 'art';

export type CouplesStop = {
  id: string;
  label: string;
  query: string;
  url: string;
  kind: CouplesStopKind;
  honesty: string;
};

export type CouplesCheckItem = {
  id: string;
  label: string;
  detail: string;
  checked: boolean;
};

export type CouplesPlan = {
  house: CouplesHouse;
  label: string;
  sleeps: number;
  houses: readonly HouseId[];
  theme: CouplesTheme;
  themeLabel: string;
  season: CouplesSeason;
  seasonLabel: string;
  milestone: string;
  note: string;
  checkIn: string;
  checkOut: string;
  quietHours: string;
  quietClock: string;
  sundayNotice: string;
  capacity: readonly string[];
  highlights: readonly string[];
  days: readonly [CouplesDay, CouplesDay, CouplesDay];
  stops: readonly CouplesStop[];
  checklist: readonly CouplesCheckItem[];
  sheet: string;
};

type Clocks = {
  checkIn: string;
  checkOut: string;
  quietHours: string;
  quietClock: string;
};

type StopSeed = {
  id: string;
  label: string;
  query: string;
  kind: CouplesStopKind;
  houses: readonly CouplesHouse[];
};

type CheckSeed = {
  id: string;
  label: string;
  houses: readonly CouplesHouse[];
};

const CHECK_SEEDS: readonly CheckSeed[] = [
  { id: 'sunset-layers', label: 'Sunset layers', houses: COUPLES_HOUSES },
  { id: 'swimwear', label: 'Swimwear for the soak', houses: SOAK_HOUSES },
  { id: 'camera', label: 'Camera', houses: COUPLES_HOUSES },
  { id: 'dinner-reminder', label: 'Dinner reservation reminder', houses: COUPLES_HOUSES },
  { id: 'sunday-hours', label: 'Sunday-hours check', houses: COUPLES_HOUSES },
];

const STOP_SEEDS: readonly StopSeed[] = [
  {
    id: 'dining-provo-canyon',
    label: 'Provo Canyon date-night dining',
    query: 'Provo Canyon date night dining',
    kind: 'dining',
    houses: COUPLES_HOUSES,
  },
  {
    id: 'dining-sundance',
    label: 'Sundance date-night dining',
    query: 'Sundance dining',
    kind: 'dining',
    houses: COUPLES_HOUSES,
  },
  {
    id: 'dining-heber',
    label: 'Heber date-night dining',
    query: 'Heber date night dining',
    kind: 'dining',
    houses: COUPLES_HOUSES,
  },
  {
    id: 'dining-midway',
    label: 'Midway date-night dining',
    query: 'Midway date night dining',
    kind: 'dining',
    houses: COUPLES_HOUSES,
  },
  {
    id: 'dining-provo',
    label: 'Provo date-night dining',
    query: 'Provo date night dining',
    kind: 'dining',
    houses: COUPLES_HOUSES,
  },
  {
    id: 'dining-orem',
    label: 'Orem date-night dining',
    query: 'Orem date night dining',
    kind: 'dining',
    houses: COUPLES_HOUSES,
  },
  {
    id: 'overlook-canyon',
    label: 'Provo Canyon scenic overlook',
    query: 'Provo Canyon scenic overlook',
    kind: 'overlook',
    houses: COUPLES_HOUSES,
  },
  {
    id: 'overlook-alpine',
    label: 'Alpine Loop scenic overlook',
    query: 'Alpine Loop scenic overlook',
    kind: 'overlook',
    houses: COUPLES_HOUSES,
  },
  {
    id: 'overlook-sundance',
    label: 'Sundance scenic overlook',
    query: 'Sundance scenic overlook',
    kind: 'overlook',
    houses: COUPLES_HOUSES,
  },
  {
    id: 'spa-sundance',
    label: 'Sundance spa search',
    query: 'Sundance spa',
    kind: 'spa',
    houses: COUPLES_HOUSES,
  },
  {
    id: 'spa-midway',
    label: 'Midway spa search',
    query: 'Midway spa',
    kind: 'spa',
    houses: COUPLES_HOUSES,
  },
  {
    id: 'bakery-valley',
    label: 'Utah Valley bakery search',
    query: 'Utah Valley bakery',
    kind: 'bakery',
    houses: COUPLES_HOUSES,
  },
  {
    id: 'bakery-heber',
    label: 'Heber bakery search',
    query: 'Heber bakery',
    kind: 'bakery',
    houses: COUPLES_HOUSES,
  },
  {
    id: 'art-byu',
    label: 'BYU Museum of Art',
    query: 'BYU Museum of Art',
    kind: 'art',
    houses: ['lindon'],
  },
];

const DAY_IDS: readonly CouplesDayId[] = ['arrival', 'signature', 'departure'];
const DAY_KICKERS = ['Arrive & unwind', 'Signature day', 'Slow morning'] as const;

export function isCouplesHouse(value: unknown): value is CouplesHouse {
  return typeof value === 'string' && (COUPLES_HOUSES as readonly string[]).includes(value);
}

export function isCouplesTheme(value: unknown): value is CouplesTheme {
  return typeof value === 'string' && (COUPLES_THEMES as readonly string[]).includes(value);
}

export function isCouplesSeason(value: unknown): value is CouplesSeason {
  return typeof value === 'string' && (COUPLES_SEASONS as readonly string[]).includes(value);
}

export function couplesRetreatStorageKey(house: CouplesHouse): string {
  return `${COUPLES_RETREAT_STORAGE_PREFIX}:${house}`;
}

export function couplesScope(house: CouplesHouse): HouseId[] {
  if (house === 'together') return ['river', 'ranch'];
  return [house];
}

export function couplesSleeps(house: CouplesHouse): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

/**
 * Calendar month 1–12.
 * Winter is December through February. Spring is March through May.
 * Summer is June through August. Autumn is September through November.
 * A missing or invalid month uses autumn, the canyon-color weekend.
 */
export function seasonFromMonth(month?: number): CouplesSeason {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) return 'autumn';
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'autumn';
}

export function paceLevels(theme: CouplesTheme, season: CouplesSeason): readonly [number, number, number] {
  const [arrival, signature, morning] = PACE[theme];
  if (season === 'winter') return [arrival, signature - 6, morning];
  if (season === 'summer') return [arrival, signature + 4, morning];
  return [arrival, signature, morning];
}

export function couplesMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query: query.trim() });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function sanitizeCouplesText(value: unknown, house: CouplesHouse, limit: number): string {
  if (typeof value !== 'string') return '';
  const scope = isCouplesHouse(house) ? house : DEFAULT_COUPLES_HOUSE;
  let text = value.replace(pricePattern(), ' ');
  text = text.replace(phonePattern(), ' ');
  text = text.replace(emailPattern(), ' ');
  text = text.replace(secretPattern(), ' ');
  text = text.replace(codePattern(), ' ');
  text = text.replace(bookingPattern(), ' ');
  text = text.replace(starPattern(), ' ');
  text = text.replace(crossHousePattern(scope, 'gi'), ' ');
  if (scope === 'together') text = text.replace(pairMixPattern('gi'), ' ');
  text = text.replace(/\s+[.,;:]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, limit).trim();
  if (!/[A-Za-z]/.test(text)) return '';
  if (textViolations(text, scope).length > 0) return '';
  return text;
}

export function textViolations(text: string, house: CouplesHouse): string[] {
  const issues: string[] = [];
  if (pricePattern().test(text)) issues.push('price');
  if (phonePattern().test(text)) issues.push('phone');
  if (emailPattern().test(text)) issues.push('email');
  if (secretPattern().test(text)) issues.push('secret');
  if (codePattern().test(text)) issues.push('code');
  if (bookingPattern().test(text)) issues.push('booking');
  if (starPattern().test(text)) issues.push('rating');
  if (crossHousePattern(house, 'i').test(text)) issues.push('cross-house');
  if (house === 'together' && pairMixPattern('i').test(text)) issues.push('pair-mix');
  return issues;
}

export function createCouplesRetreat(input: CouplesRetreatInput = {}): CouplesRetreatDraft {
  const house = isCouplesHouse(input.house) ? input.house : DEFAULT_COUPLES_HOUSE;
  const theme = isCouplesTheme(input.theme) ? input.theme : DEFAULT_COUPLES_THEME;
  const month = readMonth(input.month);
  const season = isCouplesSeason(input.season) ? input.season : seasonFromMonth(month);
  return {
    house,
    theme,
    season,
    checkedIds: normalizeChecked(house, input.checkedIds),
    milestone: sanitizeCouplesText(input.milestone, house, MILESTONE_LIMIT),
    note: sanitizeCouplesText(input.note, house, NOTE_LIMIT),
  };
}

export function planCouplesRetreat(input: CouplesRetreatInput = {}): CouplesPlan {
  const draft = createCouplesRetreat(input);
  ensurePublishedFacts(draft.house);
  const clocks = clocksFor(draft.house);
  const levels = paceLevels(draft.theme, draft.season);
  const days = [1, 2, 3].map((index) => buildDay(draft, clocks, levels, index as 1 | 2 | 3)) as [
    CouplesDay,
    CouplesDay,
    CouplesDay,
  ];
  const checklist = checklistFor(draft.house, draft.checkedIds);
  const plan: CouplesPlan = {
    house: draft.house,
    label: COUPLES_HOUSE_LABEL[draft.house],
    sleeps: couplesSleeps(draft.house),
    houses: couplesScope(draft.house),
    theme: draft.theme,
    themeLabel: COUPLES_THEME_LABEL[draft.theme],
    season: draft.season,
    seasonLabel: COUPLES_SEASON_LABEL[draft.season],
    milestone: draft.milestone,
    note: draft.note,
    checkIn: clocks.checkIn,
    checkOut: clocks.checkOut,
    quietHours: clocks.quietHours,
    quietClock: clocks.quietClock,
    sundayNotice: COUPLES_SUNDAY_NOTICE,
    capacity: capacityLines(draft.house),
    highlights: keepLines(draft.house, anchorsFor(draft.house)),
    days,
    stops: stopsFor(draft.house),
    checklist,
    sheet: '',
  };
  const sheet = formatSheet(plan);
  const ready = { ...plan, sheet };
  const issues = couplesCopyIssues(ready);
  if (issues.length > 0) {
    throw new Error(`${draft.house} ${draft.theme} ${draft.season}: ${issues.join(', ')}`);
  }
  return ready;
}

export function couplesCopyIssues(plan: CouplesPlan): string[] {
  const text = plan.sheet;
  const issues: string[] = [];
  const forbid = (id: string, pattern: RegExp) => {
    if (pattern.test(text)) issues.push(id);
  };
  const need = (id: string, pattern: RegExp) => {
    if (!pattern.test(text)) issues.push(id);
  };

  for (const rule of BANNED_RULES) {
    if (rule.pattern.test(text)) issues.push(rule.id);
  }
  if (!text.includes(plan.checkIn)) issues.push('check-in');
  if (!text.includes(plan.checkOut)) issues.push('check-out');
  if (!text.includes(plan.quietClock)) issues.push('quiet-clock');
  if (!text.includes(plan.quietHours)) issues.push('quiet-hours');
  if (!text.includes(COUPLES_SUNDAY_NOTICE)) issues.push('sunday');
  if (!text.includes(COUPLES_MAPS_HONESTY)) issues.push('honesty');
  if (!text.includes(COUPLES_SHEET_HEADING)) issues.push('heading');
  if (!text.includes(String(plan.sleeps))) issues.push('sleeps');
  if (plan.days.length !== 3) issues.push('days');
  need('day-1', /Day 1:/);
  need('day-2', /Signature Canyon Day & Date Night/);
  need('day-3', /Slow Mountain Morning/);
  need('layers', /Sunset layers/);
  need('camera', /\bCamera\b/);
  need('dinner', /Dinner reservation reminder/);
  need('sunday-check', /Sunday-hours check/);

  if (plan.house === 'lindon') forbid('lindon-swim', /swimwear|swimsuit/i);
  else need('swimwear', /swimwear/i);

  if (plan.house === 'river') {
    forbid('river-fenced', /\bfenced\s+(?:yard|lawn)\b/i);
    forbid('river-pool', /\bpool\s+table\b/i);
    forbid('river-casita', /\bcasita\b/i);
    forbid('river-pergola', /\bpergola\b/i);
    forbid('river-stone', /\bstone\s+fireplace\b/i);
    forbid('river-porch', /\bcovered\s+front\s+porch\b/i);
    forbid('river-lindon', /\blindon\b/i);
    forbid('river-ranch-name', /Utah Mountain Ranch/);
    need('river-tub', /\bhot tub\b/i);
    need('river-sauna', /\bbarrel sauna\b/i);
    need('river-vivian', /Vivian Park/);
    need('river-water', /Provo River/);
    need('river-lodge', /Main Lodge/);
    need('river-loop', /Alpine Loop/);
    need('river-sundance', /Sundance/);
  }

  if (plan.house === 'ranch') {
    forbid('ranch-sauna', /\bsauna\b/i);
    forbid('ranch-front', /\briverfront\b|\briver\s+frontage\b|\briver\s*bank\b/i);
    forbid('ranch-water', /Provo River/i);
    forbid('ranch-vivian', /Vivian Park/i);
    forbid('ranch-ev', /\bev\s+chargers?\b/i);
    forbid('ranch-lindon', /\blindon\b/i);
    forbid('ranch-river-name', /Provo Canyon River House|River House/i);
    forbid('ranch-stone', /\bstone\s+fireplace\b/i);
    forbid('ranch-porch', /\bcovered\s+front\s+porch\b/i);
    need('ranch-pergola', /\bpergola\b/i);
    need('ranch-tub', /\bhot tub\b/i);
    need('ranch-hearth', /brick fireplace/i);
    need('ranch-casita', /\bcasita\b/i);
    need('ranch-yard', /\bfenced\b/i);
    need('ranch-sundance', /Sundance/);
    need('ranch-valley', /Utah Valley/);
  }

  if (plan.house === 'lindon') {
    forbid('lindon-tub', /\bhot tub\b/i);
    forbid('lindon-sauna', /\bsauna\b/i);
    forbid('lindon-pergola', /\bpergola\b/i);
    forbid('lindon-casita', /\bcasita\b/i);
    forbid('lindon-barrel', /\bbarrel\b/i);
    forbid('lindon-front', /\briverfront\b|\briver\s+frontage\b|\briver\s*bank\b|Provo River|Vivian Park/i);
    forbid('lindon-ev', /\bev\s+chargers?\b/i);
    forbid('lindon-other', /Provo Canyon River House|Utah Mountain Ranch|River House/i);
    need('lindon-stone', /stone fireplace/i);
    need('lindon-coffee', /coffee/i);
    need('lindon-porch', /covered front porch/i);
    need('lindon-yard', /fenced yard/i);
    need('lindon-art', /BYU Museum of Art/);
    need('lindon-valley', /Utah Valley/);
  }

  if (plan.house === 'together') {
    forbid('pair-lindon', /\blindon\b/i);
    forbid('pair-stone', /\bstone\s+fireplace\b/i);
    forbid('pair-porch', /\bcovered\s+front\s+porch\b/i);
    need('pair-river', /Provo Canyon River House/);
    need('pair-ranch', /Utah Mountain Ranch/);
    need('pair-sauna', /\bbarrel sauna\b/i);
    need('pair-tub', /\bhot tub\b/i);
    need('pair-pergola', /\bpergola\b/i);
    need('pair-hearth', /brick fireplace/i);
    need('pair-casita', /\bcasita\b/i);
    need('pair-yard', /\bfenced\b/i);
    need('pair-vivian', /Vivian Park/);
    need('pair-water', /Provo River/);
    need('pair-lodge', /Main Lodge/);
    need('pair-loop', /Alpine Loop/);
    need('pair-sundance', /Sundance/);
    need('pair-couple', /multi-couple/i);
    need('pair-milestone', /anniversary|intimate celebration/i);
    for (const clause of clauses(text)) {
      if (/\bsauna\b/i.test(clause) && /\branch\b/i.test(clause)) issues.push('pair-mix');
    }
  }

  if ((plan.house === 'river' || plan.house === 'together') && plan.season === 'spring') {
    need('spring-river', /cold and fast/);
  }
  if ((plan.house === 'ranch' || plan.house === 'lindon') && /cold and fast/i.test(text)) issues.push('cold-leak');

  const queries = new Set(plan.stops.map((stop) => stop.query));
  for (const query of REQUIRED_QUERIES) {
    if (!queries.has(query)) issues.push(`missing-query:${query}`);
  }
  if (plan.house === 'lindon' && !queries.has('BYU Museum of Art')) issues.push('missing-query:BYU Museum of Art');
  if (plan.house !== 'lindon' && queries.has('BYU Museum of Art')) issues.push('art-leak');

  for (const stop of plan.stops) {
    if (!stop.url.startsWith('https://www.google.com/maps/search/?')) issues.push(`maps:${stop.id}`);
    try {
      const url = new URL(stop.url);
      if (`${url.origin}${url.pathname}` !== 'https://www.google.com/maps/search/') issues.push(`maps-shape:${stop.id}`);
      if (url.searchParams.get('query') !== stop.query) issues.push(`maps-query:${stop.id}`);
    } catch {
      issues.push(`maps-url:${stop.id}`);
    }
    if (/\d/.test(stop.query)) issues.push(`maps-digit:${stop.id}`);
  }

  if (plan.sheet !== formatSheet({ ...plan, sheet: '' })) issues.push('format');
  return issues;
}

export function loadCouplesRetreat(
  storage: CouplesRetreatStorage | null | undefined,
  house: CouplesHouse,
  month?: number,
): { draft: CouplesRetreatDraft; saved: boolean } {
  const fallback = createCouplesRetreat({ house, month });
  if (!storage || !isCouplesHouse(house)) return { draft: fallback, saved: false };
  let raw: string | null;
  try {
    raw = storage.getItem(couplesRetreatStorageKey(house));
  } catch {
    return { draft: fallback, saved: false };
  }
  if (typeof raw !== 'string' || !raw.trim() || raw.length > COUPLES_STORAGE_MAX) return { draft: fallback, saved: false };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { draft: fallback, saved: false };
    const record = parsed as Record<string, unknown>;
    if (record.v !== STORAGE_VERSION || record.house !== house) return { draft: fallback, saved: false };
    return { draft: createCouplesRetreat({ ...record, month }), saved: true };
  } catch {
    return { draft: fallback, saved: false };
  }
}

export function saveCouplesRetreat(storage: CouplesRetreatStorage | null | undefined, draft: CouplesRetreatDraft): void {
  if (!storage || !isCouplesHouse(draft.house)) return;
  const clean = createCouplesRetreat(draft);
  const payload = JSON.stringify({
    v: STORAGE_VERSION,
    house: clean.house,
    theme: clean.theme,
    season: clean.season,
    checkedIds: clean.checkedIds,
    milestone: clean.milestone,
    note: clean.note,
  });
  try {
    storage.setItem(couplesRetreatStorageKey(clean.house), payload);
  } catch {
    // The sheet on screen still works when storage is blocked or full.
  }
}

export function resetCouplesRetreat(
  storage: CouplesRetreatStorage | null | undefined,
  house: CouplesHouse,
  month?: number,
): CouplesRetreatDraft {
  const fresh = createCouplesRetreat({ house, month });
  if (!storage || !isCouplesHouse(house)) return fresh;
  try {
    storage.removeItem(couplesRetreatStorageKey(house));
  } catch {
    // A failed delete still returns the clean draft for the screen.
  }
  return fresh;
}

const REQUIRED_QUERIES = [
  'Provo Canyon date night dining',
  'Sundance dining',
  'Heber date night dining',
  'Midway date night dining',
  'Provo date night dining',
  'Orem date night dining',
  'Provo Canyon scenic overlook',
  'Alpine Loop scenic overlook',
  'Sundance scenic overlook',
  'Sundance spa',
  'Midway spa',
  'Utah Valley bakery',
  'Heber bakery',
] as const;

const BANNED_RULES: readonly { id: string; pattern: RegExp }[] = [
  { id: 'price', pattern: /\$|\bdollars\b|\busd\b/i },
  { id: 'phone', pattern: /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/ },
  { id: 'phone-prefix', pattern: /\b(?:801|435)[-.\s]/ },
  { id: 'email', pattern: /\b[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/ },
  { id: 'secret', pattern: /\b(?:door|gate|entry)\s+codes?\b|\bwi-?fi\b|\bpasswords?\b/i },
  { id: 'booking', pattern: /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge)\b/i },
  { id: 'rating', pattern: /\b(?:rated\s+)?\d(?:\.\d)?\s*stars?\b|\brated\s+\d(?:\.\d)?\b/i },
  {
    id: 'address',
    pattern: /\b\d+\s+[A-Za-z0-9.'-]+\s+(?:street|st|avenue|ave|road|rd|drive|dr|blvd|boulevard|circle|cir)\b/i,
  },
  { id: 'shop-hours', pattern: /\b(?:open|opens|closing|closes|closed)\s+(?:at|from|until|daily)\b/i },
];

function buildDay(draft: CouplesRetreatDraft, clocks: Clocks, levels: readonly number[], index: 1 | 2 | 3): CouplesDay {
  const lines = [
    ...themeLines(draft.house, draft.theme, index, clocks),
    ...(index === 3 ? [] : seasonLines(draft.house, draft.season, index)),
    ...(index === 1 ? quietLines(draft.house, clocks) : []),
  ];
  const body = paragraph(draft.house, lines) || paragraph(draft.house, anchorsFor(draft.house));
  return {
    id: DAY_IDS[index - 1]!,
    index,
    title: dayTitle(index, clocks.checkIn, clocks.checkOut),
    kicker: DAY_KICKERS[index - 1]!,
    body,
    pace: levels[index - 1] ?? 40,
  };
}

function dayTitle(index: 1 | 2 | 3, checkIn: string, checkOut: string): string {
  if (index === 1) return `Day 1: ${checkIn} Arrival & Unwind`;
  if (index === 2) return 'Day 2: Signature Canyon Day & Date Night';
  return `Day 3: Slow Mountain Morning & ${checkOut} Checkout`;
}

function themeLines(house: CouplesHouse, theme: CouplesTheme, day: 1 | 2 | 3, clocks: Clocks): string[] {
  if (house === 'river') return riverTheme(theme, day, clocks);
  if (house === 'ranch') return ranchTheme(theme, day, clocks);
  if (house === 'lindon') return lindonTheme(theme, day, clocks);
  return togetherTheme(theme, day, clocks);
}

function riverTheme(theme: CouplesTheme, day: 1 | 2 | 3, clocks: Clocks): string[] {
  const arrive = clocks.checkIn;
  const leave = clocks.checkOut;
  if (theme === 'mountain_wellness') {
    if (day === 1) {
      return [
        `Check-in at ${arrive} is the unwind in the Main Lodge great room.`,
        'The hot tub and barrel sauna are a contrast soak beside the Provo River at Vivian Park.',
      ];
    }
    if (day === 2) {
      return [
        'Keep the signature day gentle: canyon light at Vivian Park, then the hot tub and barrel sauna only if you are finished before quiet hours.',
        'A Sundance dining search can be the date, or a simple supper in the Main Lodge great room.',
      ];
    }
    return [
      'Leave the hot tub and barrel sauna for the evenings you already took.',
      `Slow morning coffee on the Provo River bank at Vivian Park. Check-out is ${leave}.`,
    ];
  }
  if (theme === 'canyon_dining_and_art') {
    if (day === 1) {
      return [`Check-in at ${arrive} leaves time to settle the Main Lodge great room before any canyon hop.`];
    }
    if (day === 2) {
      return [
        'Make the date a hop toward Sundance dining and the Alpine Loop overlooks, then back to Vivian Park.',
        'Confirm the live listing before you count on a table.',
      ];
    }
    return [
      `Slow morning coffee on the Provo River bank at Vivian Park. Check-out is ${leave}.`,
      'A bakery search can wait until you are down the canyon. This note does not place an order.',
    ];
  }
  if (theme === 'winter_fireside_ski') {
    if (day === 1) return [`Check-in at ${arrive} after the canyon. Warm the Main Lodge great room first.`];
    if (day === 2) {
      return [
        'Point the signature day at Sundance, then the hot tub and barrel sauna and the Main Lodge great room.',
        'Finish the soak before quiet hours.',
      ];
    }
    return [`A last quiet minute in the Main Lodge great room is enough. Check-out is ${leave}.`];
  }
  if (day === 1) {
    return [`Check-in at ${arrive}. Leave the Alpine Loop for the signature day and take the first evening at Vivian Park.`];
  }
  if (day === 2) {
    return [
      'Drive the Alpine Loop, stop for a scenic overlook, and use Sundance as the turnaround.',
      'Come back to the Provo River bank at Vivian Park.',
    ];
  }
  return [`One last look at the canyon road, then a slow morning at Vivian Park. Check-out is ${leave}.`];
}

function ranchTheme(theme: CouplesTheme, day: 1 | 2 | 3, clocks: Clocks): string[] {
  const arrive = clocks.checkIn;
  const leave = clocks.checkOut;
  if (theme === 'mountain_wellness') {
    if (day === 1) {
      return [
        `Check-in at ${arrive} opens the pergola hot tub and the brick fireplace.`,
        'The detached casita is there if you want the main rooms quiet.',
      ];
    }
    if (day === 2) {
      return ['Keep the signature day short, then return for the pergola hot tub under foothills stars and an early night by the brick fireplace.'];
    }
    return [`Slow morning with the fenced lawn in view. Check-out is ${leave}.`];
  }
  if (theme === 'canyon_dining_and_art') {
    if (day === 1) return [`Check-in at ${arrive} gives you the brick fireplace before a Utah Valley or Sundance dining search.`];
    if (day === 2) {
      return [
        'Date night is a Sundance hop or a Utah Valley dining search in Provo, Orem, Heber, or Midway.',
        'Confirm the live listing before you count on a table, then come home to the brick fireplace.',
      ];
    }
    return [`Slow morning by the brick fireplace. Check-out is ${leave}.`];
  }
  if (theme === 'winter_fireside_ski') {
    if (day === 1) {
      return [`Check-in at ${arrive} after Sundance. The brick fireplace comes first, and the pergola hot tub only if you will be done before quiet hours.`];
    }
    if (day === 2) {
      return ['Give the signature day to Sundance, then the brick fireplace and the pergola hot tub. The detached casita stays the quiet suite.'];
    }
    return [`A last minute by the brick fireplace is enough. Check-out is ${leave}.`];
  }
  if (day === 1) return [`Check-in at ${arrive}. Save the canyon drive for tomorrow. Tonight is the fenced lawn and the brick fireplace.`];
  if (day === 2) {
    return ['Take a canyon drive toward Sundance and a scenic overlook, then back to the detached casita and the fenced lawn.'];
  }
  return [`Slow morning on the fenced lawn. Check-out is ${leave}.`];
}

function lindonTheme(theme: CouplesTheme, day: 1 | 2 | 3, clocks: Clocks): string[] {
  const arrive = clocks.checkIn;
  const leave = clocks.checkOut;
  if (theme === 'mountain_wellness') {
    if (day === 1) {
      return [`Check-in at ${arrive} is the stone fireplace, the kitchen coffee station, and a sunset on the covered front porch.`];
    }
    if (day === 2) return ['Keep the signature day slow: the fenced yard, a walk, and a return to the stone fireplace.'];
    return [`Slow morning at the kitchen coffee station. Check-out is ${leave}.`];
  }
  if (theme === 'canyon_dining_and_art') {
    if (day === 1) {
      return [`Check-in at ${arrive} can stay by the stone fireplace. Utah Valley date-night dining is the outing when you are ready.`];
    }
    if (day === 2) {
      return [
        'Make the date a Utah Valley dining search in Provo or Orem, and leave time for the BYU Museum of Art.',
        'Confirm the live listing before you count on a table.',
      ];
    }
    return [`Slow morning at the kitchen coffee station. Check-out is ${leave}.`];
  }
  if (theme === 'winter_fireside_ski') {
    if (day === 1) {
      return [`Check-in at ${arrive} after a canyon ski day. The stone fireplace and the kitchen coffee station are the welcome.`];
    }
    if (day === 2) {
      return ['A Sundance ski day is a canyon drive away. Return to the stone fireplace. Keep the covered front porch to a short sunset.'];
    }
    return [`Slow morning by the stone fireplace. Check-out is ${leave}.`];
  }
  if (day === 1) {
    return [`Check-in at ${arrive}. Leave the canyon drive for tomorrow. Tonight is the covered front porch and the fenced yard.`];
  }
  if (day === 2) return ['Take a quick canyon drive toward a scenic overlook, then sunset on the covered front porch.'];
  return [`Slow morning at the kitchen coffee station, with the fenced yard as the last look. Check-out is ${leave}.`];
}

function togetherTheme(theme: CouplesTheme, day: 1 | 2 | 3, clocks: Clocks): string[] {
  const arrive = clocks.checkIn;
  const leave = clocks.checkOut;
  if (theme === 'mountain_wellness') {
    if (day === 1) {
      return [
        `Check-in at ${arrive} splits the unwind on purpose.`,
        'The Provo Canyon River House opens in the Main Lodge great room.',
        'Utah Mountain Ranch begins with the brick fireplace and the detached casita.',
      ];
    }
    if (day === 2) {
      return [
        'Keep the signature day gentle and split by house.',
        'Use the hot tub and barrel sauna at the Provo Canyon River House only if the soak ends before quiet hours.',
        'Use the pergola hot tub at Utah Mountain Ranch only if the soak ends before quiet hours.',
      ];
    }
    return [
      'Skip a last-minute soak.',
      'The barrel sauna stays at the Provo Canyon River House.',
      'The pergola hot tub stays at Utah Mountain Ranch.',
      `Check-out is ${leave} at both houses.`,
    ];
  }
  if (theme === 'canyon_dining_and_art') {
    if (day === 1) {
      return [
        `Check-in at ${arrive} leaves time to settle before a date night.`,
        'One pair starts at the Provo Canyon River House.',
        'The other pair starts at Utah Mountain Ranch.',
      ];
    }
    if (day === 2) {
      return [
        'Make the signature day the date.',
        'From the Provo Canyon River House, hop toward Sundance dining and the Alpine Loop.',
        'From Utah Mountain Ranch, choose a Utah Valley dining search.',
        'Confirm the live listing before you count on a table.',
      ];
    }
    return [
      'A bakery search can wait until you are on the road. This note does not place an order.',
      `Slow morning coffee on the Provo River bank at the Provo Canyon River House.`,
      `A brick-fireplace morning waits at Utah Mountain Ranch. Check-out is ${leave} at both houses.`,
    ];
  }
  if (theme === 'winter_fireside_ski') {
    if (day === 1) {
      return [
        `Check-in at ${arrive} follows the canyon ski day.`,
        'Warm the Main Lodge great room at the Provo Canyon River House first.',
        'Warm the brick fireplace at Utah Mountain Ranch first.',
      ];
    }
    if (day === 2) {
      return [
        'Give the signature day to Sundance.',
        'Return to the hot tub and barrel sauna at the Provo Canyon River House.',
        'Return to the brick fireplace and the pergola hot tub at Utah Mountain Ranch.',
      ];
    }
    return [
      'A quiet fireside minute is enough at both houses.',
      `Check-out is ${leave} at both houses.`,
    ];
  }
  if (day === 1) {
    return [
      `Check-in at ${arrive}. Leave the long drive for tomorrow.`,
      'Tonight at the Provo Canyon River House stays at Vivian Park.',
      'Tonight at Utah Mountain Ranch stays on the fenced lawn.',
    ];
  }
  if (day === 2) {
    return [
      'Drive the Alpine Loop from the Provo Canyon River House and stop for a scenic overlook.',
      'When you return to the Provo Canyon River House, the hot tub and barrel sauna are the contrast soak.',
      'Utah Mountain Ranch can take a canyon drive of its own, then the detached casita and the fenced lawn.',
    ];
  }
  return [
    'One last overlook, then the slow morning.',
    'Coffee waits on the Provo River bank at the Provo Canyon River House.',
    `The brick fireplace waits at Utah Mountain Ranch. Check-out is ${leave} at both houses.`,
  ];
}

function seasonLines(house: CouplesHouse, season: CouplesSeason, day: 1 | 2): string[] {
  if (house === 'river') return riverSeason(season, day);
  if (house === 'ranch') return ranchSeason(season, day);
  if (house === 'lindon') return lindonSeason(season, day);
  return togetherSeason(season, day);
}

function riverSeason(season: CouplesSeason, day: 1 | 2): string[] {
  if (season === 'winter') {
    return day === 1
      ? ['Winter canyon light is short, so keep the outing compact and the evening in the Main Lodge great room.']
      : ['Keep the canyon outing inside the short winter light.'];
  }
  if (season === 'spring') {
    return day === 1
      ? [springRiverSentence(), 'Keep sunrise coffee on solid ground at Vivian Park.']
      : ['Give the Provo River bank extra room in spring.'];
  }
  if (season === 'summer') {
    return day === 1
      ? ['Summer evenings stay bright at Vivian Park. Take sunrise coffee on the Provo River bank and finish the contrast soak early.']
      : ['Use the long evening light, and still finish before quiet hours.'];
  }
  return day === 1
    ? ['Autumn color is the reason to ride the Alpine Loop, then come back to Vivian Park with sunset layers.']
    : ['Leave time for autumn color on the return to Vivian Park.'];
}

function ranchSeason(season: CouplesSeason, day: 1 | 2): string[] {
  if (season === 'winter') {
    return day === 1
      ? ['Winter nights belong to the brick fireplace after any time under the pergola.']
      : ['Winter light favors an earlier return to the brick fireplace.'];
  }
  if (season === 'spring') {
    return day === 1
      ? ['Spring is a light layer on the fenced lawn and an easy drive toward Sundance.']
      : ['Spring is a good day for the fenced lawn after a short drive toward Sundance.'];
  }
  if (season === 'summer') {
    return day === 1
      ? ['Summer nights are the pergola hot tub under foothills stars.']
      : ['Summer evening is the pergola hot tub under foothills stars.'];
  }
  return day === 1
    ? ['Autumn color is a canyon drive toward Sundance, then the brick fireplace.']
    : ['Autumn color rides along the canyon drive toward Sundance.'];
}

function lindonSeason(season: CouplesSeason, day: 1 | 2): string[] {
  if (season === 'winter') {
    return day === 1
      ? ['Winter is fireside weather, and the stone fireplace carries the evening.']
      : ['Winter canyon light is short, so keep the drive modest.'];
  }
  if (season === 'spring') {
    return day === 1
      ? ['Spring sunset fits the covered front porch, with a layer for the fenced yard.']
      : ['Spring light belongs on the covered front porch.'];
  }
  if (season === 'summer') {
    return day === 1
      ? ['Summer evenings linger on the covered front porch. Come inside before quiet hours.']
      : ['Summer evening is for the covered front porch, then inside.'];
  }
  return day === 1
    ? ['Autumn is a canyon-color drive and a return to the stone fireplace.']
    : ['Autumn color is the reason for the canyon drive.'];
}

function togetherSeason(season: CouplesSeason, day: 1 | 2): string[] {
  if (season === 'winter') {
    return day === 1
      ? ['Winter daylight is short at both houses. Keep the celebration indoors after the early evening.']
      : ['Winter light is short, so both houses should be home early.'];
  }
  if (season === 'spring') {
    return day === 1
      ? [springRiverSentence(), 'Keep that bank visit unhurried.', 'Utah Mountain Ranch stays on the fenced lawn.']
      : ['Give the Provo River bank extra room in spring.', 'Utah Mountain Ranch can keep to the fenced lawn.'];
  }
  if (season === 'summer') {
    return day === 1
      ? [
          'Summer stars suit the pergola hot tub at Utah Mountain Ranch.',
          'At the Provo Canyon River House, take the hot tub and barrel sauna earlier so the soak ends before quiet hours.',
        ]
      : ['Summer evenings stay long. Finish before quiet hours.'];
  }
  return day === 1
    ? ['Autumn color is the Alpine Loop from the Provo Canyon River House and a canyon drive home to the brick fireplace at Utah Mountain Ranch.']
    : ['Leave time for autumn color on the drive between the houses.'];
}

function quietLines(house: CouplesHouse, clocks: Clocks): string[] {
  const clock = clocks.quietClock;
  if (house === 'river') {
    return [`Finish the hot tub and barrel sauna before quiet hours, ${clock}.`, clocks.quietHours];
  }
  if (house === 'ranch') {
    return [`Finish the pergola hot tub before quiet hours, ${clock}.`, clocks.quietHours];
  }
  if (house === 'lindon') {
    return [`Keep the covered front porch and the fenced yard quiet during ${clock}.`, clocks.quietHours];
  }
  return [
    `Finish soaks before quiet hours, ${clock}.`,
    'The barrel sauna stays at the Provo Canyon River House.',
    'The pergola hot tub stays at Utah Mountain Ranch.',
    clocks.quietHours,
  ];
}

function anchorsFor(house: CouplesHouse): string[] {
  if (house === 'river') {
    return [
      'Sunrise coffee on the Provo River bank at Vivian Park.',
      'The hot tub and barrel sauna are a contrast soak, finished before quiet hours.',
      'The Main Lodge great room holds the evening.',
      'A quick canyon hop reaches Sundance dining and the Alpine Loop.',
    ];
  }
  if (house === 'ranch') {
    return [
      'The pergola hot tub sits under foothills stars.',
      'The living room has a brick fireplace.',
      'A private detached casita is the quiet suite.',
      'Fenced lawn views open toward the foothills.',
      'Sundance or Utah Valley dining is an easy search from the house.',
    ];
  }
  if (house === 'lindon') {
    return [
      'The living room has a cozy stone fireplace.',
      'The kitchen coffee station is the morning pot.',
      'The covered front porch is the sunset seat.',
      'The fenced yard is the quiet outdoor room.',
      'Utah Valley date-night dining and the BYU Museum of Art are close, with a quick canyon drive when you want one.',
    ];
  }
  return [
    'This escape is a multi-couple anniversary or intimate celebration.',
    'The Provo Canyon River House is at Vivian Park on the Provo River, with the Main Lodge great room, a hot tub, and a barrel sauna.',
    'A quick canyon hop from the Provo Canyon River House reaches Sundance dining and the Alpine Loop.',
    'Utah Mountain Ranch has a pergola hot tub under foothills stars, a brick fireplace, a detached casita, and a fenced lawn.',
    'Utah Valley dining is an easy search from Utah Mountain Ranch.',
  ];
}

function capacityLines(house: CouplesHouse): string[] {
  if (house === 'together') {
    return [
      `The Provo Canyon River House sleeps ${SLEEPS.river}.`,
      `Utah Mountain Ranch sleeps ${SLEEPS.ranch}.`,
      `Together they sleep ${SLEEPS_TOGETHER}.`,
    ];
  }
  return [`${COUPLES_HOUSE_LABEL[house]} sleeps ${SLEEPS[house]}.`];
}

function springRiverSentence(): string {
  const note = houseStay('river').notes.find((item) => /cold and fast/i.test(item.body));
  const published = note?.body.split(/(?<=\.)\s+/)[0]?.trim();
  if (published && /cold and fast/i.test(published)) return published.endsWith('.') ? published : `${published}.`;
  return 'In spring the Provo River at Vivian Park asks for an unhurried sunrise coffee.';
}

function checklistFor(house: CouplesHouse, checkedIds: readonly string[]): CouplesCheckItem[] {
  const chosen = new Set(checkedIds);
  return CHECK_SEEDS.filter((seed) => seed.houses.includes(house)).map((seed) => ({
    id: seed.id,
    label: seed.label,
    detail: checkDetail(seed.id, house),
    checked: chosen.has(seed.id),
  }));
}

function checkDetail(id: string, house: CouplesHouse): string {
  if (id === 'sunset-layers') return 'Pack a warm layer. Canyon and valley evenings cool off after sunset.';
  if (id === 'swimwear' && house === 'ranch') return 'Pack swimwear for the pergola hot tub. Finish before quiet hours.';
  if (id === 'swimwear' && house === 'together') {
    return 'Pack swimwear for the hot tub and barrel sauna at the Provo Canyon River House. Pack swimwear for the pergola hot tub at Utah Mountain Ranch.';
  }
  if (id === 'swimwear') return 'Pack swimwear for the hot tub and barrel sauna. Finish before quiet hours.';
  if (id === 'camera') return 'Bring a camera for canyon light and the evening back at the house.';
  if (id === 'dinner-reminder') return 'Dinner reservation reminder. Confirm the live listing before you count on a table.';
  return COUPLES_SUNDAY_NOTICE;
}

function stopsFor(house: CouplesHouse): CouplesStop[] {
  return STOP_SEEDS.filter((seed) => seed.houses.includes(house) && safeQuery(seed.query)).map((seed) => ({
    id: seed.id,
    label: seed.label,
    query: seed.query,
    url: couplesMapsSearchUrl(seed.query),
    kind: seed.kind,
    honesty: COUPLES_MAPS_HONESTY,
  }));
}

function formatSheet(plan: CouplesPlan): string {
  const lines = [
    COUPLES_SHEET_HEADING,
    `House: ${plan.label}`,
    `Published overnight count: ${plan.sleeps}`,
    ...plan.capacity,
    `Theme: ${plan.themeLabel}`,
    `Season: ${plan.seasonLabel}`,
    `Milestone: ${plan.milestone || 'None'}`,
    `Check-in: ${plan.checkIn}`,
    `Check-out: ${plan.checkOut}`,
    `Quiet hours: ${plan.quietClock}`,
    plan.quietHours,
    '',
    'Weekend arc',
    ...plan.days.flatMap((day) => [day.title, day.body, '']),
    'House for this weekend',
    ...plan.highlights,
    '',
    'Packing and touch-points',
    ...plan.checklist.flatMap((item) => [`${item.checked ? '[x]' : '[ ]'} ${item.label}`, item.detail]),
    '',
    'Date night, overlooks, spa, and bakery searches',
    COUPLES_MAPS_HONESTY,
    ...plan.stops.flatMap((stop) => [stop.label, stop.url]),
    '',
    'Sunday',
    plan.sundayNotice,
    '',
    'Note',
    plan.note || 'None',
    '',
    COUPLES_SHEET_CLOSING,
  ];
  return lines.join('\n').trim();
}

function paragraph(house: CouplesHouse, lines: readonly string[]): string {
  return keepLines(house, lines).join(' ');
}

function keepLines(house: CouplesHouse, lines: readonly string[]): string[] {
  const kept: string[] = [];
  for (const line of lines) {
    const clean = line.trim();
    if (!clean) continue;
    if (voicePattern(house).test(clean)) continue;
    if (house === 'together' && pairMixPattern('i').test(clean)) continue;
    kept.push(/[.!?]$/.test(clean) ? clean : `${clean}.`);
  }
  return kept;
}

function clocksFor(house: CouplesHouse): Clocks {
  const ids = couplesScope(house);
  const checkIn = sharedValue(ids.map((id) => houseStay(id).checkIn));
  const checkOut = sharedValue(ids.map((id) => houseStay(id).checkOut));
  const quietSentences = [...new Set(ids.map((id) => quietHoursSentence(id).trim()).filter((line) => line.length > 0))];
  const quietHours = quietSentences.join(' ');
  const quietClock = formatQuietClock(quietSentences[0] ?? '');
  if (!checkIn || !checkOut || !quietHours || !quietClock) {
    throw new Error(`Published stay clock is missing for ${house}.`);
  }
  return { checkIn, checkOut, quietHours, quietClock };
}

function sharedValue(values: string[]): string {
  const unique = [...new Set(values.map((value) => value.trim()).filter((value) => value.length > 0))];
  return unique.join(' / ');
}

function formatQuietClock(sentence: string): string {
  const matches = [...sentence.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/gi)];
  if (matches.length < 2) return '';
  const part = (match: RegExpMatchArray): string => {
    const hour = match[1] ?? '';
    const minute = (match[2] ?? '00').padStart(2, '0');
    const suffix = (match[3] ?? '').toUpperCase();
    if (!hour || (suffix !== 'AM' && suffix !== 'PM')) return '';
    return `${hour}:${minute} ${suffix}`;
  };
  const first = matches[0];
  const second = matches[1];
  if (!first || !second) return '';
  const start = part(first);
  const end = part(second);
  if (!start || !end) return '';
  return `${start} \u2013 ${end}`;
}

function normalizeChecked(house: CouplesHouse, value: unknown): string[] {
  const allowed = new Set(CHECK_SEEDS.filter((seed) => seed.houses.includes(house)).map((seed) => seed.id));
  if (!Array.isArray(value)) return [];
  const chosen = new Set<string>();
  for (const item of value) {
    if (typeof item === 'string' && allowed.has(item)) chosen.add(item);
  }
  return CHECK_SEEDS.filter((seed) => chosen.has(seed.id)).map((seed) => seed.id);
}

function ensurePublishedFacts(house: CouplesHouse): void {
  const need = (id: HouseId, pattern: RegExp, label: string) => {
    if (!pattern.test(listingBlob(id))) throw new Error(`Missing published fact (${id}): ${label}`);
  };
  if (house === 'river' || house === 'together') {
    need('river', /vivian park/i, 'Vivian Park');
    need('river', /provo river/i, 'Provo River');
    need('river', /hot tub/i, 'hot tub');
    need('river', /barrel sauna/i, 'barrel sauna');
    need('river', /great room/i, 'great room');
    need('river', /main lodge/i, 'Main Lodge');
    need('river', /sundance/i, 'Sundance');
    need('river', /cold and fast/i, 'spring river note');
  }
  if (house === 'ranch' || house === 'together') {
    need('ranch', /pergola/i, 'pergola');
    need('ranch', /hot tub/i, 'hot tub');
    need('ranch', /brick fireplace/i, 'brick fireplace');
    need('ranch', /casita/i, 'casita');
    need('ranch', /fenced yard/i, 'fenced yard');
    if (/sauna/i.test(listingBlob('ranch'))) throw new Error('Ranch listing unexpectedly names a sauna.');
  }
  if (house === 'lindon') {
    need('lindon', /stone fireplace/i, 'stone fireplace');
    need('lindon', /coffee/i, 'coffee');
    need('lindon', /covered front porch/i, 'covered front porch');
    need('lindon', /fenced yard/i, 'fenced yard');
    need('lindon', /BYU/i, 'BYU');
    need('lindon', /museum/i, 'museum');
    if (/hot tub|sauna/i.test(listingBlob('lindon'))) throw new Error('Lindon listing unexpectedly names a soak.');
  }
}

function listingBlob(house: HouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...stay.nearby.flatMap((place) => [place.name, place.note, place.area ?? '']),
    stay.arrival,
  ].join('\n');
}

function clauses(text: string): string[] {
  return text
    .split(/[.!?\n]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function voicePattern(house: CouplesHouse): RegExp {
  return crossHousePattern(house, 'i');
}

function crossHousePattern(house: CouplesHouse, flags: 'i' | 'gi'): RegExp {
  if (house === 'river') {
    return new RegExp(
      "\\bfenced\\s+(?:yard|lawn)s?\\b|\\bpool\\s+tables?\\b|\\bcasitas?\\b|\\bpergolas?\\b|\\bstone\\s+fireplace\\b|\\bcovered\\s+front\\s+porch\\b|\\blindon(?:'s)?(?:\\s+house)?\\b|utah\\s+mountain\\s+ranch",
      flags,
    );
  }
  if (house === 'ranch') {
    return new RegExp(
      "\\bsaunas?\\b|\\briverfront\\b|\\briver\\s+frontage\\b|\\briver\\s*banks?\\b|\\bprovo\\s+river\\b|\\bev\\s+chargers?\\b|\\bvivi?an\\s+park\\b|\\bstone\\s+fireplace\\b|\\bcovered\\s+front\\s+porch\\b|\\blindon(?:'s)?(?:\\s+house)?\\b|provo\\s+canyon\\s+river\\s+house|\\briver\\s+house\\b",
      flags,
    );
  }
  if (house === 'lindon') {
    return new RegExp(
      "\\bhot\\s+tubs?\\b|\\bsaunas?\\b|\\bswimwears?\\b|\\bswimsuits?\\b|\\bpergolas?\\b|\\bcasitas?\\b|\\briverfront\\b|\\briver\\s+frontage\\b|\\briver\\s*banks?\\b|\\bprovo\\s+river\\b|\\bvivi?an\\s+park\\b|\\bbarrel\\b|\\bev\\s+chargers?\\b|utah\\s+mountain\\s+ranch|provo\\s+canyon\\s+river\\s+house|\\briver\\s+house\\b",
      flags,
    );
  }
  return new RegExp("\\blindon(?:'s)?(?:\\s+house)?\\b|\\bstone\\s+fireplace\\b|\\bcovered\\s+front\\s+porch\\b", flags);
}

function pairMixPattern(flags: 'i' | 'gi'): RegExp {
  return new RegExp('\\bsauna\\b[^.!?\\n]*\\branch\\b|\\branch\\b[^.!?\\n]*\\bsauna\\b', flags);
}

function safeQuery(query: string): boolean {
  if (!query.trim() || /\d/.test(query)) return false;
  if (pricePattern().test(query) || phonePattern().test(query) || emailPattern().test(query)) return false;
  return true;
}

function readMonth(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isInteger(value)) return undefined;
  return value;
}

function pricePattern(): RegExp {
  return /\$\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s*(?:dollars|usd)\b/gi;
}

function phonePattern(): RegExp {
  return /(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g;
}

function emailPattern(): RegExp {
  return /\b[\w.%+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g;
}

function secretPattern(): RegExp {
  return /\b(?:door|gate|entry)\s+codes?\b|\bwi-?fi(?:\s+passwords?)?\b|\bpasswords?\b/gi;
}

function codePattern(): RegExp {
  return /\bcode\s*#?\s*\d{3,8}\b/gi;
}

function bookingPattern(): RegExp {
  return /\b(?:book\s+now|instantly\s+book|instant\s+book|pay\s+now|we\s+will\s+charge)\b/gi;
}

function starPattern(): RegExp {
  return /\b(?:rated\s+)?\d(?:\.\d)?\s*stars?\b|\brated\s+\d(?:\.\d)?\b/gi;
}
