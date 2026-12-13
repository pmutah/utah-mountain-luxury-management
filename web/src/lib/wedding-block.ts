/**
 * Wedding-weekend lodging and room-block coordinator.
 *
 * Sleep caps come from `SLEEPS` and `SLEEPS_TOGETHER`. River wings come from
 * `RIVER_UNIT_DETAIL`. Ranch and Lindon rooms come from `houseProfile`.
 * Quiet hours and event approval come from `house-rules`. Shuttle minutes
 * come from `CANYON_PINS` and `TRAVEL_ORIGINS`.
 */

import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map';
import { houseProfile } from './house-catalog';
import { eventHoldLine, houseRules, quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

const UNSAFE = /door\s*code|wi-?fi|password|\$\s?\d|\b801\b|book now|instantly book|confirm booking|pay now|we will charge/i;

/** A couple, used only to shape the sample party. Not a house cap. */
const COUPLE_GUESTS = 2;

/**
 * Aspen Grove sits above Sundance on SR-92 and is not a canyon-table row.
 * The same climb is added to the published Sundance minutes from every house.
 */
const ASPEN_GROVE_CLIMB_MINUTES = 7;

const PLANNING_LINE = 'Typical planning figures, not live traffic.';

const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const WEDDING_ROLES = [
  {
    id: 'couple_suite',
    label: 'Couple suite',
    hint: 'The pair, in the most private published room that still leaves beds for everyone else.',
  },
  {
    id: 'parents',
    label: 'Parents',
    hint: 'A quiet room, or two, when the house can spare it.',
  },
  {
    id: 'bridal_party',
    label: 'Bridal party',
    hint: 'Kept together in one wing when the published beds allow it.',
  },
  {
    id: 'groomsmen',
    label: 'Groomsmen',
    hint: 'A separate cluster from the bridal party when two houses are open.',
  },
  {
    id: 'out_of_town_family',
    label: 'Out-of-town family',
    hint: 'Whatever published beds remain.',
  },
] as const;

export type WeddingRole = (typeof WEDDING_ROLES)[number]['id'];

export const WEDDING_VENUES = [
  { id: 'sundance', name: 'Sundance Resort' },
  { id: 'aspen-grove', name: 'Aspen Grove' },
  { id: 'thanksgiving-point', name: 'Thanksgiving Point' },
  { id: 'provo-canyon', name: 'Provo Canyon' },
] as const;

export type WeddingVenueId = (typeof WEDDING_VENUES)[number]['id'];

export type LodgingScope = HouseId | 'compound';

export type WeddingParty = Record<WeddingRole, number>;

export type LodgingSlot = {
  id: string;
  house: HouseId;
  name: string;
  where: string;
  sleeps: number;
  privacy: number;
  bunk: boolean;
};

export type RoleAssignment = {
  role: WeddingRole;
  slotId: string;
  house: HouseId;
  houseName: string;
  place: string;
  where: string;
  guests: number;
  placeSleeps: number;
  heldBeds: number;
  shared: boolean;
};

export type WeddingRoleStatus = {
  role: WeddingRole;
  label: string;
  guests: number;
  assigned: number;
  unassigned: number;
  places: string[];
};

export type WeddingDay = 'Friday' | 'Saturday' | 'Sunday' | 'Weekend';

export type WeddingScheduleBlock = {
  id: 'friday-welcome' | 'saturday-morning' | 'saturday-shuttle' | 'sunday-farewell' | 'house-rules';
  day: WeddingDay;
  title: string;
  time: string;
  detail: string;
};

export type VenueDrive = {
  house: HouseId;
  houseName: string;
  minutes: number;
};

export type WeddingVenueOption = {
  id: WeddingVenueId;
  name: string;
  minutes: number;
  leadHouse: HouseId;
  leadHouseName: string;
  source: string;
  drives: VenueDrive[];
};

export type WeddingPlan = {
  scope: LodgingScope;
  scopeLabel: string;
  venueId: WeddingVenueId;
  venueName: string;
  capacity: number;
  capacityLine: string;
  guests: number;
  assignedGuests: number;
  unassignedGuests: number;
  fits: boolean;
  overflowNote: string;
  assignments: RoleAssignment[];
  roles: WeddingRoleStatus[];
  schedule: WeddingScheduleBlock[];
  venues: WeddingVenueOption[];
  honestyNote: string;
  brief: string;
};

type OpenSlot = LodgingSlot & { remaining: number };

type SlotChoice = {
  slot: OpenSlot;
  score: number;
  exclusive: boolean;
  take: number;
  held: number;
};

const SLOT_CACHE = new Map<HouseId, readonly LodgingSlot[]>();

const MAX_ROLE_GUESTS = SLEEPS_TOGETHER * WEDDING_ROLES.length;

export function blankParty(): WeddingParty {
  return {
    couple_suite: 0,
    parents: 0,
    bridal_party: 0,
    groomsmen: 0,
    out_of_town_family: 0,
  };
}

export function housesForScope(scope: LodgingScope): HouseId[] {
  if (scope === 'compound') return ['river', 'ranch'];
  return [scope];
}

export function lodgingCapacity(scope: LodgingScope): number {
  if (scope === 'compound') return SLEEPS_TOGETHER;
  return SLEEPS[scope];
}

/** A sample party that fills the published beds for this scope. */
export function sampleParty(scope: LodgingScope): WeddingParty {
  const cap = lodgingCapacity(scope);
  const couple = Math.min(COUPLE_GUESTS, cap);
  let left = cap - couple;
  const parents = Math.min(couple * 2, left);
  left -= parents;
  const bridal = Math.floor(left / 3);
  const grooms = Math.floor(left / 3);
  const family = left - bridal - grooms;
  return {
    couple_suite: couple,
    parents,
    bridal_party: bridal,
    groomsmen: grooms,
    out_of_town_family: family,
  };
}

export function lodgingSlots(house: HouseId): LodgingSlot[] {
  let built = SLOT_CACHE.get(house);
  if (!built) {
    built = buildSlots(house);
    SLOT_CACHE.set(house, built);
  }
  return built.map((slot) => ({ ...slot }));
}

export function slotsForScope(scope: LodgingScope): LodgingSlot[] {
  return housesForScope(scope).flatMap((house) => lodgingSlots(house));
}

export function driveMinutes(venueId: WeddingVenueId, house: HouseId): number {
  if (venueId === 'sundance') return pinById('sundance').minutes[house];
  if (venueId === 'aspen-grove') return pinById('sundance').minutes[house] + ASPEN_GROVE_CLIMB_MINUTES;
  if (venueId === 'thanksgiving-point') return originById('siliconslopes').minutesTo[house];
  return pinById('bridal').minutes[house];
}

export function venuesByProximity(scope: LodgingScope): WeddingVenueOption[] {
  const houses = housesForScope(scope);
  const options = WEDDING_VENUES.map((venue) => {
    const drives = houses
      .map((house) => ({
        house,
        houseName: HOUSE_LABEL[house],
        minutes: driveMinutes(venue.id, house),
      }))
      .sort((a, b) => a.minutes - b.minutes || houseRank(a.house) - houseRank(b.house));
    const lead = drives[0];
    return {
      id: venue.id,
      name: venue.name,
      minutes: lead?.minutes ?? 0,
      leadHouse: lead?.house ?? houses[0] ?? 'river',
      leadHouseName: lead?.houseName ?? HOUSE_LABEL.river,
      source: driveSource(venue.id),
      drives,
    };
  });
  return options.sort((a, b) => a.minutes - b.minutes || a.name.localeCompare(b.name));
}

export function weddingHonestyNote(scope: LodgingScope): string {
  const parts = housesForScope(scope).map((house) => {
    const quiet = publish(quietHoursSentence(house));
    const stay = publish(houseRules(house).find((rule) => rule.id === 'stay')?.text ?? '');
    const hold = publish(eventHoldLine(house));
    return [HOUSE_LABEL[house], quiet, stay, hold].filter(Boolean).join(' ');
  });
  const tail = 'This plan points at those published house rules. It does not approve an event, hold a date, or send a request.';
  return [parts.join(' '), tail].filter(Boolean).join(' ');
}

export function planWedding(input: { scope: LodgingScope; venue?: WeddingVenueId; party: WeddingParty }): WeddingPlan {
  const scope = input.scope;
  const venues = venuesByProximity(scope);
  const venueId = venues.some((venue) => venue.id === input.venue) ? input.venue! : (venues[0]?.id ?? 'sundance');
  const venue = venues.find((item) => item.id === venueId) ?? venues[0]!;
  const party = readParty(input.party);
  const capacity = lodgingCapacity(scope);
  const honestyNote = weddingHonestyNote(scope);
  const schedule = buildSchedule(scope, venue, honestyNote);

  if (!party) {
    return withBrief({
      scope,
      scopeLabel: scopeLabel(scope),
      venueId: venue.id,
      venueName: venue.name,
      capacity,
      capacityLine: capacityLine(scope),
      guests: 0,
      assignedGuests: 0,
      unassignedGuests: 0,
      fits: false,
      overflowNote: 'Use a whole number of guests for each role.',
      assignments: [],
      roles: roleStatus(blankParty(), []),
      schedule,
      venues,
      honestyNote,
    });
  }

  const assignments = markShared(assignParty(scope, party));
  const assignedGuests = assignments.reduce((sum, row) => sum + row.guests, 0);
  const guests = WEDDING_ROLES.reduce((sum, role) => sum + party[role.id], 0);
  const unassignedGuests = Math.max(0, guests - assignedGuests);
  const fits = guests > 0 && unassignedGuests === 0 && assignedGuests <= capacity;

  return withBrief({
    scope,
    scopeLabel: scopeLabel(scope),
    venueId: venue.id,
    venueName: venue.name,
    capacity,
    capacityLine: capacityLine(scope),
    guests,
    assignedGuests,
    unassignedGuests,
    fits,
    overflowNote: overflowNote(guests, unassignedGuests, capacity),
    assignments,
    roles: roleStatus(party, assignments),
    schedule,
    venues,
    honestyNote,
  });
}

function assignParty(scope: LodgingScope, party: WeddingParty): RoleAssignment[] {
  const slots: OpenSlot[] = slotsForScope(scope).map((slot) => ({ ...slot, remaining: slot.sleeps }));
  const placed: RoleAssignment[] = [];
  let coupleSlots = new Set<string>();
  let bridalHouses = new Set<HouseId>();

  for (const role of WEDDING_ROLES) {
    const guests = party[role.id];
    if (guests < 1) continue;
    const rows = placeRole(role.id, guests, slots, guestsAfter(party, role.id), coupleSlots, bridalHouses);
    placed.push(...rows);
    if (role.id === 'couple_suite') coupleSlots = new Set(rows.map((row) => row.slotId));
    if (role.id === 'bridal_party') bridalHouses = new Set(rows.map((row) => row.house));
  }

  return placed;
}

function placeRole(
  role: WeddingRole,
  guests: number,
  slots: OpenSlot[],
  stillAfter: number,
  coupleSlots: ReadonlySet<string>,
  bridalHouses: ReadonlySet<HouseId>,
): RoleAssignment[] {
  const placed: RoleAssignment[] = [];
  let left = guests;
  const guard = slots.length + 1;
  for (let spin = 0; left > 0 && spin < guard; spin += 1) {
    const choices = slots.flatMap((slot) => {
      const choice = evaluateSlot(slot, role, left, stillAfter, slots, coupleSlots, bridalHouses);
      return choice ? [choice] : [];
    });
    choices.sort((a, b) => b.score - a.score || a.slot.id.localeCompare(b.slot.id));
    const best = choices[0];
    if (!best || best.take < 1) break;
    best.slot.remaining = best.exclusive ? 0 : best.slot.remaining - best.take;
    left -= best.take;
    placed.push({
      role,
      slotId: best.slot.id,
      house: best.slot.house,
      houseName: HOUSE_LABEL[best.slot.house],
      place: best.slot.name,
      where: best.slot.where,
      guests: best.take,
      placeSleeps: best.slot.sleeps,
      heldBeds: best.held,
      shared: false,
    });
  }
  return placed;
}

function evaluateSlot(
  slot: OpenSlot,
  role: WeddingRole,
  left: number,
  stillAfter: number,
  slots: readonly OpenSlot[],
  coupleSlots: ReadonlySet<string>,
  bridalHouses: ReadonlySet<HouseId>,
): SlotChoice | null {
  if (slot.remaining < 1 || left < 1) return null;
  const fitsWhole = slot.remaining >= left;
  const take = Math.min(left, slot.remaining);
  const waste = fitsWhole ? slot.remaining - left : 0;
  const privateRole = role === 'couple_suite' || role === 'parents';
  const nonBunk = spareWhere(slots, (item) => !item.bunk);
  const avoidBunk = privateRole && slot.bunk && nonBunk >= left;
  const coupleWing = role !== 'couple_suite' && coupleSlots.has(slot.id) && spareWhere(slots, (item) => !coupleSlots.has(item.id)) >= left;
  const exclusive =
    fitsWhole && privateRole && !avoidBunk && !coupleSlots.has(slot.id) && otherRemaining(slots, slot.id) >= stillAfter;
  let score = slot.privacy;
  if (avoidBunk || coupleWing) score -= 5000;
  if (exclusive) score += 1000 - waste;
  else if (fitsWhole) score += 700 - waste;
  else score += take;
  if (role === 'groomsmen' && slot.bunk) score += 35;
  if (role === 'groomsmen' && bridalHouses.size > 0 && !bridalHouses.has(slot.house)) score += 50;
  if (role === 'bridal_party' && bridalAway(slot.house, coupleSlots, slots)) score += 50;
  if (role === 'out_of_town_family') score += slot.remaining;
  return { slot, score, exclusive, take, held: exclusive ? waste : 0 };
}

function bridalAway(house: HouseId, coupleSlots: ReadonlySet<string>, slots: readonly OpenSlot[]): boolean {
  if (coupleSlots.size === 0) return false;
  return slots.some((slot) => coupleSlots.has(slot.id) && slot.house !== house);
}

function guestsAfter(party: WeddingParty, role: WeddingRole): number {
  const index = WEDDING_ROLES.findIndex((item) => item.id === role);
  return WEDDING_ROLES.slice(index + 1).reduce((sum, item) => sum + party[item.id], 0);
}

function otherRemaining(slots: readonly OpenSlot[], skipId: string): number {
  return spareWhere(slots, (slot) => slot.id !== skipId);
}

function spareWhere(slots: readonly OpenSlot[], include: (slot: OpenSlot) => boolean): number {
  return slots.reduce((sum, slot) => sum + (include(slot) ? slot.remaining : 0), 0);
}

function markShared(rows: RoleAssignment[]): RoleAssignment[] {
  const counts = new Map<string, number>();
  for (const row of rows) counts.set(row.slotId, (counts.get(row.slotId) ?? 0) + 1);
  return rows.map((row) => ({ ...row, shared: (counts.get(row.slotId) ?? 0) > 1 }));
}

function roleStatus(party: WeddingParty, assignments: readonly RoleAssignment[]): WeddingRoleStatus[] {
  return WEDDING_ROLES.map((role) => {
    const rows = assignments.filter((row) => row.role === role.id);
    const assigned = rows.reduce((sum, row) => sum + row.guests, 0);
    const guests = party[role.id];
    return {
      role: role.id,
      label: role.label,
      guests,
      assigned,
      unassigned: Math.max(0, guests - assigned),
      places: rows.map((row) => `${row.guests} in ${row.place}`),
    };
  });
}

function buildSchedule(scope: LodgingScope, venue: WeddingVenueOption, honestyNote: string): WeddingScheduleBlock[] {
  const houses = housesForScope(scope);
  const checkIn = clockLine(houses, 'checkIn');
  const checkOut = clockLine(houses, 'checkOut');
  const quiet = houses.map((house) => publish(quietHoursSentence(house))).filter(Boolean);
  const ends = [...new Set(quiet.map(quietEnd).filter((value): value is string => Boolean(value)))];
  const morning = ends.length === 1 ? `After ${ends[0]}` : ends.length > 1 ? `After ${ends.join(' / ')}` : 'After quiet hours';
  const dinners = houses.map((house) => `${HOUSE_LABEL[house]} (${kitchenPhrase(house)})`).join('; ');
  const drives = venue.drives.map((drive) => `${drive.houseName} ${drive.minutes} minutes`).join('; ');

  return [
    {
      id: 'friday-welcome',
      day: 'Friday',
      title: 'Welcome dinner and check-in',
      time: checkIn,
      detail: `Check-in is ${checkIn}. Welcome dinner at ${dinners}. It is a seated meal after arrival.`,
    },
    {
      id: 'saturday-morning',
      day: 'Saturday',
      title: 'Hair and makeup in morning light',
      time: morning,
      detail: `${quiet.join(' ')} Hair and makeup wait for morning light, after quiet hours end. Keep that work in the house.`.trim(),
    },
    {
      id: 'saturday-shuttle',
      day: 'Saturday',
      title: `Shuttle to ${venue.name}`,
      time: venue.minutes > 0 ? `${venue.minutes} min from ${venue.leadHouseName}` : `At ${venue.leadHouseName}`,
      detail: `${drives}. ${venue.source}`,
    },
    {
      id: 'sunday-farewell',
      day: 'Sunday',
      title: 'Farewell brunch and checkout',
      time: checkOut,
      detail: `Farewell brunch at the house, finished before checkout at ${checkOut}.`,
    },
    {
      id: 'house-rules',
      day: 'Weekend',
      title: 'House rules and event approval',
      time: 'Read before the weekend',
      detail: honestyNote,
    },
  ];
}

function withBrief(draft: Omit<WeddingPlan, 'brief'>): WeddingPlan {
  return { ...draft, brief: publicBrief(renderBrief(draft)) };
}

function renderBrief(plan: Omit<WeddingPlan, 'brief'>): string {
  const lines = [
    'Utah Mountain Luxury',
    'Wedding weekend lodging brief',
    '',
    `Lodging: ${plan.scopeLabel}`,
    plan.capacityLine,
    `Published beds: ${plan.capacity}`,
    `Overnight guests: ${plan.guests}`,
    `Assigned: ${plan.assignedGuests}`,
    plan.overflowNote,
    '',
    `Venue: ${plan.venueName}`,
    `Closest planning drive: ${plan.venues.find((venue) => venue.id === plan.venueId)?.leadHouseName ?? ''}, ${plan.venues.find((venue) => venue.id === plan.venueId)?.minutes ?? 0} minutes.`,
  ];
  const venue = plan.venues.find((item) => item.id === plan.venueId);
  if (venue) {
    for (const drive of venue.drives) lines.push(`${drive.houseName}: ${drive.minutes} minutes.`);
    lines.push(venue.source);
  }
  lines.push('', 'Rooms');
  if (plan.assignments.length === 0) lines.push('No rooms assigned yet.');
  for (const row of plan.assignments) {
    const held = row.heldBeds > 0 ? ` ${row.heldBeds} beds stay with this role.` : '';
    const shared = row.shared ? ' Shared with another role in this place.' : '';
    lines.push(
      `${roleLabel(row.role)} · ${row.houseName} · ${row.place} (${row.where}) · ${row.guests} guests · this place sleeps ${row.placeSleeps}.${held}${shared}`,
    );
  }
  for (const role of plan.roles) {
    if (role.unassigned > 0) lines.push(`${role.label}: ${role.unassigned} guests are not assigned.`);
  }
  lines.push('', 'Weekend');
  for (const block of plan.schedule) {
    lines.push(`${block.day} · ${block.title} · ${block.time}`);
    lines.push(block.detail);
  }
  return lines.join('\n').trim();
}

function overflowNote(guests: number, unassigned: number, capacity: number): string {
  if (guests < 1) return 'Add the overnight guests for each wedding role.';
  if (unassigned > 0) return `${unassigned} guests are past the published beds (${capacity}). They are not assigned.`;
  return 'Every guest in this plan has a published bed.';
}

function capacityLine(scope: LodgingScope): string {
  if (scope === 'compound') {
    return `The River House sleeps ${SLEEPS.river}. The Ranch House sleeps ${SLEEPS.ranch}. Together they sleep ${SLEEPS_TOGETHER}. The Lindon House sleeps ${SLEEPS.lindon} and is not in this block.`;
  }
  return `${HOUSE_LABEL[scope]} sleeps ${SLEEPS[scope]}.`;
}

function scopeLabel(scope: LodgingScope): string {
  if (scope === 'compound') return 'The River House and The Ranch House';
  return HOUSE_LABEL[scope];
}

function roleLabel(role: WeddingRole): string {
  return WEDDING_ROLES.find((item) => item.id === role)?.label ?? role;
}

function clockLine(houses: readonly HouseId[], field: 'checkIn' | 'checkOut'): string {
  const clocks = houses.map((house) => houseStay(house)[field]);
  if (new Set(clocks).size === 1) return clocks[0] ?? '';
  return houses.map((house) => `${HOUSE_LABEL[house]} ${houseStay(house)[field]}`).join('; ');
}

function quietEnd(sentence: string): string | null {
  return sentence.match(/\bto\s+(\d{1,2}(?::\d{2})?\s*[AP]M)\b/i)?.[1] ?? null;
}

function kitchenPhrase(house: HouseId): string {
  const items = houseProfile(house).amenityGroups.flatMap((group) => group.items);
  const found = items.find((item) => /kitchen/i.test(item));
  return (found && publish(found)) || 'the kitchen';
}

function driveSource(venueId: WeddingVenueId): string {
  if (venueId === 'sundance') {
    const pin = pinById('sundance');
    return publish(`${pin.name} canyon pin. ${pin.corridor}. ${PLANNING_LINE}`) || PLANNING_LINE;
  }
  if (venueId === 'aspen-grove') {
    const pin = pinById('sundance');
    return (
      publish(`${pin.name} canyon pin, plus the climb on SR-92 above the resort. Aspen Grove is not its own canyon-table row. ${PLANNING_LINE}`) ||
      PLANNING_LINE
    );
  }
  if (venueId === 'thanksgiving-point') {
    const origin = originById('siliconslopes');
    return publish(`${origin.label}. Origin ${origin.originQuery}. ${PLANNING_LINE}`) || PLANNING_LINE;
  }
  const pin = pinById('bridal');
  return publish(`${pin.name} pin in lower Provo Canyon. ${pin.corridor}. ${PLANNING_LINE}`) || PLANNING_LINE;
}

function buildSlots(house: HouseId): LodgingSlot[] {
  const detailed = house === 'river' ? riverSlots() : catalogSlots(house);
  const sum = detailed.reduce((total, slot) => total + slot.sleeps, 0);
  if (detailed.length > 0 && sum === SLEEPS[house]) return detailed;
  return [wholeHouseSlot(house)];
}

function riverSlots(): LodgingSlot[] {
  const rooms = houseProfile('river').rooms;
  return RIVER_UNIT_DETAIL.map((unit) => {
    const room = rooms.find((item) => unit.name.toLowerCase().includes(item.name.toLowerCase()));
    const where = room?.where ?? 'The River House';
    const text = `${unit.name} ${where} ${room?.note ?? ''} ${room?.beds ?? ''}`;
    return {
      id: `river:${unit.id}`,
      house: 'river',
      name: unit.name,
      where,
      sleeps: unit.sleeps,
      privacy: privacyScore(text),
      bunk: /bunk/i.test(text),
    };
  });
}

function catalogSlots(house: HouseId): LodgingSlot[] {
  return houseProfile(house).rooms.flatMap((room) => {
    const sleeps = roomSleeps(room.name, room.beds);
    if (sleeps === null) return [];
    const text = `${room.name} ${room.where} ${room.note ?? ''} ${room.beds}`;
    return [
      {
        id: `${house}:${slug(room.name)}`,
        house,
        name: room.name,
        where: room.where,
        sleeps,
        privacy: privacyScore(text),
        bunk: /bunk/i.test(text),
      },
    ];
  });
}

function wholeHouseSlot(house: HouseId): LodgingSlot {
  return {
    id: `${house}:whole`,
    house,
    name: HOUSE_LABEL[house],
    where: publish(houseProfile(house).setting) || HOUSE_LABEL[house],
    sleeps: SLEEPS[house],
    privacy: 0,
    bunk: false,
  };
}

function roomSleeps(name: string, beds: string): number | null {
  if (/^baths?$/i.test(name.trim())) return null;
  if (/\bbaths?\b/i.test(beds) && !/\b(king|queen|bunk|futon|sofa)\b/i.test(beds)) return null;
  const sleeps = bedsIn(beds);
  return sleeps > 0 ? sleeps : null;
}

function bedsIn(beds: string): number {
  const pattern = /(\d+)\s+(king|queen|full|twin)(\s+bunks?|\s+sofa(?:\s+bed)?|\s+futon)?/gi;
  let total = 0;
  for (const match of beds.matchAll(pattern)) {
    const count = Number(match[1]);
    const kind = match[2] ?? '';
    const suffix = match[3] ?? '';
    if (!Number.isInteger(count) || count < 1) continue;
    total += /bunk/i.test(suffix) ? count * 2 : kind === 'twin' ? count : count * 2;
  }
  return total;
}

function privacyScore(text: string): number {
  const line = text.toLowerCase();
  let score = 0;
  if (line.includes('most private')) score += 80;
  if (/apart|detached|kitchenette|own bath/.test(line)) score += 50;
  if (/over the garage|garage suite/.test(line)) score += 36;
  if (line.includes('master')) score += 28;
  if (line.includes('suite')) score += 12;
  if (/main lodge|main house/.test(line)) score += 14;
  if (line.includes('bunk')) score -= 24;
  if (/futon|living room/.test(line)) score -= 18;
  return score;
}

function readParty(party: WeddingParty): WeddingParty | null {
  if (!party || typeof party !== 'object') return null;
  const next = blankParty();
  for (const role of WEDDING_ROLES) {
    const value = party[role.id];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > MAX_ROLE_GUESTS) return null;
    next[role.id] = value;
  }
  return next;
}

function pinById(id: string) {
  const pin = CANYON_PINS.find((item) => item.id === id);
  if (!pin) throw new Error(`Missing canyon pin: ${id}`);
  return pin;
}

function originById(id: string) {
  const origin = TRAVEL_ORIGINS.find((item) => item.id === id);
  if (!origin) throw new Error(`Missing travel origin: ${id}`);
  return origin;
}

function houseRank(house: HouseId): number {
  if (house === 'river') return 0;
  if (house === 'ranch') return 1;
  return 2;
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function publish(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line || UNSAFE.test(line)) return '';
  return line;
}

function publicBrief(text: string): string {
  return text
    .split('\n')
    .filter((line) => line.trim().length === 0 || !UNSAFE.test(line))
    .join('\n')
    .trim();
}
