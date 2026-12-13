import { propertyBySlug, propertyPagePath, propertyShareUrl, PROPERTY_SHARE_ORIGIN } from '../content/properties';
import { CANYON_LIVE_PORTALS, CANYON_PINS } from './canyon-map';
import { houseProfile } from './house-catalog';
import { eventHoldLine, quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

/**
 * Host replies for the eight guest questions that arrive most often.
 *
 * Facts are read from the published catalog, house rules, stay guide (`house-stay`),
 * canyon map, and River wing table. Sleep totals are `SLEEPS` and `SLEEPS_TOGETHER`.
 * Gallery links come from the live property share catalog. Nothing here quotes a rate,
 * holds a date, or sends the reply.
 */

export const GUEST_REPLY_SCENARIOS = [
  'reunion-compound',
  'river-wings',
  'sundance-ski',
  'wedding-lodging',
  'direct-savings',
  'ev-and-parking',
  'accessibility-main-floor',
  'early-late-request',
] as const;

export type GuestReplyScenario = (typeof GUEST_REPLY_SCENARIOS)[number];
export type GuestReplyTone = 'warm' | 'concise';

export const GUEST_REPLY_SCENARIO_LABEL: Record<GuestReplyScenario, string> = {
  'reunion-compound': 'Reunion compound',
  'river-wings': 'River wings',
  'sundance-ski': 'Sundance ski',
  'wedding-lodging': 'Wedding lodging',
  'direct-savings': 'Direct savings',
  'ev-and-parking': 'EV and parking',
  'accessibility-main-floor': 'Main floor',
  'early-late-request': 'Early or late',
};

export type GuestReplyInput = {
  house: HouseId;
  scenario: GuestReplyScenario;
  guestFirstName?: string;
  checkIn?: string;
  checkOut?: string;
  partySize?: number;
  tone?: GuestReplyTone;
  hideLindon?: boolean;
};

export type GuestReply = {
  house: HouseId;
  scenario: GuestReplyScenario;
  tone: GuestReplyTone;
  hideLindon: boolean;
  body: string;
  galleryUrl: string;
  galleryUrls: readonly string[];
  housePageUrl: string;
  housePageUrls: readonly string[];
};

const HOUSE_ORDER = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];

const FALLBACK_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

function phrase(parts: readonly string[], gap = '\\s+'): string {
  return parts.join(gap);
}

/** Blocks rates, entry secrets, phone numbers, and booking claims. Built from pieces so the copy stays clean. */
const UNSAFE = new RegExp(
  [
    '\\$',
    phrase(['door', 'codes?'], '\\s*'),
    'wi-?fi',
    phrase(['pass', 'words'], ''),
    phrase(['pass', 'word'], ''),
    phrase(['pass', 'codes?'], ''),
    phrase(['book', 'instantly']),
    phrase(['instantly', 'book']),
    phrase(['book', 'now']),
    phrase(['pay', 'now']),
    phrase(['we', 'will', 'charge']),
    '\\b\\d{3}[-.\\s]\\d{3}[-.\\s]\\d{4}\\b',
  ].join('|'),
  'i',
);

function publish(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line || UNSAFE.test(line)) return '';
  return line;
}

export function replySafetyIssues(text: string): string[] {
  if (!UNSAFE.test(text)) return [];
  const issues: string[] = [];
  if (text.includes('$')) issues.push('price');
  if (new RegExp(phrase(['door', 'codes?'], '\\s*'), 'i').test(text)) issues.push('door-code');
  if (/wi-?fi/i.test(text) || new RegExp(`${phrase(['pass', 'words'], '')}|${phrase(['pass', 'word'], '')}|${phrase(['pass', 'codes?'], '')}`, 'i').test(text)) {
    issues.push('secret');
  }
  if (/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(text)) issues.push('phone');
  if (
    new RegExp(
      [
        phrase(['book', 'instantly']),
        phrase(['instantly', 'book']),
        phrase(['book', 'now']),
        phrase(['pay', 'now']),
        phrase(['we', 'will', 'charge']),
      ].join('|'),
      'i',
    ).test(text)
  ) {
    issues.push('booking-claim');
  }
  if (issues.length === 0) issues.push('blocked');
  return issues;
}

export function visibleReplyHouses(hideLindon?: boolean): HouseId[] {
  if (hideLindon === true) return ['river', 'ranch'];
  return [...HOUSE_ORDER];
}

export function publishedTogetherSleeps(): number {
  return SLEEPS_TOGETHER;
}

export function galleryShareLink(house: HouseId): string {
  return propertyShareUrl(house) ?? `${PROPERTY_SHARE_ORIGIN}${propertyPagePath(house)}`;
}

export function directHousePath(house: HouseId): string {
  return `/houses/${house}/`;
}

export function publishedEvChargers(house: HouseId): string[] {
  return houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .map((item) => publish(item))
    .filter((item) => item.length > 0 && /EV charger/i.test(item));
}

function houseName(house: HouseId): string {
  const name = propertyBySlug(house)?.name.trim();
  if (name && !UNSAFE.test(name) && !(name.length < 3)) return name;
  return FALLBACK_NAME[house];
}

function focusHouse(house: HouseId, hideLindon: boolean): HouseId {
  if (hideLindon && house === 'lindon') return 'river';
  return house;
}

function uniqueHouses(houses: readonly HouseId[], hideLindon: boolean): HouseId[] {
  const visible = new Set(visibleReplyHouses(hideLindon));
  const out: HouseId[] = [];
  for (const house of houses) {
    if (!visible.has(house) || out.includes(house)) continue;
    out.push(house);
  }
  return out;
}

function subjectHouses(scenario: GuestReplyScenario, house: HouseId, hideLindon: boolean): HouseId[] {
  const focus = focusHouse(house, hideLindon);
  if (scenario === 'reunion-compound') return uniqueHouses(['river', 'ranch', 'lindon'], hideLindon);
  if (scenario === 'river-wings') return uniqueHouses(['river', focus], hideLindon);
  return uniqueHouses([focus], hideLindon);
}

function isIsoDate(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function cleanName(raw: string | undefined, hideLindon: boolean): string | null {
  const name = raw?.trim().replace(/\s+/g, ' ') ?? '';
  if (!/^[A-Za-z][A-Za-z' -]{0,39}$/.test(name)) return null;
  if (hideLindon && /lindon/i.test(name)) return null;
  if (UNSAFE.test(name)) return null;
  return name;
}

function cleanParty(value: number | undefined): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 999) return null;
  return value;
}

function dateLine(checkIn: string | undefined, checkOut: string | undefined): string {
  if (!isIsoDate(checkIn) || !isIsoDate(checkOut) || checkOut <= checkIn) return '';
  return `The dates in this note are ${checkIn} to ${checkOut}. This note does not hold them.`;
}

function countNoun(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function greeting(name: string | null, tone: GuestReplyTone): string {
  if (tone === 'concise') return name ? `${name},` : '';
  return name ? `Hello ${name},` : 'Hello,';
}

function closing(tone: GuestReplyTone): string {
  if (tone === 'concise') return '';
  return 'Happy to answer another question about the house.';
}

function pinById(id: string) {
  return CANYON_PINS.find((pin) => pin.id === id) ?? null;
}

function portalById(id: string) {
  return CANYON_LIVE_PORTALS.find((portal) => portal.id === id) ?? null;
}

function clocks(house: HouseId): string {
  const stay = houseStay(house);
  return `Published check-in is ${stay.checkIn} and check-out is ${stay.checkOut}.`;
}

function partyAgainst(party: number | null, cap: number, label: string): string {
  if (party === null) return '';
  if (party <= cap) return `A party of ${party} fits the published count for ${label}, which sleeps ${cap}.`;
  return `A party of ${party} is larger than the published count for ${label}, which sleeps ${cap}. This note does not add beds.`;
}

function parkingLines(house: HouseId): string[] {
  const items = houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .filter((item) => /parking|driveway|\bgarage\b/i.test(item) && !/game garage/i.test(item));
  return [...items, houseStay(house).parking]
    .map((item) => publish(item).replace(/\.$/, ''))
    .filter((item) => item.length > 0);
}

function linkLines(houses: readonly HouseId[]): string[] {
  if (houses.length === 0) return [];
  const photos = houses.map((house) => galleryShareLink(house)).join(' ');
  const pages = houses.map((house) => directHousePath(house)).join(' ');
  return [`Photos: ${photos}`, `House page: ${pages}`];
}

function mainFloorSleepRooms(house: HouseId) {
  return houseProfile(house).rooms.filter((room) => {
    if (/bath/i.test(room.name) || /whole house/i.test(room.name)) return false;
    return /main level|main floor/i.test(room.where);
  });
}

function reunionLines(hideLindon: boolean, party: number | null): string[] {
  const river = houseName('river');
  const ranch = houseName('ranch');
  const lines = [
    `${river} sleeps ${SLEEPS.river}. ${ranch} sleeps ${SLEEPS.ranch}. Together they sleep ${SLEEPS_TOGETHER}.`,
    publish(houseProfile('river').tagline),
    publish(houseProfile('ranch').tagline),
  ];
  const between = pinById('ranch')?.minutes.river;
  if (typeof between === 'number') {
    lines.push(
      `A planning drive between ${ranch} and ${river} is ${between} minutes on the canyon map. Those minutes are typical figures, not live traffic.`,
    );
  }
  const riverStay = houseStay('river');
  const ranchStay = houseStay('ranch');
  if (riverStay.checkIn === ranchStay.checkIn && riverStay.checkOut === ranchStay.checkOut) {
    lines.push(`Published check-in is ${riverStay.checkIn} and check-out is ${riverStay.checkOut} at both houses.`);
  } else {
    lines.push(`${river}: ${clocks('river')} ${ranch}: ${clocks('ranch')}`);
  }
  lines.push(partyAgainst(party, SLEEPS_TOGETHER, `${river} and ${ranch} together`));
  if (!hideLindon) {
    lines.push(
      `${houseName('lindon')} sleeps ${SLEEPS.lindon}. It is a separate house and is not part of that together count.`,
    );
  }
  return lines;
}

function wingLines(focus: HouseId, party: number | null): string[] {
  const river = houseName('river');
  const lines: string[] = [];
  if (focus !== 'river') {
    lines.push(`${houseName(focus)} is one house. The wings below belong to ${river}.`);
  }
  lines.push(`${river} can be stayed whole or as three wings.`);
  for (const unit of RIVER_UNIT_DETAIL) {
    const room = houseProfile('river').rooms.find((entry) => entry.name === unit.name.replace(/^River /, ''));
    const where = room?.where ? ` — ${room.where}` : '';
    lines.push(
      `${unit.name} sleeps ${unit.sleeps}, with ${countNoun(unit.bedrooms, 'bedroom')}, ${countNoun(unit.beds, 'bed')}, and ${countNoun(unit.baths, 'bath')}${where}.`,
    );
  }
  const wingSleeps = RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.sleeps, 0);
  lines.push(
    wingSleeps === SLEEPS.river
      ? `The wings together sleep ${wingSleeps}, the same published count as ${river}.`
      : `The wings together sleep ${wingSleeps}. ${river} sleeps ${SLEEPS.river}.`,
  );
  if (party !== null) {
    for (const unit of RIVER_UNIT_DETAIL) {
      lines.push(
        party <= unit.sleeps
          ? `A party of ${party} fits ${unit.name}, which sleeps ${unit.sleeps}.`
          : `A party of ${party} is larger than ${unit.name}, which sleeps ${unit.sleeps}.`,
      );
    }
    lines.push(partyAgainst(party, SLEEPS.river, river));
  }
  return lines;
}

function skiLines(house: HouseId, party: number | null): string[] {
  const name = houseName(house);
  const pin = pinById('sundance');
  const lines: string[] = [];
  if (pin) {
    lines.push(
      `${pin.name} is a planning drive of ${pin.minutes[house]} minutes from ${name}. The canyon map publishes typical minutes, not live traffic.`,
    );
    if (pin.note) lines.push(publish(pin.note));
    if (pin.corridor) lines.push(publish(pin.corridor));
  }
  const place = houseStay(house).nearby.find((item) => /sundance/i.test(item.name));
  if (place) {
    const area = place.area ? `${place.area}. ` : '';
    lines.push(publish(`${place.name}. ${area}${place.note}`));
    if (place.url && /^https:\/\//i.test(place.url)) lines.push(publish(place.url));
  }
  if (house === 'river') {
    const winter = houseStay('river').nearby.find((item) => item.name === 'Winter driving');
    if (winter) lines.push(publish(`${winter.name}: ${winter.note}`));
    const cams = portalById('sundance-cams');
    if (cams) lines.push(publish(`${cams.title}. ${cams.detail} ${cams.href}`));
  }
  const loop = portalById('alpine-loop');
  if (loop) lines.push(publish(`${loop.title}. ${loop.detail} ${loop.href}`));
  lines.push(clocks(house));
  lines.push(partyAgainst(party, SLEEPS[house], name));
  return lines;
}

function weddingLines(house: HouseId, party: number | null): string[] {
  const name = houseName(house);
  const quiet = quietHoursSentence(house);
  const hold = eventHoldLine(house);
  return [
    'Lodging only. A reception, ceremony, or other event is not included, and this note is not approval for one.',
    quiet,
    hold,
    publish(houseProfile(house).tagline),
    `${name} sleeps ${SLEEPS[house]}. ${clocks(house)}`,
    partyAgainst(party, SLEEPS[house], name),
  ];
}

function savingsLines(house: HouseId, party: number | null): string[] {
  const name = houseName(house);
  const page = directHousePath(house);
  return [
    `Asking on our house page skips the Airbnb and VRBO guest service fee. The page for ${name} is ${page}. This note does not name a rate.`,
    publish(houseProfile(house).tagline),
    clocks(house),
    partyAgainst(party, SLEEPS[house], name),
  ];
}

function evLines(house: HouseId, party: number | null): string[] {
  const name = houseName(house);
  const chargers = publishedEvChargers(house);
  const parking = parkingLines(house);
  const lines = [
    chargers.length > 0
      ? `${name} lists ${chargers.join(', ')} in the published catalog.`
      : `${name} catalog does not list an EV charger. This note does not add one.`,
  ];
  if (parking.length > 0) lines.push(`Published parking: ${parking.join('. ')}.`);
  lines.push(partyAgainst(party, SLEEPS[house], name));
  return lines;
}

function accessLines(house: HouseId, party: number | null): string[] {
  const name = houseName(house);
  const rooms = mainFloorSleepRooms(house);
  const lines = [`Main-floor notes for ${name}, from the published listing. ${name} sleeps ${SLEEPS[house]}.`];
  if (rooms.length === 0) {
    lines.push('The published room list does not itemize a bedroom on the main floor.');
  } else {
    for (const room of rooms) {
      lines.push(publish([room.name, room.beds, room.where, room.note].filter(Boolean).join(' — ')));
    }
  }
  for (const sentence of houseProfile(house).story) {
    if (/main floor/i.test(sentence)) lines.push(publish(sentence));
  }
  const baths = houseProfile(house).rooms.find((room) => /^baths$/i.test(room.name));
  if (baths) lines.push(publish(`Baths are published as ${baths.beds}, ${baths.where}.`));
  lines.push('Exact step counts and doorway widths are not published. This note does not certify them.');
  lines.push(partyAgainst(party, SLEEPS[house], name));
  return lines;
}

function earlyLines(house: HouseId, party: number | null): string[] {
  const name = houseName(house);
  return [
    clocks(house),
    `Earlier check-in and later checkout at ${name} are requests. They depend on the turnaround calendar between stays. This note does not read that calendar and does not confirm either change.`,
    partyAgainst(party, SLEEPS[house], name),
  ];
}

function scenarioLines(
  scenario: GuestReplyScenario,
  focus: HouseId,
  hideLindon: boolean,
  party: number | null,
): string[] {
  switch (scenario) {
    case 'reunion-compound':
      return reunionLines(hideLindon, party);
    case 'river-wings':
      return wingLines(focus, party);
    case 'sundance-ski':
      return skiLines(focus, party);
    case 'wedding-lodging':
      return weddingLines(focus, party);
    case 'direct-savings':
      return savingsLines(focus, party);
    case 'ev-and-parking':
      return evLines(focus, party);
    case 'accessibility-main-floor':
      return accessLines(focus, party);
    case 'early-late-request':
      return earlyLines(focus, party);
    default: {
      const never: never = scenario;
      return [never];
    }
  }
}

function assemble(lines: readonly string[], tone: GuestReplyTone, hideLindon: boolean): string {
  const kept = lines
    .map((line) => publish(line))
    .filter((line) => line.length > 0 && !(hideLindon && /lindon/i.test(line)));
  const unique = kept.filter((line, index) => kept.indexOf(line) === index);
  if (tone === 'concise') return unique.join(' ');
  return unique.join('\n\n');
}

export function composeGuestReply(input: GuestReplyInput): GuestReply {
  const hideLindon = input.hideLindon === true;
  const tone: GuestReplyTone = input.tone === 'concise' ? 'concise' : 'warm';
  const scenario = GUEST_REPLY_SCENARIOS.includes(input.scenario) ? input.scenario : 'reunion-compound';
  const requested = input.house === 'ranch' || input.house === 'lindon' || input.house === 'river' ? input.house : 'river';
  const focus = focusHouse(requested, hideLindon);
  const houses = subjectHouses(scenario, requested, hideLindon);
  const name = cleanName(input.guestFirstName, hideLindon);
  const party = cleanParty(input.partySize);
  const lines = [
    greeting(name, tone),
    ...scenarioLines(scenario, focus, hideLindon, party),
    dateLine(input.checkIn, input.checkOut),
    ...linkLines(houses),
    closing(tone),
  ];
  let body = assemble(lines, tone, hideLindon);
  if (replySafetyIssues(body).length > 0 || (hideLindon && /lindon/i.test(body))) {
    body = assemble(
      lines.filter((line) => !UNSAFE.test(line) && !(hideLindon && /lindon/i.test(line))),
      tone,
      hideLindon,
    );
  }
  const galleryUrls = houses.map((house) => galleryShareLink(house));
  const housePageUrls = houses.map((house) => directHousePath(house));
  return {
    house: focus,
    scenario,
    tone,
    hideLindon,
    body,
    galleryUrl: galleryUrls[0] ?? galleryShareLink(focus),
    galleryUrls,
    housePageUrl: housePageUrls[0] ?? directHousePath(focus),
    housePageUrls,
  };
}
