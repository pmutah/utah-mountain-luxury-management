import { propertyBySlug, propertyPagePath } from '../content/properties';
import { BRAND_HOST, BRAND_ORIGIN, PAGES_HOST, PAGES_ORIGIN } from './domain-cutover';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import { isRealDay } from './market/dates';
import type { HouseId } from './market/types';
import { cutoverReady } from './platform/guest-ops';

/**
 * Returning-guest recognition and family referral copy.
 *
 * Privileges are hospitality, not a discount club. Direct-booking savings are the
 * Airbnb and VRBO guest service fee skipped on our house page. This module never
 * issues a coupon, a point balance, a percent off, a guest review, or a checkout.
 */

export type { HouseId };

export const VIP_HOUSES: readonly HouseId[] = ['river', 'ranch', 'lindon'];

export const ANNIVERSARY_YEARS = [1, 2, 3, 4, 5] as const;

export const HONESTY_LINE =
  'Direct-booking savings are the Airbnb and VRBO guest service fee skipped on our house page. The stay is quoted there from the live calendar.';

export const PASS_FOOTNOTE = 'The pass shows the tier and the direct stays entered here.';

export const ANNIVERSARY_HELP =
  'Same calendar dates, one or more years ahead. February 29 moves to February 28 when that later year has no leap day.';

export const ANNIVERSARY_LINK_NOTE =
  'This opens the house page with these dates in the address. A request is a separate step, and the form takes no card.';

const REAL_DATES = 'Enter a real check-in and check-out.';
const CHECKOUT_ORDER = 'Check-out is the morning after the last night.';
const YEAR_RANGE = 'Choose 1 to 5 years ahead.';
const OUTSIDE_CALENDAR = 'That anniversary falls outside the calendar.';
const NIGHT_CAP = 'A return window stays within 90 nights.';
const NO_NIGHT = 'That anniversary does not leave a night.';
const MAX_NIGHTS = 90;

export const CLUB_LABELS = {
  kicker: 'Returning guests',
  title: 'Come back to the canyon',
  openDates: 'Open these dates',
  openHouse: 'Open the house page',
  copyReferral: 'Copy referral message',
  copyGallery: 'Copy gallery link',
  copied: 'Copied',
  copyFailed: 'Could not copy',
  viewGallery: 'View gallery',
  noteOmitted: 'That note stays off the message.',
  lastStay: 'Last stay',
  returnStay: 'Anniversary dates',
  checkIn: 'Check-in',
  checkOut: 'Check-out',
  years: 'Years ahead',
  shareTitle: 'Share the houses',
  passKicker: 'Direct guest pass',
  brand: 'Utah Mountain Luxury',
  staysOnRecord: 'Direct stays entered',
  stayCountMissing: 'Stay count not entered',
  privilegesTitle: 'Privileges',
  resetDates: 'Use the anniversary dates',
  draft: 'Referral message',
  yourName: 'Your name',
  yourNote: 'A personal note',
  house: 'House',
  notePlaceholder: 'A line for your friends. Leave out numbers.',
  directGuest: 'Direct guest',
} as const;

export const REFERRAL_CHANNELS = [
  { id: 'imessage', label: 'iMessage', action: 'Open in Messages' },
  { id: 'email', label: 'Email', action: 'Open in Mail' },
  { id: 'whatsapp', label: 'WhatsApp', action: 'Open in WhatsApp' },
] as const;

export type ReferralChannel = (typeof REFERRAL_CHANNELS)[number]['id'];

export type AlumniTier = {
  id: 'first-direct' | 'canyon-regular' | 'founding-circle';
  name: string;
  minStays: number;
  nextAt: number | null;
  summary: string;
};

export const ALUMNI_TIERS: readonly AlumniTier[] = [
  {
    id: 'first-direct',
    name: 'First-Time Direct Guest',
    minStays: 0,
    nextAt: 2,
    summary:
      'A first direct stay, or the visit before one. Nora can note this stay. The seasonal look and a turnaround request begin with the second direct stay.',
  },
  {
    id: 'canyon-regular',
    name: 'Canyon Regular (2+ Stays)',
    minStays: 2,
    nextAt: 4,
    summary:
      'Two or more direct stays. Nora starts the next visit from the notes of the last stay. Seasonal weeks can be discussed first. Earlier arrival and a later departure are considered when the turnaround calendar has room.',
  },
  {
    id: 'founding-circle',
    name: 'Founding Estate Circle (4+ Stays)',
    minStays: 4,
    nextAt: null,
    summary:
      'Four or more direct stays. The privileges match Canyon Regular. Nora keeps the longer run of notes and starts every return from them. The rate stays the direct stay on the house page.',
  },
];

export const PRIVILEGE_IDS = [
  'direct-savings',
  'seasonal-lookahead',
  'nora-memory',
  'turnaround-flex',
  'family-share',
] as const;

export type PrivilegeId = (typeof PRIVILEGE_IDS)[number];
export type PrivilegeStatus = 'yours' | 'later' | 'published';

export type PrivilegeView = {
  id: PrivilegeId;
  title: string;
  detail: string;
  minStays: number;
  status: PrivilegeStatus;
  statusLabel: string;
};

export type AlumniRecognition = {
  known: boolean;
  stays: number | null;
  tier: AlumniTier | null;
  privileges: readonly PrivilegeView[];
  line: string;
};

export type AnniversaryWindow =
  | {
      ok: true;
      lastCheckIn: string;
      lastCheckOut: string;
      lastNights: number;
      checkIn: string;
      checkOut: string;
      nights: number;
      yearsAhead: number;
      leapDayAdjusted: boolean;
      note: string;
    }
  | { ok: false; reason: string };

export type ReferralMessage = {
  channel: ReferralChannel;
  subject: string | null;
  body: string;
  urls: readonly string[];
  houses: readonly HouseId[];
  href: string;
};

const PRIVILEGE_TITLES: Record<PrivilegeId, { title: string; minStays: number }> = {
  'direct-savings': { title: 'Direct-booking savings', minStays: 0 },
  'seasonal-lookahead': { title: 'Seasonal calendar look-ahead', minStays: 2 },
  'nora-memory': { title: 'Preferences with Nora', minStays: 0 },
  'turnaround-flex': { title: 'Early check-in and late checkout', minStays: 2 },
  'family-share': { title: 'Share the houses', minStays: 0 },
};

const DIRECT_DETAIL =
  'Booking direct skips the Airbnb and VRBO guest service fee. The house page quotes the stay from the live calendar. A request holds dates for 30 minutes, and no card is taken on the form. Our local Utah team confirms the stay.';

const SEASONAL_DETAIL =
  'A first look at Sundance ski weeks, BYU football weekends, and summer reunion windows. The look is a conversation about dates. The nights stay on the live calendar until a request is sent.';

const NORA_RETURN =
  'Nora keeps room setups, grocery favorites, and celebration notes from direct stays and starts the next visit from them.';

const NORA_FIRST =
  'Nora can write down room setups, grocery favorites, and celebration notes for this stay. The notes start the next visit once a second direct stay is on record.';

const NORA_FOUNDING =
  'Nora keeps room setups, grocery favorites, and celebration notes from the longer run of direct stays and starts every return from them.';

const FEE_LINE =
  'Booking direct skips the Airbnb and VRBO guest service fee. The house page quotes the stay from the live calendar.';

function word(...parts: string[]): string {
  return parts.join('');
}

function blockedFragments(): readonly string[] {
  return [
    word('door', 'code'),
    word('pass', 'word'),
    word('wi', 'fi'),
    word('book', 'now'),
    word('instantly', 'book'),
    word('confirm', 'booking'),
    word('pay', 'now'),
    word('we', 'will', 'charge'),
    word('coup', 'on'),
    word('promo', 'code'),
    word('point', 'balance'),
  ];
}

/** True when guest-typed text would put an offer, a secret, a phone, or a code into a share. */
export function unsafeShareText(value: string): boolean {
  if (value.includes('%') || /\$\s?\d/.test(value)) return true;
  if (/\b[A-Z]{3,}\d{2,}\b/i.test(value)) return true;
  if (/\d+\s+points\b/i.test(value)) return true;
  if (/\d+\s*-?\s*stars?\b/i.test(value)) return true;
  if (/\d{3}[-.\s]\d{3}[-.\s]\d{4}/.test(value)) return true;
  if (/\d{4,}/.test(value)) return true;
  const compact = value.toLowerCase().replace(/[^a-z0-9]+/g, '');
  return blockedFragments().some((fragment) => compact.includes(fragment));
}

function unsafeGuestNote(value: string): boolean {
  if (/https?:|www\./i.test(value)) return true;
  return unsafeShareText(value);
}

export function isVipHouse(value: string | undefined): value is HouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

export function isReferralChannel(value: string): value is ReferralChannel {
  return REFERRAL_CHANNELS.some((channel) => channel.id === value);
}

export function houseDisplayName(house: HouseId): string | null {
  if (!isVipHouse(house)) return null;
  const page = propertyBySlug(house);
  if (!page || page.slug !== house) return null;
  const name = page.name.trim();
  if (!name || unsafeShareText(name)) return null;
  return name;
}

export function sleepsLine(house: HouseId): string | null {
  if (!isVipHouse(house)) return null;
  return `Sleeps ${SLEEPS[house]}`;
}

export function shareHouseLead(house: HouseId): string | null {
  const name = houseDisplayName(house);
  if (!name) return null;
  return `${name} sleeps ${SLEEPS[house]}.`;
}

export function togetherLine(): string | null {
  const ranch = houseDisplayName('ranch');
  const river = houseDisplayName('river');
  if (!ranch || !river) return null;
  return `${ranch} and ${river} together sleep ${SLEEPS_TOGETHER}.`;
}

export function referralLeadLabel(house: HouseId): string {
  const name = houseDisplayName(house);
  if (!name) return 'The message includes every gallery.';
  return `The message leads with ${name} and includes every gallery.`;
}

function namedHouse(house: HouseId): string | null {
  return houseDisplayName(house);
}

export function turnaroundLine(): string {
  const first = houseStay('river');
  const aligned = VIP_HOUSES.every((house) => {
    const stay = houseStay(house);
    return stay.checkIn === first.checkIn && stay.checkOut === first.checkOut;
  });
  const when = aligned
    ? `Published check-in is ${first.checkIn} and check-out is ${first.checkOut}.`
    : VIP_HOUSES.map((house) => {
        const stay = houseStay(house);
        const name = namedHouse(house) ?? house;
        return `${name} check-in ${stay.checkIn}, check-out ${stay.checkOut}.`;
      }).join(' ');
  return `${when} Earlier check-in and later checkout are considered when the turnaround calendar has room. Each one is a request.`;
}

function familyDetail(): string {
  const names = VIP_HOUSES.map((house) => houseDisplayName(house)).filter((name): name is string => Boolean(name));
  const list = names.length === 3 ? `${names[0]}, ${names[1]}, and ${names[2]}` : names.join(', ');
  if (!list) return 'Gallery links for friends and family, copied in one click.';
  return `Gallery links for ${list}, copied in one click for friends and family.`;
}

function privilegeDetail(id: PrivilegeId, tierId: AlumniTier['id'] | null): string {
  if (id === 'direct-savings') return DIRECT_DETAIL;
  if (id === 'seasonal-lookahead') return SEASONAL_DETAIL;
  if (id === 'turnaround-flex') return turnaroundLine();
  if (id === 'family-share') return familyDetail();
  if (tierId === 'founding-circle') return NORA_FOUNDING;
  if (tierId === 'first-direct') return NORA_FIRST;
  return NORA_RETURN;
}

function privilegeViews(tier: AlumniTier | null, stays: number | null): PrivilegeView[] {
  return PRIVILEGE_IDS.map((id) => {
    const meta = PRIVILEGE_TITLES[id];
    const detail = privilegeDetail(id, tier?.id ?? null);
    if (!tier || stays === null) {
      return { id, title: meta.title, detail, minStays: meta.minStays, status: 'published', statusLabel: 'Published' };
    }
    const yours = stays >= meta.minStays;
    return {
      id,
      title: meta.title,
      detail,
      minStays: meta.minStays,
      status: yours ? 'yours' : 'later',
      statusLabel: yours ? 'On this pass' : `From ${meta.minStays} direct stays`,
    };
  });
}

function tierForStays(stays: number): AlumniTier {
  let selected = ALUMNI_TIERS[0]!;
  for (const tier of ALUMNI_TIERS) {
    if (stays >= tier.minStays && tier.minStays >= selected.minStays) selected = tier;
  }
  return selected;
}

function recognitionLine(tier: AlumniTier, stays: number): string {
  const head = `${tier.name}. Direct stays entered: ${stays}.`;
  if (tier.nextAt === null) return `${head} The rate stays the direct stay on the house page.`;
  const remaining = tier.nextAt - stays;
  const next = ALUMNI_TIERS.find((item) => item.minStays === tier.nextAt);
  if (!next || remaining <= 0) return `${head} The rate stays the direct stay on the house page.`;
  const step = remaining === 1 ? '1 more direct stay reaches' : `${remaining} more direct stays reach`;
  return `${head} ${step} ${next.name}.`;
}

/** Place a pass from whole direct stays. An unknown count does not become zero. */
export function recognizeAlumni(completedDirectStays?: number): AlumniRecognition {
  const known =
    typeof completedDirectStays === 'number' && Number.isInteger(completedDirectStays) && completedDirectStays >= 0;
  if (!known) {
    return {
      known: false,
      stays: null,
      tier: null,
      privileges: privilegeViews(null, null),
      line: 'Enter direct stays to place the pass.',
    };
  }
  const tier = tierForStays(completedDirectStays);
  return {
    known: true,
    stays: completedDirectStays,
    tier,
    privileges: privilegeViews(tier, completedDirectStays),
    line: recognitionLine(tier, completedDirectStays),
  };
}

export function tierRangeLabel(tier: AlumniTier): string {
  if (tier.id === 'first-direct') return 'Before a second direct stay';
  if (tier.id === 'canyon-regular') return '2 or 3 direct stays';
  return 'From 4 direct stays';
}

export function seasonalWindows(): ReadonlyArray<{ id: string; title: string; detail: string }> {
  const river = houseDisplayName('river');
  const ranch = houseDisplayName('ranch');
  const lindon = houseDisplayName('lindon');
  const together = togetherLine();
  return [
    {
      id: 'sundance-ski',
      title: 'Sundance ski weeks',
      detail: river
        ? `Winter weeks in the canyon. ${river} is the short drive up to Sundance.`
        : 'Winter weeks in the canyon, a short drive up to Sundance.',
    },
    {
      id: 'byu-football',
      title: 'BYU football weekends',
      detail:
        ranch && lindon
          ? `Fall weekends. ${ranch} and ${lindon} are the short drive to BYU.`
          : 'Fall weekends a short drive from BYU.',
    },
    {
      id: 'summer-reunion',
      title: 'Summer reunion windows',
      detail: together
        ? `${together} A reunion is still a request on the live calendar.`
        : 'A summer reunion is still a request on the live calendar.',
    },
  ];
}

export function seasonalCaption(recognition: AlumniRecognition): string {
  const look = recognition.privileges.find((item) => item.id === 'seasonal-lookahead');
  if (!recognition.known || !look || look.status === 'published') {
    return 'Sundance ski weeks, BYU football weekends, and summer reunion windows. The look-ahead is a Canyon Regular privilege.';
  }
  if (look.status === 'yours') {
    return 'This pass includes a first look at these windows. The nights stay on the live calendar until a request is sent.';
  }
  return 'These windows are the seasonal look-ahead. It joins the pass with Canyon Regular.';
}

export function cleanGuestName(value: string | undefined): string {
  const line = (value ?? '').replace(/\s+/g, ' ').trim();
  if (!line || line.length > 40) return '';
  if (!/^[\p{L}][\p{L}.'’ -]{0,39}$/u.test(line)) return '';
  if (unsafeShareText(line)) return '';
  return line;
}

export function displayGuestName(value: string | undefined): string {
  return cleanGuestName(value) || CLUB_LABELS.directGuest;
}

export function cleanShareNote(value: string | undefined): string {
  const line = (value ?? '').replace(/\s+/g, ' ').trim();
  if (!line || line.length > 180) return '';
  if (unsafeGuestNote(line)) return '';
  return line;
}

export function shareNoteState(value: string | undefined): 'empty' | 'kept' | 'omitted' {
  const trimmed = (value ?? '').replace(/\s+/g, ' ').trim();
  if (!trimmed) return 'empty';
  return cleanShareNote(trimmed) ? 'kept' : 'omitted';
}

export function dateFieldValue(value: string | undefined): string {
  const date = value?.trim() ?? '';
  return isRealDay(date) ? date : '';
}

/** Nights between two real dates. UTC, so a daylight-saving boundary cannot change the count. */
function nightsBetween(checkIn: string, checkOut: string): number {
  const [startYear, startMonth, startDay] = checkIn.split('-').map(Number);
  const [endYear, endMonth, endDay] = checkOut.split('-').map(Number);
  const start = Date.UTC(startYear!, startMonth! - 1, startDay!);
  const end = Date.UTC(endYear!, endMonth! - 1, endDay!);
  return Math.round((end - start) / 86_400_000);
}

export function stayNights(checkIn: string, checkOut: string): number | null {
  if (!isRealDay(checkIn) || !isRealDay(checkOut) || checkOut <= checkIn) return null;
  const nights = nightsBetween(checkIn, checkOut);
  if (nights < 1 || nights > MAX_NIGHTS) return null;
  return nights;
}

export function nightsLabel(checkIn: string, checkOut: string): string {
  const nights = stayNights(checkIn, checkOut);
  if (nights === null) return '';
  return nights === 1 ? '1 night' : `${nights} nights`;
}

export function chosenDateNote(checkIn: string, checkOut: string): string {
  const nights = nightsLabel(checkIn, checkOut);
  if (nights) return `These dates are ${nights}. The house page keeps them in the address only.`;
  if (isRealDay(checkIn) && isRealDay(checkOut) && checkOut > checkIn) return NIGHT_CAP;
  if (isRealDay(checkIn) && isRealDay(checkOut)) return CHECKOUT_ORDER;
  return 'Choose the check-in and the check-out morning.';
}

function isoDate(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function shiftCalendarDate(iso: string, yearsAhead: number): { iso: string; clamped: boolean } | null {
  if (!isRealDay(iso)) return null;
  const year = Number(iso.slice(0, 4)) + yearsAhead;
  if (year < 1000 || year > 9999) return null;
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  const next = isoDate(year, month, day);
  if (isRealDay(next)) return { iso: next, clamped: false };
  if (month === 2 && day === 29) {
    const fallback = isoDate(year, 2, 28);
    if (isRealDay(fallback)) return { iso: fallback, clamped: true };
  }
  return null;
}

function includesLeapDay(checkIn: string, checkOut: string): boolean {
  const startYear = Number(checkIn.slice(0, 4));
  const endYear = Number(checkOut.slice(0, 4));
  for (let year = startYear; year <= endYear; year += 1) {
    const leap = isoDate(year, 2, 29);
    if (isRealDay(leap) && leap >= checkIn && leap < checkOut) return true;
  }
  return false;
}

function anniversaryNote(input: {
  yearsAhead: number;
  nights: number;
  lastNights: number;
  leapDayAdjusted: boolean;
  clamped: boolean;
}): string {
  const span = input.nights === 1 ? '1 night' : `${input.nights} nights`;
  const ahead = input.yearsAhead === 1 ? 'Next year' : `${input.yearsAhead} years ahead`;
  const tail = 'The house page keeps these dates in the address only.';
  if (input.clamped) {
    return `${ahead} has no February 29, so that date moves to February 28. The return is ${span}. ${tail}`;
  }
  if (input.leapDayAdjusted) {
    const last = input.lastNights === 1 ? '1 night' : `${input.lastNights} nights`;
    return `${ahead} changes the night count because of February 29. The last stay was ${last}. These dates are ${span}. ${tail}`;
  }
  return `${ahead} keeps the same dates, ${span}. ${tail}`;
}

function failed(reason: string): AnniversaryWindow {
  return { ok: false, reason };
}

/** Same calendar dates, shifted by `yearsAhead`. February 29 clamps to February 28. */
export function anniversaryWindow(lastCheckIn: string, lastCheckOut: string, yearsAhead: number): AnniversaryWindow {
  if (!Number.isInteger(yearsAhead) || !ANNIVERSARY_YEARS.includes(yearsAhead as (typeof ANNIVERSARY_YEARS)[number])) {
    return failed(YEAR_RANGE);
  }
  const checkIn = lastCheckIn.trim();
  const checkOut = lastCheckOut.trim();
  if (!isRealDay(checkIn) || !isRealDay(checkOut)) return failed(REAL_DATES);
  if (checkOut <= checkIn) return failed(CHECKOUT_ORDER);
  const lastNights = stayNights(checkIn, checkOut);
  if (lastNights === null) return failed(NIGHT_CAP);
  const arrival = shiftCalendarDate(checkIn, yearsAhead);
  const departure = shiftCalendarDate(checkOut, yearsAhead);
  if (!arrival || !departure) return failed(OUTSIDE_CALENDAR);
  if (departure.iso <= arrival.iso) return failed(NO_NIGHT);
  const nights = stayNights(arrival.iso, departure.iso);
  if (nights === null) return failed(NIGHT_CAP);
  const clamped = arrival.clamped || departure.clamped;
  const leapDayAdjusted = clamped || includesLeapDay(checkIn, checkOut) !== includesLeapDay(arrival.iso, departure.iso);
  return {
    ok: true,
    lastCheckIn: checkIn,
    lastCheckOut: checkOut,
    lastNights,
    checkIn: arrival.iso,
    checkOut: departure.iso,
    nights,
    yearsAhead,
    leapDayAdjusted,
    note: anniversaryNote({ yearsAhead, nights, lastNights, leapDayAdjusted, clamped }),
  };
}

/** The next anniversary of a stay: the same calendar dates, one year ahead. */
export function suggestNextAnniversaryWindow(lastCheckIn: string, lastCheckOut: string): AnniversaryWindow {
  return anniversaryWindow(lastCheckIn, lastCheckOut, 1);
}

/** House page with dates in the query. The page reads `in` and `out`. Nothing is held. */
export function directBookingHref(house: HouseId, checkIn: string, checkOut: string): string | null {
  if (!isVipHouse(house) || stayNights(checkIn, checkOut) === null) return null;
  return `/houses/${house}/?in=${checkIn}&out=${checkOut}`;
}

export function galleryOrigin(cutoverIsReady: boolean): string {
  return cutoverIsReady ? BRAND_ORIGIN : PAGES_ORIGIN;
}

/** Live gallery URL. Pages host until cutover, then the canonical brand host. */
export function galleryShareUrl(house: HouseId, cutoverIsReady = cutoverReady()): string | null {
  if (!isVipHouse(house)) return null;
  const page = propertyBySlug(house);
  if (!page || page.slug !== house) return null;
  return `${galleryOrigin(cutoverIsReady)}${propertyPagePath(page.slug)}`;
}

/** Canonical gallery on the brand host. Send it only after cutover. */
export function canonicalGalleryUrl(house: HouseId): string | null {
  if (!isVipHouse(house)) return null;
  const page = propertyBySlug(house);
  if (!page || page.slug !== house) return null;
  return `${BRAND_ORIGIN}${propertyPagePath(page.slug)}`;
}

export function galleryHostNote(cutoverIsReady = cutoverReady()): string {
  if (cutoverIsReady) return `These gallery links are on ${BRAND_HOST}.`;
  return `These gallery links are on ${PAGES_HOST}. They move to ${BRAND_HOST} when that host serves the galleries.`;
}

function publishedLeadSentence(house: HouseId): string {
  const description = propertyBySlug(house)?.description ?? '';
  const sentence = description.split(/(?<=[.!?])\s/)[0]?.trim() ?? '';
  if (!sentence || unsafeShareText(sentence) || /\bsleeps?\s+\d+/i.test(sentence)) return '';
  return sentence;
}

function emailSubject(focus: HouseId | null): string {
  if (focus) {
    const name = houseDisplayName(focus);
    if (name) return `${name} and the other Utah houses`;
  }
  const names = VIP_HOUSES.map((house) => houseDisplayName(house)).filter((name): name is string => Boolean(name));
  return names.length > 0 ? names.join(', ') : 'Utah houses';
}

function referralHref(channel: ReferralChannel, subject: string | null, body: string): string {
  if (channel === 'whatsapp') return `https://wa.me/?text=${encodeURIComponent(body)}`;
  if (channel === 'email') {
    const params = new URLSearchParams();
    params.set('subject', subject ?? '');
    params.set('body', body);
    return `mailto:?${params.toString()}`;
  }
  return `sms:?body=${encodeURIComponent(body)}`;
}

/** A message the guest can edit and send. Galleries are the live property URLs. */
export function composeReferralMessage(input: {
  channel: string;
  guestName?: string;
  house?: string;
  note?: string;
  cutoverIsReady?: boolean;
}): ReferralMessage {
  const channel = isReferralChannel(input.channel) ? input.channel : 'imessage';
  const name = cleanGuestName(input.guestName);
  const focus = isVipHouse(input.house) ? input.house : null;
  const note = cleanShareNote(input.note);
  const ready = input.cutoverIsReady ?? cutoverReady();
  const houses = focus ? [focus, ...VIP_HOUSES.filter((house) => house !== focus)] : [...VIP_HOUSES];
  const included: HouseId[] = [];
  const urls: string[] = [];
  const blocks: string[] = [];
  for (const house of houses) {
    const lead = shareHouseLead(house);
    const url = galleryShareUrl(house, ready);
    if (!lead || !url) continue;
    included.push(house);
    urls.push(url);
    const sentence = publishedLeadSentence(house);
    blocks.push([lead, sentence, url].filter((line) => line.length > 0).join('\n'));
  }
  const opening = name ? `${name} here.` : 'A note for friends and family.';
  const focusName = focus ? houseDisplayName(focus) : null;
  const lead = focusName
    ? `I wanted to pass along ${focusName}, and the other houses with it.`
    : 'I wanted to pass along the houses we use in Utah.';
  const parts = [opening, '', lead, '', blocks.join('\n\n')];
  const together = included.includes('river') && included.includes('ranch') ? togetherLine() : null;
  if (together) parts.push('', together);
  parts.push('', FEE_LINE);
  if (note) parts.push('', note);
  const body = parts.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  const subject = channel === 'email' ? emailSubject(focus) : null;
  return { channel, subject, body, urls, houses: included, href: referralHref(channel, subject, body) };
}
