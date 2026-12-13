import { cameraGroupsFor, camFrameUrl, type CameraGroupId } from './canyon-cams';
import { houseStay, stayAreaPlaces, type AreaPlace } from './house-stay';
import { quietHoursSentence } from './house-rules';
import type { HouseId } from './market/types';
import { VIVIAN_PARK_SITE } from './platform/river-flow';
import { isRiverUnitId, RIVER_UNIT_DETAIL, RIVER_UNITS, type RiverUnit, type RiverUnitId } from './river-units';
import { codesReady } from './stay-rules';

/**
 * Mobile stay companion for one booked house.
 *
 * Dates are Mountain calendar days (`YYYY-MM-DD`), the same shape the rest of the guest phone uses.
 * Door codes, Wi-Fi passwords, and phone numbers are never invented here. A code leaves this module
 * only when the server `unlocked` flag and the acknowledgement gates in `codesReady` both say so,
 * and never after the stay is over.
 *
 * House facts come from `houseStay`. River wing names and capacities come from `RIVER_UNIT_DETAIL`.
 */

export const PROVO_RIVER_GAUGE = VIVIAN_PARK_SITE;

export type StayPhase = 'pre_arrival' | 'arrival_day' | 'in_stay' | 'checkout_day' | 'post_stay';

export type GuestPwaTab = 'arrival' | 'house' | 'nora' | 'explore' | 'departure';

export const GUEST_PWA_TABS: readonly { id: GuestPwaTab; label: string }[] = [
  { id: 'arrival', label: 'Home' },
  { id: 'house', label: 'House' },
  { id: 'nora', label: 'Nora' },
  { id: 'explore', label: 'Canyon' },
  { id: 'departure', label: 'Depart' },
];

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Journal points for where the stay sits. Checklists add the rest, up to 100. */
const PHASE_POINTS: Record<StayPhase, number> = {
  pre_arrival: 0,
  arrival_day: 5,
  in_stay: 10,
  checkout_day: 15,
  post_stay: 20,
};

const LEAK =
  /(\b801[-.\s]?\d{3}[-.\s]?\d{4}\b)|(\b801\d{7}\b)|(\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b)|(\$\s?\d)|(\b(?:door\s*code|wi-?fi|password)\b[^.\n]{0,40}\d)|(\b(?:password|wi-?fi)\b\s*[:=]\s*\S+)/i;

const GUIDE_SECRET = /door\s*code|wi-?fi|password/i;

export function guestSafeText(value: string | null | undefined, max = 600): string {
  const text = (value ?? '').replace(/\s+/g, ' ').trim();
  if (!text || text.includes('$') || LEAK.test(text)) return '';
  return text.slice(0, max);
}

function validDay(value: string): boolean {
  return ISO_DAY.test(value);
}

function validSpan(checkIn: string, checkOut: string): boolean {
  return validDay(checkIn) && validDay(checkOut) && checkOut > checkIn;
}

function nightsBetween(from: string, to: string): number | null {
  if (!validDay(from) || !validDay(to)) return null;
  const [ay, am, ad] = from.split('-').map(Number);
  const [by, bm, bd] = to.split('-').map(Number);
  return Math.round((Date.UTC(by!, bm! - 1, bd!) - Date.UTC(ay!, am! - 1, ad!)) / 86_400_000);
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function addYears(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  const nextYear = year! + 1;
  const last = new Date(Date.UTC(nextYear, month!, 0)).getUTCDate();
  return `${nextYear}-${pad(month!)}-${pad(Math.min(day!, last))}`;
}

export function formatStayDate(iso: string): string {
  if (!validDay(iso)) return '';
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year!, month! - 1, day)).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Booked River wings in canonical order. An empty list means the whole house, matching every older stay. */
export function bookedRiverUnits(units?: readonly string[] | null): RiverUnitId[] {
  const picked = new Set((units ?? []).filter(isRiverUnitId));
  return RIVER_UNITS.filter((id) => picked.has(id));
}

export function isWholeRiverStay(units?: readonly string[] | null): boolean {
  const booked = bookedRiverUnits(units);
  return booked.length === 0 || booked.length >= RIVER_UNIT_DETAIL.length;
}

function scopedUnits(units?: readonly string[] | null): readonly RiverUnit[] {
  if (isWholeRiverStay(units)) return RIVER_UNIT_DETAIL;
  const booked = new Set(bookedRiverUnits(units));
  return RIVER_UNIT_DETAIL.filter((unit) => booked.has(unit.id));
}

function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

/** What this guest actually booked. Ranch and Lindon ignore wing ids. A full River set stays "The River House". */
export function guestUnitScopeLabel(house: HouseId, units?: readonly string[] | null): string {
  if (house !== 'river' || isWholeRiverStay(units)) return HOUSE_NAME[house];
  return joinNames(scopedUnits(units).map((unit) => unit.name));
}

/** Sleeps for the booked scope. Whole-house figures come from `houseStay`, wings from `RIVER_UNIT_DETAIL`. */
export function guestSleeps(house: HouseId, units?: readonly string[] | null): number {
  if (house !== 'river' || isWholeRiverStay(units)) return houseStay(house).sleeps;
  return scopedUnits(units).reduce((sum, unit) => sum + unit.sleeps, 0);
}

export function stayPhaseEyebrow(phase: StayPhase): string {
  switch (phase) {
    case 'pre_arrival':
      return 'Before arrival';
    case 'arrival_day':
      return 'Arrival day';
    case 'in_stay':
      return 'In the house';
    case 'checkout_day':
      return 'Checkout day';
    case 'post_stay':
      return 'After the stay';
  }
}

/**
 * Where the stay sits on the calendar.
 *
 * The checkout date is departure morning, not another night in the house.
 * A one-night stay moves from arrival day to checkout day with no in-stay day between them.
 * Unreadable dates stay on `pre_arrival` so a broken link does not look like move-out day.
 */
export function resolveStayPhase(input: { asOf: string; checkIn: string; checkOut: string }): StayPhase {
  if (!validDay(input.asOf) || !validSpan(input.checkIn, input.checkOut)) return 'pre_arrival';
  if (input.asOf < input.checkIn) return 'pre_arrival';
  if (input.asOf === input.checkIn) return 'arrival_day';
  if (input.asOf < input.checkOut) return 'in_stay';
  if (input.asOf === input.checkOut) return 'checkout_day';
  return 'post_stay';
}

export function stayPhaseCountdown(input: { asOf: string; checkIn: string; checkOut: string; house: HouseId }): string {
  if (!validDay(input.asOf) || !validSpan(input.checkIn, input.checkOut)) return '';
  const phase = resolveStayPhase(input);
  const stay = houseStay(input.house);
  if (phase === 'pre_arrival') {
    const nights = nightsBetween(input.asOf, input.checkIn);
    if (nights === null || nights < 1) return '';
    if (nights === 1) return `Check-in is tomorrow at ${stay.checkIn}.`;
    return `Check-in is in ${nights} nights, at ${stay.checkIn}.`;
  }
  if (phase === 'arrival_day') return `Check-in is today at ${stay.checkIn}.`;
  if (phase === 'checkout_day') return `Checkout is today at ${stay.checkOut}.`;
  if (phase === 'post_stay') return 'This stay has ended. The door code stays off this phone.';
  const left = nightsBetween(input.asOf, input.checkOut);
  if (left === null || left < 1) return '';
  if (left === 1) return `Checkout is tomorrow at ${stay.checkOut}.`;
  return `Checkout is in ${left} nights, at ${stay.checkOut}.`;
}

export type GatedAccess = {
  revealed: boolean;
  doorCode: string | null;
  wifiName: string | null;
  wifiPassword: string | null;
  doorNotes: string | null;
  lockedLine: string;
};

function cleanSecret(value: string | null | undefined): string | null {
  const text = (value ?? '').trim();
  if (!text || LEAK.test(text) || text.includes('$')) return null;
  return text;
}

/**
 * The only path that may return a door code or Wi-Fi secret.
 *
 * `unlocked` is the server flag. Acknowledgements use the same rule as the rest of the guest phone
 * (`codesReady`). After checkout the secrets stay off even if a stale payload still carries them.
 */
export function gatedAccessCopy(input: {
  phase: StayPhase;
  unlocked: boolean;
  acknowledged: boolean;
  agreementRead?: boolean;
  doorCode?: string | null;
  wifiName?: string | null;
  wifiPassword?: string | null;
  doorNotes?: string | null;
}): GatedAccess {
  const ready = codesReady({
    unlocked: input.unlocked,
    acknowledged: input.acknowledged,
    agreementRead: input.agreementRead,
  });
  const revealed = ready && input.phase !== 'post_stay';
  if (!revealed) {
    const lockedLine =
      input.phase === 'post_stay'
        ? 'This stay has ended. The door code and Wi-Fi stay off this phone.'
        : input.unlocked
          ? 'Read the house rules and quiet hours first. The door code and Wi-Fi stay off this phone until then.'
          : 'The door code and Wi-Fi stay off this phone until the house opens them.';
    return { revealed: false, doorCode: null, wifiName: null, wifiPassword: null, doorNotes: null, lockedLine };
  }
  return {
    revealed: true,
    doorCode: cleanSecret(input.doorCode),
    wifiName: cleanSecret(input.wifiName),
    wifiPassword: cleanSecret(input.wifiPassword),
    doorNotes: cleanSecret(input.doorNotes),
    lockedLine: '',
  };
}

export type CheckInStepId = 'eta' | 'rules' | 'quiet_hours' | 'access' | 'parking' | 'directions';

export type CheckInStep = {
  id: CheckInStepId;
  title: string;
  detail: string;
  state: 'done' | 'now' | 'later' | 'locked';
};

function countNoun(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

export function arrivalEtaChoices(house: HouseId): string[] {
  const published = houseStay(house).checkIn;
  const later = ['4:30 PM', '5:00 PM', '5:30 PM', '6:00 PM', '6:30 PM', '7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM', '9:00 PM', 'After 9:00 PM'];
  return [published, ...later.filter((item) => item !== published)];
}

export function normalizeEta(house: HouseId, value: string | null | undefined): string {
  const text = (value ?? '').trim();
  return arrivalEtaChoices(house).includes(text) ? text : '';
}

export function buildCheckInSteps(input: {
  house: HouseId;
  phase: StayPhase;
  etaChosen: boolean;
  rulesAcknowledged: boolean;
  quietAcknowledged: boolean;
  unlocked: boolean;
  agreementRead?: boolean;
}): CheckInStep[] {
  const stay = houseStay(input.house);
  const quiet = quietHoursSentence(input.house);
  const pastArrival = input.phase === 'in_stay' || input.phase === 'checkout_day' || input.phase === 'post_stay';
  const accessReady = codesReady({
    unlocked: input.unlocked,
    acknowledged: input.rulesAcknowledged && input.quietAcknowledged,
    agreementRead: input.agreementRead,
  });
  const noteTitles = stay.notes.map((note) => note.title).filter(Boolean);
  const rulesDetail = noteTitles.length
    ? `House notes on this screen: ${noteTitles.join(', ')}.`
    : 'The arrival notes and quiet hours are the house rules on this screen.';
  const accessDetail = accessReady
    ? 'They are open on the access card. This list does not repeat them.'
    : input.unlocked
      ? 'Read the house rules and quiet hours first. They stay off this phone until then.'
      : 'They stay off this phone until the house opens them.';
  const accessState: CheckInStep['state'] = !accessReady
    ? 'locked'
    : input.phase === 'pre_arrival' || input.phase === 'arrival_day'
      ? 'now'
      : 'done';
  return [
    {
      id: 'eta',
      title: 'Arrival time',
      detail: `Published check-in is ${stay.checkIn}. An earlier time is a request, not a change to the door.`,
      state: input.etaChosen || pastArrival ? 'done' : 'now',
    },
    {
      id: 'rules',
      title: 'House rules',
      detail: rulesDetail,
      state: input.rulesAcknowledged ? 'done' : input.phase === 'post_stay' ? 'later' : 'now',
    },
    {
      id: 'quiet_hours',
      title: 'Quiet hours',
      detail: quiet || 'Quiet hours are part of the house rules.',
      state: input.quietAcknowledged ? 'done' : input.phase === 'post_stay' ? 'later' : 'now',
    },
    {
      id: 'access',
      title: 'Door code and Wi-Fi',
      detail: accessDetail,
      state: accessState,
    },
    {
      id: 'parking',
      title: 'Parking',
      detail: stay.parking,
      state: pastArrival ? 'done' : 'now',
    },
    {
      id: 'directions',
      title: 'Directions',
      detail: stay.arrival,
      state: pastArrival ? 'done' : 'now',
    },
  ];
}

export type DepartureStep = { id: string; label: string };

export function buildDepartureSteps(house: HouseId): DepartureStep[] {
  return houseStay(house).checkout.map((label, index) => ({ id: `checkout-${index + 1}`, label }));
}

export function checkInDoneCount(steps: readonly CheckInStep[]): number {
  return steps.filter((step) => step.state === 'done').length;
}

/**
 * 0–100.
 * Check-in steps that are done contribute 40. Departure checks contribute 40.
 * The phase contributes the remaining 20: 0, 5, 10, 15, 20 across the five phases.
 */
export function computeJourneyCompletionPct(input: {
  phase: StayPhase;
  checkInDone: number;
  checkInTotal: number;
  departureDone: number;
  departureTotal: number;
}): number {
  const checkIn = ratio(input.checkInDone, input.checkInTotal) * 40;
  const departure = ratio(input.departureDone, input.departureTotal) * 40;
  const raw = checkIn + departure + PHASE_POINTS[input.phase];
  return Math.max(0, Math.min(100, Math.round(raw)));
}

function ratio(done: number, total: number): number {
  if (!Number.isFinite(done) || !Number.isFinite(total) || total <= 0) return 0;
  return Math.min(1, Math.max(0, done / total));
}

export type PwaManifestMeta = {
  name: string;
  short_name: string;
  description: string;
  start_url: string;
  scope: string;
  display: 'standalone';
  orientation: 'portrait-primary';
  background_color: '#07110f';
  theme_color: '#07110f';
  icons: Array<{ src: string; sizes: string; type: string; purpose: string }>;
};

function manifestShortName(house: HouseId, units?: readonly string[] | null): string {
  if (house === 'ranch') return 'Ranch';
  if (house === 'lindon') return 'Lindon';
  if (isWholeRiverStay(units)) return 'River';
  const scoped = scopedUnits(units);
  if (scoped.length !== 1) return 'River';
  if (scoped[0]!.id === 'garage-suite') return 'Garage';
  if (scoped[0]!.id === 'recreation-wing') return 'Rec Wing';
  return 'Main Lodge';
}

/** Install metadata for this stay. Secrets stay out of the name, the description, and the start URL. */
export function buildPwaManifestMeta(input: { token: string; house: HouseId; units?: readonly string[] | null }): PwaManifestMeta {
  const label = guestUnitScopeLabel(input.house, input.units);
  const safeToken = encodeURIComponent(input.token.trim());
  const start = `/stay/${safeToken}`;
  return {
    name: `${label} · Utah Mountain Luxury`,
    short_name: manifestShortName(input.house, input.units),
    description: `Stay companion for ${label}. Arrival, the house, Nora, the canyon, and departure.`,
    start_url: start,
    scope: start,
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#07110f',
    theme_color: '#07110f',
    icons: [
      { src: '/favicon.svg?v=2', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png', purpose: 'any' },
    ],
  };
}

export function formatInstallPromptHint(input: { standalone: boolean; canPrompt: boolean; ios: boolean }): string {
  if (input.standalone) return 'This stay is already on your home screen.';
  if (input.ios) return 'In Safari, tap Share, then Add to Home Screen. The stay opens from that icon.';
  if (input.canPrompt) return 'Add this stay to your home screen. It opens from the icon, full screen.';
  return 'Open this stay in the phone browser, then add it to the home screen from the browser menu.';
}

export type PwaQuickAction = {
  id: string;
  label: string;
  tab: GuestPwaTab;
  prompt: string;
  available: boolean;
  unavailableReason: string | null;
};

function dinnerPrompt(house: HouseId): { label: string; prompt: string } {
  if (house === 'river') {
    return {
      label: 'Best dinner near Provo Canyon tonight',
      prompt: 'Best dinner near Provo Canyon tonight',
    };
  }
  const names = houseStay(house)
    .nearby.filter((place) => place.kind === 'food')
    .slice(0, 3)
    .map((place) => place.name);
  const prompt = names.length
    ? `Best dinner near the house tonight. The house list includes ${names.join(', ')}.`
    : 'Best dinner near the house tonight';
  return { label: 'Best dinner near the house tonight', prompt };
}

export function buildPwaQuickActions(input: {
  house: HouseId;
  phase: StayPhase;
  units?: readonly string[] | null;
  unlocked: boolean;
}): PwaQuickAction[] {
  const ended = input.phase === 'post_stay';
  const inHouse = input.phase === 'arrival_day' || input.phase === 'in_stay' || input.phase === 'checkout_day';
  const warmOn = input.unlocked && inHouse;
  const dinner = dinnerPrompt(input.house);
  const endedReason = ended ? 'This stay has ended.' : null;
  return [
    {
      id: 'warm-living-room',
      label: 'Warm the living room to 70°',
      tab: 'nora',
      prompt: 'Warm the living room to 70°',
      available: warmOn,
      unavailableReason: warmOn ? null : ended ? endedReason : 'House controls stay locked until check-in opens them.',
    },
    {
      id: 'order-groceries',
      label: 'Order groceries from Walmart',
      tab: 'nora',
      prompt: 'Order groceries from Walmart',
      available: !ended,
      unavailableReason: endedReason,
    },
    {
      id: 'dinner-nearby',
      label: dinner.label,
      tab: 'nora',
      prompt: dinner.prompt,
      available: !ended,
      unavailableReason: endedReason,
    },
    {
      id: 'sundance-snow',
      label: 'Check Sundance snow conditions',
      tab: 'nora',
      prompt: 'Check Sundance snow conditions',
      available: true,
      unavailableReason: null,
    },
    {
      id: 'needs-attention',
      label: 'Something needs attention',
      tab: 'nora',
      prompt: 'Something needs attention',
      available: true,
      unavailableReason: null,
    },
  ];
}

export function noraGuideReply(input: {
  prompt: string;
  house: HouseId;
  phase: StayPhase;
  units?: readonly string[] | null;
  unlocked: boolean;
  snowLine?: string | null;
}): string {
  const prompt = guestSafeText(input.prompt);
  const label = guestUnitScopeLabel(input.house, input.units);
  if (!prompt) return 'I will not keep a code, a password, or a phone number in this chat.';
  if (/warm the living room/i.test(prompt)) {
    if (!input.unlocked || input.phase === 'pre_arrival' || input.phase === 'post_stay') {
      return 'The living room controls stay locked until you are in the house. I will not change a thermostat before then.';
    }
    return `I can pass a request to warm the living room at ${label}. Nothing changes until the house controls accept it.`;
  }
  if (/grocer|walmart/i.test(prompt)) {
    return 'A Walmart grocery proposal can sit on this screen. Nothing is purchased until you tap Confirm and the desk accepts it.';
  }
  if (/\bdinner\b|\beat\b/i.test(prompt)) {
    const foods = houseStay(input.house)
      .nearby.filter((place) => place.kind === 'food')
      .slice(0, 3)
      .map((place) => (place.area ? `${place.name} (${place.area})` : place.name));
    return foods.length
      ? `From the house list: ${foods.join('; ')}. Reserve ahead where the note says to.`
      : 'The house list has no dinner names in it.';
  }
  if (/sundance|snow/i.test(prompt)) {
    const snow = guestSafeText(input.snowLine);
    return snow
      ? `The canyon tab is carrying this read: ${snow}`
      : 'The canyon tab is where the Sundance read shows. I do not fill in a number when the read is missing.';
  }
  if (/\battention\b|\bbroken\b/i.test(prompt)) {
    return `I have that with ${label}. Leave the detail in the note and the desk can read it from this stay.`;
  }
  if (/next year|pass along/i.test(prompt)) {
    return 'I can pass those dates to the desk. This does not hold the house.';
  }
  if (/door\s*code|wi-?fi|password/i.test(prompt)) {
    return 'The door code and Wi-Fi stay on the access card. They show only after the house opens them and the rules are acknowledged. I do not repeat them here.';
  }
  return `I can help with ${label}: the house, the canyon, a grocery proposal, or something that needs a person.`;
}

export type AmenityRequestId =
  | 'early_arrival'
  | 'late_checkout'
  | 'hot_tub_preheat'
  | 'crib_highchair'
  | 'firewood'
  | 'extra_towels';

export type AmenityRequest = {
  id: AmenityRequestId;
  label: string;
  detail: string;
  available: boolean;
};

function houseEvidence(house: HouseId): string {
  const stay = houseStay(house);
  return [stay.bedrooms ?? '', stay.arrival, stay.parking, ...stay.notes.map((note) => `${note.title}. ${note.body}`), ...stay.checkout].join(
    '\n',
  );
}

export function buildAmenityRequests(input: { house: HouseId; phase: StayPhase }): AmenityRequest[] {
  const ended = input.phase === 'post_stay';
  const evidence = houseEvidence(input.house);
  const beforeLeave = input.phase === 'pre_arrival' || input.phase === 'arrival_day';
  const aroundCheckout = input.phase === 'in_stay' || input.phase === 'checkout_day';
  const held = 'This is a request. Nothing is ordered until the desk accepts it.';
  const items: AmenityRequest[] = [
    {
      id: 'early_arrival',
      label: 'Early arrival',
      detail: `Earlier than the published check-in is a request. ${held}`,
      available: !ended && beforeLeave,
    },
    {
      id: 'late_checkout',
      label: 'Late checkout',
      detail: 'A later leave is a request. Checkout stays at the published time until the desk accepts it.',
      available: !ended && aroundCheckout,
    },
  ];
  if (/hot tub/i.test(evidence)) {
    items.push({
      id: 'hot_tub_preheat',
      label: 'Hot tub pre-heat',
      detail: `Ask for the hot tub to be warm at arrival. ${held}`,
      available: !ended && (beforeLeave || input.phase === 'in_stay'),
    });
  }
  items.push({
    id: 'crib_highchair',
    label: 'Crib or high chair',
    detail: `Ask the desk for a crib or high chair. This does not say the house already has one. ${held}`,
    available: !ended,
  });
  if (/fireplace/i.test(evidence)) {
    items.push({ id: 'firewood', label: 'Firewood', detail: held, available: !ended });
  }
  if (/towel/i.test(evidence)) {
    items.push({ id: 'extra_towels', label: 'Extra towels', detail: held, available: !ended });
  }
  return items;
}

export type GuideCard = {
  id: string;
  title: string;
  detail: string;
  source: 'layout' | 'unit' | 'note' | 'parking' | 'arrival' | 'feature';
};

const FEATURES: readonly { id: string; title: string; test: RegExp }[] = [
  { id: 'sauna', title: 'Sauna', test: /\bsauna\b/i },
  { id: 'hot-tub', title: 'Hot tub', test: /hot tub/i },
  { id: 'fireplace', title: 'Fireplace', test: /\bfireplace\b/i },
  { id: 'dual-kitchen', title: 'Dual kitchen', test: /dual kitchen|two kitchens|second kitchen/i },
  { id: 'game-garage', title: 'Game garage', test: /game garage/i },
  { id: 'ev', title: 'EV chargers', test: /\bEV chargers?\b/ },
  { id: 'kitchen', title: 'Kitchen', test: /\bkitchen\b|\bdishwasher\b/i },
];

function publishLine(line: string): string {
  const text = line.replace(/\s+/g, ' ').trim();
  if (!text || text.includes('$') || GUIDE_SECRET.test(text) || LEAK.test(text)) return '';
  return text;
}

/** Appliance and guide cards. A card exists only when `houseStay` or the booked River wing states it. */
export function buildHouseGuideCards(house: HouseId, units?: readonly string[] | null): GuideCard[] {
  const stay = houseStay(house);
  const cards: GuideCard[] = [];
  const whole = house !== 'river' || isWholeRiverStay(units);
  const layout = publishLine(stay.bedrooms ?? '');
  if (whole && layout) cards.push({ id: 'layout', title: 'Where you sleep', detail: layout, source: 'layout' });
  if (house === 'river') {
    for (const unit of scopedUnits(units)) {
      const detail = publishLine(
        `${countNoun(unit.bedrooms, 'bedroom')}, ${countNoun(unit.beds, 'bed')}, and ${countNoun(unit.baths, 'bath')} in this part.`,
      );
      if (detail) cards.push({ id: `unit-${unit.id}`, title: unit.name, detail, source: 'unit' });
    }
  }
  for (const note of stay.notes) {
    const detail = publishLine(note.body);
    if (!detail) continue;
    cards.push({ id: `note-${note.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, title: note.title, detail, source: 'note' });
  }
  const parking = publishLine(stay.parking);
  if (parking) cards.push({ id: 'parking', title: 'Parking', detail: parking, source: 'parking' });
  const arrival = publishLine(stay.arrival);
  if (arrival) cards.push({ id: 'arrival', title: 'Getting there', detail: arrival, source: 'arrival' });
  const evidenceLines = [stay.bedrooms ?? '', stay.arrival, stay.parking, ...stay.notes.map((note) => `${note.title}. ${note.body}`), ...stay.checkout]
    .map(publishLine)
    .filter(Boolean);
  for (const feature of FEATURES) {
    if (cards.some((card) => feature.test.test(`${card.title} ${card.detail}`))) continue;
    const line = evidenceLines.find((item) => feature.test.test(item)) ?? '';
    if (!line) continue;
    cards.push({ id: `feature-${feature.id}`, title: feature.title, detail: line, source: 'feature' });
  }
  return cards;
}

export function sleepingChartLines(house: HouseId, units?: readonly string[] | null): string[] {
  const lines: string[] = [];
  if (house !== 'river' || isWholeRiverStay(units)) {
    const layout = publishLine(houseStay(house).bedrooms ?? '');
    if (layout) lines.push(layout);
  }
  if (house === 'river') {
    for (const unit of scopedUnits(units)) {
      const line = publishLine(
        `${unit.name}: ${countNoun(unit.bedrooms, 'bedroom')}, ${countNoun(unit.beds, 'bed')}, ${countNoun(unit.baths, 'bath')}.`,
      );
      if (line) lines.push(line);
    }
  }
  return lines;
}

export function smartHomeLockLine(house: HouseId, units?: readonly string[] | null): string {
  const label = guestUnitScopeLabel(house, units);
  if (house === 'river' && !isWholeRiverStay(units)) {
    return `Controls for ${label} stay locked until check-in. Other wings are not on this stay.`;
  }
  return `Controls for ${label} stay locked until check-in.`;
}

export function smartHomeReadyLine(house: HouseId, units?: readonly string[] | null): string {
  const label = guestUnitScopeLabel(house, units);
  if (house === 'river' && !isWholeRiverStay(units)) {
    return `Controls for ${label} are open for this stay. Other wings are not on this screen.`;
  }
  return `Controls for ${label} are open for this stay. A control only shows when this booking is allowed to use it.`;
}

export function buildButlerGreeting(input: {
  guestName?: string | null;
  house: HouseId;
  phase: StayPhase;
  units?: readonly string[] | null;
  countdown: string;
  weatherLine?: string | null;
  snowLine?: string | null;
  riverLine?: string | null;
}): string {
  const label = guestUnitScopeLabel(input.house, input.units);
  const rawName = (input.guestName ?? '').trim().split(/\s+/)[0] ?? '';
  const name = rawName && guestSafeText(rawName) === rawName ? rawName : '';
  const who = name ? `${name}, ` : '';
  const conditions = [input.weatherLine, input.snowLine, input.riverLine].map((line) => guestSafeText(line)).filter(Boolean);
  const live = conditions.length ? conditions.join(' ') : 'The live weather, snow, and river reads are not on this phone yet.';
  const when = guestSafeText(input.countdown, 240);
  switch (input.phase) {
    case 'pre_arrival':
      return openSentence(`${who}the stay at ${label} is ahead. ${when} ${live}`);
    case 'arrival_day':
      return openSentence(`${who}today is arrival at ${label}. ${when} ${live}`);
    case 'in_stay':
      return openSentence(`${who}you are at ${label}. ${when} ${live}`);
    case 'checkout_day':
      return openSentence(`${who}today is checkout at ${label}. ${when} ${live}`);
    case 'post_stay':
      return openSentence(`${who}thank you for staying at ${label}. The door code stays off this phone. ${live}`);
  }
}

function openSentence(value: string): string {
  const text = value.replace(/\s+/g, ' ').trim();
  if (!text) return '';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export type ExploreFilter = 'all' | 'ski' | 'food' | 'outdoors' | 'family' | 'outfitters' | 'essentials';

export const EXPLORE_FILTERS: readonly { id: ExploreFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'ski', label: 'Ski' },
  { id: 'food', label: 'Eat' },
  { id: 'outdoors', label: 'Outdoors' },
  { id: 'family', label: 'Family' },
  { id: 'outfitters', label: 'Outfitters' },
  { id: 'essentials', label: 'Essentials' },
];

export function explorePlaces(house: HouseId, filter: ExploreFilter): AreaPlace[] {
  const places = stayAreaPlaces(house);
  if (filter === 'all') return places;
  if (filter === 'outfitters') {
    return places.filter((place) => place.kind === 'rentals' || /rental|outfitter|raft|tube|kayak/i.test(`${place.name} ${place.note}`));
  }
  return places.filter((place) => place.kind === filter);
}

export function placeDirectionsUrl(place: { name: string; area?: string }): string {
  const query = [place.name, place.area].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function houseDirectionsUrl(house: HouseId): string {
  const arrival = houseStay(house).arrival;
  const query = /vivian park/i.test(arrival) ? 'Vivian Park, Utah' : /lindon/i.test(arrival) ? 'Lindon, Utah' : arrival;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export function driveTimeLabel(place: { area?: string }): string {
  const area = place.area?.trim() ?? '';
  if (!area || !/minute|hour/i.test(area)) return '';
  return area;
}

export type CamSummaryGroup = {
  id: string;
  label: string;
  blurb: string;
  cams: Array<{ key: string; name: string; note: string; href: string }>;
};

const CAMS_FOR_HOUSE: Record<HouseId, readonly CameraGroupId[]> = {
  river: ['provo-canyon', 'sundance'],
  ranch: ['provo-canyon', 'sundance'],
  lindon: ['lindon', 'provo-canyon', 'sundance'],
};

/** UDOT stills for the drive this house actually uses. Blurbs that describe another house's driveway are not reused. */
export function canyonCamSummary(house: HouseId): CamSummaryGroup[] {
  const groups = cameraGroupsFor();
  return CAMS_FOR_HOUSE[house].flatMap((id) => {
    const group = groups.find((item) => item.id === id);
    if (!group) return [];
    const ownDriveway = house === 'river' || group.house === house || group.house === null;
    return [
      {
        id: group.id,
        label: group.label,
        blurb: ownDriveway ? group.blurb : 'Utah DOT cameras on this road.',
        cams: group.cams.map((cam) => ({
          key: cam.key,
          name: cam.name,
          note: ownDriveway ? cam.note : '',
          href: camFrameUrl(cam.id),
        })),
      },
    ];
  });
}

export function anniversaryWindow(checkIn: string, checkOut: string): { checkIn: string; checkOut: string } | null {
  if (!validSpan(checkIn, checkOut)) return null;
  const nextIn = addYears(checkIn);
  const nextOut = addYears(checkOut);
  if (!(nextOut > nextIn)) return null;
  return { checkIn: nextIn, checkOut: nextOut };
}

export function directRebookLine(house: HouseId, units: readonly string[] | null | undefined, checkIn: string, checkOut: string): string {
  const label = guestUnitScopeLabel(house, units);
  const window = anniversaryWindow(checkIn, checkOut);
  const when = window ? `${formatStayDate(window.checkIn)} through ${formatStayDate(window.checkOut)}` : 'the same nights next year';
  return `Ask Nora to pass along ${label} for ${when}. A stay arranged with us directly is the same house, without a booking platform in the middle. This does not hold the dates.`;
}

export type ConciergeProposal = {
  id: string;
  vendor: string;
  summary: string;
  amountLabel: string;
  status: 'proposed' | 'confirmed' | 'declined';
};

export function conciergeCreditLine(remaining: number | null | undefined): string {
  if (typeof remaining !== 'number' || !Number.isFinite(remaining) || remaining < 0) {
    return 'A concierge credit has not been posted on this stay.';
  }
  return `Credit remaining: ${Math.round(remaining)}. A confirmed proposal still waits for the desk before it applies.`;
}

export function proposalForPrompt(prompt: string): ConciergeProposal | null {
  if (!/grocer|walmart/i.test(prompt)) return null;
  return {
    id: 'local-walmart-groceries',
    vendor: 'Walmart',
    summary: 'Grocery proposal for this stay. Nothing is purchased until you confirm and the desk accepts.',
    amountLabel: 'The desk names the amount',
    status: 'proposed',
  };
}

export function presentProposal(order: ConciergeProposal): ConciergeProposal | null {
  const vendor = guestSafeText(order.vendor, 80);
  const summary = guestSafeText(order.summary, 400);
  if (!vendor || !summary) return null;
  const amount = guestSafeText(order.amountLabel, 80);
  const status = order.status === 'confirmed' || order.status === 'declined' ? order.status : 'proposed';
  return {
    id: order.id.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80) || 'proposal',
    vendor,
    summary,
    amountLabel: amount || 'The desk names the amount',
    status,
  };
}

export function withProposalDecision(
  orders: readonly ConciergeProposal[],
  decisions: Readonly<Record<string, 'confirmed' | 'declined'>>,
): ConciergeProposal[] {
  return orders.flatMap((order) => {
    const clean = presentProposal(order);
    if (!clean) return [];
    const decision = decisions[clean.id];
    if (decision && clean.status === 'proposed') return [{ ...clean, status: decision }];
    return [clean];
  });
}

export type StayKeepsake = {
  highlights: string;
  privateNote: string;
  publicNote: string;
  stars: 1 | 2 | 3 | 4 | 5 | null;
};

export function emptyKeepsake(): StayKeepsake {
  return { highlights: '', privateNote: '', publicNote: '', stars: null };
}

function cleanStars(value: unknown): StayKeepsake['stars'] {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5 ? value : null;
}

export function parseKeepsake(raw: string | null): StayKeepsake {
  if (!raw) return emptyKeepsake();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyKeepsake();
    const record = parsed as Record<string, unknown>;
    return {
      highlights: guestSafeText(typeof record.highlights === 'string' ? record.highlights : ''),
      privateNote: guestSafeText(typeof record.privateNote === 'string' ? record.privateNote : ''),
      publicNote: guestSafeText(typeof record.publicNote === 'string' ? record.publicNote : ''),
      stars: cleanStars(record.stars),
    };
  } catch {
    return emptyKeepsake();
  }
}

export function serializeKeepsake(value: StayKeepsake): string {
  return JSON.stringify({
    highlights: guestSafeText(value.highlights),
    privateNote: guestSafeText(value.privateNote),
    publicNote: guestSafeText(value.publicNote),
    stars: cleanStars(value.stars),
  });
}

export type StayPrefLeaf = 'eta' | 'rules' | 'quiet' | 'checkout' | 'keepsake' | 'orders';

export function stayPrefKey(token: string, leaf: StayPrefLeaf): string {
  const safe = token.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 96);
  if (!safe) return '';
  return `uml-guest-pwa:${leaf}:${safe}`;
}

export function readChoice(storage: Pick<Storage, 'getItem'> | null, key: string): boolean | null {
  const raw = readStoredText(storage, key);
  if (raw === '1') return true;
  if (raw === '0') return false;
  return null;
}

export function readFlag(storage: Pick<Storage, 'getItem'> | null, key: string): boolean {
  if (!storage || !key) return false;
  try {
    return storage.getItem(key) === '1';
  } catch {
    return false;
  }
}

export function writeFlag(storage: Pick<Storage, 'setItem'> | null, key: string, value: boolean): void {
  if (!storage || !key) return;
  try {
    storage.setItem(key, value ? '1' : '0');
  } catch {
    // The choice still stands for this visit.
  }
}

export function readStoredText(storage: Pick<Storage, 'getItem'> | null, key: string): string {
  if (!storage || !key) return '';
  try {
    return storage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

export function writeStoredText(storage: Pick<Storage, 'setItem'> | null, key: string, value: string): void {
  if (!storage || !key) return;
  try {
    storage.setItem(key, value);
  } catch {
    // The screen still holds the value for this visit.
  }
}

export function parseChecklist(raw: string | null, total: number): boolean[] {
  const size = Number.isFinite(total) && total > 0 ? Math.floor(total) : 0;
  const base = Array.from({ length: size }, () => false);
  if (!raw) return base;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return base;
    return base.map((_, index) => parsed[index] === true);
  } catch {
    return base;
  }
}

export function parseDecisions(raw: string | null): Record<string, 'confirmed' | 'declined'> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const out: Record<string, 'confirmed' | 'declined'> = {};
    for (const [key, value] of Object.entries(parsed)) {
      const id = key.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 80);
      if (!id) continue;
      if (value === 'confirmed' || value === 'declined') out[id] = value;
    }
    return out;
  } catch {
    return {};
  }
}

export function controlsOpen(phase: StayPhase, unlocked: boolean): boolean {
  if (!unlocked) return false;
  return phase === 'arrival_day' || phase === 'in_stay' || phase === 'checkout_day';
}
