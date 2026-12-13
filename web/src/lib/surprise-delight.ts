import { DEFAULT_ORDER_CAP_CENTS, type ConciergeMerchant, type OrderLineItem } from './concierge-budget-types';
import { houseStay } from './house-stay';
import { isRealDay } from './market/dates';
import type { HouseId } from './market/types';
import { HOUSE_LABEL } from './property-moods';

/**
 * Pre-arrival welcomes stay inside the owner's cap and match the shape
 * `proposeConciergeOrder` already accepts. Nothing here purchases or charges.
 * The scrapbook export leaves the stay token out, because that token opens the guest guide.
 */

export const DELIGHT_BAND_MIN_CENTS = 4_000;
export const DELIGHT_BAND_MAX_CENTS = DEFAULT_ORDER_CAP_CENTS;
export const NORA_DELIGHT_EVENT = 'uml-nora-delight';

export const GUEST_CUES = ['anniversary', 'celebration', 'family-kids', 'ski', 'fly-fishing', 'executive', 'dogs'] as const;
export type GuestCue = (typeof GUEST_CUES)[number];

export type GuestDelightProfile = {
  notes?: string;
  tags?: string[];
  occasion?: string;
  purpose?: string;
  interests?: string[];
  children?: number;
};

export type DelightProposal = {
  id: string;
  cue: GuestCue;
  title: string;
  detail: string;
  localTouch: string;
  amountCents: number;
  merchant: ConciergeMerchant;
  status: 'proposed';
  phase: 'pre_arrival';
  executionMode: 'queued_for_card_rail';
  charged: false;
  rail: 'nora-purchasing';
  hostApproval: 'pending';
  propertyId: HouseId;
  stayKey: string;
  guestName: string;
  items: OrderLineItem[];
  guestNote: string;
  priceNote: string;
};

export type NoraProposePayload = {
  stayKey: string;
  propertyId: HouseId;
  guestName: string;
  merchant: ConciergeMerchant;
  items: OrderLineItem[];
  deliveryEstimateCents: 0;
  tipCents: 0;
  deliveryWindow: 'Before arrival';
  guestNote: string;
};

export type DelightPlan = {
  capCents: number;
  capNote: string;
  cues: GuestCue[];
  proposals: DelightProposal[];
  spentCents: number;
  remainingCents: number;
  skipped: Array<{ cue: GuestCue; title: string; amountCents: number; reason: string }>;
};

export type MomentKind = 'moment' | 'quote' | 'trail' | 'alpenglow';

export type ScrapbookMoment = {
  id: string;
  kind: MomentKind;
  title: string;
  body: string;
  on: string;
  weatherStamp: string | null;
};

export type StayScrapbook = {
  version: 1;
  token: string;
  house: HouseId;
  guestName: string;
  checkIn: string;
  checkOut: string;
  moments: ScrapbookMoment[];
};

export type SharedScrapbook = Omit<StayScrapbook, 'token'> & { shared: true };

export type KeyValueStore = {
  get(key: string): string | null;
  set(key: string, value: string): void;
};

const PRIVATE = /door\s*code|password|passcode|\bwi-?fi\b|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/i;

type AmenitySpec = {
  cue: GuestCue;
  title: string;
  detail: string;
  localTouch: string;
  merchant: ConciergeMerchant;
  unitPriceCents: number;
};

export function delightStayKey(value: string): string | null {
  const key = value.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{2,120}$/.test(key)) return null;
  if (/^\d{13,19}$/.test(key)) return null;
  if (/\b(?:password|passcode|wifi)\b/i.test(key) || /door.?code/i.test(key)) return null;
  return key;
}

export function resolveDelightCap(ownerCapCents?: number): { capCents: number; note: string } {
  if (ownerCapCents === undefined || !Number.isFinite(ownerCapCents)) {
    return { capCents: DELIGHT_BAND_MAX_CENTS, note: 'Using the top of the surprise band, which matches the single-order cap.' };
  }
  const rounded = Math.round(ownerCapCents);
  if (rounded > DELIGHT_BAND_MAX_CENTS) {
    return { capCents: DELIGHT_BAND_MAX_CENTS, note: 'The surprise band never exceeds the single-order cap.' };
  }
  if (rounded < 0) return { capCents: 0, note: 'The cap is empty, so nothing is proposed.' };
  return { capCents: rounded, note: 'Every proposal stays inside the cap you set.' };
}

function profileText(profile: GuestDelightProfile): string {
  return [profile.occasion, profile.purpose, profile.notes, ...(profile.tags ?? []), ...(profile.interests ?? [])]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(' ')
    .toLowerCase();
}

export function detectGuestCues(profile: GuestDelightProfile): GuestCue[] {
  const text = profileText(profile);
  const children = profile.children ?? 0;
  const cues: GuestCue[] = [];
  if (/\banniversar(?:y|ies)\b|\bhoneymoon\b/.test(text)) cues.push('anniversary');
  if (/\b(birthday|celebration|celebrate|reunion|wedding)\b/.test(text)) cues.push('celebration');
  if ((Number.isInteger(children) && children > 0) || /\b(kid|kids|child|children|family)\b/.test(text)) cues.push('family-kids');
  if (/\bski(?:ing|s)?\b|\bsnowboard(?:ing)?\b/.test(text)) cues.push('ski');
  if (/\bfly[\s-]?fish(?:ing)?\b|\btrout\b|\bangling\b/.test(text)) cues.push('fly-fishing');
  if (/\bexecutive\b|\boff-?site\b|\bleadership retreat\b|\bboard meeting\b/.test(text)) cues.push('executive');
  if (/\b(dog|dogs|puppy|puppies|pet|pets)\b/.test(text)) cues.push('dogs');
  return cues;
}

function amenityFor(cue: GuestCue, house: HouseId): AmenitySpec {
  if (cue === 'anniversary') {
    return {
      cue,
      title: 'Anniversary tarts for two',
      detail:
        house === 'river'
          ? 'Two fruit tarts and a note. Tree Room at Sundance is the dinner, and they reserve ahead. This tray does not hold a table.'
          : 'Two fruit tarts from Eliane French Bakery in Lindon and a note. Communal in Provo is the dinner, and they reserve ahead. This tray does not hold a table.',
      localTouch: house === 'river' ? 'Tree Room at Sundance' : 'Eliane French Bakery, Lindon',
      merchant: 'grocery_delivery',
      unitPriceCents: 2800,
    };
  }
  if (cue === 'celebration') {
    return {
      cue,
      title: 'Celebration sweets',
      detail: 'A small tart from Eliane French Bakery or Rockwell Ice Cream in Provo. The shop confirms the day. This proposal does not place the order.',
      localTouch: 'Eliane French Bakery and Rockwell Ice Cream',
      merchant: 'grocery_delivery',
      unitPriceCents: 3200,
    };
  }
  if (cue === 'family-kids') {
    return {
      cue,
      title: 'Bakery morning for the children',
      detail: 'Croissants from Eliane French Bakery in Lindon. Many valley kitchens close on Sunday, so the morning is planned ahead.',
      localTouch: 'Eliane French Bakery, Lindon',
      merchant: 'grocery_delivery',
      unitPriceCents: 2600,
    };
  }
  if (cue === 'ski') {
    return {
      cue,
      title: 'First-chair pocket kit',
      detail: 'Hand warmers and a note to leave early for Sundance. Lessons and rentals stay at the resort. This kit does not buy a lift product.',
      localTouch: 'Sundance Mountain Resort',
      merchant: 'local_outfitter',
      unitPriceCents: 1800,
    };
  }
  if (cue === 'fly-fishing') {
    return {
      cue,
      title: 'Tippet and a license reminder',
      detail: 'A tippet spool from a local fly shop, plus a note that a Utah fishing license is required and is not included.',
      localTouch: 'Provo River at Vivian Park',
      merchant: 'local_outfitter',
      unitPriceCents: 2400,
    };
  }
  if (cue === 'executive') {
    return {
      cue,
      title: 'Offsite morning reset',
      detail: 'Notepads and a local coffee drop. A private chef is a separate Nora wish. This reset does not reserve a room.',
      localTouch: 'Eliane French Bakery, Lindon',
      merchant: 'grocery_delivery',
      unitPriceCents: 2200,
    };
  }
  const yard = house === 'ranch' ? ' The Ranch House yard is fenced.' : house === 'river' ? ' At the River House, dogs stay back from the cold bank.' : '';
  return {
    cue: 'dogs',
    title: 'Dog welcome',
    detail: `A water bowl, a spare towel, and waste bags.${yard}`,
    localTouch: 'In-house welcome',
    merchant: 'amazon',
    unitPriceCents: 1600,
  };
}

function cleanName(value: string): string {
  const name = value.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!name || PRIVATE.test(name)) return 'Guest';
  return name;
}

export function proposeDelights(input: {
  propertyId: HouseId;
  guestName: string;
  profile: GuestDelightProfile;
  capCents?: number;
  stayKey?: string;
}): DelightPlan {
  const cap = resolveDelightCap(input.capCents);
  const cues = detectGuestCues(input.profile);
  const guestName = cleanName(input.guestName);
  const stayKey = input.stayKey ? delightStayKey(input.stayKey) ?? '' : '';
  const proposals: DelightProposal[] = [];
  const skipped: DelightPlan['skipped'] = [];
  let spent = 0;
  for (const cue of cues) {
    const spec = amenityFor(cue, input.propertyId);
    if (spec.unitPriceCents > cap.capCents - spent) {
      skipped.push({ cue, title: spec.title, amountCents: spec.unitPriceCents, reason: 'Over the remaining delight cap.' });
      continue;
    }
    const guestNote = `${spec.detail} Host approval is still open. The guest has not confirmed.`.slice(0, 280);
    const item: OrderLineItem = { name: spec.title, quantity: 1, unitPriceCents: spec.unitPriceCents };
    proposals.push({
      id: `delight-${input.propertyId}-${cue}`,
      cue,
      title: spec.title,
      detail: spec.detail,
      localTouch: spec.localTouch,
      amountCents: spec.unitPriceCents,
      merchant: spec.merchant,
      status: 'proposed',
      phase: 'pre_arrival',
      executionMode: 'queued_for_card_rail',
      charged: false,
      rail: 'nora-purchasing',
      hostApproval: 'pending',
      propertyId: input.propertyId,
      stayKey,
      guestName,
      items: [item],
      guestNote,
      priceNote: 'Host-approval estimate. Nothing is purchased from this page.',
    });
    spent += spec.unitPriceCents;
  }
  return {
    capCents: cap.capCents,
    capNote: cap.note,
    cues,
    proposals,
    spentCents: spent,
    remainingCents: cap.capCents - spent,
    skipped,
  };
}

export function noraProposePayload(proposal: DelightProposal): NoraProposePayload | null {
  const stayKey = delightStayKey(proposal.stayKey);
  if (!stayKey) return null;
  return {
    stayKey,
    propertyId: proposal.propertyId,
    guestName: proposal.guestName,
    merchant: proposal.merchant,
    items: proposal.items.map((item) => ({ ...item })),
    deliveryEstimateCents: 0,
    tipCents: 0,
    deliveryWindow: 'Before arrival',
    guestNote: proposal.guestNote.slice(0, 280),
  };
}

export function memoryStore(): KeyValueStore & { snapshot(): Record<string, string> } {
  const data = new Map<string, string>();
  return {
    get: (key) => data.get(key) ?? null,
    set: (key, value) => {
      data.set(key, value);
    },
    snapshot: () => Object.fromEntries(data),
  };
}

export function scrapbookStorageKey(token: string): string | null {
  const key = delightStayKey(token);
  return key ? `uml-stay-scrapbook:${key}` : null;
}

function isHouse(value: unknown): value is HouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function cleanLine(value: string, max: number): string {
  let text = '';
  for (const char of value) text += char.charCodeAt(0) < 32 ? ' ' : char;
  return text.replace(/\s+/g, ' ').trim().slice(0, max);
}

function withinStay(book: Pick<StayScrapbook, 'checkIn' | 'checkOut'>, day: string): boolean {
  return isRealDay(day) && day >= book.checkIn && day <= book.checkOut;
}

export function createScrapbook(input: {
  token?: string;
  house: HouseId;
  guestName: string;
  checkIn: string;
  checkOut: string;
}): StayScrapbook | null {
  if (!isHouse(input.house) || !isRealDay(input.checkIn) || !isRealDay(input.checkOut) || input.checkOut < input.checkIn) return null;
  const token = input.token?.trim() ?? '';
  if (token && !delightStayKey(token)) return null;
  const guestName = cleanName(input.guestName);
  if (PRIVATE.test(`${input.checkIn} ${input.checkOut}`)) return null;
  return { version: 1, token, house: input.house, guestName, checkIn: input.checkIn, checkOut: input.checkOut, moments: [] };
}

export function addScrapbookMoment(
  book: StayScrapbook,
  input: { kind: 'moment' | 'quote' | 'trail'; title: string; body: string; on?: string },
): { book: StayScrapbook; accepted: boolean; reason: string } {
  const title = cleanLine(input.title, 80);
  const body = cleanLine(input.body, 500);
  if (!title || !body) return { book, accepted: false, reason: 'Add a title and a line.' };
  if (PRIVATE.test(`${title} ${body}`)) return { book, accepted: false, reason: 'That line is not saved.' };
  const on = input.on?.trim() || book.checkIn;
  if (!withinStay(book, on)) return { book, accepted: false, reason: 'That date is outside this stay.' };
  const moment: ScrapbookMoment = {
    id: `${input.kind}-${book.moments.length + 1}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'note'}`,
    kind: input.kind,
    title,
    body,
    on,
    weatherStamp: null,
  };
  return { book: { ...book, moments: [...book.moments, moment] }, accepted: true, reason: 'Saved in this magazine.' };
}

export function stampStayFacts(
  book: StayScrapbook,
  reading: { observedOn: string; lines: readonly string[] } | null,
): { book: StayScrapbook; stamped: boolean; reason: string } {
  if (!reading) {
    return { book, stamped: false, reason: 'No weather was stamped. This page will not invent a forecast.' };
  }
  const lines = reading.lines.map((line) => cleanLine(line, 180)).filter(Boolean);
  if (!isRealDay(reading.observedOn) || lines.length === 0) {
    return { book, stamped: false, reason: 'No weather was stamped. This page will not invent a forecast.' };
  }
  if (lines.some((line) => PRIVATE.test(line))) {
    return { book, stamped: false, reason: 'That reading is not saved.' };
  }
  if (!withinStay(book, reading.observedOn)) {
    return {
      book,
      stamped: false,
      reason: 'That reading falls outside the stay dates. Live conditions are not a reconstruction of another day.',
    };
  }
  const moment: ScrapbookMoment = {
    id: `conditions-${reading.observedOn}`,
    kind: 'alpenglow',
    title: `Canyon reading for ${reading.observedOn}`,
    body: `${lines.join(' ')} No color was added. Clear ridges can take alpenglow before dusk; this stamp does not claim that they did.`,
    on: reading.observedOn,
    weatherStamp: lines.join(' · '),
  };
  const moments = book.moments.filter((item) => item.id !== moment.id);
  return {
    book: { ...book, moments: [...moments, moment] },
    stamped: true,
    reason: `Stamped for ${reading.observedOn} from the reading you supplied.`,
  };
}

export function exportScrapbook(book: StayScrapbook): string {
  const payload: SharedScrapbook = {
    shared: true,
    version: 1,
    house: book.house,
    guestName: book.guestName,
    checkIn: book.checkIn,
    checkOut: book.checkOut,
    moments: book.moments,
  };
  return JSON.stringify(payload, null, 2);
}

export function importScrapbook(raw: string): SharedScrapbook | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;
  const record = parsed as Partial<SharedScrapbook>;
  if (record.version !== 1 || !isHouse(record.house) || !isRealDay(record.checkIn ?? '') || !isRealDay(record.checkOut ?? '')) return null;
  if ((record.checkOut ?? '') < (record.checkIn ?? '')) return null;
  const guestName = cleanName(typeof record.guestName === 'string' ? record.guestName : '');
  const moments: ScrapbookMoment[] = [];
  for (const item of Array.isArray(record.moments) ? record.moments : []) {
    if (!item || typeof item !== 'object') continue;
    const moment = item as Partial<ScrapbookMoment>;
    const title = cleanLine(typeof moment.title === 'string' ? moment.title : '', 80);
    const body = cleanLine(typeof moment.body === 'string' ? moment.body : '', 500);
    const on = typeof moment.on === 'string' ? moment.on : record.checkIn!;
    const kind = moment.kind;
    if (!title || !body || PRIVATE.test(`${title} ${body}`)) continue;
    if (kind !== 'moment' && kind !== 'quote' && kind !== 'trail' && kind !== 'alpenglow') continue;
    if (!withinStay({ checkIn: record.checkIn!, checkOut: record.checkOut! }, on)) continue;
    moments.push({
      id: cleanLine(typeof moment.id === 'string' ? moment.id : `${kind}-${moments.length + 1}`, 80),
      kind,
      title,
      body,
      on,
      weatherStamp: typeof moment.weatherStamp === 'string' && !PRIVATE.test(moment.weatherStamp) ? moment.weatherStamp : null,
    });
  }
  return { shared: true, version: 1, house: record.house, guestName, checkIn: record.checkIn!, checkOut: record.checkOut!, moments };
}

export function saveScrapbook(store: KeyValueStore, book: StayScrapbook): boolean {
  const key = scrapbookStorageKey(book.token);
  if (!key) return false;
  store.set(key, exportScrapbook(book));
  return true;
}

export function loadScrapbook(store: KeyValueStore, token: string): StayScrapbook | null {
  const key = scrapbookStorageKey(token);
  if (!key) return null;
  const raw = store.get(key);
  if (!raw) return null;
  const shared = importScrapbook(raw);
  if (!shared) return null;
  return { ...shared, token: delightStayKey(token) ?? '' };
}

export function scrapbookMagazine(book: StayScrapbook): { title: string; dek: string; pages: Array<{ heading: string; lines: string[] }> } {
  const stay = houseStay(book.house);
  return {
    title: `${book.guestName} at ${HOUSE_LABEL[book.house]}`,
    dek: `${book.checkIn} to ${book.checkOut}. ${HOUSE_LABEL[book.house]} sleeps ${stay.sleeps}.`,
    pages: [
      {
        heading: 'The stay',
        lines: [stay.arrival, `Check-in ${stay.checkIn}. Check-out ${stay.checkOut}.`],
      },
      ...book.moments.map((moment) => ({
        heading: moment.title,
        lines: [moment.on, moment.body, moment.weatherStamp ?? ''].filter(Boolean),
      })),
    ],
  };
}
