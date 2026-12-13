/**
 * Owner arrival staging, welcome baskets, and seasonal amenity playbook.
 *
 * River House is the Provo Canyon lodge: Main Lodge and Rec Wing arrival
 * lighting, a dining-table welcome basket, a hot tub, a barrel sauna, a heated
 * game garage, and 3 EV chargers. It has no fenced yard, pool table, or arcade.
 * Ranch House is the foothill house: a brick fireplace, a pergola hot tub, a
 * game room with a pool table and arcade, a detached casita, and a fenced yard.
 * It has no barrel sauna, septic, EV charger, or riverbank.
 * Lindon House is Brandon's house: a covered porch, a stone fireplace, a
 * kitchen coffee station, and a fenced yard. It has no hot tub, barrel sauna,
 * game room, septic, or EV charger.
 *
 * The staging log and custom basket list start empty. Confirmed check-ins come
 * only from reservations passed in. Cancelled stays stay off the queue.
 * Days until arrival are whole UTC days. A partner session passes hideLindon.
 * Saves and resets in that mode put existing Lindon rows back unchanged and
 * refuse edits aimed at that house. This desk does not split partner money.
 *
 * Persistence uses a Storage adapter under `uml-welcome-staging-v1`.
 */
import type { Reservation } from './api';
import { isRealDay } from './market/dates';

export const WELCOME_STORAGE_KEY = 'uml-welcome-staging-v1';
export const WELCOME_VERSION = 1;
export const WELCOME_SOON_DAYS = 2;
export const WELCOME_SHEET_TITLE = 'Caretaker Arrival Staging Sheet';
export const WELCOME_PRIVACY_LINE =
  'Leave door codes, lockbox PINs, Wi-Fi passwords, phone numbers, and prices out of notes.';

const NOTE_LIMIT = 400;
const LABEL_LIMIT = 80;
const GUEST_LIMIT = 80;
const SOURCE_LIMIT = 40;
const MAX_LOGS = 200;
const MAX_ITEMS = 200;
const COST_MAX = 100_000;
const MS_PER_DAY = 86_400_000;

export const WELCOME_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type WelcomeHouseId = (typeof WELCOME_HOUSES)[number];
export type WelcomeHouseFilter = 'all' | WelcomeHouseId;

export const STAY_TIERS = [
  'standard_stay',
  'anniversary_milestone',
  'family_reunion',
  'winter_ski_crew',
  'corporate_retreat',
  'repeat_guest',
] as const;
export type StayTier = (typeof STAY_TIERS)[number];

export const WELCOME_SEASONS = ['winter', 'summer', 'shoulder'] as const;
export type WelcomeSeason = (typeof WELCOME_SEASONS)[number];

export const HOUSE_LABEL: Record<WelcomeHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const HOUSE_CHIP: Record<WelcomeHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const TIER_LABEL: Record<StayTier, string> = {
  standard_stay: 'Standard stay',
  anniversary_milestone: 'Anniversary milestone',
  family_reunion: 'Family reunion',
  winter_ski_crew: 'Winter ski crew',
  corporate_retreat: 'Corporate retreat',
  repeat_guest: 'Repeat guest',
};

export const SEASON_LABEL: Record<WelcomeSeason, string> = {
  winter: 'Winter',
  summer: 'Summer',
  shoulder: 'Shoulder',
};

const HOUSE_ORDER: Record<WelcomeHouseId, number> = { river: 0, ranch: 1, lindon: 2 };

const ID_RE = /^[a-z0-9][a-z0-9:-]{0,80}$/;
const COST_RE = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;

const EXCLUDED_STATUS = new Set([
  'cancelled',
  'canceled',
  'blocked',
  'declined',
  'inquiry',
  'requested',
  'request',
  'pending',
  'hold',
  'held',
  'expired',
  'draft',
]);

export type ArrivalStep = {
  id: string;
  label: string;
  detail: string;
};

export type ArrivalSignature = {
  house: WelcomeHouseId;
  steps: readonly ArrivalStep[];
  seasonal: Readonly<Record<WelcomeSeason, string>>;
};

export type TierPreset = {
  id: StayTier;
  label: string;
  emphasis: string;
  basket: readonly string[];
};

export type StagingLog = {
  id: string;
  house: WelcomeHouseId;
  tier: StayTier;
  checkIn: string;
  note: string;
  costUsd: number | null;
  recordedOn: string;
};

export type BasketItem = {
  id: string;
  house: WelcomeHouseId;
  label: string;
  note: string;
};

export type WelcomeState = {
  version: 1;
  logs: StagingLog[];
  items: BasketItem[];
};

export type StagingLogInput = {
  id?: string;
  house?: string;
  tier?: string;
  checkIn?: string;
  note?: string;
  costUsd?: number | string | null;
};

export type BasketItemInput = {
  id?: string;
  house?: string;
  label?: string;
  note?: string;
};

export type WelcomeRefusal = 'hidden' | 'house' | 'tier' | 'date' | 'cost' | 'empty' | 'full' | 'not_found';

export type WelcomeWriteResult =
  | { ok: true; state: WelcomeState; id: string }
  | { ok: false; reason: WelcomeRefusal; state: WelcomeState };

export type WelcomeOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type WelcomeQuery = WelcomeOptions & {
  reservations?: readonly Reservation[] | null;
  house?: WelcomeHouseFilter;
};

export type WelcomeStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type PresentedStep = ArrivalStep & { token: string };

export type PresentedSignature = {
  house: WelcomeHouseId;
  token: string;
  label: string;
  setting: string;
  seasonNote: string;
  steps: readonly PresentedStep[];
};

export type PresentedArrival = {
  id: string;
  token: string;
  house: WelcomeHouseId;
  houseLabel: string;
  setting: string;
  guestLabel: string;
  checkIn: string;
  checkOut: string;
  daysUntil: number;
  dayLabel: string;
  source: string;
};

export type PresentedLog = StagingLog & {
  token: string;
  houseLabel: string;
  setting: string;
  tierLabel: string;
};

export type PresentedItem = BasketItem & {
  token: string;
  houseLabel: string;
  setting: string;
};

export type WelcomeSummary = {
  arrivals: number;
  dueSoon: number;
  steps: number;
  logs: number;
  items: number;
};

export type WelcomeView = {
  asOf: string;
  season: WelcomeSeason;
  partnerView: boolean;
  house: WelcomeHouseFilter;
  houses: WelcomeHouseId[];
  summary: WelcomeSummary;
  arrivals: PresentedArrival[];
  signatures: PresentedSignature[];
  tiers: readonly TierPreset[];
  logs: PresentedLog[];
  items: PresentedItem[];
  sheet: string;
};

function step(id: string, label: string, detail: string): ArrivalStep {
  return Object.freeze({ id, label, detail });
}

function signature(
  house: WelcomeHouseId,
  steps: readonly ArrivalStep[],
  seasonal: Record<WelcomeSeason, string>,
): ArrivalSignature {
  return Object.freeze({
    house,
    steps: Object.freeze(steps.map((row) => Object.freeze({ ...row }))),
    seasonal: Object.freeze({ ...seasonal }),
  });
}

export const ARRIVAL_SIGNATURES: readonly ArrivalSignature[] = Object.freeze([
  signature(
    'river',
    [
      step(
        'river-lighting',
        'Main Lodge and Rec Wing warm arrival lighting',
        'Turn on warm arrival lights in the Main Lodge and the Rec Wing before the door opens.',
      ),
      step(
        'river-basket',
        'Welcome note and local basket on the dining table',
        'Set the welcome note and the local basket on the dining table.',
      ),
      step('river-hot-tub', 'Hot tub heated and clean', 'Heat the hot tub and leave the water clean for arrival.'),
      step('river-sauna', 'Barrel sauna staged', 'Stage the barrel sauna so it is ready to use.'),
      step(
        'river-garage',
        'Heated game garage clear for ski and gear drop',
        'Clear the heated game garage for ski and gear drop.',
      ),
      step('river-ev', '3 EV chargers neatly coiled', 'Coil the 3 EV chargers so the cords are tidy.'),
    ],
    {
      winter: 'Heat the hot tub, stage the barrel sauna, clear the heated game garage, and coil the 3 EV chargers.',
      summer: 'Keep Main Lodge and Rec Wing arrival lights warm, the hot tub clean, and the barrel sauna staged.',
      shoulder: 'Set the dining-table welcome basket, coil the 3 EV chargers, and clear the heated game garage.',
    },
  ),
  signature(
    'ranch',
    [
      step(
        'ranch-entry',
        'Main entry and brick fireplace hearth ready',
        'Open the main entry and ready the brick fireplace hearth.',
      ),
      step('ranch-basket', 'Welcome basket staged', 'Stage the welcome basket where arriving guests will see it.'),
      step(
        'ranch-tub',
        'Pergola hot tub heated and cover tidy',
        'Heat the pergola hot tub and leave the cover tidy.',
      ),
      step(
        'ranch-game',
        'Game room set with pool table and arcade',
        'Set the game room, including the pool table and the arcade.',
      ),
      step('ranch-casita', 'Detached casita lit and aired', 'Light the detached casita and air it out.'),
      step('ranch-yard', 'Fenced yard gate latched', 'Latch the fenced yard gate.'),
    ],
    {
      winter: 'Ready the brick fireplace hearth, heat the pergola hot tub, and latch the fenced yard gate.',
      summer: 'Air the detached casita, tidy the pergola hot tub cover, and set the game room with the pool table and arcade.',
      shoulder: 'Stage the welcome basket, ready the brick fireplace, and light the detached casita.',
    },
  ),
  signature(
    'lindon',
    [
      step('lindon-porch', 'Covered porch arrival light on', 'Turn the covered porch arrival light on.'),
      step('lindon-hearth', 'Stone fireplace hearth tidy', 'Tidy the stone fireplace hearth.'),
      step(
        'lindon-kitchen',
        'Kitchen and coffee station stocked and welcome basket set',
        'Stock the kitchen and coffee station, then set the welcome basket.',
      ),
      step('lindon-yard', 'Fenced yard tidy', 'Tidy the fenced yard.'),
    ],
    {
      winter: 'Turn the covered porch arrival light on, tidy the stone fireplace hearth, and stock the kitchen and coffee station.',
      summer: 'Tidy the fenced yard and covered porch, and set the welcome basket by the coffee station.',
      shoulder: 'Light the covered porch, tidy the stone fireplace, and stock the coffee station.',
    },
  ),
]);

export const TIER_PRESETS: readonly TierPreset[] = Object.freeze([
  Object.freeze({
    id: 'standard_stay',
    label: TIER_LABEL.standard_stay,
    emphasis: 'Warm arrival lights, a welcome note, and the local basket.',
    basket: Object.freeze(['Welcome note', 'Local treats', 'Still water', 'House coffee']),
  }),
  Object.freeze({
    id: 'anniversary_milestone',
    label: TIER_LABEL.anniversary_milestone,
    emphasis: 'A handwritten card and a quiet table setting for two.',
    basket: Object.freeze(['Handwritten card', 'Local sweets', 'Sparkling water', 'Two place settings']),
  }),
  Object.freeze({
    id: 'family_reunion',
    label: TIER_LABEL.family_reunion,
    emphasis: 'Extra mugs, a group welcome note, and the local basket.',
    basket: Object.freeze(['Group welcome note', 'Extra mugs', 'Shareable snacks', 'Still water']),
  }),
  Object.freeze({
    id: 'winter_ski_crew',
    label: TIER_LABEL.winter_ski_crew,
    emphasis: 'A warm recovery basket and a clear gear path.',
    basket: Object.freeze(['Warm welcome note', 'Cocoa packets', 'Trail mix', 'Lip balm']),
  }),
  Object.freeze({
    id: 'corporate_retreat',
    label: TIER_LABEL.corporate_retreat,
    emphasis: 'A restrained welcome note and a stocked coffee service.',
    basket: Object.freeze(['Host note', 'Coffee service', 'Still water', 'Notepads']),
  }),
  Object.freeze({
    id: 'repeat_guest',
    label: TIER_LABEL.repeat_guest,
    emphasis: 'A welcome-back note beside the usual local basket.',
    basket: Object.freeze(['Welcome-back note', 'House favorite treats', 'Still water', 'House coffee']),
  }),
]);

let idSeq = 0;

function makeId(kind: 'log' | 'item'): string {
  idSeq += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${kind}-${idSeq.toString(36)}-${rand}`;
}

function isHouse(value: unknown): value is WelcomeHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isTier(value: unknown): value is StayTier {
  return typeof value === 'string' && (STAY_TIERS as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function visibleWelcomeHouses(hideLindon = false): WelcomeHouseId[] {
  if (!hideLindon) return [...WELCOME_HOUSES];
  return WELCOME_HOUSES.filter((house) => house !== 'lindon');
}

export function signatureFor(house: WelcomeHouseId): ArrivalSignature {
  const found = ARRIVAL_SIGNATURES.find((row) => row.house === house);
  if (!found) throw new Error(`welcome signature ${house}`);
  return found;
}

/** Where the house sits. Partner copy never uses the hidden house name. */
export function houseSetting(house: WelcomeHouseId, hideLindon = false): string {
  if (house === 'river') return 'Provo Canyon';
  if (house === 'ranch') return hideLindon ? 'Utah foothills' : 'Lindon foothills';
  if (hideLindon) return '';
  return "Brandon's house";
}

export function welcomeDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Luxury arrival staging and welcome-basket playbook for River House in Provo Canyon and Ranch House in the Utah foothills. Checklists follow each house as it is. The staging log starts empty until a caretaker records a real arrival.';
  }
  return 'Luxury arrival staging and welcome-basket playbook for River House in Provo Canyon, Ranch House in the Lindon foothills, and Lindon House. Checklists follow each house as it is. The staging log starts empty until a caretaker records a real arrival.';
}

export function resolveWelcomeToday(todayIso?: string | null, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isRealDay(todayIso.trim())) return todayIso.trim();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Dec–Mar winter, Jun–Aug summer, and the months between are shoulder season. */
export function welcomeSeason(todayIso?: string | null): WelcomeSeason {
  const month = Number(resolveWelcomeToday(todayIso).slice(5, 7));
  if (month === 12 || month <= 3) return 'winter';
  if (month >= 6 && month <= 8) return 'summer';
  return 'shoulder';
}

/** Whole UTC calendar days from today through check-in. Invalid dates return null. */
export function welcomeDaysUntil(checkInIso: string, todayIso: string): number | null {
  if (!isRealDay(checkInIso) || !isRealDay(todayIso)) return null;
  const checkIn = Date.parse(`${checkInIso}T00:00:00.000Z`);
  const today = Date.parse(`${todayIso}T00:00:00.000Z`);
  if (!Number.isFinite(checkIn) || !Number.isFinite(today)) return null;
  return Math.round((checkIn - today) / MS_PER_DAY);
}

export function formatArrivalOffset(days: number): string {
  if (days === 0) return 'Arrives today';
  if (days === 1) return '1 day';
  return `${days} days`;
}

/** Blank status is confirmed. Cancelled, blocked, declined, and open requests stay off the queue. */
export function isConfirmedWelcomeStay(status: string | undefined | null): boolean {
  if (typeof status !== 'string') return true;
  const value = status.trim().toLowerCase();
  if (!value) return true;
  if (EXCLUDED_STATUS.has(value)) return false;
  if (value.startsWith('cancel') || value.startsWith('blocked') || value.startsWith('declin')) return false;
  if (/\bcancell?ed\b/.test(value)) return false;
  return true;
}

export function welcomeRefusalMessage(reason: WelcomeRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'house') return 'Choose a house on this desk.';
  if (reason === 'tier') return 'Choose a hospitality tier.';
  if (reason === 'date') return 'Use a real check-in date as YYYY-MM-DD.';
  if (reason === 'cost') return 'Enter the cost in dollars and cents, or leave it blank.';
  if (reason === 'empty') return 'Add a basket item that belongs on this house.';
  if (reason === 'full') return 'The staging log is full. Remove a row before adding another.';
  return 'That row is not on this desk.';
}

export function emptyWelcomeState(): WelcomeState {
  return { version: 1, logs: [], items: [] };
}

function secretPatterns(): RegExp[] {
  return [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
    /\b(?:usd|us\$)\s?\d[\d,]*(?:\.\d{1,2})?\b/gi,
    /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
    /\b801[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
    /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
    /\b\d{10,11}\b/g,
    /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?(?:[A-Za-z]*\d)[A-Za-z0-9]{2,12}\b/gi,
    /\b(?:door|gate|lockbox)\s+codes?\s*[#*]?\d{3,8}\b/gi,
    /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
    /\b(?:lockbox|lock-box)\s*(?:pin|code)?\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
    /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
    /\b(?:wi-?fi|wifi|wireless|ssid|network)(?:\s+\w+){0,4}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
  ];
}

function amenityPatterns(house: WelcomeHouseId): RegExp[] {
  if (house === 'river') {
    return [/\bfenced\s+yards?\b/gi, /\bpool[\s-]?tables?\b/gi, /\bpooltables?\b/gi, /\barcades?\b/gi];
  }
  if (house === 'ranch') {
    return [
      /\bbarrel\s+saunas?\b/gi,
      /\bsaunas?\b/gi,
      /\bseptic(?:\s+tanks?|\s+systems?)?\b/gi,
      /\belectric\s+vehicle\s+chargers?\b/gi,
      /\bev\s+chargers?\b/gi,
      /\bev\s+charging\b/gi,
      /\briver\s*banks?\b/gi,
      /\briverfronts?\b/gi,
      /\briver\s+fronts?\b/gi,
    ];
  }
  return [
    /\bhot[\s-]?tubs?\b/gi,
    /\bhottubs?\b/gi,
    /\bbarrel\s+saunas?\b/gi,
    /\bsaunas?\b/gi,
    /\bgame\s+rooms?\b/gi,
    /\bpool[\s-]?tables?\b/gi,
    /\bpooltables?\b/gi,
    /\barcades?\b/gi,
    /\bseptic(?:\s+tanks?|\s+systems?)?\b/gi,
    /\belectric\s+vehicle\s+chargers?\b/gi,
    /\bev\s+chargers?\b/gi,
    /\bev\s+charging\b/gi,
  ];
}

function tidy(text: string, limit: number): string {
  const collapsed = text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (collapsed.length <= limit) return collapsed;
  return collapsed.slice(0, limit).trim();
}

/** Strip phones, emails, prices, door codes, lockbox PINs, Wi-Fi passwords, and amenities the house does not have. */
export function scrubWelcomeText(raw: unknown, house?: WelcomeHouseId | null, limit = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let text = raw.replace(/[\u200B-\u200D\uFEFF]/g, '');
  for (let pass = 0; pass < 3; pass += 1) {
    for (const pattern of secretPatterns()) text = text.replace(pattern, ' ');
  }
  text = text.replace(/\$/g, ' ');
  if (house && isHouse(house)) {
    for (const pattern of amenityPatterns(house)) text = text.replace(pattern, ' ');
  }
  const cap = Number.isInteger(limit) && limit > 0 ? limit : NOTE_LIMIT;
  return tidy(text, cap);
}

function presentText(text: string, partner: boolean, limit = NOTE_LIMIT): string {
  if (!partner || !/lindon/i.test(text)) return text;
  return tidy(text.replace(/\blindon(?:['’]s)?\b/gi, ' '), limit);
}

function domId(id: string, partner: boolean): string {
  if (!partner || !/lindon/i.test(id)) return id;
  const cleaned = id
    .replace(/lindon/gi, '')
    .replace(/[^A-Za-z0-9:_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'row';
}

function parseHouse(value: unknown): WelcomeHouseId | null {
  if (typeof value !== 'string') return null;
  const house = value.trim().toLowerCase();
  return isHouse(house) ? house : null;
}

function houseFromProperty(propertyId: unknown): WelcomeHouseId | null {
  return parseHouse(propertyId);
}

function parseTier(value: unknown): StayTier | null {
  if (typeof value !== 'string') return null;
  const tier = value.trim().toLowerCase();
  return isTier(tier) ? tier : null;
}

function parseDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const day = value.trim();
  return isRealDay(day) ? day : null;
}

function readCost(value: unknown): number | null {
  if (value == null || value === '') return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > COST_MAX) return null;
    return Math.round(value * 100) / 100;
  }
  if (typeof value !== 'string' || !COST_RE.test(value.trim())) return null;
  const cost = Number(value.trim());
  if (!Number.isFinite(cost) || cost < 0 || cost > COST_MAX) return null;
  return Math.round(cost * 100) / 100;
}

/** Blank is fine. A typed cost must be a plain non-negative amount, without a currency symbol. */
function parseCostInput(value: unknown): { ok: true; cost: number | null } | { ok: false } {
  if (value == null || value === '') return { ok: true, cost: null };
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > COST_MAX) return { ok: false };
    const text = String(value);
    if (!COST_RE.test(text) && !/^\d+\.\d{1,2}$/.test(text)) {
      const rounded = Math.round(value * 100) / 100;
      if (!Number.isFinite(rounded) || rounded < 0 || rounded > COST_MAX) return { ok: false };
      return { ok: true, cost: rounded };
    }
    return { ok: true, cost: Math.round(value * 100) / 100 };
  }
  if (typeof value !== 'string') return { ok: false };
  const text = value.trim();
  if (!text) return { ok: true, cost: null };
  if (!COST_RE.test(text)) return { ok: false };
  const cost = Number(text);
  if (!Number.isFinite(cost) || cost < 0 || cost > COST_MAX) return { ok: false };
  return { ok: true, cost: Math.round(cost * 100) / 100 };
}

function hasWord(text: string): boolean {
  return /[A-Za-z0-9]/.test(text);
}

function takeId(kind: 'log' | 'item', requested: unknown, used: Set<string>): string {
  if (typeof requested === 'string' && ID_RE.test(requested) && !used.has(requested)) return requested;
  for (let i = 0; i < 10; i += 1) {
    const id = makeId(kind);
    if (!used.has(id) && ID_RE.test(id)) return id;
  }
  const fallback = makeId(kind);
  return ID_RE.test(fallback) ? fallback : `${kind}-row`;
}

function project(state: WelcomeState, opts?: WelcomeOptions): WelcomeState {
  if (opts?.hideLindon !== true) return state;
  return {
    version: 1,
    logs: state.logs.filter((row) => row.house !== 'lindon'),
    items: state.items.filter((row) => row.house !== 'lindon'),
  };
}

function fail(state: WelcomeState, reason: WelcomeRefusal, opts?: WelcomeOptions): WelcomeWriteResult {
  return { ok: false, reason, state: project(sanitizeWelcomeState(state), opts) };
}

function sanitizeLog(value: unknown): StagingLog | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== 'string' || !ID_RE.test(value.id)) return null;
  if (!isHouse(value.house) || !isTier(value.tier)) return null;
  if (typeof value.checkIn !== 'string' || !isRealDay(value.checkIn)) return null;
  if (typeof value.recordedOn !== 'string' || !isRealDay(value.recordedOn)) return null;
  return {
    id: value.id,
    house: value.house,
    tier: value.tier,
    checkIn: value.checkIn,
    note: scrubWelcomeText(value.note, value.house),
    costUsd: readCost(value.costUsd),
    recordedOn: value.recordedOn,
  };
}

function sanitizeItem(value: unknown): BasketItem | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== 'string' || !ID_RE.test(value.id)) return null;
  if (!isHouse(value.house)) return null;
  const label = scrubWelcomeText(value.label, value.house, LABEL_LIMIT);
  if (!hasWord(label)) return null;
  return {
    id: value.id,
    house: value.house,
    label,
    note: scrubWelcomeText(value.note, value.house),
  };
}

export function sanitizeWelcomeState(state: unknown): WelcomeState {
  if (!isRecord(state)) return emptyWelcomeState();
  const logs: StagingLog[] = [];
  const items: BasketItem[] = [];
  const logIds = new Set<string>();
  const itemIds = new Set<string>();
  if (Array.isArray(state.logs)) {
    for (const row of state.logs) {
      const log = sanitizeLog(row);
      if (!log || logIds.has(log.id)) continue;
      logIds.add(log.id);
      logs.push(log);
      if (logs.length >= MAX_LOGS) break;
    }
  }
  if (Array.isArray(state.items)) {
    for (const row of state.items) {
      const item = sanitizeItem(row);
      if (!item || itemIds.has(item.id)) continue;
      itemIds.add(item.id);
      items.push(item);
      if (items.length >= MAX_ITEMS) break;
    }
  }
  logs.sort((a, b) => a.checkIn.localeCompare(b.checkIn) || a.recordedOn.localeCompare(b.recordedOn) || a.id.localeCompare(b.id));
  items.sort((a, b) => HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house] || a.label.localeCompare(b.label) || a.id.localeCompare(b.id));
  return { version: 1, logs, items };
}

export function logWelcomeStaging(
  state: WelcomeState | null | undefined,
  input: StagingLogInput,
  opts?: WelcomeOptions,
): WelcomeWriteResult {
  const clean = sanitizeWelcomeState(state);
  const house = parseHouse(input.house);
  if (!house) return fail(clean, 'house', opts);
  if (opts?.hideLindon === true && house === 'lindon') return fail(clean, 'hidden', opts);
  const tier = parseTier(input.tier);
  if (!tier) return fail(clean, 'tier', opts);
  const checkIn = parseDay(input.checkIn);
  if (!checkIn) return fail(clean, 'date', opts);
  const cost = parseCostInput(input.costUsd);
  if (!cost.ok) return fail(clean, 'cost', opts);
  if (clean.logs.length >= MAX_LOGS) return fail(clean, 'full', opts);
  const id = takeId('log', input.id, new Set(clean.logs.map((row) => row.id)));
  const entry: StagingLog = {
    id,
    house,
    tier,
    checkIn,
    note: scrubWelcomeText(input.note, house),
    costUsd: cost.cost,
    recordedOn: resolveWelcomeToday(opts?.todayIso),
  };
  const next = sanitizeWelcomeState({ version: 1, logs: [...clean.logs, entry], items: clean.items });
  return { ok: true, state: project(next, opts), id };
}

export function addBasketItem(
  state: WelcomeState | null | undefined,
  input: BasketItemInput,
  opts?: WelcomeOptions,
): WelcomeWriteResult {
  const clean = sanitizeWelcomeState(state);
  const house = parseHouse(input.house);
  if (!house) return fail(clean, 'house', opts);
  if (opts?.hideLindon === true && house === 'lindon') return fail(clean, 'hidden', opts);
  const label = scrubWelcomeText(input.label, house, LABEL_LIMIT);
  if (!hasWord(label)) return fail(clean, 'empty', opts);
  if (clean.items.length >= MAX_ITEMS) return fail(clean, 'full', opts);
  const id = takeId('item', input.id, new Set(clean.items.map((row) => row.id)));
  const entry: BasketItem = {
    id,
    house,
    label,
    note: scrubWelcomeText(input.note, house),
  };
  const next = sanitizeWelcomeState({ version: 1, logs: clean.logs, items: [...clean.items, entry] });
  return { ok: true, state: project(next, opts), id };
}

export function deleteStagingLog(
  state: WelcomeState | null | undefined,
  id: string,
  opts?: WelcomeOptions,
): WelcomeWriteResult {
  const clean = sanitizeWelcomeState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'not_found', opts);
  const existing = clean.logs.find((row) => row.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const next: WelcomeState = {
    version: 1,
    logs: clean.logs.filter((row) => row.id !== id),
    items: clean.items,
  };
  return { ok: true, state: project(next, opts), id };
}

export function deleteBasketItem(
  state: WelcomeState | null | undefined,
  id: string,
  opts?: WelcomeOptions,
): WelcomeWriteResult {
  const clean = sanitizeWelcomeState(state);
  if (typeof id !== 'string' || !id.trim()) return fail(clean, 'not_found', opts);
  const existing = clean.items.find((row) => row.id === id);
  if (!existing) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(clean, 'hidden', opts);
  const next: WelcomeState = {
    version: 1,
    logs: clean.logs,
    items: clean.items.filter((row) => row.id !== id),
  };
  return { ok: true, state: project(next, opts), id };
}

export function resetVisibleWelcome(state: WelcomeState | null | undefined, opts?: WelcomeOptions): WelcomeState {
  const clean = sanitizeWelcomeState(state);
  if (opts?.hideLindon !== true) return emptyWelcomeState();
  return project(
    {
      version: 1,
      logs: clean.logs.filter((row) => row.house === 'lindon'),
      items: clean.items.filter((row) => row.house === 'lindon'),
    },
    opts,
  );
}

function scopedHouses(query?: WelcomeQuery): WelcomeHouseId[] {
  const visible = visibleWelcomeHouses(query?.hideLindon === true);
  const house = query?.house;
  if (house == null || house === 'all') return visible;
  return visible.includes(house) ? [house] : [];
}

function stayId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim();
  if (!id || id.length > 80) return null;
  return id;
}

function guestLabel(name: unknown, house: WelcomeHouseId, partner: boolean): string {
  const scrubbed = scrubWelcomeText(name, house, GUEST_LIMIT);
  const shown = presentText(scrubbed, partner, GUEST_LIMIT);
  return hasWord(shown) ? shown.slice(0, GUEST_LIMIT) : 'Guest';
}

function sourceLabel(source: unknown, house: WelcomeHouseId, partner: boolean): string {
  const scrubbed = scrubWelcomeText(source, house, SOURCE_LIMIT);
  const shown = presentText(scrubbed, partner, SOURCE_LIMIT);
  return hasWord(shown) ? shown.slice(0, SOURCE_LIMIT) : '';
}

export function listUpcomingArrivals(
  reservations: readonly Reservation[] | null | undefined,
  query?: WelcomeQuery,
): PresentedArrival[] {
  const partner = query?.hideLindon === true;
  const today = resolveWelcomeToday(query?.todayIso);
  const houses = new Set(scopedHouses(query));
  const rows: PresentedArrival[] = [];
  if (!Array.isArray(reservations)) return rows;
  for (const stay of reservations) {
    if (!stay || typeof stay !== 'object') continue;
    const house = houseFromProperty(stay.propertyId);
    if (!house || !houses.has(house)) continue;
    if (!isConfirmedWelcomeStay(stay.status)) continue;
    const checkIn = typeof stay.checkIn === 'string' ? stay.checkIn.trim() : '';
    const checkOut = typeof stay.checkOut === 'string' ? stay.checkOut.trim() : '';
    if (!isRealDay(checkIn) || !isRealDay(checkOut) || checkOut <= checkIn) continue;
    const daysUntil = welcomeDaysUntil(checkIn, today);
    if (daysUntil == null || daysUntil < 0) continue;
    const id = stayId(stay.id);
    if (!id) continue;
    const label = presentText(HOUSE_LABEL[house], partner);
    const setting = presentText(houseSetting(house, partner), partner);
    rows.push({
      id,
      token: domId(id, partner),
      house,
      houseLabel: label,
      setting,
      guestLabel: guestLabel(stay.guestName, house, partner),
      checkIn,
      checkOut,
      daysUntil,
      dayLabel: formatArrivalOffset(daysUntil),
      source: sourceLabel(stay.source, house, partner),
    });
  }
  rows.sort((a, b) => a.checkIn.localeCompare(b.checkIn) || HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house] || a.id.localeCompare(b.id));
  return rows;
}

function presentSignature(row: ArrivalSignature, season: WelcomeSeason, partner: boolean): PresentedSignature {
  return {
    house: row.house,
    token: domId(row.house, partner),
    label: presentText(HOUSE_LABEL[row.house], partner),
    setting: presentText(houseSetting(row.house, partner), partner),
    seasonNote: presentText(row.seasonal[season], partner, 500),
    steps: row.steps.map((item) => ({
      id: item.id,
      token: domId(item.id, partner),
      label: presentText(item.label, partner, 240),
      detail: presentText(item.detail, partner, 500),
    })),
  };
}

function joinHouseNames(labels: readonly string[]): string {
  if (labels.length === 0) return 'None';
  if (labels.length === 1) return labels[0] ?? 'None';
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  const last = labels[labels.length - 1] ?? '';
  return `${labels.slice(0, -1).join(', ')}, and ${last}`;
}

function renderSheet(view: Omit<WelcomeView, 'sheet'>): string {
  const lines = [
    WELCOME_SHEET_TITLE,
    `As of ${view.asOf}`,
    `Season: ${SEASON_LABEL[view.season]}`,
    `Houses: ${joinHouseNames(view.signatures.map((row) => `${row.label} (${row.setting})`))}`,
    '',
    `Upcoming arrivals: ${view.summary.arrivals}`,
    `Within ${WELCOME_SOON_DAYS} days: ${view.summary.dueSoon}`,
    `Checklist steps: ${view.summary.steps}`,
    `Staging logs: ${view.summary.logs}`,
    `Custom basket items: ${view.summary.items}`,
    '',
    'Upcoming arrivals',
  ];
  if (view.arrivals.length === 0) lines.push('No upcoming arrivals.');
  else {
    for (const row of view.arrivals) {
      const source = row.source ? ` · ${row.source}` : '';
      lines.push(`- ${row.guestLabel} · ${row.houseLabel} · ${row.setting} · ${row.checkIn} · ${row.dayLabel}${source}`);
    }
  }
  lines.push('', 'Arrival signatures');
  if (view.signatures.length === 0) lines.push('No houses are on this desk.');
  for (const row of view.signatures) {
    lines.push('', `${row.label} · ${row.setting}`);
    lines.push(`${SEASON_LABEL[view.season]}: ${row.seasonNote}`);
    for (const item of row.steps) {
      lines.push(`- ${item.label}`);
      lines.push(`  ${item.detail}`);
    }
  }
  lines.push('', 'Hospitality tiers');
  for (const tier of view.tiers) {
    lines.push(`- ${tier.label}: ${tier.emphasis}`);
    lines.push(`  Basket: ${tier.basket.join('; ')}`);
  }
  lines.push('', 'Staging log');
  if (view.logs.length === 0) lines.push('No arrival staging logged.');
  else {
    for (const row of view.logs) {
      lines.push(`- ${row.houseLabel} · ${row.tierLabel} · check-in ${row.checkIn} · logged ${row.recordedOn}`);
      if (row.note) lines.push(`  ${row.note}`);
      if (row.costUsd != null) lines.push(`  Cost: ${row.costUsd.toFixed(2)} USD`);
    }
  }
  lines.push('', 'Custom welcome-basket items');
  if (view.items.length === 0) lines.push('No custom welcome-basket items yet.');
  else {
    for (const row of view.items) {
      lines.push(`- ${row.houseLabel}: ${row.label}`);
      if (row.note) lines.push(`  ${row.note}`);
    }
  }
  lines.push('', WELCOME_PRIVACY_LINE, 'Basket costs stay blank until a caretaker records one.');
  const body = lines.join('\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const sealed = `${body}\n`;
  if (view.partnerView && /lindon/i.test(sealed)) {
    return `${WELCOME_SHEET_TITLE}\nThis sheet was withheld because it named a hidden house.\n`;
  }
  return sealed;
}

function assembleWelcome(state: WelcomeState | null | undefined, query?: WelcomeQuery): WelcomeView {
  const partner = query?.hideLindon === true;
  const today = resolveWelcomeToday(query?.todayIso);
  const season = welcomeSeason(today);
  const houses = scopedHouses(query);
  const houseSet = new Set(houses);
  const clean = project(sanitizeWelcomeState(state), { hideLindon: partner });
  const filterHouse: WelcomeHouseFilter = query?.house && query.house !== 'all' && houseSet.has(query.house) ? query.house : 'all';
  const arrivals = listUpcomingArrivals(query?.reservations, query);
  const signatures = ARRIVAL_SIGNATURES.filter((row) => houseSet.has(row.house)).map((row) => presentSignature(row, season, partner));
  const logs: PresentedLog[] = clean.logs
    .filter((row) => houseSet.has(row.house))
    .map((row) => ({
      ...row,
      note: presentText(row.note, partner),
      token: domId(row.id, partner),
      houseLabel: presentText(HOUSE_LABEL[row.house], partner),
      setting: presentText(houseSetting(row.house, partner), partner),
      tierLabel: TIER_LABEL[row.tier],
    }));
  const items: PresentedItem[] = clean.items
    .filter((row) => houseSet.has(row.house))
    .map((row) => ({
      ...row,
      label: presentText(row.label, partner, LABEL_LIMIT),
      note: presentText(row.note, partner),
      token: domId(row.id, partner),
      houseLabel: presentText(HOUSE_LABEL[row.house], partner),
      setting: presentText(houseSetting(row.house, partner), partner),
    }));
  const summary: WelcomeSummary = {
    arrivals: arrivals.length,
    dueSoon: arrivals.filter((row) => row.daysUntil <= WELCOME_SOON_DAYS).length,
    steps: signatures.reduce((sum, row) => sum + row.steps.length, 0),
    logs: logs.length,
    items: items.length,
  };
  const core = {
    asOf: today,
    season,
    partnerView: partner,
    house: filterHouse,
    houses,
    summary,
    arrivals,
    signatures,
    tiers: TIER_PRESETS,
    logs,
    items,
  };
  return { ...core, sheet: renderSheet(core) };
}

export function buildWelcomeView(state: WelcomeState | null | undefined, query?: WelcomeQuery): WelcomeView {
  return assembleWelcome(state, query);
}

export function formatCaretakerSheet(state: WelcomeState | null | undefined, query?: WelcomeQuery): string {
  return assembleWelcome(state, query).sheet;
}

/** Quote commas and quotes. Prefix a spreadsheet formula so a cell cannot run. */
export function escapeWelcomeCsvCell(value: string): string {
  let cell = value.replace(/[\r\n]+/g, ' ');
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

const CSV_HEADER = [
  'section',
  'house',
  'house_label',
  'setting',
  'tier',
  'tier_label',
  'check_in',
  'check_out',
  'days_until',
  'guest',
  'source',
  'step',
  'detail',
  'note',
  'item',
  'cost_usd',
  'recorded_on',
] as const;

function csvRow(cells: readonly string[]): string {
  return cells.map((cell) => escapeWelcomeCsvCell(cell)).join(',');
}

function costCell(cost: number | null): string {
  if (cost == null) return '';
  return cost.toFixed(2);
}

export function exportWelcomeCsv(state: WelcomeState | null | undefined, query?: WelcomeQuery): string {
  const view = assembleWelcome(state, query);
  const lines = [CSV_HEADER.join(',')];
  for (const row of view.arrivals) {
    lines.push(
      csvRow([
        'arrival',
        row.house,
        row.houseLabel,
        row.setting,
        '',
        '',
        row.checkIn,
        row.checkOut,
        String(row.daysUntil),
        row.guestLabel,
        row.source,
        '',
        '',
        '',
        '',
        '',
        '',
      ]),
    );
  }
  for (const row of view.signatures) {
    for (const item of row.steps) {
      lines.push(
        csvRow(['checklist', row.house, row.label, row.setting, '', '', '', '', '', '', '', item.label, item.detail, row.seasonNote, '', '', '']),
      );
    }
  }
  for (const tier of view.tiers) {
    lines.push(csvRow(['tier', '', '', '', tier.id, tier.label, '', '', '', '', '', '', tier.emphasis, '', tier.basket.join('; '), '', '']));
  }
  for (const row of view.logs) {
    lines.push(
      csvRow([
        'log',
        row.house,
        row.houseLabel,
        row.setting,
        row.tier,
        row.tierLabel,
        row.checkIn,
        '',
        '',
        '',
        '',
        '',
        '',
        row.note,
        '',
        costCell(row.costUsd),
        row.recordedOn,
      ]),
    );
  }
  for (const row of view.items) {
    lines.push(csvRow(['basket', row.house, row.houseLabel, row.setting, '', '', '', '', '', '', '', '', '', row.note, row.label, '', '']));
  }
  const body = `${lines.join('\n')}\n`;
  if (view.partnerView && /lindon/i.test(body)) return 'section,note\nwithheld,hidden house\n';
  return body;
}

export function exportWelcomeJson(state: WelcomeState | null | undefined, query?: WelcomeQuery): string {
  const view = assembleWelcome(state, query);
  const payload = {
    desk: 'welcome-staging',
    asOf: view.asOf,
    season: view.season,
    partnerView: view.partnerView,
    summary: view.summary,
    houses: view.signatures.map((row) => ({
      id: row.token,
      label: row.label,
      setting: row.setting,
      seasonNote: row.seasonNote,
      steps: row.steps.map((item) => ({ id: item.token, label: item.label, detail: item.detail })),
    })),
    arrivals: view.arrivals.map((row) => ({
      id: row.token,
      house: row.house,
      houseLabel: row.houseLabel,
      setting: row.setting,
      guest: row.guestLabel,
      checkIn: row.checkIn,
      checkOut: row.checkOut,
      daysUntil: row.daysUntil,
      source: row.source,
    })),
    tiers: view.tiers.map((tier) => ({
      id: tier.id,
      label: tier.label,
      emphasis: tier.emphasis,
      basket: [...tier.basket],
    })),
    logs: view.logs.map((row) => ({
      id: row.token,
      house: row.house,
      houseLabel: row.houseLabel,
      setting: row.setting,
      tier: row.tier,
      tierLabel: row.tierLabel,
      checkIn: row.checkIn,
      note: row.note,
      costUsd: row.costUsd,
      recordedOn: row.recordedOn,
    })),
    items: view.items.map((row) => ({
      id: row.token,
      house: row.house,
      houseLabel: row.houseLabel,
      setting: row.setting,
      label: row.label,
      note: row.note,
    })),
  };
  const body = `${JSON.stringify(payload)}\n`;
  if (view.partnerView && /lindon/i.test(body)) {
    return `${JSON.stringify({ desk: 'welcome-staging', withheld: true, asOf: view.asOf })}\n`;
  }
  return body;
}

type RawRead = { ok: true; raw: string | null } | { ok: false };

function readRaw(store: WelcomeStore): RawRead {
  try {
    return { ok: true, raw: store.getItem(WELCOME_STORAGE_KEY) };
  } catch {
    return { ok: false };
  }
}

function parseStored(raw: string): { logs: unknown[]; items: unknown[] } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== WELCOME_VERSION) return null;
    if (!Array.isArray(parsed.logs) || !Array.isArray(parsed.items)) return null;
    return { logs: parsed.logs, items: parsed.items };
  } catch {
    return null;
  }
}

function rawHouseRows(rows: readonly unknown[]): Record<string, unknown>[] {
  const kept: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!isRecord(row) || row.house !== 'lindon') continue;
    kept.push({ ...row });
  }
  return kept;
}

export function loadWelcomeDesk(store: WelcomeStore, opts?: WelcomeOptions): WelcomeState {
  const read = readRaw(store);
  if (!read.ok || read.raw == null || read.raw.trim() === '') return emptyWelcomeState();
  const stored = parseStored(read.raw);
  if (!stored) return emptyWelcomeState();
  return project(sanitizeWelcomeState({ version: 1, logs: stored.logs, items: stored.items }), opts);
}

/**
 * Partner saves write the visible houses, then put the previous Lindon rows
 * back unchanged. Unreadable storage is left alone.
 */
export function saveWelcomeDesk(store: WelcomeStore, state: WelcomeState | null | undefined, opts?: WelcomeOptions): void {
  const hide = opts?.hideLindon === true;
  const clean = sanitizeWelcomeState(state);
  if (!hide) {
    try {
      store.setItem(WELCOME_STORAGE_KEY, JSON.stringify({ version: WELCOME_VERSION, logs: clean.logs, items: clean.items }));
    } catch {
      /* This visit still shows the desk when storage is blocked. */
    }
    return;
  }
  const read = readRaw(store);
  if (!read.ok) return;
  let keptLogs: Record<string, unknown>[] = [];
  let keptItems: Record<string, unknown>[] = [];
  if (read.raw != null && read.raw.trim() !== '') {
    const stored = parseStored(read.raw);
    if (!stored) return;
    keptLogs = rawHouseRows(stored.logs);
    keptItems = rawHouseRows(stored.items);
  }
  const visible = project(clean, { hideLindon: true });
  const logIds = new Set(keptLogs.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const itemIds = new Set(keptItems.map((row) => (typeof row.id === 'string' ? row.id : '')));
  const logs = [...visible.logs.filter((row) => !logIds.has(row.id)), ...keptLogs];
  const items = [...visible.items.filter((row) => !itemIds.has(row.id)), ...keptItems];
  try {
    store.setItem(WELCOME_STORAGE_KEY, JSON.stringify({ version: WELCOME_VERSION, logs, items }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function houseBlob(house: WelcomeHouseId): string {
  const row = signatureFor(house);
  return [row.seasonal.winter, row.seasonal.summer, row.seasonal.shoulder, ...row.steps.flatMap((item) => [item.label, item.detail])].join(
    '\n',
  );
}

function assertCatalog(): void {
  const seen = new Set<string>();
  const counts: Record<WelcomeHouseId, number> = { river: 0, ranch: 0, lindon: 0 };
  for (const row of ARRIVAL_SIGNATURES) {
    counts[row.house] += row.steps.length;
    const lines = [row.seasonal.winter, row.seasonal.summer, row.seasonal.shoulder, ...row.steps.flatMap((item) => [item.label, item.detail])];
    for (const line of lines) {
      if (scrubWelcomeText(line, row.house, 500) !== line) throw new Error(`welcome scrub ${row.house}: ${line}`);
      if (/\$\d|\b\d{3}-\d{3}-\d{4}\b|@/.test(line)) throw new Error(`welcome secret ${row.house}`);
      if (/\d{4}-\d{2}-\d{2}/.test(line)) throw new Error(`welcome invented date ${row.house}`);
    }
    for (const item of row.steps) {
      if (seen.has(item.id)) throw new Error(`welcome duplicate ${item.id}`);
      seen.add(item.id);
      if (!item.id.startsWith(`${row.house}-`)) throw new Error(`welcome id ${item.id}`);
    }
  }
  if (counts.river !== 6 || counts.ranch !== 6 || counts.lindon !== 4) throw new Error('welcome step counts');
  const river = houseBlob('river');
  const ranch = houseBlob('ranch');
  const lindon = houseBlob('lindon');
  if (!/Main Lodge/.test(river) || !/Rec Wing/.test(river) || !/dining table/.test(river)) throw new Error('river lodge');
  if (!/hot tub/i.test(river) || !/barrel sauna/i.test(river) || !/heated game garage/i.test(river) || !/3 EV chargers/.test(river)) {
    throw new Error('river amenities');
  }
  if (/fenced yard|pool table|arcade/i.test(river)) throw new Error('river amenity leak');
  if (!/brick fireplace/i.test(ranch) || !/pergola hot tub/i.test(ranch) || !/detached casita/i.test(ranch)) throw new Error('ranch rooms');
  if (!/game room/i.test(ranch) || !/pool table/i.test(ranch) || !/arcade/i.test(ranch) || !/fenced yard/i.test(ranch)) {
    throw new Error('ranch game yard');
  }
  if (/sauna|septic|ev charger|riverbank|river front|riverfront/i.test(ranch)) throw new Error('ranch amenity leak');
  if (!/covered porch/i.test(lindon) || !/stone fireplace/i.test(lindon) || !/coffee station/i.test(lindon) || !/fenced yard/i.test(lindon)) {
    throw new Error('lindon rooms');
  }
  if (/hot tub|sauna|game room|septic|ev charger|pool table|arcade/i.test(lindon)) throw new Error('lindon amenity leak');
  if (/lindon/i.test(welcomeDeskLead(true))) throw new Error('partner lead');
  if (!/Lindon House/.test(welcomeDeskLead(false)) || !/Lindon foothills/.test(welcomeDeskLead(false))) throw new Error('owner lead');
  if (/lindon/i.test(houseSetting('ranch', true)) || /lindon/i.test(houseSetting('river', true))) throw new Error('partner setting');
  const partnerSheet = formatCaretakerSheet(emptyWelcomeState(), { hideLindon: true, todayIso: '2026-12-12' });
  const ownerSheet = formatCaretakerSheet(emptyWelcomeState(), { hideLindon: false, todayIso: '2026-12-12' });
  if (/lindon/i.test(partnerSheet)) throw new Error('partner sheet');
  if (!/3 EV chargers/.test(partnerSheet) || !/barrel sauna/i.test(partnerSheet) || !/pergola hot tub/i.test(partnerSheet)) {
    throw new Error('partner facts');
  }
  if (/covered porch|stone fireplace|coffee station/i.test(partnerSheet)) throw new Error('partner house leak');
  if (!/Lindon House/.test(ownerSheet) || !/covered porch/i.test(ownerSheet) || !/Caretaker Arrival Staging Sheet/.test(ownerSheet)) {
    throw new Error('owner sheet');
  }
  if (!/No upcoming arrivals/.test(ownerSheet) || !/No arrival staging logged/.test(ownerSheet)) throw new Error('empty copy');
  if (emptyWelcomeState().logs.length !== 0 || emptyWelcomeState().items.length !== 0) throw new Error('starter');
  const tierIds = new Set(TIER_PRESETS.map((tier) => tier.id));
  if (tierIds.size !== STAY_TIERS.length) throw new Error('tier count');
  for (const tier of TIER_PRESETS) {
    const blob = `${tier.label} ${tier.emphasis} ${tier.basket.join(' ')}`;
    if (/lindon/i.test(blob) || /\$\d|801-\d{3}-\d{4}|@/.test(blob)) throw new Error(`tier secret ${tier.id}`);
    for (const house of WELCOME_HOUSES) {
      if (scrubWelcomeText(tier.emphasis, house, 500) !== tier.emphasis) throw new Error(`tier emphasis ${tier.id}`);
      for (const item of tier.basket) {
        if (scrubWelcomeText(item, house, 80) !== item) throw new Error(`basket ${tier.id}`);
      }
    }
  }
}

assertCatalog();
