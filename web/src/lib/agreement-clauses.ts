/**
 * Owner direct-booking rental agreement clauses and event addenda.
 *
 * Sleep caps come from `SLEEPS` and `SLEEPS_TOGETHER`. Quiet hours, check-in,
 * checkout, EV chargers, and house amenities come from the published guest
 * guide and house catalog. Custom host notes are scrubbed before they can
 * land in a draft. Nothing here is a door code, a price, or a partner split.
 *
 * `hideLindon` drops the Lindon House from scopes, drafts, briefs, and
 * exports. A partner save leaves Lindon presets already in
 * `uml-agreement-clauses-v1`.
 */
import {
  QUIET_HOURS_CLOCK,
  RIVER_EV_CATALOG_LINE,
  RIVER_ON_SITE_CHARGERS,
  WINTER_DRIVING_NOTE,
} from './carpool-coordinator';
import { houseProfile } from './house-catalog';
import { houseRules, petRule, quietHoursSentence } from './house-rules';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import type { HouseId } from './market/types';

export { QUIET_HOURS_CLOCK, RIVER_EV_CATALOG_LINE, RIVER_ON_SITE_CHARGERS };

export const LEGAL_DISCLAIMER =
  'Operations draft template for host review — have Utah legal counsel review before using as a binding rental agreement.';

export const AGREEMENT_STORAGE_KEY = 'uml-agreement-clauses-v1';
export const AGREEMENT_VERSION = 1;
export const MAX_CUSTOM_RIDERS = 5;
export const MAX_PRESETS = 40;
const LABEL_LIMIT = 80;
const NAME_LIMIT = 60;
const CUSTOM_LIMIT = 360;

export const AGREEMENT_SCOPES = ['river', 'ranch', 'lindon', 'together'] as const;
export type AgreementScope = (typeof AGREEMENT_SCOPES)[number];

export const RIDER_IDS = [
  'reunion_event_day_guests',
  'winter_canyon_awd',
  'spa_sauna_care',
  'ev_charging_etiquette',
  'approved_pet_rider',
  'early_late_window',
  'photography_and_drone',
] as const;
export type RiderId = (typeof RIDER_IDS)[number];

export const SCOPE_PILL: Record<AgreementScope, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
  together: 'River + Ranch Together',
};

export const SCOPE_TITLE: Record<AgreementScope, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
  together: 'River House + Utah Mountain Ranch',
};

export const RIDER_LABEL: Record<RiderId, string> = {
  reunion_event_day_guests: 'Reunion day guests',
  winter_canyon_awd: 'Winter canyon AWD',
  spa_sauna_care: 'Hot tub and sauna care',
  ev_charging_etiquette: 'EV charging etiquette',
  approved_pet_rider: 'Approved pet',
  early_late_window: 'Early or late window',
  photography_and_drone: 'Photos and drones',
};

export type AgreementStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type CustomRider = {
  id: string;
  text: string;
};

export type AgreementPreset = {
  id: string;
  name: string;
  scope: AgreementScope;
  groupTitle: string;
  arriveIso: string;
  departIso: string;
  riders: RiderId[];
  customRiders: CustomRider[];
};

export type AgreementStore = {
  version: typeof AGREEMENT_VERSION;
  presets: AgreementPreset[];
};

export type AgreementClause = {
  id: string;
  kind: 'mandatory' | 'facility' | 'rider' | 'custom';
  title: string;
  body: string;
};

export type EligibilityWarning = {
  riderId: RiderId;
  scope: AgreementScope;
  reason: string;
};

export type ClauseCounts = {
  mandatory: number;
  facility: number;
  riders: number;
  custom: number;
  total: number;
};

export type AgreementPacket = {
  ok: true;
  scope: AgreementScope;
  groupTitle: string;
  arriveIso: string;
  departIso: string;
  todayIso: string;
  sleeps: number;
  clauses: AgreementClause[];
  warnings: EligibilityWarning[];
  droppedCustom: number;
  dateNotice: string;
  counts: ClauseCounts;
  disclaimer: typeof LEGAL_DISCLAIMER;
  hideLindon: boolean;
};

export type AgreementFailure = {
  ok: false;
  reason: 'scope' | 'hidden' | 'rules';
};

export type AgreementResult = AgreementPacket | AgreementFailure;

export type PresetDraft = {
  name: string;
  scope: AgreementScope;
  groupTitle: string;
  arriveIso: string;
  departIso: string;
  riders: readonly string[];
  customRiders: readonly { id?: string; text?: string }[];
};

export type PresetWriteResult =
  | { ok: true; store: AgreementStore; preset: AgreementPreset }
  | { ok: false; reason: 'name' | 'hidden' | 'scope' | 'full' | 'rules'; store: AgreementStore };

export type AssembleInput = {
  scope?: string;
  groupTitle?: string;
  arriveIso?: string;
  departIso?: string;
  riders?: readonly string[];
  customRiders?: readonly { id?: string; text?: string }[];
  hideLindon?: boolean;
  todayIso?: string;
};

const SCRUB_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]\d{3}[-.\s]\d{4}/g,
  /\b(?:801|435)\d{7}\b/g,
  /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/g,
  /\bssn\s*(?:is|:|#)?\s*\d{3}[-.\s]?\d{2}[-.\s]?\d{4}\b/gi,
  /\b\d{3}[-.\s]\d{2}[-.\s]\d{4}\b/g,
  /\b(?:\d{4}[ -]){3}\d{3,4}\b/g,
  /\b\d{13,19}\b/g,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
  /\b\d[\d,]*(?:\.\d{2})?\s*(?:usd|dollars?)\b/gi,
  /\b(?:security|damage)\s+deposits?\b/gi,
  /\b(?:door|gate|entry|lockbox|garage|keypad|lock)\s*(?:code|pin)s?\s*(?:is|was|:|=|#|of)?\s*#?\d{3,8}\b/gi,
  /\b(?:wi-?fi|wifi|wireless)\s*(?:network|name|ssid)?\s*(?:password|passcode|passphrase|pwd|pin|code)\s*(?:is|was|:|=)?\s*\S+/gi,
  /\b(?:password|passcode|passphrase|pwd)\s*(?:is|was|:|=)?\s*\S+/gi,
  /\b(?:lock\s*)?pins?\s*(?:#|is|was|:|=)?\s*\d{3,8}\b/gi,
  /\b(?:book\s+now|instantly\s+book|pay\s+now|we\s+will\s+charge)\b/gi,
  /\bpartner\s+(?:spend|splits?|contributions?)\b/gi,
  /\bconstruction\s+splits?\b/gi,
  /\bmanagement\s+fees?\b/gi,
  /\b50\s*\/\s*50\b/g,
  /\b(?:wi-?fi|wifi|wireless|passwords?|passcodes?|door\s*codes?)\b/gi,
];

const PHONE_PREFIX = /\b(?:801|435)-/g;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function contactStub(text: string): boolean {
  const words = text
    .replace(/[^A-Za-z]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return words.length === 0 || words.every((word) => /^(?:call|text|phone|email|contact|reach|dial)$/i.test(word));
}

function tidy(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/^(?:[\s.,;:])+/, '')
    .replace(/(?:\s*\.){2,}/g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function sentence(...parts: Array<string | false | null | undefined>): string {
  return tidy(parts.filter((part): part is string => Boolean(part)).join(' '));
}

function patternHits(text: string, pattern: RegExp): boolean {
  pattern.lastIndex = 0;
  return pattern.test(text);
}

export function isAgreementScope(value: string): value is AgreementScope {
  return (AGREEMENT_SCOPES as readonly string[]).includes(value);
}

export function isRiderId(value: string): value is RiderId {
  return (RIDER_IDS as readonly string[]).includes(value);
}

export function isAgreementDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function visibleAgreementScopes(hideLindon?: boolean): AgreementScope[] {
  return AGREEMENT_SCOPES.filter((scope) => !(hideLindon === true && scope === 'lindon'));
}

export function scopeSleeps(scope: AgreementScope, opts?: { hideLindon?: boolean }): number | null {
  if (!isAgreementScope(scope)) return null;
  if (opts?.hideLindon === true && scope === 'lindon') return null;
  if (scope === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

export function agreementQuietClock(scope: AgreementScope, opts?: { hideLindon?: boolean }): string {
  if (!isAgreementScope(scope)) return '';
  if (opts?.hideLindon === true && scope === 'lindon') return '';
  return QUIET_HOURS_CLOCK;
}

export function riderEligible(scope: AgreementScope, rider: RiderId): boolean {
  if (rider === 'spa_sauna_care') return scope !== 'lindon';
  if (rider === 'ev_charging_etiquette') return scope === 'river' || scope === 'together';
  return true;
}

export function riderRefusalReason(scope: AgreementScope, rider: RiderId): string {
  if (riderEligible(scope, rider)) return '';
  if (rider === 'spa_sauna_care') {
    return 'Unavailable at the Lindon House. There is no hot tub and no sauna, so spa and sauna care stays off this agreement.';
  }
  if (rider === 'ev_charging_etiquette' && scope === 'ranch') {
    return 'Unavailable at Utah Mountain Ranch. There are no on-site EV chargers at the ranch.';
  }
  if (rider === 'ev_charging_etiquette') {
    return 'Unavailable at the Lindon House. There are no on-site EV chargers.';
  }
  return 'That rider is not available for this house.';
}

export function riderFitNote(scope: AgreementScope, rider: RiderId): string {
  if (!riderEligible(scope, rider)) return riderRefusalReason(scope, rider);
  if (rider === 'spa_sauna_care' && scope === 'ranch') return 'Covers the pergola hot tub only.';
  if (rider === 'spa_sauna_care') return 'Covers the hot tub and the barrel sauna.';
  if (rider === 'ev_charging_etiquette') {
    return `Uses ${RIVER_EV_CATALOG_LINE} (${RIVER_ON_SITE_CHARGERS} on-site EV chargers) at the Provo Canyon River House.`;
  }
  return '';
}

export function riderFitGuide(hideLindon?: boolean): string {
  const ev = `${RIVER_EV_CATALOG_LINE} (${RIVER_ON_SITE_CHARGERS} on-site EV chargers) belong to the Provo Canyon River House. EV charging etiquette can be attached to a River stay or a River + Ranch stay.`;
  const evWhere =
    hideLindon === true
      ? 'It is unavailable when the stay is Utah Mountain Ranch alone.'
      : 'It is unavailable at Utah Mountain Ranch and at the Lindon House.';
  const spa =
    hideLindon === true
      ? 'Hot tub and sauna care on Utah Mountain Ranch covers the pergola hot tub only. A River stay or a River + Ranch stay covers the hot tub and the barrel sauna.'
      : 'Hot tub and sauna care is unavailable at the Lindon House. On Utah Mountain Ranch it covers the pergola hot tub only. On the Provo Canyon River House and on River + Ranch Together it covers the hot tub and the barrel sauna.';
  return `${ev} ${evWhere} ${spa}`;
}

export function agreementDeskLead(hideLindon?: boolean): string {
  const names = visibleAgreementScopes(hideLindon).map((scope) => SCOPE_TITLE[scope]);
  return `Direct-booking rental agreement clauses for ${names.join(', ')}. Each draft is for host review before Utah counsel.`;
}

export function customRiderConflicts(scope: AgreementScope, text: string): boolean {
  if (scope === 'river' && /\bfenced\s+yard\b|\blindon(?:\s+house)?\b/i.test(text)) return true;
  if (scope === 'ranch' && /\bsaunas?\b|\bseptic\b|\bev\s+charg|\briverfront\b|\bprovo\s+river\b/i.test(text)) return true;
  if (scope === 'lindon' && /\bhot\s+tubs?\b|\bsaunas?\b|\bseptic\b|\bev\s+charg|\briverfront\b|\bprovo\s+river\b|\bcasita\b|\bpergola\b|\bbarrel\s+sauna\b/i.test(text)) {
    return true;
  }
  if (scope === 'together' && /\blindon(?:\s+house)?\b/i.test(text)) return true;
  return false;
}

export function containsAgreementLeak(text: string): boolean {
  if (text.includes('$') || patternHits(text, PHONE_PREFIX)) return true;
  return SCRUB_PATTERNS.some((pattern) => patternHits(text, pattern));
}

export function scrubAgreementText(value: unknown, max = CUSTOM_LIMIT): string {
  if (typeof value !== 'string') return '';
  let current = value.replace(/[\u200B-\u200D\uFEFF]/g, '');
  for (let pass = 0; pass < 3; pass += 1) {
    for (const pattern of SCRUB_PATTERNS) {
      pattern.lastIndex = 0;
      current = current.replace(pattern, ' ');
    }
    current = current.replace(/\$/g, ' ');
    PHONE_PREFIX.lastIndex = 0;
    current = current.replace(PHONE_PREFIX, ' ');
  }
  const clean = tidy(current);
  if (!clean || containsAgreementLeak(clean) || contactStub(clean)) return '';
  if (clean.length <= max) return clean;
  const clipped = tidy(clean.slice(0, max));
  return clipped && !containsAgreementLeak(clipped) && !contactStub(clipped) ? clipped : '';
}

export function agreementFailureMessage(reason: AgreementFailure['reason']): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'scope') return 'Choose a house.';
  return 'The published house facts could not be read.';
}

export function presetRefusalMessage(reason: Exclude<PresetWriteResult, { ok: true }>['reason']): string {
  if (reason === 'name') return 'Name the preset with words that can be saved.';
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'scope') return 'Choose a house first.';
  if (reason === 'full') return 'The preset list is full. Delete one first.';
  return 'The published house facts could not be read.';
}

export function emptyAgreementStore(): AgreementStore {
  return { version: AGREEMENT_VERSION, presets: [] };
}

function lineOk(text: string | null | undefined): string {
  const line = tidy(text ?? '');
  if (!line || line.includes('$') || /door\s*code|password|wi-?fi/i.test(line)) return '';
  return line;
}

function publishedRule(house: HouseId, id: string): string {
  return lineOk(houseRules(house).find((rule) => rule.id === id)?.text);
}

function noteBody(house: HouseId, title: string): string {
  return lineOk(houseStay(house).notes.find((note) => note.title === title)?.body);
}

function amenityItem(house: HouseId, pattern: RegExp): string {
  const found = houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .find((item) => pattern.test(item));
  return lineOk(found);
}

function highlightParts(house: HouseId, pattern: RegExp): { title: string; detail: string } | null {
  const found = houseProfile(house).highlights.find((item) => pattern.test(`${item.title} ${item.detail}`));
  if (!found) return null;
  const title = lineOk(found.title);
  if (!title) return null;
  return { title, detail: lineOk(found.detail) };
}

function lowerFirst(text: string): string {
  if (!text) return '';
  return `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
}

function makeClause(
  id: string,
  kind: AgreementClause['kind'],
  title: string,
  body: string,
): AgreementClause | null {
  const clean = tidy(body);
  if (!clean) return null;
  return { id, kind, title, body: clean };
}

function stayRules(scope: AgreementScope): string {
  if (scope === 'together') return sentence(publishedRule('river', 'stay'), publishedRule('ranch', 'stay'));
  return publishedRule(scope, 'stay');
}

function layoutLine(scope: AgreementScope): string {
  if (scope === 'together') {
    return sentence(lineOk(houseStay('river').bedrooms), lineOk(houseStay('ranch').bedrooms));
  }
  const beds = houseStay(scope).bedrooms;
  return lineOk(beds);
}

function safeLayout(scope: AgreementScope): string {
  const text = layoutLine(scope);
  if (!text || customRiderConflicts(scope, text)) return '';
  return text;
}

function checkoutText(scope: AgreementScope): string {
  const houses: HouseId[] = scope === 'together' ? ['river', 'ranch'] : [scope];
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const house of houses) {
    const stay = houseStay(house);
    for (const step of [...stay.checkout, stay.emergency]) {
      const clean = lineOk(step);
      const key = clean.toLowerCase();
      if (!clean || seen.has(key) || customRiderConflicts(scope, clean)) continue;
      seen.add(key);
      lines.push(clean);
    }
  }
  return lines.join(' ');
}

function stayClock(scope: AgreementScope): { checkIn: string; checkOut: string; same: boolean } | null {
  if (scope === 'together') {
    const river = houseStay('river');
    const ranch = houseStay('ranch');
    const checkIn = lineOk(river.checkIn);
    const checkOut = lineOk(river.checkOut);
    const ranchIn = lineOk(ranch.checkIn);
    const ranchOut = lineOk(ranch.checkOut);
    if (!checkIn || !checkOut || !ranchIn || !ranchOut) return null;
    return { checkIn, checkOut, same: checkIn === ranchIn && checkOut === ranchOut };
  }
  const stay = houseStay(scope);
  const checkIn = lineOk(stay.checkIn);
  const checkOut = lineOk(stay.checkOut);
  if (!checkIn || !checkOut) return null;
  return { checkIn, checkOut, same: true };
}

function quietSentenceOk(scope: AgreementScope): boolean {
  if (scope === 'together') return Boolean(lineOk(quietHoursSentence('river')) && lineOk(quietHoursSentence('ranch')));
  return Boolean(lineOk(quietHoursSentence(scope)));
}

function quietBody(scope: AgreementScope): string {
  const rules = stayRules(scope);
  const clock = lineOk(QUIET_HOURS_CLOCK);
  if (!rules || !clock || !quietSentenceOk(scope)) return '';
  if (scope === 'together') {
    return sentence(
      rules,
      `On the clock, quiet hours are ${clock}.`,
      'Sound carries across the Provo River and the canyon, so keep voices and music down at the Provo Canyon River House.',
      'At Utah Mountain Ranch, keep the fenced yard, the pergola, and the driveway quiet for the foothill neighbors.',
    );
  }
  const conduct =
    scope === 'river'
      ? 'Sound carries across the Provo River and the canyon. Keep the hot tub, the barrel sauna, and the heated game garage inside those hours.'
      : scope === 'ranch'
        ? 'Keep the pergola, the fenced yard, and the driveway quiet for the foothill neighbors.'
        : 'Keep the porch, the balcony, and the fenced yard quiet for the residential neighbors.';
  return sentence(rules, `On the clock, quiet hours are ${clock}.`, conduct);
}

function flameSentence(scope: AgreementScope): string {
  const base = 'No smoking or vaping indoors. No fireworks. Candles stay unlit unless the host approved them in writing.';
  if (scope === 'lindon') {
    return `${base} The barbecue grill and the stone fireplace stay attended, and both are fully out before quiet hours and before checkout.`;
  }
  const riverPit = amenityItem('river', /^fire pit$/i);
  const ranchPit = amenityItem('ranch', /gas fire pit/i);
  if (scope === 'river') {
    return riverPit ? `${base} The ${riverPit.toLowerCase()} stays attended and is out before quiet hours.` : base;
  }
  if (scope === 'ranch') {
    return ranchPit ? `${base} The ${ranchPit.toLowerCase()} stays attended and is out before quiet hours.` : base;
  }
  return sentence(
    base,
    riverPit ? `At the Provo Canyon River House, the ${riverPit.toLowerCase()} stays attended and is out before quiet hours.` : '',
    ranchPit ? `At Utah Mountain Ranch, the ${ranchPit.toLowerCase()} stays attended and is out before quiet hours.` : '',
  );
}

function coreClauses(scope: AgreementScope, sleeps: number): AgreementClause[] | null {
  const clock = stayClock(scope);
  const quiet = quietBody(scope);
  const flames = flameSentence(scope);
  const departure = checkoutText(scope);
  if (!clock || !quiet || !flames || !departure) return null;
  const clauses: AgreementClause[] = [];
  if (scope === 'together') {
    const addendum = makeClause(
      'together-addendum',
      'mandatory',
      'Dual-house reunion addendum',
      'This packet is the dual-house reunion and wedding-block addendum for the River House and Utah Mountain Ranch on one stay. It covers both houses. It does not add a third house.',
    );
    if (!addendum) return null;
    clauses.push(addendum);
  }
  const occupancy =
    scope === 'together'
      ? makeClause(
          'occupancy',
          'mandatory',
          'Overnight cap',
          sentence(
            `The combined overnight cap for the River House and Utah Mountain Ranch is ${sleeps} guests: ${SLEEPS.river} at the Provo Canyon River House and ${SLEEPS.ranch} at Utah Mountain Ranch.`,
            'Children count toward that cap. Day visitors do not raise it.',
            'Guests do not move the cap from one house to the other unless the host agrees in writing.',
            safeLayout(scope),
          ),
        )
      : makeClause(
          'occupancy',
          'mandatory',
          'Overnight cap',
          sentence(
            `The overnight cap at ${SCOPE_TITLE[scope]} is ${sleeps} guests.`,
            'Children count toward that cap. Day visitors do not raise it.',
            safeLayout(scope),
          ),
        );
  const checkWhere = scope === 'together' && clock.same ? ' at both houses' : '';
  const splitTimes =
    scope === 'together' && !clock.same
      ? `Provo Canyon River House check-in is ${clock.checkIn} and checkout is ${clock.checkOut}. Utah Mountain Ranch check-in is ${lineOk(houseStay('ranch').checkIn)} and checkout is ${lineOk(houseStay('ranch').checkOut)}.`
      : '';
  const checkin = makeClause(
    'check-in-checkout',
    'mandatory',
    'Check-in and checkout',
    sentence(
      splitTimes || `Check-in is ${clock.checkIn}${checkWhere}. Checkout is ${clock.checkOut}${checkWhere}.`,
      departure,
    ),
  );
  const quietClause = makeClause('quiet-hours', 'mandatory', 'Quiet hours and good neighbors', quiet);
  const smoking = makeClause('smoking-open-flame', 'mandatory', 'Smoking, vaping, and open flame', flames);
  if (!occupancy || !checkin || !quietClause || !smoking) return null;
  clauses.push(occupancy, quietClause, checkin, smoking);
  return clauses;
}

function riverFacilities(): AgreementClause[] | null {
  const septic = publishedRule('river', 'septic') || noteBody('river', 'Septic');
  const frontage = amenityItem('river', /provo river frontage/i);
  const riverSafety = publishedRule('river', 'river') || noteBody('river', 'The river');
  const tub = amenityItem('river', /^hot tub$/i);
  const sauna = amenityItem('river', /^barrel sauna$/i);
  const soak = highlightParts('river', /barrel sauna/i);
  const games = highlightParts('river', /heated game garage/i);
  if (!septic || !frontage || !riverSafety || !tub || !sauna || !games || !lineOk(RIVER_EV_CATALOG_LINE) || RIVER_ON_SITE_CHARGERS < 1) {
    return null;
  }
  const built = [
    makeClause('facility-septic', 'facility', 'Septic care', `${septic} Nothing is flushed except toilet paper.`),
    makeClause(
      'facility-riverfront',
      'facility',
      'Provo River frontage',
      `The Provo Canyon River House has ${frontage}. ${riverSafety}`,
    ),
    makeClause(
      'facility-river-spa',
      'facility',
      'Hot tub and barrel sauna',
      sentence(
        `The Provo Canyon River House has a ${tub.toLowerCase()} and a ${sauna.toLowerCase()}.`,
        soak?.detail,
        'Cover the hot tub when it is idle, and turn the barrel sauna off when nobody is using it.',
      ),
    ),
    makeClause(
      'facility-ev',
      'facility',
      'EV chargers',
      `The Provo Canyon River House has ${RIVER_EV_CATALOG_LINE}. That is ${RIVER_ON_SITE_CHARGERS} on-site EV chargers for guests on this stay. Unplug when the vehicle is done, and keep cords off walkways and the canyon road.`,
    ),
    makeClause(
      'facility-game-garage',
      'facility',
      'Heated game garage',
      sentence(
        `The Provo Canyon River House includes ${lowerFirst(games.title)}.`,
        games.detail,
        'Keep voices there inside quiet hours.',
      ),
    ),
  ];
  if (built.some((item) => item === null)) return null;
  return built.filter((item): item is AgreementClause => item !== null);
}

function casitaLine(): string {
  const room = houseProfile('ranch').rooms.find((item) => item.name === 'Casita');
  if (!room) return '';
  const beds = lineOk(room.beds);
  const where = lineOk(room.where);
  const note = lineOk(room.note);
  return sentence(beds && where ? `${beds}, ${where}.` : beds || where, note);
}

function ranchTubRule(): string {
  const text = publishedRule('ranch', 'tub');
  if (!text || /sauna|septic|\bev\b|provo river/i.test(text)) return '';
  return text;
}

function ranchFacilities(nameCity: boolean): AgreementClause[] | null {
  const pergola = amenityItem('ranch', /hot tub under a pergola/i);
  const tubRule = ranchTubRule();
  const pergolaDetail = highlightParts('ranch', /pergola/i);
  const detail = pergolaDetail && !/sauna/i.test(pergolaDetail.detail) ? pergolaDetail.detail : '';
  const casita = casitaLine();
  const games = highlightParts('ranch', /game room/i);
  const yard = amenityItem('ranch', /fenced yard/i);
  if (!pergola || !casita || !games || !yard) return null;
  if (games.title.toLowerCase().includes('sauna') || games.detail.toLowerCase().includes('sauna')) return null;
  const place = nameCity ? 'in the Lindon foothills' : 'in the foothills';
  const setting = nameCity ? lineOk(houseProfile('ranch').setting) : '';
  const scale = nameCity ? lineOk(houseProfile('ranch').scale) : '';
  const built = [
    makeClause(
      'facility-ranch-tub',
      'facility',
      'Pergola hot tub',
      sentence(`Utah Mountain Ranch has a ${pergola.toLowerCase()}.`, detail, tubRule),
    ),
    makeClause(
      'facility-casita',
      'facility',
      'Detached casita',
      sentence(
        'Utah Mountain Ranch includes a detached casita.',
        casita,
        `Overnight guests in the casita count toward the ranch cap of ${SLEEPS.ranch}.`,
      ),
    ),
    makeClause(
      'facility-game-room',
      'facility',
      'Game room',
      sentence(`Utah Mountain Ranch has ${lowerFirst(games.title)}.`, games.detail, 'Keep voices there inside quiet hours.'),
    ),
    makeClause(
      'facility-ranch-yard',
      'facility',
      'Fenced yard',
      sentence(`Utah Mountain Ranch has a ${yard.toLowerCase()} ${place}.`, scale, setting, 'Keep the gate closed and the neighborhood quiet.'),
    ),
  ];
  if (built.some((item) => item === null)) return null;
  return built.filter((item): item is AgreementClause => item !== null);
}

function lindonFacilities(): AgreementClause[] | null {
  const fireplace = amenityItem('lindon', /^stone fireplace$/i);
  const balcony = amenityItem('lindon', /balcony/i);
  const porch = amenityItem('lindon', /porch/i);
  const yard = amenityItem('lindon', /^fenced yard$/i);
  const grill = amenityItem('lindon', /barbecue grill/i);
  const clock = lineOk(QUIET_HOURS_CLOCK);
  if (!fireplace || !balcony || !porch || !yard || !grill || !clock) return null;
  const built = [
    makeClause(
      'facility-fireplace',
      'facility',
      'Stone fireplace',
      `The Lindon House has a ${fireplace.toLowerCase()}. Burn only the fuel the host set out, keep the screen closed, and put the fire fully out before leaving the room or quiet hours.`,
    ),
    makeClause(
      'facility-porch',
      'facility',
      'Porch and balcony',
      `The Lindon House has a ${porch.toLowerCase()} and a ${balcony.toLowerCase()}. Keep both quiet after ${clock}.`,
    ),
    makeClause(
      'facility-lindon-yard',
      'facility',
      'Fenced yard',
      `The Lindon House has a ${yard.toLowerCase()}. Close the gate when you come and go.`,
    ),
    makeClause(
      'facility-grill',
      'facility',
      'Barbecue grill',
      `The Lindon House has a ${grill.toLowerCase()}. Stay with it while it is lit, and turn it off before quiet hours.`,
    ),
  ];
  if (built.some((item) => item === null)) return null;
  return built.filter((item): item is AgreementClause => item !== null);
}

function facilityClauses(scope: AgreementScope): AgreementClause[] | null {
  if (scope === 'river') return riverFacilities();
  if (scope === 'ranch') return ranchFacilities(true);
  if (scope === 'lindon') return lindonFacilities();
  const river = riverFacilities();
  const ranch = ranchFacilities(false);
  if (!river || !ranch) return null;
  return [...river, ...ranch];
}

function riverSpa(): AgreementClause | null {
  const tub = amenityItem('river', /^hot tub$/i);
  const sauna = amenityItem('river', /^barrel sauna$/i);
  if (!tub || !sauna) return null;
  return makeClause(
    'spa_sauna_care',
    'rider',
    'Hot tub and barrel sauna care',
    `Hot tub and barrel sauna care at the Provo Canyon River House. Shower before the ${tub.toLowerCase()} or the ${sauna.toLowerCase()}. No glass in or around either one. Cover the hot tub when it is idle, and turn the barrel sauna off before quiet hours. Children use either one only with an adult.`,
  );
}

function ranchSpa(): AgreementClause | null {
  const pergola = amenityItem('ranch', /hot tub under a pergola/i);
  const tubRule = ranchTubRule();
  if (!pergola) return null;
  return makeClause(
    'spa_sauna_care',
    'rider',
    'Pergola hot tub care',
    sentence(
      `Pergola hot tub care at Utah Mountain Ranch. The hot tub is ${pergola.replace(/^hot tub\s+/i, '')}.`,
      tubRule,
      'Shower before use, and put the cover back on before quiet hours.',
    ),
  );
}

function spaClause(scope: AgreementScope): AgreementClause | null {
  if (scope === 'lindon') return null;
  if (scope === 'ranch') return ranchSpa();
  if (scope === 'river') return riverSpa();
  const river = riverSpa();
  const ranch = ranchSpa();
  if (!river || !ranch) return null;
  return makeClause('spa_sauna_care', 'rider', 'Hot tub and barrel sauna care', `${river.body} ${ranch.body}`);
}

function evClause(scope: AgreementScope): AgreementClause | null {
  if (scope !== 'river' && scope !== 'together') return null;
  if (!lineOk(RIVER_EV_CATALOG_LINE) || RIVER_ON_SITE_CHARGERS < 1) return null;
  return makeClause(
    'ev_charging_etiquette',
    'rider',
    'EV charging etiquette',
    `EV charging etiquette for ${RIVER_EV_CATALOG_LINE} at the Provo Canyon River House (${RIVER_ON_SITE_CHARGERS} on-site EV chargers). Use them for guest vehicles on this stay, unplug when the vehicle is done, keep cords off walkways and the canyon road, and leave each one clear before checkout.`,
  );
}

function safePetRule(scope: AgreementScope): string {
  const house: HouseId = scope === 'together' ? 'river' : scope;
  const text = lineOk(petRule(house));
  if (!text || text.includes('$') || /\b(?:801|435)-/.test(text)) return '';
  return text;
}

function petClause(scope: AgreementScope): AgreementClause | null {
  const rule = safePetRule(scope);
  const care =
    scope === 'river'
      ? 'Pick up after pets outdoors. Pets stay off the furniture and out of the hot tub and the barrel sauna.'
      : scope === 'ranch'
        ? 'Pick up after pets in the fenced yard. Pets stay off the furniture and out of the pergola hot tub.'
        : scope === 'lindon'
          ? 'Pick up after pets in the fenced yard. Pets stay off the furniture.'
          : 'At the Provo Canyon River House, pick up after pets outdoors and keep them out of the hot tub and the barrel sauna. At Utah Mountain Ranch, pick up after pets in the fenced yard and keep them out of the pergola hot tub.';
  return makeClause('approved_pet_rider', 'rider', 'Approved pets', sentence('Host-approved pets only.', rule, care));
}

function winterClause(scope: AgreementScope): AgreementClause | null {
  const note = lineOk(WINTER_DRIVING_NOTE);
  const arrival = lineOk(houseStay('river').arrival);
  if (!note) return null;
  const where =
    scope === 'river'
      ? sentence('The Provo Canyon River House is up Provo Canyon.', arrival)
      : scope === 'ranch'
        ? 'Utah Mountain Ranch is in the Lindon foothills. A canyon drive is a separate trip, so leave time to be back before quiet hours.'
        : scope === 'lindon'
          ? 'Plan any canyon or mountain drive so the group is back before quiet hours.'
          : sentence(
              'The Provo Canyon River House is up Provo Canyon.',
              arrival,
              'Utah Mountain Ranch guests use the same setup for a canyon day trip and should be back before quiet hours.',
            );
  return makeClause(
    'winter_canyon_awd',
    'rider',
    'Winter canyon driving',
    sentence('Winter storms and canyon travel need the right vehicle.', note, where),
  );
}

function reunionClause(scope: AgreementScope, sleeps: number): AgreementClause | null {
  const clock = lineOk(QUIET_HOURS_CLOCK);
  if (!clock) return null;
  const park =
    scope === 'river'
      ? 'Keep the canyon road clear for plows and neighbors.'
      : scope === 'ranch'
        ? 'Use the driveway. Do not block foothill neighbors.'
        : scope === 'lindon'
          ? 'Use the driveway. Do not block the curb.'
          : 'At the Provo Canyon River House, keep the canyon road clear. At Utah Mountain Ranch, use the driveway and do not block neighbors.';
  return makeClause(
    'reunion_event_day_guests',
    'rider',
    'Reunion day guests',
    `Day visitors are allowed only when the host approves the headcount and the parking plan in writing for this stay. They leave before quiet hours (${clock}), they do not stay overnight, and they do not raise the overnight cap of ${sleeps}. ${park}`,
  );
}

function earlyClause(scope: AgreementScope): AgreementClause | null {
  const clock = stayClock(scope);
  if (!clock) return null;
  const where = scope === 'together' && clock.same ? ' at both houses' : '';
  const split =
    scope === 'together' && !clock.same
      ? `Provo Canyon River House check-in is ${clock.checkIn} and checkout is ${clock.checkOut}. Utah Mountain Ranch check-in is ${lineOk(houseStay('ranch').checkIn)} and checkout is ${lineOk(houseStay('ranch').checkOut)}.`
      : '';
  return makeClause(
    'early_late_window',
    'rider',
    'Early arrival or late departure',
    sentence(
      `An earlier arrival or a later departure is only the window the host approved in writing before this stay${where}.`,
      split || `Published check-in remains ${clock.checkIn} and published checkout remains ${clock.checkOut} unless that written window names a different hour.`,
      'The window is for this stay only.',
    ),
  );
}

function photoClause(scope: AgreementScope): AgreementClause | null {
  const clock = lineOk(QUIET_HOURS_CLOCK);
  if (!clock) return null;
  const shared = `Take reunion photos and fly drones only outside quiet hours (${clock}), and only over the property on this stay. No flight over neighbors, the road, or anyone who has not agreed. No photos of neighbors or their homes. Stop when a neighbor asks.`;
  const extra =
    scope === 'river'
      ? 'Do not fly over the Provo River corridor or neighboring canyon homes.'
      : scope === 'ranch'
        ? 'Stay inside the fenced yard and the ranch property.'
        : scope === 'lindon'
          ? 'Stay inside the fenced yard. Do not use the porch or the balcony to photograph neighboring lots.'
          : 'Do not fly over the Provo River corridor or neighboring canyon homes. At Utah Mountain Ranch, stay inside the fenced yard and the ranch property.';
  return makeClause('photography_and_drone', 'rider', 'Photos and drones', `${shared} ${extra}`);
}

function riderClause(scope: AgreementScope, rider: RiderId, sleeps: number): AgreementClause | null {
  if (rider === 'reunion_event_day_guests') return reunionClause(scope, sleeps);
  if (rider === 'winter_canyon_awd') return winterClause(scope);
  if (rider === 'spa_sauna_care') return spaClause(scope);
  if (rider === 'ev_charging_etiquette') return evClause(scope);
  if (rider === 'approved_pet_rider') return petClause(scope);
  if (rider === 'early_late_window') return earlyClause(scope);
  return photoClause(scope);
}

function pickRiders(scope: AgreementScope, riders: readonly string[] | undefined): { on: RiderId[]; warnings: EligibilityWarning[] } {
  const on: RiderId[] = [];
  const warnings: EligibilityWarning[] = [];
  const requested = new Set(riders ?? []);
  for (const rider of RIDER_IDS) {
    if (!requested.has(rider)) continue;
    if (!riderEligible(scope, rider)) {
      const reason = riderRefusalReason(scope, rider);
      warnings.push({ riderId: rider, scope, reason });
      continue;
    }
    on.push(rider);
  }
  return { on, warnings };
}

function safeId(value: string): string {
  const id = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return id.length >= 2 ? id : '';
}

function groupLabel(scope: AgreementScope, value: unknown): string {
  const clean = scrubAgreementText(value, LABEL_LIMIT);
  if (!clean || customRiderConflicts(scope, clean)) return 'Guest group';
  return clean;
}

function presetName(scope: AgreementScope, value: unknown): string {
  const clean = scrubAgreementText(value, NAME_LIMIT);
  if (!clean || customRiderConflicts(scope, clean)) return '';
  return clean;
}

function readStayDates(arrive: string | undefined, depart: string | undefined): { arriveIso: string; departIso: string; dateNotice: string } {
  const arriveRaw = arrive?.trim() ?? '';
  const departRaw = depart?.trim() ?? '';
  const arriveOk = arriveRaw === '' || isAgreementDate(arriveRaw);
  const departOk = departRaw === '' || isAgreementDate(departRaw);
  if (!arriveOk || !departOk) {
    return {
      arriveIso: arriveOk ? arriveRaw : '',
      departIso: departOk ? departRaw : '',
      dateNotice: 'Use a real calendar date.',
    };
  }
  if (arriveRaw && departRaw && departRaw <= arriveRaw) {
    return { arriveIso: arriveRaw, departIso: '', dateNotice: 'Departure has to be after arrival.' };
  }
  return { arriveIso: arriveRaw, departIso: departRaw, dateNotice: '' };
}

function uniqueCustom(scope: AgreementScope, input: unknown): { riders: CustomRider[]; dropped: number } {
  const riders: CustomRider[] = [];
  let dropped = 0;
  const rows = Array.isArray(input) ? input : [];
  const seen = new Set<string>();
  for (const row of rows) {
    if (riders.length >= MAX_CUSTOM_RIDERS) {
      dropped += 1;
      continue;
    }
    const text = typeof row === 'string' ? row : isRecord(row) ? row.text : '';
    const clean = scrubAgreementText(text, CUSTOM_LIMIT);
    if (!clean || customRiderConflicts(scope, clean)) {
      dropped += 1;
      continue;
    }
    const rawId = isRecord(row) && typeof row.id === 'string' ? safeId(row.id) : '';
    let n = riders.length + 1;
    let id = rawId || `custom-${n}`;
    while (seen.has(id)) {
      n += 1;
      id = `custom-${n}`;
    }
    seen.add(id);
    riders.push({ id, text: clean });
  }
  return { riders, dropped };
}

function countsOf(clauses: readonly AgreementClause[]): ClauseCounts {
  const mandatory = clauses.filter((item) => item.kind === 'mandatory').length;
  const facility = clauses.filter((item) => item.kind === 'facility').length;
  const riders = clauses.filter((item) => item.kind === 'rider').length;
  const custom = clauses.filter((item) => item.kind === 'custom').length;
  return { mandatory, facility, riders, custom, total: clauses.length };
}

export function assembleAgreementPacket(input: AssembleInput = {}): AgreementResult {
  const hideLindon = input.hideLindon === true;
  if (typeof input.scope !== 'string' || !isAgreementScope(input.scope)) return { ok: false, reason: 'scope' };
  const scope = input.scope;
  if (hideLindon && scope === 'lindon') return { ok: false, reason: 'hidden' };
  const sleeps = scopeSleeps(scope, { hideLindon });
  if (sleeps == null) return { ok: false, reason: 'hidden' };
  const core = coreClauses(scope, sleeps);
  const facilities = facilityClauses(scope);
  if (!core || !facilities) return { ok: false, reason: 'rules' };
  const picked = pickRiders(scope, input.riders);
  const riderClauses: AgreementClause[] = [];
  for (const rider of picked.on) {
    const built = riderClause(scope, rider, sleeps);
    if (built) riderClauses.push(built);
  }
  const custom = uniqueCustom(scope, input.customRiders);
  const customClauses = custom.riders.flatMap((item) => {
    const built = makeClause(`custom-${item.id}`, 'custom', 'Host rider', item.text);
    return built ? [built] : [];
  });
  const dates = readStayDates(input.arriveIso, input.departIso);
  const todayIso = input.todayIso && isAgreementDate(input.todayIso) ? input.todayIso : '';
  const clauses = [...core, ...facilities, ...riderClauses, ...customClauses];
  return {
    ok: true,
    scope,
    groupTitle: groupLabel(scope, input.groupTitle),
    arriveIso: dates.arriveIso,
    departIso: dates.departIso,
    todayIso,
    sleeps,
    clauses,
    warnings: picked.warnings,
    droppedCustom: custom.dropped,
    dateNotice: dates.dateNotice,
    counts: countsOf(clauses),
    disclaimer: LEGAL_DISCLAIMER,
    hideLindon,
  };
}

function hiddenDraft(packet: AgreementResult): packet is AgreementFailure {
  return !packet.ok || (packet.hideLindon && packet.scope === 'lindon');
}

export function formatAgreementDraft(packet: AgreementResult): string {
  if (hiddenDraft(packet)) return '';
  const lines = [
    'Utah Mountain Luxury Management',
    'Direct-booking rental agreement draft',
    SCOPE_TITLE[packet.scope],
    LEGAL_DISCLAIMER,
    '',
    `Guest group: ${packet.groupTitle}`,
  ];
  if (packet.arriveIso && packet.departIso) lines.push(`Stay dates: ${packet.arriveIso} to ${packet.departIso}`);
  else if (packet.arriveIso) lines.push(`Arrival date: ${packet.arriveIso}`);
  else if (packet.departIso) lines.push(`Departure date: ${packet.departIso}`);
  if (packet.todayIso) lines.push(`Prepared: ${packet.todayIso}`);
  lines.push('', `Overnight cap: ${packet.sleeps}`, '');
  packet.clauses.forEach((item, index) => {
    lines.push(`${index + 1}. ${item.title}`, item.body, '');
  });
  lines.push(LEGAL_DISCLAIMER);
  return lines.join('\n').trim();
}

export function formatAgreementBrief(packet: AgreementResult): string {
  if (hiddenDraft(packet)) return '';
  return [
    'Agreement brief',
    SCOPE_TITLE[packet.scope],
    `Guest group: ${packet.groupTitle}`,
    `Overnight cap: ${packet.sleeps}`,
    `Clauses: ${packet.counts.total}`,
    LEGAL_DISCLAIMER,
  ].join('\n');
}

function sanitizePreset(input: unknown): AgreementPreset | null {
  if (!isRecord(input) || typeof input.scope !== 'string' || !isAgreementScope(input.scope)) return null;
  const scope = input.scope;
  const name = presetName(scope, input.name);
  if (!name) return null;
  const dates = readStayDates(
    typeof input.arriveIso === 'string' ? input.arriveIso : '',
    typeof input.departIso === 'string' ? input.departIso : '',
  );
  const riders = pickRiders(
    scope,
    Array.isArray(input.riders) ? input.riders.filter((item): item is string => typeof item === 'string') : [],
  ).on;
  const customRiders = uniqueCustom(scope, input.customRiders).riders;
  const id = typeof input.id === 'string' && safeId(input.id) ? safeId(input.id) : safeId(`${scope}-${name}`) || `${scope}-preset`;
  return {
    id,
    name,
    scope,
    groupTitle: groupLabel(scope, input.groupTitle),
    arriveIso: dates.arriveIso,
    departIso: dates.departIso,
    riders,
    customRiders,
  };
}

export function sanitizeAgreementStore(input: unknown): AgreementStore {
  if (!isRecord(input) || !Array.isArray(input.presets)) return emptyAgreementStore();
  const other: AgreementPreset[] = [];
  const lindon: AgreementPreset[] = [];
  const seen = new Set<string>();
  for (const row of input.presets) {
    const preset = sanitizePreset(row);
    if (!preset || seen.has(preset.id)) continue;
    seen.add(preset.id);
    if (preset.scope === 'lindon') lindon.push(preset);
    else if (other.length < MAX_PRESETS) other.push(preset);
  }
  return { version: AGREEMENT_VERSION, presets: [...other, ...lindon] };
}

function visiblePresets(store: AgreementStore, opts?: { hideLindon?: boolean }): AgreementPreset[] {
  const clean = sanitizeAgreementStore(store);
  if (opts?.hideLindon === true) return clean.presets.filter((preset) => preset.scope !== 'lindon');
  return clean.presets;
}

export function loadAgreementPresets(storage: AgreementStorage, opts?: { hideLindon?: boolean }): AgreementStore {
  try {
    const raw = storage.getItem(AGREEMENT_STORAGE_KEY);
    if (!raw || !raw.trim()) return emptyAgreementStore();
    return {
      version: AGREEMENT_VERSION,
      presets: visiblePresets(sanitizeAgreementStore(JSON.parse(raw) as unknown), opts),
    };
  } catch {
    return emptyAgreementStore();
  }
}

function rawLindonPresets(raw: string): unknown[] | null {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isRecord(parsed) || !Array.isArray(parsed.presets)) return null;
    return parsed.presets.filter((row) => isRecord(row) && row.scope === 'lindon').map((row) => ({ ...row }));
  } catch {
    return null;
  }
}

export function saveAgreementPresets(storage: AgreementStorage, store: AgreementStore, opts?: { hideLindon?: boolean }): void {
  try {
    const incoming = sanitizeAgreementStore(store);
    if (opts?.hideLindon !== true) {
      storage.setItem(AGREEMENT_STORAGE_KEY, JSON.stringify(incoming));
      return;
    }
    let raw: string | null = null;
    try {
      raw = storage.getItem(AGREEMENT_STORAGE_KEY);
    } catch {
      return;
    }
    let presets: unknown[] = incoming.presets.filter((preset) => preset.scope !== 'lindon');
    if (typeof raw === 'string' && raw.trim() !== '') {
      const kept = rawLindonPresets(raw);
      if (!kept) return;
      const keptIds = new Set(kept.map((row) => (isRecord(row) && typeof row.id === 'string' ? row.id : '')));
      presets = [
        ...presets.filter((preset) => !(isRecord(preset) && typeof preset.id === 'string' && keptIds.has(preset.id))),
        ...kept,
      ];
    }
    storage.setItem(AGREEMENT_STORAGE_KEY, JSON.stringify({ version: AGREEMENT_VERSION, presets }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}

function presetId(scope: AgreementScope, name: string, existing: readonly AgreementPreset[]): string {
  const match = existing.find((preset) => preset.scope === scope && preset.name.toLowerCase() === name.toLowerCase());
  if (match) return match.id;
  const base = safeId(`${scope}-${name}`) || `${scope}-preset`;
  const taken = new Set(existing.map((preset) => preset.id));
  let id = base;
  let n = 2;
  while (taken.has(id)) {
    id = `${base}-${n}`.slice(0, 64);
    n += 1;
  }
  return id;
}

export function upsertAgreementPreset(store: AgreementStore, draft: PresetDraft, opts?: { hideLindon?: boolean }): PresetWriteResult {
  const current = sanitizeAgreementStore(store);
  if (!isAgreementScope(draft.scope)) return { ok: false, reason: 'scope', store: current };
  if (opts?.hideLindon === true && draft.scope === 'lindon') return { ok: false, reason: 'hidden', store: current };
  const name = presetName(draft.scope, draft.name);
  if (!name) return { ok: false, reason: 'name', store: current };
  const facts = assembleAgreementPacket({ scope: draft.scope, hideLindon: opts?.hideLindon });
  if (!facts.ok) return { ok: false, reason: facts.reason === 'hidden' ? 'hidden' : 'rules', store: current };
  const dates = readStayDates(draft.arriveIso, draft.departIso);
  const id = presetId(draft.scope, name, current.presets);
  const replacing = current.presets.some((preset) => preset.id === id);
  if (!replacing && current.presets.filter((preset) => preset.scope !== 'lindon').length >= MAX_PRESETS) {
    return { ok: false, reason: 'full', store: current };
  }
  const preset: AgreementPreset = {
    id,
    name,
    scope: draft.scope,
    groupTitle: groupLabel(draft.scope, draft.groupTitle),
    arriveIso: dates.arriveIso,
    departIso: dates.departIso,
    riders: pickRiders(draft.scope, draft.riders).on,
    customRiders: uniqueCustom(draft.scope, draft.customRiders).riders,
  };
  const presets = current.presets.filter((item) => item.id !== preset.id && !(item.scope === preset.scope && item.name.toLowerCase() === preset.name.toLowerCase()));
  return { ok: true, preset, store: { version: AGREEMENT_VERSION, presets: [...presets, preset] } };
}

export function deleteAgreementPreset(store: AgreementStore, id: string, opts?: { hideLindon?: boolean }): AgreementStore {
  const current = sanitizeAgreementStore(store);
  return {
    version: AGREEMENT_VERSION,
    presets: current.presets.filter((preset) => {
      if (preset.id !== id) return true;
      return opts?.hideLindon === true && preset.scope === 'lindon';
    }),
  };
}

function csvCell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  if (/[",\n]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

export function exportAgreementPresetsJson(store: AgreementStore, opts?: { hideLindon?: boolean }): string {
  return JSON.stringify(
    { version: AGREEMENT_VERSION, disclaimer: LEGAL_DISCLAIMER, presets: visiblePresets(store, opts) },
    null,
    2,
  );
}

export function exportAgreementPresetsCsv(store: AgreementStore, opts?: { hideLindon?: boolean }): string {
  const header = ['name', 'scope', 'group', 'arrive', 'depart', 'riders', 'custom', 'disclaimer'];
  const lines = [header.join(',')];
  for (const preset of visiblePresets(store, opts)) {
    lines.push(
      [
        preset.name,
        preset.scope,
        preset.groupTitle,
        preset.arriveIso,
        preset.departIso,
        preset.riders.join('|'),
        String(preset.customRiders.length),
        LEGAL_DISCLAIMER,
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return lines.join('\n');
}
