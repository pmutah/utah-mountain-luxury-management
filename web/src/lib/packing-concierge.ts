import { houseProfile } from './house-catalog';
import { houseStay, partyFits } from './house-stay';
import type { HouseId } from './market/types';
import { classifyRiver, VIVIAN_PARK_SITE, type RiverState } from './platform/river-flow';

/**
 * Packing list for one house, one season, and the plans a guest actually toggled.
 *
 * Temperatures, snowfall, and Provo River flow appear only when a caller passes a reading,
 * usually from GET /api/public/conditions. A missing read stays seasonal canyon guidance.
 * "Already waiting" lines quote houseProfile. They are not guessed.
 */

const LEAK = new RegExp(
  [
    'door\\s*codes?',
    '\\bwi-?fi\\b',
    '\\bpass' + 'words?\\b',
    '\\b801[-.\\s]*\\d{3}\\b',
    'book\\s+now',
    'instantly\\s+book',
    'pay\\s+now',
    `${String.fromCharCode(36)}\\s?\\d`,
  ].join('|'),
  'i',
);

const SNOWISH = /\b(snow|ice|icy|freeze|freezing|frost|blizzard|wintry|winter storm)\b/i;
const PLAY_YARD = `Pack \u2019n play`;

export type PackSeason = 'winter' | 'spring' | 'summer' | 'fall';
export type PackActivity = 'sundance-ski' | 'provo-river' | 'timpanogos-hike' | 'wellness' | 'reunion-dinner';
export type PackingConditionsStatus = 'loading' | 'live' | 'seasonal' | 'unavailable';
export type PackPriority = 'essential' | 'recommended' | 'optional';
export type PackCategoryId = 'layers' | 'day' | 'party' | 'evening';

export type PackParty = {
  adults: number;
  kids: number;
  toddlers: number;
  dogs: number;
};

export type PackingLiveDay = {
  name?: string;
  high: number | null;
  low: number | null;
  short: string;
};

export type PackingRiverInput =
  | { ok: true; cfs: number; tempF?: number | null; state?: RiverState; site?: string }
  | { ok: false; reason?: string; site?: string };

export type PackingLiveConditions = {
  source: 'fetched';
  unavailable: boolean;
  houseDay: PackingLiveDay | null;
  snow48: number | null;
  alerts: Array<{ event: string; headline: string }>;
  river: PackingRiverInput | null;
};

export type PackingInput = {
  house: HouseId;
  season: PackSeason;
  activities?: readonly PackActivity[];
  party?: Partial<PackParty>;
  conditions?: PackingLiveConditions | null;
  conditionsStatus?: PackingConditionsStatus;
};

export type PackItem = {
  id: string;
  label: string;
  why: string;
  category: PackCategoryId;
  priority: PackPriority;
};

export type PackingCategory = {
  id: PackCategoryId;
  title: string;
  items: PackItem[];
};

export type WaitingPlace = 'house' | 'walk';

export type WaitingItem = {
  id: string;
  title: string;
  detail: string;
  /** Exact published line from houseProfile. */
  source: string;
  /** A second published line, when the short name and the useful sentence differ. */
  also?: string;
  place: WaitingPlace;
};

export type PackingAdvisory = {
  id: string;
  tone: 'water' | 'road' | 'party';
  live: boolean;
  title: string;
  body: string;
};

export type PackingChecklist = {
  house: HouseId;
  houseName: string;
  season: PackSeason;
  seasonLabel: string;
  activities: PackActivity[];
  party: PackParty;
  conditionsStatus: PackingConditionsStatus;
  conditionsNote: string;
  seasonalGuidance: string;
  liveBadge: string | null;
  intro: string;
  categories: PackingCategory[];
  alreadyAtHouse: WaitingItem[];
  advisories: PackingAdvisory[];
};

export type PackCheckState = Record<string, boolean>;

export const PACK_HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const PACK_SEASONS: ReadonlyArray<{ id: PackSeason; label: string }> = [
  { id: 'winter', label: 'Winter' },
  { id: 'spring', label: 'Spring' },
  { id: 'summer', label: 'Summer' },
  { id: 'fall', label: 'Fall' },
];

export const PACK_ACTIVITIES: ReadonlyArray<{ id: PackActivity; label: string }> = [
  { id: 'sundance-ski', label: 'Sundance ski' },
  { id: 'provo-river', label: 'Provo River' },
  { id: 'timpanogos-hike', label: 'Timpanogos hike' },
  { id: 'wellness', label: 'Soak or swim' },
  { id: 'reunion-dinner', label: 'Reunion dinner' },
];

const ACTIVITY_ORDER: readonly PackActivity[] = PACK_ACTIVITIES.map((item) => item.id);
const CATEGORY_ORDER: readonly PackCategoryId[] = ['layers', 'day', 'party', 'evening'];
const CATEGORY_TITLE: Record<PackCategoryId, string> = {
  layers: 'Canyon clothes',
  day: 'The days you planned',
  party: 'Who is coming',
  evening: 'The house night',
};
const PRIORITY_RANK: Record<PackPriority, number> = { essential: 0, recommended: 1, optional: 2 };
const CHECK_ID = /^[a-z0-9-]{1,48}$/;

type FactKind = 'amenity' | 'highlight' | 'story';
type Fact = { kind: FactKind; text: string };
type WaitingRule = {
  id: string;
  match: RegExp;
  prefer?: RegExp;
  also?: RegExp;
  place: WaitingPlace;
  fallback: string;
};

const WAITING_RULES: readonly WaitingRule[] = [
  { id: 'pack-n-play', match: /pack\s*['\u2019]?\s*n\s*play/i, place: 'house', fallback: PLAY_YARD },
  { id: 'high-chair', match: /\bhigh chair\b/i, place: 'house', fallback: 'High chair' },
  { id: 'linens', match: /\blinens and towels\b/i, place: 'house', fallback: 'Linens and towels' },
  { id: 'laundry', match: /\bwasher and dryer\b/i, place: 'house', fallback: 'Washer and dryer' },
  { id: 'hot-tub', match: /\bhot tub\b/i, place: 'house', fallback: 'Hot tub' },
  { id: 'sauna', match: /\bsauna\b/i, place: 'house', fallback: 'Barrel sauna' },
  { id: 'ev-chargers', match: /\bev chargers?\b/i, place: 'house', fallback: 'EV chargers' },
  { id: 'game-garage', match: /\bgame garage\b/i, also: /850 sq ft|river gear/i, place: 'house', fallback: 'Heated game garage' },
  { id: 'game-room', match: /\bpool table\b/i, place: 'house', fallback: 'Pool table' },
  {
    id: 'aquatics',
    match: /aquatics center|30-second walk|flowrider/i,
    prefer: /30-second/,
    also: /next door|across the street/i,
    place: 'walk',
    fallback: 'Lindon Aquatics Center',
  },
  { id: 'fenced-yard', match: /\bfenced yard\b/i, place: 'house', fallback: 'Fenced yard' },
  { id: 'kitchen', match: /\bkitchen\b/i, place: 'house', fallback: 'Kitchen' },
  { id: 'dining', match: /\bdining\b/i, place: 'house', fallback: 'Dining' },
  { id: 'coffee', match: /\bcoffee\b/i, place: 'house', fallback: 'Coffee' },
  { id: 'fire-pit', match: /\bfire pit\b/i, place: 'house', fallback: 'Fire pit' },
  { id: 'grill', match: /\bbarbecue grill\b/i, place: 'house', fallback: 'Barbecue grill' },
  { id: 'river-frontage', match: /\briver frontage\b|\bon the provo river\b/i, place: 'house', fallback: 'Provo River frontage' },
];

export function seasonFromMonth(month: number): PackSeason {
  const index = ((Math.trunc(month) - 1) % 12 + 12) % 12;
  if (index === 11 || index <= 1) return 'winter';
  if (index <= 4) return 'spring';
  if (index <= 7) return 'summer';
  return 'fall';
}

export function defaultPackActivities(house: HouseId, season: PackSeason): PackActivity[] {
  if (season === 'winter') return ['sundance-ski', 'wellness'];
  if (season === 'spring') return ['provo-river', 'timpanogos-hike'];
  if (season === 'summer') return house === 'lindon' ? ['wellness', 'timpanogos-hike'] : ['provo-river', 'wellness'];
  return ['timpanogos-hike', 'reunion-dinner'];
}

export function normalizeActivities(input: readonly string[] | undefined): PackActivity[] {
  const wanted = new Set(input ?? []);
  return ACTIVITY_ORDER.filter((id) => wanted.has(id));
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const number = typeof value === 'number' ? value : Number.NaN;
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(number)));
}

export function normalizeParty(input: Partial<PackParty> | undefined): PackParty {
  return {
    adults: clampInt(input?.adults, 1, 30, 2),
    kids: clampInt(input?.kids, 0, 20, 0),
    toddlers: clampInt(input?.toddlers, 0, 10, 0),
    dogs: clampInt(input?.dogs, 0, 8, 0),
  };
}

function guard(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line || LEAK.test(line)) return '';
  return line;
}

function finite(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function seasonLabel(season: PackSeason): string {
  return PACK_SEASONS.find((item) => item.id === season)?.label ?? 'Season';
}

function activityLabel(id: PackActivity): string {
  return PACK_ACTIVITIES.find((item) => item.id === id)?.label ?? id;
}

function partyLine(party: PackParty): string {
  const bits = [`${party.adults} ${party.adults === 1 ? 'adult' : 'adults'}`];
  if (party.kids > 0) bits.push(`${party.kids} ${party.kids === 1 ? 'child' : 'children'}`);
  if (party.toddlers > 0) bits.push(`${party.toddlers} ${party.toddlers === 1 ? 'toddler' : 'toddlers'}`);
  if (party.dogs > 0) bits.push(`${party.dogs} ${party.dogs === 1 ? 'dog' : 'dogs'}`);
  return bits.join(', ');
}

function houseFacts(house: HouseId): Fact[] {
  const profile = houseProfile(house);
  const facts: Fact[] = [];
  for (const group of profile.amenityGroups) {
    for (const item of group.items) facts.push({ kind: 'amenity', text: item.trim() });
  }
  for (const highlight of profile.highlights) {
    if (highlight.title.trim()) facts.push({ kind: 'highlight', text: highlight.title.trim() });
    if (highlight.detail.trim()) facts.push({ kind: 'highlight', text: highlight.detail.trim() });
  }
  for (const paragraph of profile.story) {
    for (const sentence of paragraph.split(/(?<=\.)\s+/)) {
      if (sentence.trim()) facts.push({ kind: 'story', text: sentence.trim() });
    }
  }
  return facts.filter((fact) => fact.text.length > 0 && !LEAK.test(fact.text));
}

function detailLine(source: string, place: WaitingPlace, also?: string): string {
  const extra = also && also !== source ? ` Also listed: \u201c${also}\u201d.` : '';
  if (place === 'walk') return `A short walk, not a room in the house. \u201c${source}\u201d.${extra}`;
  return `Waiting with the house. \u201c${source}\u201d.${extra}`;
}

/** Amenities and highlights this house actually publishes. Lindon does not grow a hot tub here. */
export function houseAlreadyWaiting(house: HouseId): WaitingItem[] {
  const facts = houseFacts(house);
  const items: WaitingItem[] = [];
  for (const rule of WAITING_RULES) {
    const hits = facts.filter((fact) => rule.match.test(fact.text));
    if (hits.length === 0) continue;
    const preferred = rule.prefer ? hits.find((fact) => rule.prefer?.test(fact.text)) : undefined;
    const amenity = hits.find((fact) => fact.kind === 'amenity');
    const chosen = preferred ?? amenity ?? hits[0]!;
    const extra = rule.also
      ? facts.find((fact) => fact.text !== chosen.text && fact.text.length <= 180 && rule.also?.test(fact.text))
      : undefined;
    const title = chosen.kind === 'amenity' && chosen.text.length <= 48 ? chosen.text : rule.fallback;
    const safeTitle = guard(title);
    const detail = guard(detailLine(chosen.text, rule.place, extra?.text));
    if (!safeTitle || !detail) continue;
    items.push({
      id: rule.id,
      title: safeTitle,
      detail,
      source: chosen.text,
      ...(extra ? { also: extra.text } : {}),
      place: rule.place,
    });
  }
  return items;
}

function publishedPlace(house: HouseId, pattern: RegExp): string {
  const place = houseStay(house).nearby.find((item) => pattern.test(`${item.name} ${item.note}`));
  if (!place) return '';
  return guard(`${place.name}: ${place.note}`);
}

function riverHouseNote(): string {
  const note = houseStay('river').notes.find((item) => item.title === 'The river');
  return note ? guard(note.body) : '';
}

function winterDrivingNote(): string {
  const line = publishedPlace('river', /^Winter driving\b/i);
  if (line) return `River House guide, ${line}`;
  return 'From November through April, plan all-wheel drive or four-wheel drive and good tires on the canyon road, and check UDOT.';
}

function listsBunks(house: HouseId): boolean {
  const profile = houseProfile(house);
  const blob = [...profile.rooms.map((room) => `${room.name} ${room.beds} ${room.note ?? ''}`), ...profile.story].join('\n');
  return /\bbunk/i.test(blob);
}

function asDay(raw: { name?: string; high?: number | null; low?: number | null; short?: string } | undefined): PackingLiveDay | null {
  if (!raw) return null;
  const short = typeof raw.short === 'string' ? guard(raw.short) : '';
  const name = typeof raw.name === 'string' ? guard(raw.name) : '';
  const high = finite(raw.high);
  const low = finite(raw.low);
  if (!short && high == null && low == null) return null;
  return { ...(name ? { name } : {}), high, low, short };
}

function asSnow(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 10) / 10;
}

function asRiver(raw: PackingRiverInput | null | undefined): PackingRiverInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const site = typeof raw.site === 'string' && raw.site.trim() ? guard(raw.site.trim()) || VIVIAN_PARK_SITE : VIVIAN_PARK_SITE;
  if (raw.ok === true && Number.isFinite(raw.cfs) && raw.cfs >= 0) {
    const temp = finite(raw.tempF);
    const state = raw.state === 'prime' || raw.state === 'swift' || raw.state === 'high' ? raw.state : classifyRiver(raw.cfs);
    return { ok: true, cfs: raw.cfs, tempF: temp == null ? null : Math.round(temp), state, site };
  }
  if (raw.ok === false) {
    const reason = typeof raw.reason === 'string' ? guard(raw.reason) : '';
    return { ok: false, site, ...(reason ? { reason } : { reason: 'The gauge could not be read.' }) };
  }
  return null;
}

function asAlerts(raw: Array<{ event?: string; headline?: string }> | undefined): Array<{ event: string; headline: string }> {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((alert) => {
      const event = typeof alert?.event === 'string' ? guard(alert.event) : '';
      const headline = typeof alert?.headline === 'string' ? guard(alert.headline) : '';
      if (!event || !headline) return [];
      return [{ event, headline }];
    })
    .slice(0, 6);
}

function hasTelemetry(conditions: PackingLiveConditions): boolean {
  if (conditions.houseDay && (conditions.houseDay.short || conditions.houseDay.high != null || conditions.houseDay.low != null)) {
    return true;
  }
  if (typeof conditions.snow48 === 'number') return true;
  if (conditions.river?.ok === true && Number.isFinite(conditions.river.cfs)) return true;
  return conditions.alerts.length > 0;
}

/** Map a /api/public/conditions payload onto the fields this list is allowed to quote. */
export function packingConditionsFromPublic(
  data:
    | {
        ok?: boolean;
        sundance?: { snow48?: number | null; days?: Array<{ name?: string; high?: number | null; low?: number | null; short?: string }> } | null;
        houses?: Array<{ id?: string; days?: Array<{ name?: string; high?: number | null; low?: number | null; short?: string }> }>;
        river?: PackingRiverInput | null;
        alerts?: Array<{ event?: string; headline?: string }>;
      }
    | null
    | undefined,
  house: HouseId,
): PackingLiveConditions | null {
  if (!data || typeof data !== 'object') return null;
  const houseDay = asDay(data.houses?.find((row) => row.id === house)?.days?.[0]);
  const snow48 = data.sundance ? asSnow(data.sundance.snow48) : null;
  const river = asRiver(data.river ?? null);
  const alerts = asAlerts(data.alerts);
  const next: PackingLiveConditions = {
    source: 'fetched',
    unavailable: false,
    houseDay,
    snow48,
    alerts,
    river,
  };
  next.unavailable = !hasTelemetry(next);
  return next;
}

function tempBit(day: PackingLiveDay): string {
  if (day.high != null && day.low != null) return `${day.high}\u00b0/${day.low}\u00b0F`;
  if (day.high != null) return `${day.high}\u00b0F`;
  if (day.low != null) return `${day.low}\u00b0F`;
  return '';
}

export function formatPackingBadge(house: HouseId, conditions: PackingLiveConditions | null | undefined): string | null {
  if (!conditions || !hasTelemetry(conditions)) return null;
  const parts: string[] = ['Live'];
  const day = conditions.houseDay;
  if (day) {
    const forecast = [PACK_HOUSE_NAME[house], tempBit(day), day.short].filter(Boolean).join(' ');
    if (forecast) parts.push(forecast);
  }
  const river = conditions.river;
  if (river?.ok === true) {
    const temp = river.tempF == null ? '' : ` \u00b7 ${Math.round(river.tempF)}\u00b0F water`;
    parts.push(`Provo River ${Math.round(river.cfs)} cfs${temp}`);
  } else if (river && river.ok === false) {
    parts.push('Provo River gauge unread');
  }
  if (typeof conditions.snow48 === 'number') parts.push(`Sundance ${conditions.snow48} in / 48h`);
  return parts.length > 1 ? parts.join(' \u00b7 ') : null;
}

function resolveStatus(input: PackingInput): PackingConditionsStatus {
  if (input.conditionsStatus) return input.conditionsStatus;
  const conditions = input.conditions;
  if (!conditions) return 'seasonal';
  if (hasTelemetry(conditions)) return 'live';
  return 'unavailable';
}

function presentedConditions(status: PackingConditionsStatus, input: PackingInput): PackingLiveConditions | null {
  if (status === 'loading' || status === 'seasonal') return null;
  const conditions = input.conditions;
  if (!conditions) return null;
  if (status === 'live') return conditions;
  const river = conditions.river && conditions.river.ok === false ? conditions.river : null;
  return { source: 'fetched', unavailable: true, houseDay: null, snow48: null, alerts: [], river };
}

function conditionsNote(status: PackingConditionsStatus, live: PackingLiveConditions | null): string {
  if (status === 'loading') {
    return `Still reading the National Weather Service and USGS gauge ${VIVIAN_PARK_SITE}. Until that finishes, this list is seasonal canyon guidance, not a forecast.`;
  }
  if (status === 'unavailable') {
    const reason = live?.river && live.river.ok === false && live.river.reason ? ` ${live.river.reason}` : '';
    return `Live weather and the Provo River gauge could not be read.${reason} That does not mean clear skies, an open canyon road, or a calm river. This list is seasonal guidance.`;
  }
  if (status === 'live') {
    return 'The live badge uses only the readings supplied with this list. It is not a promise about the rest of the week.';
  }
  return `Live weather and USGS gauge ${VIVIAN_PARK_SITE} are not loaded. Nothing here is a temperature, a snowfall, or a river flow. This list is seasonal canyon guidance.`;
}

function seasonalGuidance(season: PackSeason, house: HouseId): string {
  const name = PACK_HOUSE_NAME[house];
  if (season === 'winter') {
    return `${name} in winter means a real coat, dry layers, and a canyon road that can ice. This follows the season you selected. It is not a live forecast.`;
  }
  if (season === 'spring') {
    return `${name} in spring means a shell, shoes that can get wet, and a river that is often cold. This follows the season you selected. It is not a gauge reading.`;
  }
  if (season === 'summer') {
    return `${name} in summer means sun protection, water, and a light layer for the evening canyon. This follows the season you selected. It is not a live reading.`;
  }
  return `${name} in fall means layers you can peel and shoes for a canyon path. This follows the season you selected. It is not a live forecast.`;
}

function riverBand(river: Extract<PackingRiverInput, { ok: true }>): RiverState {
  return river.state ?? classifyRiver(river.cfs);
}

function riverIsHigh(river: PackingRiverInput | null | undefined): boolean {
  if (!river || river.ok !== true) return false;
  return riverBand(river) === 'high' || river.cfs > 750;
}

function riverIsCold(river: PackingRiverInput | null | undefined): boolean {
  if (!river || river.ok !== true || river.tempF == null) return false;
  return river.tempF <= 55;
}

function describeRiver(river: PackingRiverInput | null | undefined): string {
  if (!river || river.ok !== true) return '';
  const state = riverBand(river);
  const site = river.site || VIVIAN_PARK_SITE;
  const temp = river.tempF == null ? '' : ` Water temperature is ${Math.round(river.tempF)}\u00b0F.`;
  const band =
    state === 'prime'
      ? 'Prime wading band on this reading.'
      : state === 'swift'
        ? 'Swift current on this reading.'
        : 'High runoff on this reading. Stay on the bank.';
  return guard(`USGS gauge ${site} reads ${Math.round(river.cfs)} cfs.${temp} ${band}`);
}

function snowFreezeLines(conditions: PackingLiveConditions | null): string[] {
  if (!conditions) return [];
  const lines: string[] = [];
  const day = conditions.houseDay;
  if (day?.short && SNOWISH.test(day.short)) lines.push(`Forecast: ${day.short}.`);
  if (day?.low != null && day.low <= 32) lines.push(`Overnight low is ${day.low}\u00b0F.`);
  if (typeof conditions.snow48 === 'number' && conditions.snow48 > 0) {
    lines.push(`Sundance snow for the next 48 hours is ${conditions.snow48} inches.`);
  }
  for (const alert of conditions.alerts) {
    const blob = `${alert.event} ${alert.headline}`;
    if (SNOWISH.test(blob) || /\bwinter\b/i.test(blob)) lines.push(`${alert.event}: ${alert.headline}.`);
  }
  return lines.map((line) => guard(line)).filter(Boolean);
}

function describeClear(conditions: PackingLiveConditions): string {
  const bits: string[] = [];
  if (conditions.houseDay?.short) bits.push(conditions.houseDay.short);
  if (conditions.houseDay?.high != null) bits.push(`daytime high ${conditions.houseDay.high}\u00b0F`);
  if (conditions.houseDay?.low != null) bits.push(`overnight low ${conditions.houseDay.low}\u00b0F`);
  if (typeof conditions.snow48 === 'number') bits.push(`Sundance snow next 48 hours ${conditions.snow48} inches`);
  return bits.join(', ');
}

function buildAdvisories(
  house: HouseId,
  season: PackSeason,
  activities: readonly PackActivity[],
  party: PackParty,
  status: PackingConditionsStatus,
  live: PackingLiveConditions | null,
): PackingAdvisory[] {
  const advisories: PackingAdvisory[] = [];
  const onRiver = house === 'river' || activities.includes('provo-river');
  if (onRiver) {
    const note = riverHouseNote();
    const reading = status === 'live' ? describeRiver(live?.river) : '';
    const parts: string[] = [];
    if (note) parts.push(`House note: ${note}`);
    if (reading) parts.push(reading);
    else if (live?.river && live.river.ok === false) {
      const why = live.river.reason ? ` ${live.river.reason}` : '';
      parts.push(`USGS gauge ${live.river.site || VIVIAN_PARK_SITE} could not be read.${why} That is not a calm-river report.`);
    } else {
      parts.push(`No live gauge reading is loaded. USGS gauge ${VIVIAN_PARK_SITE} was not used for a flow or a water temperature.`);
    }
    if (activities.includes('provo-river')) {
      const tubing = publishedPlace('river', /tubing/i);
      if (tubing) parts.push(tubing);
      if (reading && riverIsHigh(live?.river)) parts.push('Stay on the bank. Leave the tube home until an outfitter says the water is open.');
    }
    const coldFast = !reading
      ? season === 'winter' || season === 'spring'
      : riverIsHigh(live?.river) || riverIsCold(live?.river);
    const body = guard(parts.join(' '));
    if (body) {
      advisories.push({
        id: 'river-safety',
        tone: 'water',
        live: Boolean(reading),
        title: coldFast ? 'Cold, fast water' : 'Provo River',
        body,
      });
    }
  }

  const snowLines = status === 'live' ? snowFreezeLines(live) : [];
  if (snowLines.length > 0) {
    const body = guard(`${snowLines.join(' ')} ${winterDrivingNote()} Check UDOT before the canyon drive.`);
    if (body) {
      advisories.push({
        id: 'canyon-traction',
        tone: 'road',
        live: true,
        title: 'Winter canyon traction',
        body,
      });
    }
  } else if (season === 'winter') {
    const clear = status === 'live' && live ? describeClear(live) : '';
    const body = clear
      ? guard(`Live lines on this list: ${clear}. Seasonal canyon habit still applies. ${winterDrivingNote()}`)
      : guard(`Seasonal guidance, not a forecast. ${winterDrivingNote()} Check UDOT before the canyon drive.`);
    if (body) {
      advisories.push({ id: 'canyon-traction', tone: 'road', live: false, title: 'Winter canyon traction', body });
    }
  }

  const children = party.kids + party.toddlers;
  const guests = party.adults + children;
  const fit = partyFits(house, guests, children > 0 ? children : undefined);
  if (!fit.ok && fit.reason) {
    const body = guard(`${fit.reason} This checklist still packs for the people you counted. It does not hold dates.`);
    if (body) advisories.push({ id: 'party-fit', tone: 'party', live: false, title: 'Party size', body });
  }
  return advisories;
}

function item(
  id: string,
  label: string,
  why: string,
  category: PackCategoryId,
  priority: PackPriority,
): PackItem | null {
  const safeLabel = guard(label);
  const safeWhy = guard(why);
  if (!safeLabel || !safeWhy) return null;
  return { id, label: safeLabel, why: safeWhy, category, priority };
}

function push(items: PackItem[], next: PackItem | null) {
  if (!next || items.some((entry) => entry.id === next.id)) return;
  items.push(next);
}

function waiting(items: WaitingItem[], id: string): WaitingItem | undefined {
  return items.find((entry) => entry.id === id);
}

function quote(source: string): string {
  return `\u201c${source}\u201d`;
}

function soakWhy(waitingItems: WaitingItem[]): string {
  const aqua = waiting(waitingItems, 'aquatics');
  const tub = waiting(waitingItems, 'hot-tub');
  const sauna = waiting(waitingItems, 'sauna');
  if (aqua && !tub && !sauna) return `Bring a swimsuit. ${quote(aqua.source)}`;
  const names = [tub?.title, sauna?.title].filter(Boolean);
  if (names.length > 0) return `Bring a swimsuit. Already here: ${names.join(' and ')}.`;
  return 'Bring a swimsuit if you are getting in the water.';
}

function buildItems(
  house: HouseId,
  season: PackSeason,
  activities: readonly PackActivity[],
  party: PackParty,
  status: PackingConditionsStatus,
  live: PackingLiveConditions | null,
  waitingItems: WaitingItem[],
): PackItem[] {
  const items: PackItem[] = [];
  const add = (next: PackItem | null) => push(items, next);
  const has = (id: string) => Boolean(waiting(waitingItems, id));

  add(item('toiletries', 'Toiletries and daily medications', 'Pack what you use every morning. The house does not stock personal prescriptions.', 'layers', 'essential'));
  add(item('water-bottle', 'A refillable water bottle', 'Canyon days go better when everyone is carrying water.', 'layers', 'essential'));
  add(item('sunglasses', 'Sunglasses', 'High-country light is bright. This is a packing habit, not a sky report.', 'layers', 'recommended'));
  add(item('sunscreen', 'Sunscreen and lip balm', 'Sun at this elevation adds up, including on a bright winter afternoon.', 'layers', 'recommended'));

  if (season === 'winter') {
    add(item('winter-coat', 'A real winter coat', 'The canyon and the resort are colder than a mild valley afternoon.', 'layers', 'essential'));
    add(item('base-layers', 'Warm base layers', 'Wool or synthetic. Cotton stays cold once it is damp.', 'layers', 'essential'));
    add(item('winter-boots', 'Insulated waterproof boots', 'For the driveway, a snowy path, and the resort village.', 'layers', 'essential'));
    add(item('gloves-hat', 'Insulated gloves and a warm hat', 'Hands and ears go first on a canyon day.', 'layers', 'essential'));
  }
  if (season === 'spring') {
    add(item('light-shell', 'A light rain shell', 'Canyon showers show up while the valley still looks clear. This is seasonal, not a forecast.', 'layers', 'essential'));
    add(item('waterproof-shoes', 'Waterproof hiking shoes', 'For wet paths, spray, and a walk that starts dry.', 'layers', 'essential'));
  }
  if (season === 'summer') {
    add(item('sun-shirt', 'A sun shirt and a hat', 'Bring shade you can wear. Valley sun and water glare stack up.', 'layers', 'essential'));
    add(item('evening-layer', 'A light layer for the evening canyon', 'The canyon cools after the valley has already felt hot.', 'layers', 'recommended'));
  }
  if (season === 'fall') {
    add(item('peel-layers', 'Layers you can peel', 'A canyon path, a shady bend, and the valley are three temperatures.', 'layers', 'essential'));
    add(item('walking-shoes', 'Walking shoes with grip', 'For the parkway, a resort path, or a trailhead.', 'layers', 'essential'));
    add(item('light-shell', 'A light shell', 'Fall afternoons can turn windy on the benches.', 'layers', 'recommended'));
  }
  if ((season === 'spring' || season === 'summer') && (house === 'river' || activities.includes('provo-river'))) {
    add(
      item(
        'river-sandals',
        'River sandals',
        'For a rocky bank. They are not a reason to step into high water.',
        'layers',
        'essential',
      ),
    );
  }

  if (activities.includes('sundance-ski')) {
    add(
      item(
        'ski-goggles',
        'Ski goggles',
        'For wind and glare on the hill. Pack them whether or not a snowfall total came with this list.',
        'day',
        'essential',
      ),
    );
    add(item('ski-socks', 'Ski socks', 'A tall wool or synthetic sock beats cotton in a boot.', 'day', 'essential'));
    add(item('ski-helmet', 'A helmet if you own one', 'Bring yours if you have it.', 'day', 'recommended'));
    const rental = publishedPlace(house, /rental/i);
    add(
      item(
        'ski-kit',
        'Skis or a snowboard, if they are making the trip',
        rental
          ? `If they stay home, the base can sort lessons and rentals. ${rental}`
          : 'If they stay home, sort lessons and rentals at the base when you arrive. No rental figure is on this list.',
        'day',
        'optional',
      ),
    );
    if (season !== 'winter') {
      add(item('ski-warmth', 'A warm layer and gloves for the hill', 'A resort day is colder than the valley even outside winter.', 'day', 'essential'));
    }
  }

  if (activities.includes('provo-river')) {
    const fishing = publishedPlace('river', /fishing/i);
    add(
      item(
        'fishing-license',
        'Utah fishing license, if you will fish',
        fishing ? `From the River House guide: ${fishing}` : 'Bring your own Utah fishing license if you fish.',
        'day',
        'essential',
      ),
    );
    add(item('quick-dry', 'Quick-dry clothes', 'A river day ends wet even when you stay on the bank.', 'day', 'recommended'));
    const note = riverHouseNote();
    add(
      item(
        'life-jackets',
        'Life jackets for the water',
        note ? `House note: ${note} Bring the jackets with you.` : 'Bring life jackets for the water.',
        'day',
        'essential',
      ),
    );
    if (season !== 'winter') {
      const high = status === 'live' && riverIsHigh(live?.river);
      const tubing = publishedPlace('river', /tubing/i);
      add(
        item(
          'tube',
          high ? 'Leave the tube at home' : 'A tube only after you check',
          high
            ? 'The gauge reading supplied with this list is high runoff. Stay on the bank.'
            : tubing || 'Check whether tubing is open before you pack a tube. This line is not a flow reading.',
          'day',
          high ? 'essential' : 'optional',
        ),
      );
    }
  } else if (house === 'river' && (party.kids > 0 || party.toddlers > 0)) {
    const note = riverHouseNote();
    add(
      item(
        'life-jackets',
        'Life jackets for the water',
        note ? `House note: ${note} Bring the jackets with you.` : 'Bring life jackets if anyone gets in the water.',
        'day',
        'essential',
      ),
    );
  }

  if (activities.includes('timpanogos-hike')) {
    if (season !== 'spring') {
      add(
        item(
          'hike-shoes',
          season === 'winter' ? 'Boots with grip' : 'Broken-in hiking shoes',
          'A Timpanogos day is a long walk. New shoes belong at home.',
          'day',
          'essential',
        ),
      );
    }
    add(item('extra-water', 'Extra water for the hike', 'One bottle is a stroll. A ridge day wants more, plus a salty snack.', 'day', 'essential'));
    add(item('hike-snacks', 'Salty snacks', 'Pack them before you leave the house. The trailhead is a poor place to discover you did not.', 'day', 'recommended'));
    if (season === 'winter') {
      add(
        item(
          'microspikes',
          'Microspikes or snowshoes',
          'A winter walk toward Timpanogos is steep snow, not the summer trail. This list does not report avalanche conditions. Turn around if the ridge is icy.',
          'day',
          'essential',
        ),
      );
    }
  }

  const wantsSuit =
    activities.includes('wellness') || season === 'summer' || has('hot-tub') || has('sauna') || has('aquatics');
  if (wantsSuit) {
    add(item('swimsuit', 'Swimsuit', soakWhy(waitingItems), 'evening', 'essential'));
    const aqua = waiting(waitingItems, 'aquatics');
    const tub = waiting(waitingItems, 'hot-tub');
    const sauna = waiting(waitingItems, 'sauna');
    const sandalWhy =
      aqua && !tub && !sauna
        ? 'Sandals for the walk and a wet deck at the aquatics center.'
        : tub || sauna
          ? 'Sandals for the outdoor soak.'
          : 'Sandals if you will be on a wet deck.';
    add(item('deck-sandals', 'Deck sandals', sandalWhy, 'evening', 'recommended'));
  }

  if (activities.includes('reunion-dinner')) {
    const kitchen = waiting(waitingItems, 'kitchen');
    add(
      item(
        'dinner-outfit',
        'One dressed-up outfit',
        'For dinner at the house. Comfortable shoes still win if the night ends outside.',
        'day',
        'essential',
      ),
    );
    add(
      item(
        'dinner-ingredients',
        'The meal, plus any special ingredients',
        kitchen
          ? `The kitchen is already published: ${quote(kitchen.source)} Bring food, not pots.`
          : 'Bring the food you plan to cook.',
        'day',
        'essential',
      ),
    );
  }

  if (party.kids > 0) {
    add(
      item(
        'kid-layers',
        'Kid layers for the same day you packed',
        listsBunks(house)
          ? 'The listing includes bunks, so skip the air mattress and pack clothes they can wear outside.'
          : 'Pack clothes they can wear outside, including one warmer layer than a valley afternoon suggests.',
        'party',
        'essential',
      ),
    );
    add(item('kid-snacks', 'Snacks for the kids', 'Canyon drives go better with food that is already in the bag.', 'party', 'recommended'));
  }

  if (party.toddlers > 0) {
    add(item('diapers', 'Diapers and wipes for the whole stay', 'Pack the stay, plus one spare day.', 'party', 'essential'));
    add(item('sleep-toy', 'The sleep toy they already use', 'The familiar one. A new one can wait.', 'party', 'recommended'));
    if (!has('pack-n-play')) {
      add(
        item(
          'play-yard',
          PLAY_YARD,
          'This house does not publish one. Bring it if a toddler is napping or sleeping over.',
          'party',
          'essential',
        ),
      );
    }
    if (!has('high-chair')) {
      add(
        item(
          'meal-seat',
          'High chair or a booster',
          'This house does not publish a high chair. Bring a seat for meals.',
          'party',
          'essential',
        ),
      );
    }
  }

  if (party.dogs > 0) {
    const yard = waiting(waitingItems, 'fenced-yard');
    add(
      item(
        'dog-kit',
        'Dog leash, waste bags, food, bowls, and a bed',
        yard
          ? `The listing includes a fenced yard: ${quote(yard.source)} Keep the leash on for the road and the canyon.`
          : 'Keep the leash on outside. Bring food, bowls, waste bags, and a bed or crate.',
        'party',
        'essential',
      ),
    );
  }

  if (has('laundry')) {
    const laundry = waiting(waitingItems, 'laundry');
    add(
      item(
        'fewer-outfits',
        'A few outfits, not a week of laundry',
        laundry ? `Washer and dryer are published: ${quote(laundry.source)}` : 'Washer and dryer are on the house list.',
        'evening',
        'recommended',
      ),
    );
  }
  if (!has('coffee')) {
    add(
      item(
        'coffee',
        'Coffee or tea for the first morning',
        'A coffee maker is not named on this house list.',
        'evening',
        'optional',
      ),
    );
  }
  const games = waiting(waitingItems, 'game-garage') ?? waiting(waitingItems, 'game-room');
  if (games) {
    add(
      item(
        'leave-games',
        'Leave the bulky games at home',
        `A game room is already published: ${quote(games.source)} A deck of cards is plenty if you want one.`,
        'evening',
        'optional',
      ),
    );
  }
  if (has('ev-chargers')) {
    const ev = waiting(waitingItems, 'ev-chargers');
    add(
      item(
        'leave-evse',
        'Leave the portable car charger at home',
        ev ? `Charging is already published: ${quote(ev.source)}` : 'Charging is already on the house list.',
        'evening',
        'optional',
      ),
    );
  }
  if (house === 'river') {
    const groceries = publishedPlace('river', /grocer/i);
    if (groceries) {
      add(item('groceries', 'Groceries before the canyon', groceries, 'evening', 'essential'));
    }
  }

  return items;
}

function groupItems(items: PackItem[]): PackingCategory[] {
  return CATEGORY_ORDER.map((id) => ({
    id,
    title: CATEGORY_TITLE[id],
    items: items
      .filter((entry) => entry.category === id)
      .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.label.localeCompare(b.label)),
  })).filter((category) => category.items.length > 0);
}

/** Seasonal clothes, live readings when they exist, and the house list of what to leave at home. */
export function buildPackingChecklist(input: PackingInput): PackingChecklist {
  const house = input.house;
  const season = input.season;
  const activities = normalizeActivities(input.activities);
  const party = normalizeParty(input.party);
  const conditionsStatus = resolveStatus(input);
  const live = presentedConditions(conditionsStatus, input);
  const alreadyAtHouse = houseAlreadyWaiting(house);
  const categories = groupItems(buildItems(house, season, activities, party, conditionsStatus, live, alreadyAtHouse));
  const plans = activities.length > 0 ? activities.map(activityLabel).join(', ') : 'an open plan';
  const label = seasonLabel(season);
  return {
    house,
    houseName: PACK_HOUSE_NAME[house],
    season,
    seasonLabel: label,
    activities,
    party,
    conditionsStatus,
    conditionsNote: conditionsNote(conditionsStatus, live),
    seasonalGuidance: seasonalGuidance(season, house),
    liveBadge: conditionsStatus === 'live' ? formatPackingBadge(house, live) : null,
    intro: `${PACK_HOUSE_NAME[house]} in ${label.toLowerCase()} for ${partyLine(party)}. Planned: ${plans}.`,
    categories,
    alreadyAtHouse,
    advisories: buildAdvisories(house, season, activities, party, conditionsStatus, live),
  };
}

export function packingItemIds(list: PackingChecklist): string[] {
  return list.categories.flatMap((category) => category.items.map((entry) => entry.id));
}

export function packingProgress(ids: readonly string[], checks: PackCheckState): { done: number; total: number; percent: number } {
  const total = ids.length;
  const done = ids.filter((id) => checks[id] === true).length;
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

export function packingStorageKey(house: HouseId, season: PackSeason): string {
  return `uml-canyon-pack:${house}:${season}`;
}

export function readPackingChecks(storage: Pick<Storage, 'getItem'> | undefined, key: string): PackCheckState {
  if (!storage || !key) return {};
  try {
    const raw = storage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: PackCheckState = {};
    for (const [id, value] of Object.entries(parsed)) {
      if (CHECK_ID.test(id) && value === true) out[id] = true;
    }
    return out;
  } catch {
    return {};
  }
}

export function writePackingChecks(storage: Pick<Storage, 'setItem'> | undefined, key: string, checks: PackCheckState): void {
  if (!storage || !key) return;
  try {
    const out: PackCheckState = {};
    for (const [id, value] of Object.entries(checks)) {
      if (CHECK_ID.test(id) && value === true) out[id] = true;
    }
    storage.setItem(key, JSON.stringify(out));
  } catch {
    // The list on screen still works when storage is blocked or full.
  }
}

export function togglePackingCheck(checks: PackCheckState, id: string): PackCheckState {
  if (!CHECK_ID.test(id)) return checks;
  if (checks[id]) {
    const next = { ...checks };
    delete next[id];
    return next;
  }
  return { ...checks, [id]: true };
}

/** Plain text a group can paste into a message. Checked rows use [x]. */
export function exportPackingList(list: PackingChecklist, checks: PackCheckState = {}): string {
  const ids = packingItemIds(list);
  const progress = packingProgress(ids, checks);
  const lines: string[] = [
    'CANYON PACKING LIST',
    list.houseName,
    list.intro,
  ];
  if (list.liveBadge) lines.push(list.liveBadge);
  lines.push('', 'CONDITIONS', list.conditionsNote, '', 'SEASON', list.seasonalGuidance);
  if (list.advisories.length > 0) {
    lines.push('', 'BEFORE YOU GO');
    for (const advisory of list.advisories) {
      lines.push(`${advisory.title}${advisory.live ? ' (live reading)' : ' (seasonal)'}`);
      lines.push(advisory.body);
    }
  }
  lines.push('', 'WHAT TO PACK');
  for (const category of list.categories) {
    lines.push(category.title);
    for (const entry of category.items) {
      const mark = checks[entry.id] ? '[x]' : '[ ]';
      lines.push(`${mark} ${entry.label} \u2014 ${entry.why}`);
    }
  }
  lines.push('', 'ALREADY WAITING AT THE HOUSE');
  for (const entry of list.alreadyAtHouse) {
    const where = entry.place === 'walk' ? 'short walk' : 'at the house';
    lines.push(`${entry.title} (${where}) \u2014 ${entry.detail}`);
  }
  lines.push('', `${progress.done} of ${progress.total} marked.`, 'This list does not hold dates.');
  return lines.map((line) => guard(line) || (LEAK.test(line) ? '' : line)).filter((line) => line.length > 0 || line === '').join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
