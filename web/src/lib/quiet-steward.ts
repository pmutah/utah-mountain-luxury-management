/**
 * Owner quiet-hours, parking, and good-neighbor stewardship for the River House,
 * the Ranch House, and the Lindon House.
 *
 * The log starts empty. Drafts cite the published quiet-hours sentence and the
 * published overnight cap. Nothing here is a sample neighbor complaint, a guest
 * name, a phone number, a fine, or an entry or network credential.
 *
 * House boundaries for this desk:
 * River House — Provo Riverbank at Vivian Park, outdoor hot tub, barrel sauna.
 *   Sound carries across the water and the canyon walls.
 * Ranch House — pergola hot tub, fenced yard and lawn, foothill quiet. No sauna.
 * Lindon House — residential quiet, fenced yard and porch, driveway and curb.
 *   No hot tub and no sauna, so spa-after-hours is not a Lindon step.
 *
 * `hideLindon` drops Lindon from houses, log views, counts, drafts, briefs, and
 * exports. A partner save leaves Lindon rows already in `uml-quiet-steward-v1`.
 */
import { SLEEPS } from './house-stay';
import { houseRules, quietHoursSentence } from './house-rules';

export const QUIET_STEWARD_STORAGE_KEY = 'uml-quiet-steward-v1';
export const STEWARD_VERSION = 1;

export const STEWARD_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type StewardHouseId = (typeof STEWARD_HOUSES)[number];

export const STEWARD_TRIGGERS = [
  'outdoor_noise',
  'parking_overflow',
  'extra_day_guests',
  'spa_after_hours',
  'neighbor_check_in',
] as const;
export type StewardTriggerId = (typeof STEWARD_TRIGGERS)[number];

export const STEWARD_TIERS = ['tier_1_courtesy', 'tier_2_reminder', 'tier_3_formal'] as const;
export type StewardTierId = (typeof STEWARD_TIERS)[number];

export const STEWARD_STATUSES = ['open', 'resolved'] as const;
export type StewardStatus = (typeof STEWARD_STATUSES)[number];

export const HOUSE_LABEL: Record<StewardHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const TRIGGER_LABEL: Record<StewardTriggerId, string> = {
  outdoor_noise: 'Outdoor noise',
  parking_overflow: 'Parking overflow',
  extra_day_guests: 'Extra day guests',
  spa_after_hours: 'Spa after hours',
  neighbor_check_in: 'Neighbor check-in',
};

export const TIER_LABEL: Record<StewardTierId, string> = {
  tier_1_courtesy: 'Courtesy',
  tier_2_reminder: 'Reminder',
  tier_3_formal: 'Formal notice',
};

export const STATUS_LABEL: Record<StewardStatus, string> = {
  open: 'Open',
  resolved: 'Resolved',
};

const BOUNDARY: Record<StewardHouseId, string> = {
  river:
    'The River House sits on the Provo Riverbank at Vivian Park, with an outdoor hot tub and a barrel sauna. Sound carries across the water and the canyon walls.',
  ranch:
    'The Ranch House has a hot tub under the pergola, a fenced yard and lawn, and a quiet foothill setting. There is no sauna.',
  lindon:
    'The Lindon House is a residential neighborhood home. Keep the evening on the fenced yard and the porch, park in the driveway, and leave the curb clear. There is no hot tub and no sauna.',
};

const MAX_NOTES = 480;
const MAX_ENTRIES = 100;

export type StewardRefusal =
  | 'hidden'
  | 'house'
  | 'trigger'
  | 'tier'
  | 'status'
  | 'date'
  | 'spa'
  | 'missing'
  | 'rules'
  | 'note'
  | 'full'
  | 'id';

export type StewardOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type StewardQuery = StewardOptions & {
  house?: StewardHouseId | 'all';
  trigger?: StewardTriggerId | 'all';
  tier?: StewardTierId | 'all';
  status?: StewardStatus | 'all';
};

export type StewardEntry = {
  id: string;
  house: StewardHouseId;
  trigger: StewardTriggerId;
  tier: StewardTierId;
  status: StewardStatus;
  dateIso: string;
  notes: string;
};

export type StewardLog = {
  version: typeof STEWARD_VERSION;
  entries: StewardEntry[];
};

export type StewardDraft = {
  id?: string;
  house: string;
  trigger: string;
  tier: string;
  status?: string;
  dateIso?: string;
  notes?: string;
};

export type StewardWriteResult =
  | { ok: true; log: StewardLog; entry: StewardEntry }
  | { ok: false; reason: StewardRefusal; log: StewardLog };

export type HostMessageDraft = {
  ok: true;
  house: StewardHouseId;
  trigger: StewardTriggerId;
  tier: StewardTierId;
  subject: string;
  text: string;
};

export type EscalationPlaybook = {
  ok: true;
  house: StewardHouseId;
  trigger: StewardTriggerId;
  quietHours: string;
  quietClock: string;
  overnightCap: number;
  boundary: string;
  steps: readonly [HostMessageDraft, HostMessageDraft, HostMessageDraft];
};

export type StewardBrief = {
  ok: true;
  text: string;
  houses: readonly StewardHouseId[];
  counts: StewardCounts;
};

export type StewardFailure = {
  ok: false;
  reason: StewardRefusal;
};

export type StewardCounts = {
  total: number;
  open: number;
  resolved: number;
  byHouse: Partial<Record<StewardHouseId, number>>;
  byTrigger: Partial<Record<StewardTriggerId, number>>;
};

export type DraftRequest = {
  house: string;
  trigger: string;
  tier?: string;
  hideLindon?: boolean;
};

const STATUS_RANK: Record<StewardStatus, number> = { open: 0, resolved: 1 };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isStewardHouse(value: string): value is StewardHouseId {
  return (STEWARD_HOUSES as readonly string[]).includes(value);
}

export function isStewardTrigger(value: string): value is StewardTriggerId {
  return (STEWARD_TRIGGERS as readonly string[]).includes(value);
}

export function isStewardTier(value: string): value is StewardTierId {
  return (STEWARD_TIERS as readonly string[]).includes(value);
}

export function isStewardStatus(value: string): value is StewardStatus {
  return (STEWARD_STATUSES as readonly string[]).includes(value);
}

export function isStewardDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function visibleStewardHouses(hideLindon?: boolean): StewardHouseId[] {
  return hideLindon === true ? ['river', 'ranch'] : [...STEWARD_HOUSES];
}

export function triggersForHouse(house: StewardHouseId, opts?: StewardOptions): StewardTriggerId[] {
  if (!isStewardHouse(house)) return [];
  if (opts?.hideLindon === true && house === 'lindon') return [];
  if (house === 'lindon') return STEWARD_TRIGGERS.filter((trigger) => trigger !== 'spa_after_hours');
  return [...STEWARD_TRIGGERS];
}

export function houseHasSpa(house: StewardHouseId): boolean {
  return house === 'river' || house === 'ranch';
}

export function houseHasSauna(house: StewardHouseId): boolean {
  return house === 'river';
}

export function stewardDeskLead(hideLindon?: boolean): string {
  const names = visibleStewardHouses(hideLindon).map((house) => `the ${HOUSE_LABEL[house]}`);
  const list = names.length === 2 ? `${names[0]} and ${names[1]}` : `${names[0]}, ${names[1]}, and ${names[2]}`;
  return `Quiet hours, parking, and good-neighbor stewardship for ${list}. The log starts empty.`;
}

export function stewardRefusalMessage(reason: StewardRefusal): string {
  switch (reason) {
    case 'hidden':
      return 'That house is not on this desk.';
    case 'house':
      return 'Choose a house.';
    case 'trigger':
      return 'Choose a stewardship topic.';
    case 'tier':
      return 'Choose courtesy, reminder, or a formal notice.';
    case 'status':
      return 'Choose open or resolved.';
    case 'date':
      return 'Use a real calendar date.';
    case 'spa':
      return 'Spa after hours is not available at this house.';
    case 'missing':
      return 'That entry is not on this desk.';
    case 'rules':
      return 'The published quiet hours could not be read.';
    case 'note':
      return 'Write a note that still says something after private details are removed.';
    case 'full':
      return 'The log is full. Resolve or remove an entry first.';
    case 'id':
      return 'That entry id cannot be saved.';
    default:
      return 'Check that entry and try again.';
  }
}

export function emptyStewardLog(): StewardLog {
  return { version: STEWARD_VERSION, entries: [] };
}

function clockFromSentence(sentence: string): string {
  const match = sentence.match(/^Quiet hours (\d{1,2})(?::(\d{2}))?\s*(AM|PM) to (\d{1,2})(?::(\d{2}))?\s*(AM|PM)\.$/i);
  if (!match) return '';
  const part = (hour: string, minute: string | undefined, mer: string): string => {
    const h = Number(hour);
    const m = minute ?? '00';
    if (!Number.isInteger(h) || h < 1 || h > 12 || !/^\d{2}$/.test(m)) return '';
    const minutes = Number(m);
    if (minutes < 0 || minutes > 59) return '';
    return `${h}:${m} ${mer.toUpperCase()}`;
  };
  const start = part(match[1] ?? '', match[2], match[3] ?? '');
  const end = part(match[4] ?? '', match[5], match[6] ?? '');
  if (!start || !end) return '';
  return `${start} – ${end}`;
}

export function publishedQuietClock(house: StewardHouseId, opts?: StewardOptions): string {
  if (!isStewardHouse(house)) return '';
  if (opts?.hideLindon === true && house === 'lindon') return '';
  return clockFromSentence(quietHoursSentence(house));
}

export function overnightCap(house: StewardHouseId, opts?: StewardOptions): number | null {
  if (!isStewardHouse(house)) return null;
  if (opts?.hideLindon === true && house === 'lindon') return null;
  return SLEEPS[house];
}

export function houseStewardBoundary(house: StewardHouseId, opts?: StewardOptions): string {
  if (!isStewardHouse(house)) return '';
  if (opts?.hideLindon === true && house === 'lindon') return '';
  return BOUNDARY[house];
}

function publishedTubRule(): string {
  const text = houseRules('ranch').find((rule) => rule.id === 'tub')?.text.trim() ?? '';
  if (!text || text.includes('$') || /door\s*code|wi-?fi|password/i.test(text)) return '';
  return text;
}

function neighborExpectation(house: StewardHouseId): string {
  if (house === 'river') return 'the canyon good-neighbor expectations';
  if (house === 'ranch') return 'the foothill neighborhood good-neighbor expectations';
  return 'the residential neighborhood good-neighbor expectations';
}

function subjectFor(house: StewardHouseId, tier: StewardTierId): string {
  if (tier === 'tier_1_courtesy') return `A gentle evening note for the ${HOUSE_LABEL[house]}`;
  if (tier === 'tier_2_reminder') return `A house-rules reminder for the ${HOUSE_LABEL[house]}`;
  return `A final host notice for the ${HOUSE_LABEL[house]}`;
}

function tierFrame(house: StewardHouseId, tier: StewardTierId, sentence: string, clock: string): string {
  const clockLine = `On the clock, quiet hours are ${clock}.`;
  if (tier === 'tier_1_courtesy') {
    return `${sentence} ${clockLine} This is a warm, hospitable nudge to enjoy the house and let the evening stay easy.`;
  }
  const cap = `The published overnight cap is ${SLEEPS[house]} guests.`;
  if (tier === 'tier_2_reminder') {
    return `${sentence} ${clockLine} ${cap} This is a clear, calm reminder of the house rules.`;
  }
  return `${sentence} ${clockLine} ${cap} This is a formal final host notice.`;
}

function tierClose(house: StewardHouseId, tier: StewardTierId): string {
  if (tier === 'tier_1_courtesy') return 'Please enjoy the rest of the stay.';
  if (tier === 'tier_2_reminder') return `Please bring the night back inside ${neighborExpectation(house)}.`;
  return 'Please wrap up immediately. That protects the stay and the neighborhood standing of the house.';
}

function outdoorAsk(house: StewardHouseId, tier: StewardTierId): string {
  const where =
    house === 'river'
      ? 'If voices are still out on the riverbank, the outdoor hot tub, or the barrel sauna, they carry across the water and the canyon walls.'
      : house === 'ranch'
        ? 'If voices are still out by the pergola hot tub or on the fenced yard and lawn, they carry through the foothill neighborhood.'
        : 'If voices are still out on the fenced yard or the porch, they carry along this residential street.';
  const action =
    tier === 'tier_1_courtesy'
      ? 'Please step inside or soften the conversation.'
      : tier === 'tier_2_reminder'
        ? 'Please bring the outdoor conversation inside for the rest of quiet hours.'
        : 'Please end the outdoor gathering now and keep the rest of the night indoors.';
  return `${where} ${action}`;
}

function parkingAsk(house: StewardHouseId, tier: StewardTierId): string {
  const where =
    house === 'river'
      ? 'The property has parking for a crowd. The canyon road and the river trail are not extra stalls.'
      : house === 'ranch'
        ? 'Use the driveway. The lawn and the neighbors’ curb are not extra stalls.'
        : 'Use the driveway only, and leave the curb clear for the neighborhood.';
  const action =
    tier === 'tier_1_courtesy'
      ? 'Please tuck every car into that parking.'
      : tier === 'tier_2_reminder'
        ? 'Please move any car that does not fit there before the street settles for the night.'
        : 'Please move extra cars into the published parking now.';
  return `${where} ${action}`;
}

function dayGuestAsk(tier: StewardTierId): string {
  if (tier === 'tier_1_courtesy') {
    return 'If daytime company is still with you, please send them off before quiet hours and keep the night to the group you booked.';
  }
  if (tier === 'tier_2_reminder') {
    return 'Please keep the overnight group within that published cap, and send daytime company off before quiet hours.';
  }
  return 'Please bring the headcount back to that cap now, and end the extra daytime visit.';
}

function spaAsk(house: StewardHouseId, tier: StewardTierId): string {
  if (house === 'river') {
    const action =
      tier === 'tier_1_courtesy'
        ? 'Please close the outdoor hot tub and the barrel sauna at quiet hours.'
        : tier === 'tier_2_reminder'
          ? 'Please leave the outdoor hot tub and the barrel sauna closed through quiet hours.'
          : 'Please close the outdoor hot tub and the barrel sauna now and keep them closed until morning.';
    return `The outdoor hot tub and the barrel sauna are for earlier in the evening. ${action}`;
  }
  const action =
    tier === 'tier_1_courtesy'
      ? 'Please close the hot tub under the pergola at quiet hours and keep the cover on.'
      : tier === 'tier_2_reminder'
        ? 'Please leave the pergola hot tub closed through quiet hours, with the cover on.'
        : 'Please close the pergola hot tub now, keep the cover on, and leave it closed until morning.';
  const rule = publishedTubRule();
  return ['The hot tub under the pergola is for earlier in the evening.', action, rule].filter(Boolean).join(' ');
}

function neighborAsk(house: StewardHouseId, tier: StewardTierId): string {
  const where =
    house === 'river'
      ? 'The canyon and the riverbank stay part of the neighbors’ evening too.'
      : house === 'ranch'
        ? 'The foothill neighborhood stays part of the neighbors’ evening too.'
        : 'The residential street stays part of the neighbors’ evening too.';
  const action =
    tier === 'tier_3_formal'
      ? 'Please settle the house now so the check-in can close.'
      : 'Please settle the house so the street can rest.';
  return `A neighbor check-in is on the host log. This note does not describe a complaint and does not name a neighbor. ${where} ${action}`;
}

function triggerAsk(house: StewardHouseId, trigger: StewardTriggerId, tier: StewardTierId): string {
  if (trigger === 'outdoor_noise') return outdoorAsk(house, tier);
  if (trigger === 'parking_overflow') return parkingAsk(house, tier);
  if (trigger === 'extra_day_guests') return dayGuestAsk(tier);
  if (trigger === 'spa_after_hours') return spaAsk(house, tier);
  return neighborAsk(house, tier);
}

function messageText(house: StewardHouseId, trigger: StewardTriggerId, tier: StewardTierId, sentence: string, clock: string): string {
  const subject = subjectFor(house, tier);
  return [
    `Subject: ${subject}`,
    '',
    'Hello,',
    '',
    tierFrame(house, tier, sentence, clock),
    '',
    BOUNDARY[house],
    '',
    triggerAsk(house, trigger, tier),
    '',
    tierClose(house, tier),
    '',
    'With care,',
    'Utah Mountain Luxury',
  ].join('\n');
}

function seal(text: string): boolean {
  return text.length > 0 && !text.includes('$') && !text.includes('801-') && !containsStewardLeak(text);
}

function acceptHouse(
  house: string,
  hideLindon?: boolean,
): { ok: true; house: StewardHouseId } | { ok: false; reason: StewardRefusal } {
  if (!isStewardHouse(house)) return { ok: false, reason: 'house' };
  if (hideLindon === true && house === 'lindon') return { ok: false, reason: 'hidden' };
  return { ok: true, house };
}

function acceptTrigger(
  house: StewardHouseId,
  trigger: string,
): { ok: true; trigger: StewardTriggerId } | { ok: false; reason: StewardRefusal } {
  if (!isStewardTrigger(trigger)) return { ok: false, reason: 'trigger' };
  if (!triggersForHouse(house).includes(trigger)) {
    return { ok: false, reason: trigger === 'spa_after_hours' ? 'spa' : 'trigger' };
  }
  return { ok: true, trigger };
}

function renderDraft(house: StewardHouseId, trigger: StewardTriggerId, tier: StewardTierId): HostMessageDraft | null {
  const sentence = quietHoursSentence(house);
  const clock = publishedQuietClock(house);
  const cap = overnightCap(house);
  if (!sentence || !clock || cap == null) return null;
  const text = messageText(house, trigger, tier, sentence, clock);
  if (!seal(text)) return null;
  return { ok: true, house, trigger, tier, subject: subjectFor(house, tier), text };
}

export function composeEscalation(request: DraftRequest): EscalationPlaybook | StewardFailure {
  const acceptedHouse = acceptHouse(request.house, request.hideLindon);
  if (!acceptedHouse.ok) return acceptedHouse;
  const house = acceptedHouse.house;
  const acceptedTrigger = acceptTrigger(house, request.trigger);
  if (!acceptedTrigger.ok) return acceptedTrigger;
  const trigger = acceptedTrigger.trigger;
  const sentence = quietHoursSentence(house);
  const clock = publishedQuietClock(house);
  const cap = overnightCap(house);
  const boundary = houseStewardBoundary(house);
  if (!sentence || !clock || cap == null || !boundary) return { ok: false, reason: 'rules' };
  const built = STEWARD_TIERS.map((tier) => renderDraft(house, trigger, tier));
  const courtesy = built[0];
  const reminder = built[1];
  const formal = built[2];
  if (!courtesy || !reminder || !formal) return { ok: false, reason: 'rules' };
  return {
    ok: true,
    house,
    trigger,
    quietHours: sentence,
    quietClock: clock,
    overnightCap: cap,
    boundary,
    steps: [courtesy, reminder, formal],
  };
}

export function hostMessageDraft(request: DraftRequest & { tier: string }): HostMessageDraft | StewardFailure {
  const acceptedHouse = acceptHouse(request.house, request.hideLindon);
  if (!acceptedHouse.ok) return acceptedHouse;
  const house = acceptedHouse.house;
  const acceptedTrigger = acceptTrigger(house, request.trigger);
  if (!acceptedTrigger.ok) return acceptedTrigger;
  const trigger = acceptedTrigger.trigger;
  if (!isStewardTier(request.tier)) return { ok: false, reason: 'tier' };
  const draft = renderDraft(house, trigger, request.tier);
  if (!draft) return { ok: false, reason: 'rules' };
  return draft;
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

const LEAK_PATTERNS: readonly RegExp[] = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  /(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]\d{3}[-.\s]\d{4}/,
  /\b(?:801|435)\d{7}\b/,
  /\b\d{3}[.\s-]\d{2}[.\s-]\d{4}\b/,
  /\b(?:\d{4}[ -]){3}\d{3,4}\b/,
  /\b\d{13,19}\b/,
  /\$\s?\d/,
  /\b\d[\d,]*(?:\.\d{2})?\s*usd\b/i,
  /\b(?:door|gate|entry|lockbox|garage|keypad)\s*codes?\s*(?:is|was|:|=|#)?\s*#?\d{3,8}\b/i,
  /\b(?:wi-?fi|wifi|wireless)(?:\s+\S+){0,4}\s*(?:password|passcode|passphrase|pwd)\s*(?:is|was|:|=)?\s*\S+/i,
  /\b(?:password|passcode|passphrase|pwd)\s*(?:is|was|:|=)\s*\S+/i,
  /\bpins?\s*(?:#|is|was|:|=)?\s*\d{3,8}\b/i,
  /\b50\s*\/\s*50\b/,
  /\bmanagement\s+fees?\b/i,
  /\bpartner\s+splits?\b/i,
  /\bcontribution\s+splits?\b/i,
];

export function containsStewardLeak(text: string): boolean {
  return LEAK_PATTERNS.some((pattern) => pattern.test(text)) || text.includes('801-') || text.includes('$');
}

const SCRUB_PATTERNS: readonly RegExp[] = [
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
  /(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]\d{3}[-.\s]\d{4}/g,
  /\b(?:801|435)\d{7}\b/g,
  /\bssn\s*(?:is|:|#)?\s*\d{3}[.\s-]?\d{2}[.\s-]?\d{4}\b/gi,
  /\b\d{3}[.\s-]\d{2}[.\s-]\d{4}\b/g,
  /\b(?:\d{4}[ -]){3}\d{3,4}\b/g,
  /\b\d{13,19}\b/g,
  /\b(?:fine|fined|penalty)\b(?:\s+\w+){0,4}\s*\$\s?\d[\d,]*(?:\.\d{1,2})?/gi,
  /\$\s?\d[\d,]*(?:\.\d{1,2})?(?:\s*(?:fine|penalty))?/gi,
  /\b\d[\d,]*(?:\.\d{2})?\s*usd\b/gi,
  /\b(?:door|gate|entry|lockbox|garage|keypad)\s*codes?\s*(?:is|was|:|=|#)?\s*#?\d{3,8}\b/gi,
  /\b(?:wi-?fi|wifi|wireless)(?:\s+\S+){0,4}\s*(?:password|passcode|passphrase|pwd)\s*(?:is|was|:|=)?\s*\S+/gi,
  /\b(?:password|passcode|passphrase|pwd)\s*(?:is|was|:|=)\s*\S+/gi,
  /\bpins?\s*(?:#|is|was|:|=)?\s*\d{3,8}\b/gi,
  /\b50\s*\/\s*50\b/g,
  /\bmanagement\s+fees?\b/gi,
  /\bpartner\s+splits?\b/gi,
  /\bcontribution\s+splits?\b/gi,
  /\bpass(?:words?|codes?|phrases?)\b/gi,
  /\bfines?\b/gi,
];

export function scrubStewardText(text: string): string {
  if (typeof text !== 'string') return '';
  let current = text.replace(/[\u200B-\u200D\uFEFF]/g, '');
  for (let pass = 0; pass < 2; pass += 1) {
    for (const pattern of SCRUB_PATTERNS) {
      pattern.lastIndex = 0;
      current = current.replace(pattern, ' ');
    }
  }
  current = current.replace(/\$/g, ' ');
  current = current.replace(/\b801-/g, ' ');
  return tidy(current);
}

function publicNotes(notes: string): string {
  const clean = scrubStewardText(notes);
  return containsStewardLeak(clean) ? '' : clean;
}

function scopeHouses(query: StewardQuery): StewardHouseId[] {
  const visible = visibleStewardHouses(query.hideLindon);
  if (!query.house || query.house === 'all') return visible;
  if (!isStewardHouse(query.house) || !visible.includes(query.house)) return [];
  return [query.house];
}

function cloneEntry(entry: StewardEntry): StewardEntry {
  return { ...entry };
}

function clip(text: string, max: number): string {
  const clean = tidy(text);
  if (clean.length <= max) return clean;
  return clean.slice(0, max).trim();
}

function safeId(value: string): string {
  const id = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return id.length >= 3 ? id : '';
}

function sanitizeEntry(input: unknown): StewardEntry | null {
  if (!isRecord(input)) return null;
  if (typeof input.house !== 'string' || !isStewardHouse(input.house)) return null;
  if (typeof input.trigger !== 'string' || !isStewardTrigger(input.trigger)) return null;
  if (!triggersForHouse(input.house).includes(input.trigger)) return null;
  if (typeof input.tier !== 'string' || !isStewardTier(input.tier)) return null;
  if (typeof input.status !== 'string' || !isStewardStatus(input.status)) return null;
  if (typeof input.dateIso !== 'string' || !isStewardDate(input.dateIso)) return null;
  if (typeof input.id !== 'string') return null;
  const id = safeId(input.id);
  if (!id) return null;
  const notes = clip(publicNotes(typeof input.notes === 'string' ? input.notes : ''), MAX_NOTES);
  return {
    id,
    house: input.house,
    trigger: input.trigger,
    tier: input.tier,
    status: input.status,
    dateIso: input.dateIso,
    notes,
  };
}

export function sanitizeStewardLog(input: StewardLog | null | undefined): StewardLog {
  const entries: StewardEntry[] = [];
  const seen = new Set<string>();
  const raw = Array.isArray(input?.entries) ? input.entries : [];
  for (const item of raw) {
    const entry = sanitizeEntry(item);
    if (!entry || seen.has(entry.id)) continue;
    seen.add(entry.id);
    entries.push(cloneEntry(entry));
    if (entries.length >= MAX_ENTRIES) break;
  }
  return { version: STEWARD_VERSION, entries };
}

export function projectStewardLog(log: StewardLog, opts?: StewardOptions): StewardLog {
  const clean = sanitizeStewardLog(log);
  if (opts?.hideLindon !== true) return clean;
  return {
    version: STEWARD_VERSION,
    entries: clean.entries.filter((entry) => entry.house !== 'lindon').map(cloneEntry),
  };
}

function mergeLindon(previous: StewardLog, incoming: StewardLog): StewardLog {
  const prior = sanitizeStewardLog(previous);
  const next = sanitizeStewardLog(incoming);
  const lindon = prior.entries.filter((entry) => entry.house === 'lindon').map(cloneEntry);
  const lindonIds = new Set(lindon.map((entry) => entry.id));
  const shown = next.entries.filter((entry) => entry.house !== 'lindon' && !lindonIds.has(entry.id)).map(cloneEntry);
  return sanitizeStewardLog({ version: STEWARD_VERSION, entries: [...shown, ...lindon] });
}

function sortEntries(entries: readonly StewardEntry[]): StewardEntry[] {
  return [...entries].sort((a, b) => {
    const status = STATUS_RANK[a.status] - STATUS_RANK[b.status];
    if (status !== 0) return status;
    const date = b.dateIso.localeCompare(a.dateIso);
    if (date !== 0) return date;
    return a.id.localeCompare(b.id);
  });
}

export function filterStewardEntries(log: StewardLog, query: StewardQuery = {}): StewardEntry[] {
  const projected = projectStewardLog(log, query);
  const houses = new Set(scopeHouses(query));
  return sortEntries(
    projected.entries.filter((entry) => {
      if (!houses.has(entry.house)) return false;
      if (query.trigger && query.trigger !== 'all' && entry.trigger !== query.trigger) return false;
      if (query.tier && query.tier !== 'all' && entry.tier !== query.tier) return false;
      if (query.status && query.status !== 'all' && entry.status !== query.status) return false;
      return true;
    }),
  ).map(cloneEntry);
}

export function stewardCounts(log: StewardLog, query: StewardQuery = {}): StewardCounts {
  const entries = filterStewardEntries(log, query);
  const houses = scopeHouses(query);
  const triggers = houses.length === 0 ? [] : [...STEWARD_TRIGGERS];
  const byHouse: Partial<Record<StewardHouseId, number>> = {};
  const byTrigger: Partial<Record<StewardTriggerId, number>> = {};
  for (const house of houses) byHouse[house] = entries.filter((entry) => entry.house === house).length;
  for (const trigger of triggers) {
    if (query.trigger && query.trigger !== 'all' && query.trigger !== trigger) continue;
    byTrigger[trigger] = entries.filter((entry) => entry.trigger === trigger).length;
  }
  return {
    total: entries.length,
    open: entries.filter((entry) => entry.status === 'open').length,
    resolved: entries.filter((entry) => entry.status === 'resolved').length,
    byHouse,
    byTrigger,
  };
}

export function stewardshipBrief(log: StewardLog, query: StewardQuery = {}): StewardBrief | StewardFailure {
  if (query.house && query.house !== 'all') {
    const acceptedHouse = acceptHouse(query.house, query.hideLindon);
    if (!acceptedHouse.ok) return acceptedHouse;
  }
  if (query.trigger && query.trigger !== 'all' && !isStewardTrigger(query.trigger)) return { ok: false, reason: 'trigger' };
  if (query.tier && query.tier !== 'all' && !isStewardTier(query.tier)) return { ok: false, reason: 'tier' };
  if (query.status && query.status !== 'all' && !isStewardStatus(query.status)) return { ok: false, reason: 'status' };
  const houses = scopeHouses(query);
  if (query.house && query.house !== 'all' && houses.length === 0) return { ok: false, reason: 'hidden' };
  const entries = filterStewardEntries(log, query);
  const counts = stewardCounts(log, query);
  const lines: string[] = ['Stewardship summary'];
  if (query.todayIso && isStewardDate(query.todayIso)) lines.push(`Desk date: ${query.todayIso}`);
  lines.push('', 'Published house facts');
  for (const house of houses) {
    const sentence = quietHoursSentence(house);
    const clock = publishedQuietClock(house);
    const cap = overnightCap(house);
    const boundary = houseStewardBoundary(house);
    if (!sentence || !clock || cap == null || !boundary) return { ok: false, reason: 'rules' };
    lines.push(
      HOUSE_LABEL[house],
      sentence,
      `On the clock, quiet hours are ${clock}.`,
      `The published overnight cap is ${cap} guests.`,
      boundary,
      `${HOUSE_LABEL[house]} entries: ${counts.byHouse[house] ?? 0}`,
      '',
    );
  }
  lines.push(`Open entries: ${counts.open}`, `Resolved entries: ${counts.resolved}`, '');
  if (entries.length === 0) {
    lines.push('No stewardship entries are on this view. The log starts empty.');
  } else {
    lines.push('Log');
    for (const entry of entries) {
      const notes = publicNotes(entry.notes);
      lines.push(
        [entry.dateIso, HOUSE_LABEL[entry.house], TRIGGER_LABEL[entry.trigger], TIER_LABEL[entry.tier], STATUS_LABEL[entry.status], notes]
          .filter((part) => part.length > 0)
          .join(' · '),
      );
    }
  }
  lines.push('', 'This summary records the host log only. It does not invent a guest or a neighbor complaint.');
  const text = lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!seal(text)) return { ok: false, reason: 'rules' };
  return { ok: true, text, houses, counts };
}

function fail(log: StewardLog, reason: StewardRefusal, opts?: StewardOptions): StewardWriteResult {
  return { ok: false, reason, log: projectStewardLog(log, opts) };
}

function resolveDate(draft: StewardDraft, opts?: StewardOptions): string | null {
  if (draft.dateIso && isStewardDate(draft.dateIso)) return draft.dateIso;
  if ((!draft.dateIso || draft.dateIso.trim() === '') && opts?.todayIso && isStewardDate(opts.todayIso)) return opts.todayIso;
  return null;
}

function mintId(entries: readonly StewardEntry[], house: StewardHouseId, trigger: StewardTriggerId, dateIso: string): string {
  const root = safeId(`${house}-${trigger}-${dateIso}`) || `${house}-note`;
  if (!entries.some((entry) => entry.id === root)) return root;
  let n = 2;
  let next = `${root}-${n}`;
  while (entries.some((entry) => entry.id === next)) {
    n += 1;
    next = `${root}-${n}`;
  }
  return next;
}

export function addStewardEntry(log: StewardLog, draft: StewardDraft, opts?: StewardOptions): StewardWriteResult {
  const projected = projectStewardLog(log, opts);
  const acceptedHouse = acceptHouse(draft.house, opts?.hideLindon);
  if (!acceptedHouse.ok) return fail(log, acceptedHouse.reason, opts);
  const house = acceptedHouse.house;
  const acceptedTrigger = acceptTrigger(house, draft.trigger);
  if (!acceptedTrigger.ok) return fail(log, acceptedTrigger.reason, opts);
  const trigger = acceptedTrigger.trigger;
  if (!isStewardTier(draft.tier)) return fail(log, 'tier', opts);
  if (draft.status !== undefined && draft.status !== '' && !isStewardStatus(draft.status)) return fail(log, 'status', opts);
  const dateIso = resolveDate(draft, opts);
  if (!dateIso) return fail(log, 'date', opts);
  const notes = clip(publicNotes(typeof draft.notes === 'string' ? draft.notes : ''), MAX_NOTES);
  if (typeof draft.notes === 'string' && draft.notes.trim() && containsStewardLeak(notes)) return fail(log, 'note', opts);
  const status: StewardStatus = draft.status && isStewardStatus(draft.status) ? draft.status : 'open';
  const requested = draft.id ? safeId(draft.id) : '';
  if (draft.id && draft.id.trim() && !requested) return fail(log, 'id', opts);
  const existing = requested ? projected.entries.find((entry) => entry.id === requested) : undefined;
  if (!existing && projected.entries.length >= MAX_ENTRIES) return fail(log, 'full', opts);
  const id = existing?.id ?? (requested || mintId(projected.entries, house, trigger, dateIso));
  const entry: StewardEntry = { id, house, trigger, tier: draft.tier, status, dateIso, notes };
  const entries = existing
    ? projected.entries.map((item) => (item.id === id ? entry : item))
    : [...projected.entries, entry];
  const next = projectStewardLog({ version: STEWARD_VERSION, entries }, opts);
  const saved = next.entries.find((item) => item.id === id);
  if (!saved) return fail(log, 'hidden', opts);
  return { ok: true, entry: cloneEntry(saved), log: next };
}

export function setStewardStatus(log: StewardLog, id: string, status: string, opts?: StewardOptions): StewardWriteResult {
  const projected = projectStewardLog(log, opts);
  if (!isStewardStatus(status)) return fail(log, 'status', opts);
  const current = projected.entries.find((entry) => entry.id === id);
  if (!current) return fail(log, 'missing', opts);
  const entry: StewardEntry = { ...cloneEntry(current), status };
  const entries = projected.entries.map((item) => (item.id === id ? entry : item));
  return { ok: true, entry: cloneEntry(entry), log: projectStewardLog({ version: STEWARD_VERSION, entries }, opts) };
}

export function removeStewardEntry(log: StewardLog, id: string, opts?: StewardOptions): StewardWriteResult {
  const projected = projectStewardLog(log, opts);
  const current = projected.entries.find((entry) => entry.id === id);
  if (!current) return fail(log, 'missing', opts);
  const entries = projected.entries.filter((entry) => entry.id !== id);
  return {
    ok: true,
    entry: cloneEntry(current),
    log: projectStewardLog({ version: STEWARD_VERSION, entries }, opts),
  };
}

function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
  return safe;
}

export function exportStewardCsv(log: StewardLog, query: StewardQuery = {}): string {
  const header = ['id', 'house', 'houseLabel', 'trigger', 'triggerLabel', 'tier', 'tierLabel', 'status', 'dateIso', 'notes'];
  const rows = filterStewardEntries(log, query).map((entry) =>
    [
      entry.id,
      entry.house,
      HOUSE_LABEL[entry.house],
      entry.trigger,
      TRIGGER_LABEL[entry.trigger],
      entry.tier,
      TIER_LABEL[entry.tier],
      entry.status,
      entry.dateIso,
      publicNotes(entry.notes),
    ]
      .map(csvCell)
      .join(','),
  );
  return [header.join(','), ...rows].join('\n');
}

export function exportStewardJson(log: StewardLog, query: StewardQuery = {}): string {
  const entries = filterStewardEntries(log, query).map((entry) => ({
    id: entry.id,
    house: entry.house,
    houseLabel: HOUSE_LABEL[entry.house],
    trigger: entry.trigger,
    triggerLabel: TRIGGER_LABEL[entry.trigger],
    tier: entry.tier,
    tierLabel: TIER_LABEL[entry.tier],
    status: entry.status,
    dateIso: entry.dateIso,
    notes: publicNotes(entry.notes),
  }));
  return JSON.stringify(
    {
      version: STEWARD_VERSION,
      houses: scopeHouses(query),
      entries,
      counts: stewardCounts(log, query),
    },
    null,
    2,
  );
}

function parseLog(raw: string | null): StewardLog | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return sanitizeStewardLog({ version: STEWARD_VERSION, entries: parsed as StewardEntry[] });
    if (!isRecord(parsed) || parsed.version !== STEWARD_VERSION || !Array.isArray(parsed.entries)) return null;
    return sanitizeStewardLog({ version: STEWARD_VERSION, entries: parsed.entries as StewardEntry[] });
  } catch {
    return null;
  }
}

function readStored(store: Storage): StewardLog {
  try {
    return parseLog(store.getItem(QUIET_STEWARD_STORAGE_KEY)) ?? emptyStewardLog();
  } catch {
    return emptyStewardLog();
  }
}

export function loadStewardLog(store: Storage, opts?: StewardOptions): StewardLog {
  try {
    return projectStewardLog(parseLog(store.getItem(QUIET_STEWARD_STORAGE_KEY)) ?? emptyStewardLog(), opts);
  } catch {
    return projectStewardLog(emptyStewardLog(), opts);
  }
}

export function saveStewardLog(store: Storage, log: StewardLog, opts?: StewardOptions): void {
  const clean = sanitizeStewardLog(log);
  const next = opts?.hideLindon === true ? mergeLindon(readStored(store), projectStewardLog(clean, { hideLindon: true })) : clean;
  try {
    store.setItem(QUIET_STEWARD_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* The desk still works for this session when storage is blocked. */
  }
}
