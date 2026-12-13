import { CANYON_PINS, HOUSE_DESTINATION_QUERY, TRAVEL_ORIGINS } from './canyon-map';
import { houseFacts, houseProfile } from './house-catalog';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import { HOLD_REASSURANCE } from './luxury-ux-flow';
import type { HouseId } from './market/types';
import { OUTFITTER_CATALOG } from './outfitter-concierge';
import { RIVER_UNIT_DETAIL } from './river-units';

/**
 * Executive retreat and leadership offsite configurator.
 *
 * Sleep counts come from `SLEEPS` and `SLEEPS_TOGETHER`. River bedrooms come from
 * `RIVER_UNIT_DETAIL`. Other room counts come from `houseFacts` / `houseProfile`.
 * Drive times come from `canyon-map` and stay labeled as planning figures.
 * The brief quotes no price and does not confirm a stay.
 */

export const RETREAT_TEAM_MIN = 6;
export const BREAKOUT_ROOM_MIN = 2;
export const PLANNING_NOTE = 'Planning figure, not live traffic.';
export const RETREAT_DAYS = [2, 3, 4] as const;
export const RETREAT_VENUES = ['lindon', 'ranch', 'river', 'compound'] as const;

export type RetreatDays = (typeof RETREAT_DAYS)[number];
export type RetreatVenueId = (typeof RETREAT_VENUES)[number];
export type PrivacyPreference = 'open' | 'breakouts' | 'suites';
export type AgendaPart = 'morning' | 'midday' | 'afternoon' | 'evening';
export type AgendaKind = 'strategy' | 'drive' | 'outing' | 'dinner';

export const PRIVACY_OPTIONS: readonly { id: PrivacyPreference; label: string; detail: string }[] = [
  { id: 'open', label: 'One room', detail: 'Meet together. Bedrooms may be shared.' },
  {
    id: 'breakouts',
    label: 'Breakout rooms',
    detail: `Plenary plus at least ${BREAKOUT_ROOM_MIN} rooms where groups can split.`,
  },
  { id: 'suites', label: 'Private suites', detail: 'One private bedroom for each leader.' },
];

export type GatheringSpace = {
  id: string;
  house: HouseId;
  label: string;
  role: 'plenary' | 'breakout';
  evidence: string;
};

export type VenueCapacity = {
  id: RetreatVenueId;
  name: string;
  sleeps: number;
  bedrooms: number;
  privateSuites: number;
  breakoutRooms: number;
  plenary: string;
  spaces: GatheringSpace[];
  scale: string;
  place: string;
  checkIn: string;
  checkOut: string;
};

export type DriveBuffer = {
  id: string;
  label: string;
  minutes: number;
  miles: number | null;
  route: string;
  note: string;
};

export type AgendaBlock = {
  id: string;
  part: AgendaPart;
  kind: AgendaKind;
  title: string;
  detail: string;
};

export type AgendaDay = {
  day: number;
  title: string;
  blocks: AgendaBlock[];
};

export type RetreatFit = {
  venue: RetreatVenueId;
  ok: boolean;
  reasons: string[];
};

export type RetreatRecommendation = {
  teamSize: number;
  privacy: PrivacyPreference;
  venue: RetreatVenueId | null;
  capacity: VenueCapacity | null;
  alternates: RetreatVenueId[];
  reason: string;
  fits: RetreatFit[];
};

export type RetreatInput = {
  teamSize: number;
  days: RetreatDays;
  privacy: PrivacyPreference;
  company?: string;
  venue?: RetreatVenueId;
};

export type RetreatPlan = {
  company: string;
  teamSize: number;
  days: RetreatDays;
  privacy: PrivacyPreference;
  venue: RetreatVenueId | null;
  capacity: VenueCapacity | null;
  recommendation: RetreatRecommendation;
  drives: DriveBuffer[];
  agenda: AgendaDay[];
  brief: string;
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const COUNT_WORDS: Readonly<Record<string, number>> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
};

type SpaceSeed = {
  id: string;
  label: string;
  role: 'plenary' | 'breakout';
  evidence: string;
};

const SPACE_SEEDS: Record<HouseId, readonly SpaceSeed[]> = {
  river: [
    { id: 'great-room', label: 'Great room', role: 'plenary', evidence: 'great room' },
    { id: 'office', label: 'Office', role: 'breakout', evidence: 'office' },
    { id: 'den', label: 'Den', role: 'breakout', evidence: 'den' },
    { id: 'recreation', label: 'Recreation room', role: 'breakout', evidence: 'recreation room' },
    { id: 'game-garage', label: 'Heated game garage', role: 'breakout', evidence: 'game garage' },
  ],
  ranch: [
    { id: 'living-room', label: 'Living room', role: 'plenary', evidence: 'living room' },
    { id: 'game-room', label: 'Game room', role: 'breakout', evidence: 'game room' },
    { id: 'casita', label: 'Detached casita', role: 'breakout', evidence: 'casita' },
  ],
  lindon: [{ id: 'living-room', label: 'Living room', role: 'plenary', evidence: 'living room' }],
};

const PRICE = /[$€£]\s?\d[\d,]*(?:\.\d{2})?/g;
const SECRET = /\b(?:door\s*codes?|doorcodes?|wi-?fi|passwords?|passcodes?)\b/gi;
const INSTANT = /\b(?:book\s+now|instantly\s+book(?:ed)?|instant(?:ly)?\s+book(?:ing)?|pay\s+now|confirm\s+booking)\b/gi;

export function retreatTeamMax(): number {
  return SLEEPS_TOGETHER;
}

export function venueName(venue: RetreatVenueId): string {
  if (venue === 'compound') return 'River and Ranch';
  return HOUSE_NAME[venue];
}

export function agendaPartLabel(part: AgendaPart): string {
  if (part === 'morning') return 'Morning';
  if (part === 'midday') return 'Midday';
  if (part === 'afternoon') return 'Afternoon';
  return 'Evening';
}

export function teamSizeError(teamSize: number): string | null {
  if (!Number.isInteger(teamSize)) return 'Enter a whole number of leaders.';
  if (teamSize < RETREAT_TEAM_MIN) return `This studio plans executive teams of ${RETREAT_TEAM_MIN} or more.`;
  if (teamSize > SLEEPS_TOGETHER) return `Ranch and River together sleep ${SLEEPS_TOGETHER}.`;
  return null;
}

function scrubPhones(text: string): string {
  return text.replace(/\d[\d().\-\s]{8,}\d/g, (chunk) => (chunk.replace(/\D/g, '').length >= 10 ? '' : chunk));
}

/** Drops prices, phone numbers, access secrets, and instant-booking phrases. */
export function scrubRetreatCopy(text: string): string {
  const stripped = scrubPhones(text.replace(PRICE, '').replace(/[$€£]/g, '').replace(SECRET, '').replace(INSTANT, ''));
  return stripped.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').trim();
}

export function cleanCompanyName(raw: string | undefined): string {
  const cleaned = scrubRetreatCopy(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  return cleaned || 'Leadership team';
}

function factNumber(house: HouseId, label: string): number {
  const row = houseFacts(house).find((item) => item.label === label);
  const value = Number(row?.value);
  return Number.isInteger(value) && value > 0 ? value : 0;
}

function bedroomCount(house: HouseId): number {
  if (house === 'river') return RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.bedrooms, 0);
  return factNumber(house, 'Bedrooms');
}

function kingSuiteCount(sentence: string): number | null {
  const words = /([a-z]+)\s+king suites\b/i.exec(sentence);
  if (words?.[1]) {
    const value = COUNT_WORDS[words[1].toLowerCase()];
    if (value) return value;
  }
  const digits = /(\d+)\s+king suites\b/i.exec(sentence);
  if (!digits?.[1]) return null;
  const value = Number(digits[1]);
  return Number.isInteger(value) && value > 0 ? value : null;
}

function riverPrivateSuites(): number {
  const bedrooms = bedroomCount('river');
  const sentence = houseStay('river').bedrooms ?? '';
  const named = kingSuiteCount(sentence);
  if (named !== null && named <= bedrooms) return named;
  const loft = /\bloft\b/i.test(sentence) ? 1 : 0;
  return Math.max(0, bedrooms - loft);
}

function catalogPrivateSuites(house: HouseId): number {
  if (house === 'river') return riverPrivateSuites();
  return houseProfile(house).rooms.filter((room) => {
    if (/bath|whole house/i.test(room.name)) return false;
    if (/living room/i.test(room.name) || /futon/i.test(room.beds)) return false;
    if (/\bbunk/i.test(room.beds)) return false;
    return true;
  }).length;
}

function profileBlob(house: HouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    profile.scale,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    stay.bedrooms ?? '',
  ]
    .join('\n')
    .toLowerCase();
}

function mentions(blob: string, phrase: string): boolean {
  const escaped = phrase.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-z])${escaped}(?:[^a-z]|$)`).test(blob);
}

function houseSpaces(house: HouseId): GatheringSpace[] {
  const blob = profileBlob(house);
  return SPACE_SEEDS[house].flatMap((seed) => {
    if (!mentions(blob, seed.evidence)) return [];
    return [{ id: seed.id, house, label: seed.label, role: seed.role, evidence: seed.evidence }];
  });
}

function spacesFor(venue: RetreatVenueId): GatheringSpace[] {
  if (venue !== 'compound') return houseSpaces(venue);
  return (['river', 'ranch'] as const).flatMap((house) =>
    houseSpaces(house).map((space) => ({
      ...space,
      id: `${house}-${space.id}`,
      label: `${space.label} at ${HOUSE_NAME[house]}`,
    })),
  );
}

function rhythm(venue: RetreatVenueId): { checkIn: string; checkOut: string } {
  if (venue !== 'compound') {
    const stay = houseStay(venue);
    return { checkIn: stay.checkIn, checkOut: stay.checkOut };
  }
  const river = houseStay('river');
  const ranch = houseStay('ranch');
  return {
    checkIn:
      river.checkIn === ranch.checkIn
        ? river.checkIn
        : `${river.checkIn} at ${HOUSE_NAME.river}, ${ranch.checkIn} at ${HOUSE_NAME.ranch}`,
    checkOut:
      river.checkOut === ranch.checkOut
        ? river.checkOut
        : `${river.checkOut} at ${HOUSE_NAME.river}, ${ranch.checkOut} at ${HOUSE_NAME.ranch}`,
  };
}

function scaleLine(venue: RetreatVenueId): string {
  if (venue !== 'compound') return houseProfile(venue).scale;
  return `${houseProfile('river').scale}. ${houseProfile('ranch').scale}.`;
}

function placeLine(venue: RetreatVenueId): string {
  if (venue !== 'compound') return HOUSE_DESTINATION_QUERY[venue];
  return `${HOUSE_DESTINATION_QUERY.river}; ${HOUSE_DESTINATION_QUERY.ranch}`;
}

export function venueCapacity(venue: RetreatVenueId): VenueCapacity {
  const spaces = spacesFor(venue);
  const houses: HouseId[] = venue === 'compound' ? ['river', 'ranch'] : [venue];
  const times = rhythm(venue);
  const plenaries = spaces.filter((space) => space.role === 'plenary');
  return {
    id: venue,
    name: venueName(venue),
    sleeps: venue === 'compound' ? SLEEPS_TOGETHER : SLEEPS[venue],
    bedrooms: houses.reduce((sum, house) => sum + bedroomCount(house), 0),
    privateSuites: houses.reduce((sum, house) => sum + catalogPrivateSuites(house), 0),
    breakoutRooms: spaces.filter((space) => space.role === 'breakout').length,
    plenary: plenaries.length > 0 ? plenaries.map((space) => space.label).join(' and ') : 'Main room',
    spaces,
    scale: scaleLine(venue),
    place: placeLine(venue),
    checkIn: times.checkIn,
    checkOut: times.checkOut,
  };
}

function compareFit(a: VenueCapacity, b: VenueCapacity): number {
  if (a.sleeps !== b.sleeps) return a.sleeps - b.sleeps;
  if (a.privateSuites !== b.privateSuites) return b.privateSuites - a.privateSuites;
  if (a.breakoutRooms !== b.breakoutRooms) return b.breakoutRooms - a.breakoutRooms;
  return RETREAT_VENUES.indexOf(a.id) - RETREAT_VENUES.indexOf(b.id);
}

function judge(capacity: VenueCapacity, teamSize: number, privacy: PrivacyPreference): { ok: boolean; reasons: string[] } {
  if (teamSize > capacity.sleeps) return { ok: false, reasons: [`${capacity.name} sleeps ${capacity.sleeps}.`] };
  if (privacy === 'suites' && teamSize > capacity.privateSuites) {
    return {
      ok: false,
      reasons: [`${capacity.name} has ${capacity.privateSuites} private suites. This team wants one suite each.`],
    };
  }
  if (privacy === 'breakouts' && capacity.breakoutRooms < BREAKOUT_ROOM_MIN) {
    return {
      ok: false,
      reasons: [`${capacity.name} has ${capacity.breakoutRooms} breakout rooms. This offsite wants ${BREAKOUT_ROOM_MIN}.`],
    };
  }
  return { ok: true, reasons: [] };
}

function breakoutLabels(capacity: VenueCapacity): string {
  const labels = capacity.spaces.filter((space) => space.role === 'breakout').map((space) => space.label);
  return labels.length > 0 ? labels.join(', ') : 'none published';
}

function casitaNote(capacity: VenueCapacity): string {
  if (!capacity.spaces.some((space) => space.evidence === 'casita')) return '';
  return ' The detached casita counts as a breakout room and as a private suite.';
}

function fitReason(capacity: VenueCapacity, teamSize: number, privacy: PrivacyPreference, alternates: RetreatVenueId[]): string {
  const privacyLine =
    privacy === 'suites'
      ? `Each of the ${teamSize} leaders can have a private suite.`
      : privacy === 'breakouts'
        ? `The house has ${capacity.breakoutRooms} breakout rooms besides the ${capacity.plenary}.`
        : `The team can meet in the ${capacity.plenary}.`;
  const alt = alternates.length > 0 ? ` Also large enough: ${alternates.map((id) => venueName(id)).join(', ')}.` : '';
  return `${capacity.name} is the closest published fit for ${teamSize} leaders. It sleeps ${capacity.sleeps}, with ${capacity.bedrooms} bedrooms and ${capacity.privateSuites} private suites. ${privacyLine}${casitaNote(capacity)}${alt}`;
}

export function recommendRetreat(teamSize: number, privacy: PrivacyPreference): RetreatRecommendation {
  const capacities = RETREAT_VENUES.map((venue) => venueCapacity(venue));
  const error = teamSizeError(teamSize);
  if (error) {
    return {
      teamSize,
      privacy,
      venue: null,
      capacity: null,
      alternates: [],
      reason: error,
      fits: capacities.map((capacity) => ({ venue: capacity.id, ok: false, reasons: [error] })),
    };
  }
  const fits = capacities.map((capacity) => {
    const judged = judge(capacity, teamSize, privacy);
    return { venue: capacity.id, ok: judged.ok, reasons: judged.reasons };
  });
  const ranked = capacities.filter((capacity) => fits.find((fit) => fit.venue === capacity.id)?.ok).sort(compareFit);
  const chosen = ranked[0] ?? null;
  const alternates = ranked.slice(1).map((capacity) => capacity.id);
  const reason = chosen
    ? fitReason(chosen, teamSize, privacy, alternates)
    : privacy === 'suites'
      ? `No house has ${teamSize} private suites. Ranch and River together sleep ${SLEEPS_TOGETHER}. Private suites skip bunk rooms, the loft, and a living-room futon.`
      : privacy === 'breakouts'
        ? `No house has ${BREAKOUT_ROOM_MIN} breakout rooms and beds for ${teamSize} leaders.`
        : `Ranch and River together sleep ${SLEEPS_TOGETHER}. This team is larger.`;
  return {
    teamSize,
    privacy,
    venue: chosen?.id ?? null,
    capacity: chosen,
    alternates,
    reason,
    fits,
  };
}

function originDrive(id: string, originId: string, house: HouseId): DriveBuffer | null {
  const origin = TRAVEL_ORIGINS.find((item) => item.id === originId);
  if (!origin) return null;
  return {
    id,
    label: `${origin.label} to ${HOUSE_NAME[house]}`,
    minutes: origin.minutesTo[house],
    miles: origin.milesTo[house],
    route: origin.routeTo[house],
    note: PLANNING_NOTE,
  };
}

function pinDrive(id: string, pinId: string, house: HouseId): DriveBuffer | null {
  const pin = CANYON_PINS.find((item) => item.id === pinId);
  if (!pin) return null;
  const minutes = pin.minutes[house];
  return {
    id,
    label: minutes === 0 ? `Provo River at ${HOUSE_NAME[house]}` : `Provo River at Vivian Park to ${HOUSE_NAME[house]}`,
    minutes,
    miles: null,
    route: pin.corridor,
    note: PLANNING_NOTE,
  };
}

function shuttleDrive(): DriveBuffer | null {
  const pin = CANYON_PINS.find((item) => item.id === 'vivian');
  if (!pin) return null;
  return {
    id: 'shuttle',
    label: `${HOUSE_NAME.ranch} to ${HOUSE_NAME.river}`,
    minutes: pin.minutes.ranch,
    miles: null,
    route: pin.corridor,
    note: PLANNING_NOTE,
  };
}

export function retreatDrives(venue: RetreatVenueId): DriveBuffer[] {
  const base: HouseId = venue === 'compound' ? 'river' : venue;
  const drives: DriveBuffer[] = [];
  const slopes = originDrive('silicon-slopes', 'siliconslopes', base);
  const provo = originDrive('provo', 'byu', base);
  if (slopes) drives.push(slopes);
  if (provo) drives.push(provo);
  if (venue === 'compound') {
    const slopesRanch = originDrive('silicon-slopes-ranch', 'siliconslopes', 'ranch');
    const provoRanch = originDrive('provo-ranch', 'byu', 'ranch');
    const shuttle = shuttleDrive();
    if (slopesRanch) drives.push(slopesRanch);
    if (provoRanch) drives.push(provoRanch);
    if (shuttle) drives.push(shuttle);
  }
  const sundance = originDrive('sundance', 'sundance-origin', base);
  const river = pinDrive('provo-river', 'vivian', base);
  if (sundance) drives.push(sundance);
  if (river) drives.push(river);
  return drives;
}

function driveSentence(drive: DriveBuffer | undefined): string {
  if (!drive) return PLANNING_NOTE;
  if (drive.minutes === 0) return `On site, so this planning figure is ${drive.minutes} minutes. ${drive.note}`;
  const miles = drive.miles === null ? '' : `, ${drive.miles} miles`;
  const route = drive.route ? ` ${drive.route}.` : '';
  return `${drive.minutes} minutes${miles}. ${drive.note}${route}`;
}

function isCommute(drive: DriveBuffer): boolean {
  return (
    drive.id === 'silicon-slopes' ||
    drive.id === 'silicon-slopes-ranch' ||
    drive.id === 'provo' ||
    drive.id === 'provo-ranch' ||
    drive.id === 'shuttle'
  );
}

function chefCopy(): { summary: string; note: string } {
  const item = OUTFITTER_CATALOG.find((row) => row.id === 'private-chef');
  const summary = scrubRetreatCopy(item?.summary ?? 'A private chef dinner at the house, planned around the team.');
  const note = scrubRetreatCopy(
    item?.coordination ?? 'The dinner is a request after dates are confirmed. This proposal does not place that order.',
  );
  return {
    summary: summary || 'A private chef dinner at the house.',
    note: note || 'This proposal does not place that order.',
  };
}

function riverActivityNames(): string[] {
  return houseStay('river')
    .nearby.filter((place) => /provo river/i.test(place.name))
    .map((place) => place.name);
}

function kitchenLine(venue: RetreatVenueId): string {
  const houses: HouseId[] = venue === 'compound' ? ['river', 'ranch'] : [venue];
  return houses
    .map((house) => {
      if (mentions(profileBlob(house), 'two kitchens')) {
        return `${HOUSE_NAME[house]} publishes two kitchens, so one can stay a working room while the other plates lunch.`;
      }
      return `Lunch is in the ${HOUSE_NAME[house]} kitchen.`;
    })
    .join(' ');
}

function privacyLine(capacity: VenueCapacity, privacy: PrivacyPreference, teamSize: number): string {
  if (privacy === 'suites') {
    return `${capacity.privateSuites} private suites are in the published layout for ${teamSize} leaders.`;
  }
  if (privacy === 'breakouts') return `Breakout rooms: ${breakoutLabels(capacity)}.`;
  if (capacity.breakoutRooms > 0) {
    return `The team stays together in the ${capacity.plenary}. ${capacity.breakoutRooms} breakout rooms stay available if a conversation splits.`;
  }
  return `The published gathering room is the ${capacity.plenary}.`;
}

type AgendaContext = {
  venue: RetreatVenueId;
  privacy: PrivacyPreference;
  teamSize: number;
  capacity: VenueCapacity;
  drives: DriveBuffer[];
  shuttle: DriveBuffer | null;
  chef: { summary: string; note: string };
};

function commuteDetail(ctx: AgendaContext): string {
  const rows = ctx.drives.filter(isCommute).map((drive) => `${drive.label}: ${driveSentence(drive)}`);
  return rows.join(' ') || PLANNING_NOTE;
}

function shuttleSentence(ctx: AgendaContext): string {
  if (!ctx.shuttle) return '';
  return ` Leaders at the Ranch House add ${ctx.shuttle.minutes} minutes between the houses. ${PLANNING_NOTE}`;
}

function riverDetail(ctx: AgendaContext): string {
  const drive = ctx.drives.find((item) => item.id === 'provo-river');
  const names = riverActivityNames();
  const published = names.length > 0 ? ` Published outings: ${names.join(', ')}.` : '';
  return `Provo River outing. ${driveSentence(drive)}${published}${shuttleSentence(ctx)} This plan does not reserve a guide.`;
}

function sundanceDetail(ctx: AgendaContext, shortStop: boolean): string {
  const drive = ctx.drives.find((item) => item.id === 'sundance');
  const note = CANYON_PINS.find((pin) => pin.id === 'sundance')?.note ?? '';
  const length = shortStop
    ? `Check-out is ${ctx.capacity.checkOut}, so this stop stays short of a full afternoon.`
    : 'The afternoon is at the resort.';
  return `Sundance Mountain Resort. ${driveSentence(drive)} ${note} ${length}${shuttleSentence(ctx)} This plan does not reserve a lesson or a table.`;
}

function openingDetail(ctx: AgendaContext): string {
  return `Check-in is ${ctx.capacity.checkIn}. Open in the ${ctx.capacity.plenary} with ${ctx.teamSize} leaders. ${privacyLine(ctx.capacity, ctx.privacy, ctx.teamSize)} ${kitchenLine(ctx.venue)}`;
}

function workingDetail(ctx: AgendaContext): string {
  return `${ctx.teamSize} leaders in the ${ctx.capacity.plenary}. ${privacyLine(ctx.capacity, ctx.privacy, ctx.teamSize)} ${kitchenLine(ctx.venue)}`;
}

function closeDetail(ctx: AgendaContext): string {
  return `Name owners and the next step before check-out at ${ctx.capacity.checkOut}.`;
}

function hearthDetail(ctx: AgendaContext): string {
  const houses: HouseId[] = ctx.venue === 'compound' ? ['river', 'ranch'] : [ctx.venue];
  const named = houses.filter((house) => mentions(profileBlob(house), 'fireplace'));
  if (named.length === 0) return 'Evening debrief at the house.';
  return `Evening debrief by the fireplace at ${named.map((house) => HOUSE_NAME[house]).join(' and ')}.`;
}

function dinnerDetail(ctx: AgendaContext, second: boolean): string {
  const which = second ? 'A second private chef dinner on a later evening.' : ctx.chef.summary;
  return `${which} ${ctx.chef.note}`;
}

function pushBlock(blocks: AgendaBlock[], day: number, part: AgendaPart, kind: AgendaKind, title: string, detail: string) {
  blocks.push({
    id: `d${day}-b${blocks.length}-${kind}`,
    part,
    kind,
    title,
    detail: detail.replace(/\s+/g, ' ').trim(),
  });
}

function dayPlan(day: number, days: RetreatDays, ctx: AgendaContext): { title: string; blocks: AgendaBlock[] } {
  const blocks: AgendaBlock[] = [];
  if (day === 1) {
    pushBlock(blocks, day, 'morning', 'drive', 'Silicon Slopes, Lehi, and Provo', commuteDetail(ctx));
    if (days === 2) pushBlock(blocks, day, 'midday', 'outing', 'Provo River outing', riverDetail(ctx));
    pushBlock(blocks, day, 'afternoon', 'strategy', 'Opening strategy session', openingDetail(ctx));
    pushBlock(blocks, day, 'evening', 'dinner', 'Private chef dinner', dinnerDetail(ctx, false));
    return { title: 'Arrival from Silicon Slopes', blocks };
  }
  if (day === days) {
    if (days === 2) pushBlock(blocks, day, 'morning', 'outing', 'Sundance Mountain Resort', sundanceDetail(ctx, true));
    else pushBlock(blocks, day, 'morning', 'outing', 'Provo River outing', riverDetail(ctx));
    pushBlock(blocks, day, 'midday', 'strategy', 'Closing strategy session', closeDetail(ctx));
    pushBlock(blocks, day, 'afternoon', 'drive', 'Return to Silicon Slopes, Lehi, and Provo', `After check-out. ${commuteDetail(ctx)}`);
    return { title: days === 2 ? 'Sundance stop, close, and return' : 'Close and return', blocks };
  }
  if (days === 4 && day === 2) {
    pushBlock(blocks, day, 'morning', 'strategy', 'Working strategy session', workingDetail(ctx));
    pushBlock(blocks, day, 'afternoon', 'strategy', 'Breakout decisions', `Split the open questions. ${privacyLine(ctx.capacity, ctx.privacy, ctx.teamSize)}`);
    pushBlock(blocks, day, 'evening', 'dinner', 'Private chef dinner', dinnerDetail(ctx, true));
    return { title: 'Strategy and breakouts', blocks };
  }
  pushBlock(blocks, day, 'morning', 'strategy', 'Working strategy session', workingDetail(ctx));
  pushBlock(blocks, day, 'afternoon', 'outing', 'Sundance Mountain Resort', sundanceDetail(ctx, false));
  pushBlock(blocks, day, 'evening', 'strategy', 'Fireplace debrief', hearthDetail(ctx));
  return { title: 'Sundance team outing', blocks };
}

export function buildRetreatAgenda(input: {
  venue: RetreatVenueId;
  days: RetreatDays;
  privacy: PrivacyPreference;
  teamSize: number;
}): AgendaDay[] {
  const capacity = venueCapacity(input.venue);
  const drives = retreatDrives(input.venue);
  const ctx: AgendaContext = {
    venue: input.venue,
    privacy: input.privacy,
    teamSize: input.teamSize,
    capacity,
    drives,
    shuttle: drives.find((drive) => drive.id === 'shuttle') ?? null,
    chef: chefCopy(),
  };
  const agenda: AgendaDay[] = [];
  for (let day = 1; day <= input.days; day += 1) {
    const built = dayPlan(day, input.days, ctx);
    agenda.push({ day, title: built.title, blocks: built.blocks });
  }
  return agenda;
}

function privacyLabel(privacy: PrivacyPreference): string {
  return PRIVACY_OPTIONS.find((option) => option.id === privacy)?.label ?? 'One room';
}

function holdLines(): string[] {
  return [
    'Direct hold',
    'Zero platform fee. Single invoice from Utah Mountain Luxury.',
    `${HOLD_REASSURANCE}.`,
    'The 30-minute hold starts only when a request is sent, with no card upfront. This proposal does not confirm a stay and does not quote a price.',
    '',
  ];
}

function selectionLines(
  recommendation: RetreatRecommendation,
  venue: RetreatVenueId | null,
  capacity: VenueCapacity | null,
): string[] {
  if (!venue || !capacity) {
    const lines = [recommendation.reason];
    const inRange =
      Number.isInteger(recommendation.teamSize) &&
      recommendation.teamSize >= RETREAT_TEAM_MIN &&
      recommendation.teamSize <= SLEEPS_TOGETHER;
    if (inRange) {
      for (const id of RETREAT_VENUES) {
        const card = venueCapacity(id);
        const fit = recommendation.fits.find((item) => item.venue === id);
        lines.push(
          `${card.name}: sleeps ${card.sleeps}, ${card.privateSuites} private suites, ${card.breakoutRooms} breakout rooms. ${fit?.reasons[0] ?? ''}`.trim(),
        );
      }
    }
    lines.push('No agenda is attached.', '');
    return lines;
  }
  const lines = [
    `House: ${capacity.name}`,
    capacity.scale,
    capacity.place,
    `${capacity.name} sleeps ${capacity.sleeps}. Published bedrooms: ${capacity.bedrooms}. Private suites: ${capacity.privateSuites}. Breakout rooms: ${capacity.breakoutRooms}. Plenary: ${capacity.plenary}.`,
    `Breakout list: ${breakoutLabels(capacity)}.${casitaNote(capacity)}`,
    `Check-in ${capacity.checkIn}. Check-out ${capacity.checkOut}.`,
  ];
  if (recommendation.venue && recommendation.venue !== venue && recommendation.capacity) {
    lines.push(`Closest published fit: ${recommendation.capacity.name}. This proposal uses ${capacity.name}.`);
  } else {
    lines.push(recommendation.reason);
  }
  lines.push('');
  return lines;
}

function driveLines(drives: readonly DriveBuffer[]): string[] {
  if (drives.length === 0) return [];
  return [
    'Drive planning figures',
    'These are planning figures, not live traffic.',
    ...drives.map((drive) => `- ${drive.label}: ${driveSentence(drive)}`),
    '',
  ];
}

function agendaLines(agenda: readonly AgendaDay[]): string[] {
  if (agenda.length === 0) return [];
  const lines = ['Agenda'];
  for (const day of agenda) {
    lines.push(`Day ${day.day} — ${day.title}`);
    for (const block of day.blocks) {
      lines.push(`${agendaPartLabel(block.part)} — ${block.title}. ${block.detail}`);
    }
    lines.push('');
  }
  return lines;
}

function composeBrief(input: {
  company: string;
  request: RetreatInput;
  recommendation: RetreatRecommendation;
  venue: RetreatVenueId | null;
  capacity: VenueCapacity | null;
  drives: DriveBuffer[];
  agenda: AgendaDay[];
}): string {
  const lines = [
    'Utah Mountain Luxury',
    'Executive Retreat Proposal',
    'For the EA and the CFO',
    '',
    `Company: ${input.company}`,
    `Leaders: ${Number.isInteger(input.request.teamSize) ? String(input.request.teamSize) : '—'}`,
    `Days: ${input.request.days}`,
    `Privacy: ${privacyLabel(input.request.privacy)}`,
    '',
    ...selectionLines(input.recommendation, input.venue, input.capacity),
    ...holdLines(),
    ...driveLines(input.drives),
    ...agendaLines(input.agenda),
  ];
  return scrubRetreatCopy(lines.join('\n'));
}

export function planRetreat(input: RetreatInput): RetreatPlan {
  const company = cleanCompanyName(input.company);
  const recommendation = recommendRetreat(input.teamSize, input.privacy);
  const requestedOk = input.venue ? recommendation.fits.some((fit) => fit.venue === input.venue && fit.ok) : false;
  const venue = requestedOk && input.venue ? input.venue : recommendation.venue;
  const capacity = venue ? venueCapacity(venue) : null;
  const drives = venue ? retreatDrives(venue) : [];
  const agenda = venue
    ? buildRetreatAgenda({ venue, days: input.days, privacy: input.privacy, teamSize: input.teamSize })
    : [];
  const brief = composeBrief({ company, request: input, recommendation, venue, capacity, drives, agenda });
  return {
    company,
    teamSize: input.teamSize,
    days: input.days,
    privacy: input.privacy,
    venue,
    capacity,
    recommendation,
    drives,
    agenda,
    brief,
  };
}

export function retreatProposalBrief(input: RetreatInput): string {
  return planRetreat(input).brief;
}
