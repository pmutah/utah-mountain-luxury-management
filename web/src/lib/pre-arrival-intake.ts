/**
 * Nora pre-arrival brief.
 *
 * Amenities are read from the house catalog. Quiet hours, event limits, hot-tub
 * care, and the early or late request clocks are read from the published house
 * rules. Check-in and checkout are read from the guest guide on each house.
 * The brief is a wish list for chat or email. Nothing is priced, stored, or confirmed.
 */

import { houseProfile } from './house-catalog';
import { eventHoldLine, houseRules, quietHoursSentence, quoteActionLine } from './house-rules';
import { houseStay } from './house-stay';
import { isRealDay } from './market/dates';
import type { HouseId } from './market/types';

export const PRE_ARRIVAL_HASH_VERSION = 'pa1';

export const PRE_ARRIVAL_BRIEF_TITLE = 'Nora Pre-Arrival Brief';

export const PRE_ARRIVAL_TURNAROUND =
  'Early check-in and late checkout are subject to turnaround availability and are never guaranteed.';

export const PRE_ARRIVAL_CLOSING = 'Nothing is sent from this note. Paste it into guest chat or email.';

const NAME_MAX = 48;
const NOTE_MAX = 140;
const HASH_MAX = 2000;

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const OCCASIONS = [
  { id: 'reunion', label: 'Reunion' },
  { id: 'ski-week', label: 'Ski week' },
  { id: 'anniversary', label: 'Anniversary' },
  { id: 'birthday', label: 'Birthday' },
  { id: 'wedding-group', label: 'Wedding group' },
  { id: 'retreat', label: 'Retreat' },
  { id: 'quiet-escape', label: 'Quiet escape' },
] as const;

export type CelebrationOccasion = (typeof OCCASIONS)[number]['id'];

export const ARRIVAL_WINDOWS = [
  {
    id: 'standard',
    label: 'Published window',
    detail: 'Check-in and checkout stay on the published clocks.',
    flex: 'none',
  },
  {
    id: 'after-check-in',
    label: 'Later on arrival day',
    detail: 'Arrive after the published check-in. Leave at the published checkout.',
    flex: 'none',
  },
  {
    id: 'early-request',
    label: 'Early check-in request',
    detail: 'A request only. Subject to turnaround availability. Never guaranteed.',
    flex: 'early',
  },
  {
    id: 'late-request',
    label: 'Late checkout request',
    detail: 'A request only. Subject to turnaround availability. Never guaranteed.',
    flex: 'late',
  },
  {
    id: 'early-and-late',
    label: 'Early and late request',
    detail: 'Both are requests. Subject to turnaround availability. Never guaranteed.',
    flex: 'both',
  },
] as const;

export type ArrivalWindowId = (typeof ARRIVAL_WINDOWS)[number]['id'];

export const WISH_OPTIONS = [
  { id: 'private-chef', label: 'Private chef inquiry' },
  { id: 'grocery-delivery', label: 'Grocery delivery timing' },
  { id: 'hot-tub', label: 'Hot tub readiness' },
  { id: 'sauna', label: 'River sauna readiness' },
] as const;

export type NoraWishId = (typeof WISH_OPTIONS)[number]['id'];

export type PreArrivalScope = HouseId | 'together';

export type PartyNotes = {
  infantsToddlers: boolean;
  mainFloorMobility: boolean;
  evDrivers: boolean;
};

export type PreArrivalIntake = {
  house: PreArrivalScope;
  guestName: string;
  occasion: CelebrationOccasion;
  arrivalWindow: ArrivalWindowId;
  party: PartyNotes;
  wishes: NoraWishId[];
  note: string;
  arriveOn: string;
  leaveOn: string;
};

export type PublishedClocks = {
  aligned: boolean;
  checkIn: string;
  checkOut: string;
  summary: string;
};

type PreArrivalDraft = {
  house?: string;
  guestName?: string;
  occasion?: string;
  arrivalWindow?: string;
  party?: Partial<PartyNotes>;
  wishes?: readonly string[];
  note?: string;
  arriveOn?: string;
  leaveOn?: string;
};

const HOUSE_CODE: Record<PreArrivalScope, string> = {
  river: 'ri',
  ranch: 'ra',
  lindon: 'li',
  together: 'to',
};

const OCCASION_CODE: Record<CelebrationOccasion, string> = {
  reunion: 'ru',
  'ski-week': 'sk',
  anniversary: 'an',
  birthday: 'bi',
  'wedding-group': 'we',
  retreat: 'rt',
  'quiet-escape': 'qe',
};

const WINDOW_CODE: Record<ArrivalWindowId, string> = {
  standard: 'st',
  'after-check-in': 'af',
  'early-request': 'ea',
  'late-request': 'la',
  'early-and-late': 'el',
};

const WISH_CHAR: Record<NoraWishId, string> = {
  'private-chef': 'c',
  'grocery-delivery': 'g',
  'hot-tub': 't',
  sauna: 's',
};

const PARTY_CHAR = {
  infantsToddlers: 'i',
  mainFloorMobility: 'm',
  evDrivers: 'e',
} as const;

const FIELD_KEYS = new Set(['h', 'o', 'w', 'p', 'n', 'g', 'a', 'b', 't']);

const PHONE = /(?:\+?1[-.\s]*)?(?:\(?\d{3}\)?[-.\s]*)\d{3}[-.\s]*\d{4}/;

export function scopeHouses(scope: PreArrivalScope): readonly HouseId[] {
  if (scope === 'together') return ['ranch', 'river'];
  return [scope];
}

export function scopeLabel(scope: PreArrivalScope): string {
  if (scope === 'together') return `${HOUSE_NAME.ranch} and ${HOUSE_NAME.river}`;
  return HOUSE_NAME[scope];
}

export function publishedStayClocks(scope: PreArrivalScope): PublishedClocks {
  const rows = scopeHouses(scope).map((house) => {
    const stay = houseStay(house);
    return { house, checkIn: stay.checkIn, checkOut: stay.checkOut };
  });
  const first = rows[0];
  if (!first) {
    return { aligned: false, checkIn: '', checkOut: '', summary: 'Published check-in and checkout are not on file.' };
  }
  const aligned = rows.every((row) => row.checkIn === first.checkIn && row.checkOut === first.checkOut);
  if (aligned) {
    return {
      aligned: true,
      checkIn: first.checkIn,
      checkOut: first.checkOut,
      summary: `Published check-in is ${first.checkIn}. Published checkout is ${first.checkOut}.`,
    };
  }
  const summary = rows
    .map((row) => `${HOUSE_NAME[row.house]} check-in ${row.checkIn}, checkout ${row.checkOut}.`)
    .join(' ');
  return { aligned: false, checkIn: '', checkOut: '', summary };
}

/** The published early-arrival request clock from the house rules, when that sentence is still there. */
export function earlyRequestClock(): string | null {
  return quoteActionLine(false, 'early').match(/Arrive at (\d{1,2}:\d{2} [AP]M)/)?.[1] ?? null;
}

/** The published late-checkout request clock from the house rules, when that sentence is still there. */
export function lateRequestClock(): string | null {
  return quoteActionLine(false, 'departure').match(/Leave at (\d{1,2}:\d{2} [AP]M)/)?.[1] ?? null;
}

export function wishAllowed(scope: PreArrivalScope, wish: NoraWishId): boolean {
  const houses = scopeHouses(scope);
  if (wish === 'hot-tub') return houses.some((house) => hotTubLabel(house) !== null);
  if (wish === 'sauna') return houses.some((house) => saunaLabel(house) !== null);
  if (wish === 'private-chef') return houses.some((house) => kitchenLabels(house).length > 0);
  return wish === 'grocery-delivery';
}

export function availableWishes(scope: PreArrivalScope): NoraWishId[] {
  return WISH_OPTIONS.map((wish) => wish.id).filter((id) => wishAllowed(scope, id));
}

/**
 * River's published EV chargers, and only River's.
 * Ranch and Lindon return null. Together names River and says Ranch does not include charging.
 */
export function evChargerHighlight(scope: PreArrivalScope): string | null {
  const houses = scopeHouses(scope);
  if (!houses.some((house) => evLabel(house))) return null;
  return houses
    .map((house) => {
      const label = evLabel(house);
      return label
        ? `${HOUSE_NAME[house]} publishes ${publishesPhrase(label)}.`
        : `${HOUSE_NAME[house]} listing does not include charging.`;
    })
    .join(' ');
}

export function blankPreArrivalIntake(partial?: { house?: PreArrivalScope; guestName?: string }): PreArrivalIntake {
  return normalizePreArrival({
    house: partial?.house ?? 'river',
    guestName: partial?.guestName ?? '',
    occasion: 'quiet-escape',
    arrivalWindow: 'standard',
    party: { infantsToddlers: false, mainFloorMobility: false, evDrivers: false },
    wishes: [],
    note: '',
    arriveOn: '',
    leaveOn: '',
  });
}

export function normalizePreArrival(input: PreArrivalDraft): PreArrivalIntake {
  const house = isScope(input.house) ? input.house : 'river';
  const occasion = isOccasion(input.occasion) ? input.occasion : 'quiet-escape';
  const arrivalWindow = isWindow(input.arrivalWindow) ? input.arrivalWindow : 'standard';
  const party: PartyNotes = {
    infantsToddlers: input.party?.infantsToddlers === true,
    mainFloorMobility: input.party?.mainFloorMobility === true,
    evDrivers: input.party?.evDrivers === true,
  };
  const requested = (input.wishes ?? []).filter(isWish);
  const wishes = WISH_OPTIONS.map((wish) => wish.id).filter((id) => requested.includes(id) && wishAllowed(house, id));
  const arriveOn = isRealDay(input.arriveOn ?? '') ? (input.arriveOn ?? '') : '';
  let leaveOn = isRealDay(input.leaveOn ?? '') ? (input.leaveOn ?? '') : '';
  if (arriveOn && leaveOn && leaveOn <= arriveOn) leaveOn = '';
  return {
    house,
    guestName: cleanUserText(input.guestName ?? '', NAME_MAX),
    occasion,
    arrivalWindow,
    party,
    wishes,
    note: cleanUserText(input.note ?? '', NOTE_MAX),
    arriveOn,
    leaveOn,
  };
}

export function encodePreArrivalHash(input: PreArrivalDraft): string {
  const intake = normalizePreArrival(input);
  const parts = [
    `h=${HOUSE_CODE[intake.house]}`,
    `o=${OCCASION_CODE[intake.occasion]}`,
    `w=${WINDOW_CODE[intake.arrivalWindow]}`,
  ];
  const party = partyCode(intake.party);
  if (party) parts.push(`p=${party}`);
  const wishes = wishCode(intake.wishes);
  if (wishes) parts.push(`n=${wishes}`);
  if (intake.guestName) parts.push(`g=${encodeURIComponent(intake.guestName)}`);
  if (intake.arriveOn) parts.push(`a=${intake.arriveOn}`);
  if (intake.leaveOn) parts.push(`b=${intake.leaveOn}`);
  if (intake.note) parts.push(`t=${encodeURIComponent(intake.note)}`);
  return `${PRE_ARRIVAL_HASH_VERSION}.${parts.join('&')}`;
}

/** A raw fragment, a leading hash, or a full URL. Malformed input returns null and never throws. */
export function decodePreArrivalHash(fragment: string | null | undefined): PreArrivalIntake | null {
  if (typeof fragment !== 'string') return null;
  try {
    const hash = hashBody(fragment);
    if (!hash || hash.length > HASH_MAX || !hash.startsWith(`${PRE_ARRIVAL_HASH_VERSION}.`)) return null;
    const fields = readFields(hash.slice(PRE_ARRIVAL_HASH_VERSION.length + 1));
    if (!fields) return null;
    const house = byCode(HOUSE_CODE, fields.get('h') ?? '');
    const occasion = byCode(OCCASION_CODE, fields.get('o') ?? '');
    const arrivalWindow = byCode(WINDOW_CODE, fields.get('w') ?? '');
    if (!house || !occasion || !arrivalWindow) return null;
    const partyFlags = decodeFlags(fields.get('p'), PARTY_FROM_CHAR);
    const wishFlags = decodeFlags(fields.get('n'), WISH_FROM_CHAR);
    if (!partyFlags || !wishFlags) return null;
    const guestName = readEncoded(fields, 'g');
    const note = readEncoded(fields, 't');
    if (guestName === null || note === null) return null;
    return normalizePreArrival({
      house,
      occasion,
      arrivalWindow,
      guestName: guestName ?? '',
      note: note ?? '',
      arriveOn: fields.get('a') ?? '',
      leaveOn: fields.get('b') ?? '',
      party: {
        infantsToddlers: partyFlags.includes('infantsToddlers'),
        mainFloorMobility: partyFlags.includes('mainFloorMobility'),
        evDrivers: partyFlags.includes('evDrivers'),
      },
      wishes: wishFlags,
    });
  } catch {
    return null;
  }
}

export function preArrivalShareHref(input: PreArrivalDraft, pageUrl = 'https://utahmountainluxury.com/'): string {
  const base = pageUrl.split('#')[0] || 'https://utahmountainluxury.com/';
  return `${base}#${encodePreArrivalHash(input)}`;
}

export function formatNoraBrief(input: PreArrivalDraft): string {
  const intake = normalizePreArrival(input);
  const heading = [PRE_ARRIVAL_BRIEF_TITLE, scopeLabel(intake.house)];
  if (intake.guestName) heading.push(`Guest: ${intake.guestName}`);
  const blocks = [
    heading.join('\n'),
    section('Occasion', occasionLines(intake.house, intake.occasion)),
    section('Arrival window', arrivalLines(intake)),
    section('Party', partyLines(intake)),
    section('Nora wishes', wishLines(intake)),
    section('Note', intake.note ? [intake.note] : []),
    PRE_ARRIVAL_CLOSING,
  ].filter((block) => block.length > 0);
  return blocks.join('\n\n');
}

const PARTY_FROM_CHAR: Record<string, keyof PartyNotes> = {
  i: 'infantsToddlers',
  m: 'mainFloorMobility',
  e: 'evDrivers',
};

const WISH_FROM_CHAR: Record<string, NoraWishId> = {
  c: 'private-chef',
  g: 'grocery-delivery',
  t: 'hot-tub',
  s: 'sauna',
};

function isScope(value: string | undefined): value is PreArrivalScope {
  return value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together';
}

function isOccasion(value: string | undefined): value is CelebrationOccasion {
  return OCCASIONS.some((row) => row.id === value);
}

function isWindow(value: string | undefined): value is ArrivalWindowId {
  return ARRIVAL_WINDOWS.some((row) => row.id === value);
}

function isWish(value: string): value is NoraWishId {
  return WISH_OPTIONS.some((wish) => wish.id === value);
}

function containsPhone(text: string): boolean {
  return PHONE.test(text);
}

function cleanUserText(value: string, max: number): string {
  const stripped = value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, ' ')
    .replace(/(?:\+?1[-.\s]*)?(?:\(?\d{3}\)?[-.\s]*)\d{3}[-.\s]*\d{4}/g, ' ')
    .replace(/\$\d[\d,]*(?:\.\d{1,2})?/g, ' ')
    .replace(/\bUSD\s*\d[\d,]*/gi, ' ')
    .replace(/\$/g, ' ')
    .replace(/door\s*codes?(?:\s+is)?(?:\s+\d+)?/gi, ' ')
    .replace(/wi-?fi/gi, ' ')
    .replace(/pass(?:word|code)s?(?:\s+is)?(?:\s+\S+)?/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return [...stripped].slice(0, max).join('').trim();
}

function safePublished(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line || line.includes('$') || /door\s*code|wi-?fi|password|passcode/i.test(line) || containsPhone(line)) return '';
  return line;
}

function withPeriod(text: string): string {
  const line = text.trim();
  if (!line) return '';
  return /[.!?]$/.test(line) ? line : `${line}.`;
}

function publishesPhrase(label: string): string {
  const text = `${label.charAt(0).toLowerCase()}${label.slice(1)}`;
  if (/^(a|an|the|\d|one|two|three|four|five|six|seven|eight|nine)\b/i.test(text)) return text;
  return `${/^[aeiou]/i.test(text) ? 'an' : 'a'} ${text}`;
}

function joinList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`;
}

function dedupe(lines: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of lines) {
    if (!line || seen.has(line)) continue;
    seen.add(line);
    out.push(line);
  }
  return out;
}

function uniqueText(items: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function sentencesOf(house: HouseId): string[] {
  const profile = houseProfile(house);
  const chunks = [
    ...profile.story,
    profile.setting,
    profile.tagline,
    ...profile.highlights.flatMap((row) => [row.title, row.detail]),
    ...profile.amenityGroups.flatMap((group) => group.items),
  ];
  return chunks.flatMap((chunk) => chunk.split(/(?<=\.)\s+/)).map((sentence) => sentence.trim()).filter(Boolean);
}

function amenityMatch(house: HouseId, pattern: RegExp): string | null {
  const profile = houseProfile(house);
  const item = profile.amenityGroups.flatMap((group) => group.items).find((row) => pattern.test(row));
  if (item) return item;
  const highlight = profile.highlights.find((row) => pattern.test(`${row.title} ${row.detail}`));
  return highlight?.title ?? null;
}

function hotTubLabel(house: HouseId): string | null {
  return amenityMatch(house, /\bhot tub\b/i);
}

function saunaLabel(house: HouseId): string | null {
  return amenityMatch(house, /\bsauna\b/i);
}

function evLabel(house: HouseId): string | null {
  return amenityMatch(house, /\bEV chargers?\b/i);
}

function kitchenLabels(house: HouseId): string[] {
  const profile = houseProfile(house);
  const items = profile.amenityGroups.flatMap((group) => group.items).filter((item) => /\bkitchens?\b/i.test(item));
  const titles = profile.highlights.map((row) => row.title).filter((title) => /\bkitchens?\b/i.test(title));
  return uniqueText([...items, ...titles]);
}

function childGear(house: HouseId): string[] {
  return uniqueText(
    houseProfile(house)
      .amenityGroups.flatMap((group) => group.items)
      .filter((item) => /\bpack\b|\bhigh chair\b|\bcrib\b/i.test(item)),
  );
}

function mainFloorBits(house: HouseId): string[] {
  const profile = houseProfile(house);
  const bits: string[] = [];
  for (const paragraph of profile.story) {
    for (const sentence of paragraph.split(/(?<=\.)\s+/)) {
      if (/\bmain floor\b/i.test(sentence)) bits.push(sentence.trim());
    }
  }
  for (const room of profile.rooms) {
    if (/\bmain level\b/i.test(room.where)) bits.push(`${room.name}: ${room.beds}, ${room.where}.`);
  }
  return uniqueText(bits.map((bit) => safePublished(bit)).filter(Boolean));
}

function listsStepFree(house: HouseId): boolean {
  return /\belevator\b|\bstep-free\b|\bwheelchair\b/i.test(sentencesOf(house).join(' '));
}

function hotTubRule(house: HouseId): string | null {
  const text = houseRules(house).find((rule) => rule.id === 'tub')?.text ?? '';
  const clean = safePublished(text);
  return clean || null;
}

function sundanceLine(house: HouseId): string | null {
  const hits = sentencesOf(house).filter((sentence) => /\bSundance\b/.test(sentence));
  const clean = hits
    .map((sentence) => safePublished(sentence))
    .find((sentence) => sentence && !/\bsauna\b|\bhot tub\b|\bEV chargers?\b/i.test(sentence));
  if (clean) return withPeriod(clean);
  if (hits.length > 0) return 'The listing mentions Sundance.';
  return null;
}

function groceryLines(house: HouseId): string[] {
  const items = houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .filter((item) => /\bgrocer(?:y|ies)\b/i.test(item));
  const arrival = houseStay(house).arrival;
  const extra = /\bgrocer(?:y|ies)\b/i.test(arrival) ? [arrival] : [];
  return uniqueText([...items, ...extra].map((line) => safePublished(line)).filter(Boolean));
}

function quietLines(scope: PreArrivalScope): string[] {
  const rows = scopeHouses(scope)
    .map((house) => ({ house, line: safePublished(quietHoursSentence(house)) }))
    .filter((row): row is { house: HouseId; line: string } => row.line.length > 0);
  const unique = [...new Set(rows.map((row) => row.line))];
  if (unique.length === 1) return [unique[0] ?? ''].filter(Boolean);
  return rows.map((row) => `${HOUSE_NAME[row.house]}: ${row.line}`);
}

function occasionLines(scope: PreArrivalScope, occasion: CelebrationOccasion): string[] {
  const label = OCCASIONS.find((row) => row.id === occasion)?.label ?? 'Stay';
  const lines = [`${label}.`];
  if (occasion === 'reunion' && scopeHouses(scope).includes('ranch')) {
    lines.push('The Ranch House listing names a family reunion among the stays it describes.');
  }
  if (occasion === 'reunion' && scopeHouses(scope).includes('river')) {
    lines.push('The River House listing describes a lodge built for large groups.');
  }
  if (occasion === 'ski-week') {
    lines.push('Ski plans stay with Nora. Nothing is reserved.');
    for (const house of scopeHouses(scope)) {
      const line = sundanceLine(house);
      lines.push(
        line ? `${HOUSE_NAME[house]}: ${line}` : `${HOUSE_NAME[house]} listing does not place the house at a ski resort.`,
      );
    }
  }
  if (occasion === 'anniversary' || occasion === 'birthday') {
    lines.push(`The ${label.toLowerCase()} is a note for Nora. It does not reserve a table or a cook.`);
  }
  if (occasion === 'wedding-group') lines.push('A wedding group is a note for Nora.');
  if (occasion === 'retreat') lines.push('A retreat is a note for Nora.');
  if (occasion === 'quiet-escape') lines.push('A quiet escape stays inside the published quiet hours.');
  for (const house of scopeHouses(scope)) {
    const hold = safePublished(eventHoldLine(house));
    if (hold) lines.push(hold);
  }
  lines.push(...quietLines(scope));
  return dedupe(lines);
}

function arrivalLines(intake: PreArrivalIntake): string[] {
  const clocks = publishedStayClocks(intake.house);
  const flex = ARRIVAL_WINDOWS.find((row) => row.id === intake.arrivalWindow)?.flex ?? 'none';
  const lines = [clocks.summary];
  if (intake.arriveOn) lines.push(`Arrival date: ${prettyDay(intake.arriveOn)}.`);
  if (intake.leaveOn) lines.push(`Departure date: ${prettyDay(intake.leaveOn)}.`);
  if (intake.arriveOn || intake.leaveOn) lines.push('These dates are a note. They do not show the house is open.');
  if (clocks.aligned && intake.arrivalWindow === 'standard') {
    lines.push('This window stays on the published check-in and checkout.');
  }
  if (clocks.aligned && intake.arrivalWindow === 'after-check-in') {
    lines.push(`The party plans to arrive after ${clocks.checkIn} on arrival day and to leave by ${clocks.checkOut}.`);
  }
  if (flex === 'early' || flex === 'both') {
    const early = earlyRequestClock();
    lines.push(
      clocks.aligned && early
        ? `Early check-in at ${early} is a request only. Checkout stays at ${clocks.checkOut}.`
        : 'Early check-in is a request only.',
    );
  }
  if (flex === 'late' || flex === 'both') {
    const late = lateRequestClock();
    lines.push(
      clocks.aligned && late
        ? `Check-in stays at ${clocks.checkIn}. Late checkout at ${late} is a request only.`
        : 'Late checkout is a request only.',
    );
  }
  lines.push(PRE_ARRIVAL_TURNAROUND);
  lines.push('This note does not hold a time.');
  return lines.filter(Boolean);
}

function partyLines(intake: PreArrivalIntake): string[] {
  const lines: string[] = [];
  if (intake.party.infantsToddlers) {
    for (const house of scopeHouses(intake.house)) {
      const gear = childGear(house);
      lines.push(
        gear.length > 0
          ? `For little ones, ${HOUSE_NAME[house]} publishes ${joinList(gear)}.`
          : `${HOUSE_NAME[house]} listing does not name a pack-and-play or a high chair.`,
      );
    }
  }
  if (intake.party.mainFloorMobility) {
    lines.push('Main-floor preference is noted for Nora.');
    for (const house of scopeHouses(intake.house)) {
      const bits = mainFloorBits(house);
      if (bits.length === 0) lines.push(`${HOUSE_NAME[house]} listing does not describe the main floor.`);
      for (const bit of bits) lines.push(`${HOUSE_NAME[house]}: ${withPeriod(bit)}`);
      if (!listsStepFree(house)) {
        lines.push(`${HOUSE_NAME[house]} listing does not describe an elevator or a step-free entrance.`);
      }
    }
  }
  if (intake.party.evDrivers) {
    for (const house of scopeHouses(intake.house)) {
      const label = evLabel(house);
      lines.push(
        label
          ? `${HOUSE_NAME[house]} publishes ${publishesPhrase(label)}.`
          : `${HOUSE_NAME[house]} listing does not include charging.`,
      );
    }
  }
  return lines;
}

function wishLines(intake: PreArrivalIntake): string[] {
  const lines: string[] = [];
  if (intake.wishes.includes('private-chef')) {
    for (const house of scopeHouses(intake.house)) {
      const kitchens = kitchenLabels(house);
      if (kitchens.length === 0) continue;
      lines.push(
        `${HOUSE_NAME[house]} publishes ${joinList(kitchens.map((item) => publishesPhrase(item)))}. A private chef is an inquiry for Nora. The listing does not include a cook.`,
      );
    }
  }
  if (intake.wishes.includes('grocery-delivery')) {
    lines.push('Grocery timing is a wish for Nora. Nothing is ordered.');
    for (const house of scopeHouses(intake.house)) {
      const published = groceryLines(house);
      if (published.length === 0) {
        lines.push(`${HOUSE_NAME[house]} listing does not name a grocery service.`);
        continue;
      }
      for (const line of published) lines.push(`${HOUSE_NAME[house]}: ${withPeriod(line)}`);
    }
  }
  if (intake.wishes.includes('hot-tub')) {
    for (const house of scopeHouses(intake.house)) {
      const label = hotTubLabel(house);
      if (!label) continue;
      const rule = hotTubRule(house);
      const care = rule ? ` House note: ${withPeriod(rule)}` : '';
      lines.push(`${HOUSE_NAME[house]} publishes ${publishesPhrase(label)}. Hot tub readiness is a wish for Nora.${care}`);
    }
  }
  if (intake.wishes.includes('sauna')) {
    for (const house of scopeHouses(intake.house)) {
      const label = saunaLabel(house);
      if (!label) continue;
      lines.push(`${HOUSE_NAME[house]} publishes ${publishesPhrase(label)}. Sauna readiness is a wish for Nora.`);
    }
  }
  return lines;
}

function prettyDay(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const label = MONTHS[(month ?? 1) - 1];
  if (!label || !year || !day) return iso;
  return `${label} ${day}, ${year}`;
}

function section(title: string, lines: readonly string[]): string {
  const body = lines.map((line) => line.trim()).filter(Boolean);
  if (body.length === 0) return '';
  return [title, ...body].join('\n');
}

function partyCode(party: PartyNotes): string {
  return `${party.infantsToddlers ? PARTY_CHAR.infantsToddlers : ''}${party.mainFloorMobility ? PARTY_CHAR.mainFloorMobility : ''}${party.evDrivers ? PARTY_CHAR.evDrivers : ''}`;
}

function wishCode(wishes: readonly NoraWishId[]): string {
  return WISH_OPTIONS.map((wish) => (wishes.includes(wish.id) ? WISH_CHAR[wish.id] : '')).join('');
}

function hashBody(fragment: string): string {
  const trimmed = fragment.trim();
  const hashIndex = trimmed.indexOf('#');
  return (hashIndex >= 0 ? trimmed.slice(hashIndex + 1) : trimmed).trim();
}

function readFields(body: string): Map<string, string> | null {
  if (!body) return null;
  const fields = new Map<string, string>();
  for (const pair of body.split('&')) {
    if (!pair) return null;
    const index = pair.indexOf('=');
    if (index <= 0) return null;
    const key = pair.slice(0, index);
    if (!FIELD_KEYS.has(key) || fields.has(key)) return null;
    fields.set(key, pair.slice(index + 1));
  }
  if (!fields.has('h') || !fields.has('o') || !fields.has('w')) return null;
  return fields;
}

function byCode<T extends string>(table: Record<T, string>, code: string): T | null {
  const hit = (Object.keys(table) as T[]).find((key) => table[key] === code);
  return hit ?? null;
}

function decodeFlags<T extends string>(raw: string | undefined, table: Record<string, T>): T[] | null {
  if (raw === undefined || raw === '') return [];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const char of raw) {
    if (seen.has(char)) return null;
    seen.add(char);
    const id = table[char];
    if (!id) return null;
    out.push(id);
  }
  return out;
}

function decodeToken(value: string): string | null {
  try {
    return decodeURIComponent(value.replace(/\+/g, '%20'));
  } catch {
    return null;
  }
}

/** Absent field is undefined. A broken escape is null. */
function readEncoded(fields: Map<string, string>, key: string): string | null | undefined {
  if (!fields.has(key)) return undefined;
  return decodeToken(fields.get(key) ?? '');
}
