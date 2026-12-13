import { houseProfile } from './house-catalog';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL, type RiverUnitId } from './river-units';

/**
 * Reunion bedroom chart for one house, or for River and Ranch together.
 *
 * Sleep caps are read from `SLEEPS`, `SLEEPS_TOGETHER`, and `RIVER_UNIT_DETAIL`.
 * Room names, floors, and the casita come from `houseProfile`. River bedrooms are
 * one slot per published wing bedroom, and the wing sleep count is split across
 * those bedrooms only — a full chart never adds a bed the listing did not publish.
 * The share string is a URL hash. Nothing is written to a server.
 */

export const ACCESS_PRIORITIES = ['open', 'grandparents', 'couples', 'kids'] as const;
export type AccessPriority = (typeof ACCESS_PRIORITIES)[number];

export const PRIORITY_LABEL: Record<AccessPriority, string> = {
  open: 'Open',
  grandparents: 'Grandparents / minimal stairs',
  couples: 'Couples',
  kids: 'Kids / cousins',
};

export type RoomScope = HouseId | 'together';

export type RoomBadgeId = 'main-floor' | 'casita' | 'wing' | 'upper' | 'lower' | 'published';

export type RoomSlot = {
  id: string;
  house: HouseId;
  name: string;
  beds: string;
  where: string;
  wingId: RiverUnitId | null;
  wing: string | null;
  note: string;
  capacity: number;
  mainFloor: boolean;
  casita: boolean;
  bunks: boolean;
};

export type RoomAssignment = {
  label: string;
  count: number;
  priority: AccessPriority;
};

export type RoomPlan = {
  scope: RoomScope;
  reunion: string;
  assignments: Record<string, RoomAssignment>;
};

export type RoomNote = {
  id: string;
  tone: 'warn' | 'note';
  message: string;
};

export type CapacityReport = {
  scope: RoomScope;
  cap: number;
  headcount: number;
  over: boolean;
  overBy: number;
  warning: string | null;
  summary: string;
  roomNotes: readonly RoomNote[];
};

export type RoomGroup = {
  key: string;
  title: string;
  slots: RoomSlot[];
};

const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const PRIORITY_CODE: Record<AccessPriority, string> = {
  open: 'o',
  grandparents: 'g',
  couples: 'c',
  kids: 'k',
};

const CODE_PRIORITY: Record<string, AccessPriority> = {
  o: 'open',
  g: 'grandparents',
  c: 'couples',
  k: 'kids',
};

const HASH_VERSION = 'ra1';
const LABEL_MAX = 48;
const SLEEPER_WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'] as const;
const COUPLE = sleeperWord('two');

const PRICE = '$';
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const SECRET = /door\s*codes?|wi-?fi|passwords?/gi;
const BOOKING = /book now|instantly book/gi;
const PERCENT = /\b\d+(?:\.\d+)?\s*%/g;
const MONEY = /\$\d[\d,]*(?:\.\d+)?/g;

export function isRoomScope(value: unknown): value is RoomScope {
  return value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together';
}

export function isAccessPriority(value: unknown): value is AccessPriority {
  return value === 'open' || value === 'grandparents' || value === 'couples' || value === 'kids';
}

export function scopeChoices(): Array<{ id: RoomScope; label: string }> {
  return [
    { id: 'river', label: HOUSE_LABEL.river },
    { id: 'ranch', label: HOUSE_LABEL.ranch },
    { id: 'lindon', label: HOUSE_LABEL.lindon },
    { id: 'together', label: `${HOUSE_LABEL.river} and ${HOUSE_LABEL.ranch}` },
  ];
}

/** Published overnight cap. River uses the lower of the house total and the wing table. */
export function publishedSleepCap(scope: RoomScope): number {
  const clean = normalizeScope(scope);
  if (clean === 'together') return SLEEPS_TOGETHER;
  if (clean === 'river') return riverCap();
  return SLEEPS[clean];
}

/** Input ceiling above the published cap, so an over-full room can still be flagged. */
export function assignmentCeiling(scope: RoomScope): number {
  const clean = normalizeScope(scope);
  return publishedSleepCap(clean) + Math.max(1, roomSlots(clean).length);
}

export function roomSlots(scope: RoomScope): RoomSlot[] {
  const clean = normalizeScope(scope);
  if (clean === 'together') return [...riverSlots(), ...catalogSlots('ranch')];
  if (clean === 'river') return riverSlots();
  return catalogSlots(clean);
}

export function slotBadge(slot: RoomSlot): { id: RoomBadgeId; label: string } {
  if (slot.mainFloor) return { id: 'main-floor', label: 'Main floor' };
  if (slot.casita) return { id: 'casita', label: 'Detached casita' };
  if (slot.wing) return { id: 'wing', label: slot.wing.replace(/^River\s+/i, '') };
  if (/upper/i.test(slot.where)) return { id: 'upper', label: 'Upper level' };
  if (/lower|basement|downstairs/i.test(`${slot.where} ${slot.name}`)) return { id: 'lower', label: 'Lower level' };
  return { id: 'published', label: slot.where };
}

export function groupRoomSlots(slots: readonly RoomSlot[]): RoomGroup[] {
  const groups: RoomGroup[] = [];
  for (const slot of slots) {
    const key = slot.wingId ? `${slot.house}:${slot.wingId}` : `${slot.house}:${slot.where}`;
    const title = slot.wing ?? `${HOUSE_LABEL[slot.house]} · ${slot.where}`;
    const found = groups.find((group) => group.key === key);
    if (found) found.slots.push(slot);
    else groups.push({ key, title, slots: [slot] });
  }
  return groups;
}

export function mainFloorBrief(scope: RoomScope): string {
  const clean = normalizeScope(scope);
  const slots = roomSlots(clean);
  const lines: string[] = [];
  for (const house of housesInScope(clean)) {
    const mine = slots.filter((slot) => slot.house === house);
    const main = mine.filter((slot) => slot.mainFloor);
    const casitas = mine.filter((slot) => slot.casita);
    if (main.length > 0) {
      lines.push(`${HOUSE_LABEL[house]} main floor: ${main.map((slot) => slot.name).join(', ')}.`);
    } else {
      const story = houseProfile(house).story.find((paragraph) => /main floor/i.test(paragraph)) ?? '';
      const published = scrubText(story);
      lines.push(
        published
          ? `${HOUSE_LABEL[house]} does not publish a main-floor bedroom. ${published}`
          : `${HOUSE_LABEL[house]} does not publish a main-floor bedroom.`,
      );
    }
    if (casitas.length > 0) {
      lines.push(
        `${HOUSE_LABEL[house]} detached casita: ${casitas.map((slot) => `${slot.name} (${slot.where})`).join(', ')}.`,
      );
    }
    if (house === 'river') {
      const wings = [...new Set(mine.map((slot) => slot.wing).filter((wing): wing is string => Boolean(wing)))];
      if (wings.length > 0) lines.push(`Wings stay separate: ${wings.join(', ')}.`);
    }
  }
  return scrubText(lines.join(' '));
}

export function blankRoomPlan(scope: RoomScope, reunion = ''): RoomPlan {
  return {
    scope: normalizeScope(scope),
    reunion: cleanLabel(reunion, true),
    assignments: {},
  };
}

export function withAssignment(plan: RoomPlan, slotId: string, patch: Partial<RoomAssignment>): RoomPlan {
  if (!roomSlots(plan.scope).some((slot) => slot.id === slotId)) return plan;
  const current = plan.assignments[slotId] ?? { label: '', count: 0, priority: 'open' as const };
  const next: RoomAssignment = {
    label: patch.label !== undefined ? cleanLabel(patch.label, false) : current.label,
    count: patch.count !== undefined ? clampCount(patch.count, assignmentCeiling(plan.scope)) : current.count,
    priority: patch.priority !== undefined && isAccessPriority(patch.priority) ? patch.priority : current.priority,
  };
  const assignments = { ...plan.assignments };
  if (!cleanLabel(next.label, true) && next.count === 0 && next.priority === 'open') delete assignments[slotId];
  else assignments[slotId] = next;
  return { ...plan, assignments };
}

export function setRoomScope(plan: RoomPlan, scope: RoomScope): RoomPlan {
  const next = normalizeScope(scope);
  if (next === plan.scope) return plan;
  const ceiling = assignmentCeiling(next);
  const ids = new Set(roomSlots(next).map((slot) => slot.id));
  const assignments: Record<string, RoomAssignment> = {};
  for (const [id, value] of Object.entries(plan.assignments)) {
    if (!ids.has(id)) continue;
    const label = cleanLabel(value.label, true);
    const count = clampCount(value.count, ceiling);
    const priority = isAccessPriority(value.priority) ? value.priority : 'open';
    if (!label && count === 0 && priority === 'open') continue;
    assignments[id] = { label, count, priority };
  }
  return { scope: next, reunion: cleanLabel(plan.reunion, true), assignments };
}

export function assessRoomPlan(plan: RoomPlan): CapacityReport {
  const scope = normalizeScope(plan.scope);
  const slots = roomSlots(scope);
  const cap = publishedSleepCap(scope);
  const roomNotes: RoomNote[] = [];
  let headcount = 0;
  const mainByHouse = new Map<HouseId, string[]>();
  for (const slot of slots) {
    if (!slot.mainFloor) continue;
    const list = mainByHouse.get(slot.house) ?? [];
    list.push(slot.name);
    mainByHouse.set(slot.house, list);
  }

  for (const slot of slots) {
    const assignment = plan.assignments[slot.id];
    if (!assignment) continue;
    const count = wholeCount(assignment.count);
    if (count === null) continue;
    headcount += count;
    const priority = isAccessPriority(assignment.priority) ? assignment.priority : 'open';
    if (count > slot.capacity) {
      roomNotes.push({
        id: slot.id,
        tone: 'warn',
        message: `${slot.name} is published for ${slot.capacity}. This chart assigns ${count} and does not add a bed.`,
      });
    }
    if (priority === 'grandparents' && !slot.mainFloor) {
      roomNotes.push({ id: slot.id, tone: 'warn', message: stairMessage(slot, slots, mainByHouse) });
    }
    if (priority === 'kids' && slot.bunks) {
      roomNotes.push({
        id: slot.id,
        tone: 'note',
        message: `${slot.name} is published with bunks, a fit for kids and cousins.`,
      });
    }
    if (priority === 'couples' && slot.bunks) {
      roomNotes.push({
        id: slot.id,
        tone: 'note',
        message: `${slot.name} is tagged for a couple and is published with bunks.`,
      });
    }
  }

  const overBy = headcount > cap ? headcount - cap : 0;
  const warning = overBy > 0 ? `${assignSentence(headcount)} ${capSentence(scope, cap)} No extra bed is added.` : null;
  return {
    scope,
    cap,
    headcount,
    over: overBy > 0,
    overBy,
    warning,
    summary: warning ?? (headcount === 0 ? 'No overnight count is assigned yet.' : 'The assigned overnight count fits the published sleep cap.'),
    roomNotes,
  };
}

export function familyRoomChart(plan: RoomPlan): string {
  const scope = normalizeScope(plan.scope);
  const slots = roomSlots(scope);
  const report = assessRoomPlan({ ...plan, scope });
  const reunion = cleanLabel(plan.reunion, true);
  const lines: string[] = ['Family Room Chart'];
  if (reunion) lines.push(reunion);
  lines.push(scopeHeading(scope));
  lines.push(`Published sleep cap: ${report.cap}`);
  lines.push(`Assigned overnight: ${report.headcount}`);
  lines.push(report.summary);
  const brief = mainFloorBrief(scope);
  if (brief) lines.push(brief);
  lines.push('');

  for (const group of groupRoomSlots(slots)) {
    lines.push(group.title);
    for (const slot of group.slots) {
      const assignment = plan.assignments[slot.id];
      const label = assignment ? cleanLabel(assignment.label, true) : '';
      const count = assignment ? (wholeCount(assignment.count) ?? 0) : 0;
      const priority = assignment && isAccessPriority(assignment.priority) ? assignment.priority : 'open';
      const who = label ? `${label} — ${count} — ${PRIORITY_LABEL[priority]}` : 'Open';
      const badge = slotBadge(slot).label;
      lines.push(`- ${slot.name} — ${slot.beds} — ${slot.where} — published for ${slot.capacity} — ${badge}: ${who}`);
      if (slot.note) lines.push(`  ${cleanLabel(slot.note, true)}`);
      for (const note of report.roomNotes) {
        if (note.id === slot.id) lines.push(`  ${note.message}`);
      }
    }
    lines.push('');
  }

  if (scope === 'together') {
    lines.push(`${HOUSE_LABEL.lindon} sleeps ${SLEEPS.lindon}. It is a separate house and is not in this chart.`);
  }
  lines.push('Planning chart only. It does not hold a date or confirm a stay.');
  return `${scrubChart(lines.join('\n'))}\n`;
}

export function chartSafetyIssues(text: string): string[] {
  const issues: string[] = [];
  if (text.includes(PRICE)) issues.push('price');
  if (PHONE.test(text)) issues.push('phone');
  if (SECRET.test(text)) issues.push('secret');
  if (BOOKING.test(text)) issues.push('booking');
  if (PERCENT.test(text)) issues.push('percent');
  SECRET.lastIndex = 0;
  BOOKING.lastIndex = 0;
  PERCENT.lastIndex = 0;
  return issues;
}

export function encodeRoomPlanHash(plan: RoomPlan): string {
  const scope = normalizeScope(plan.scope);
  const ceiling = assignmentCeiling(scope);
  const known = new Set(roomSlots(scope).map((slot) => slot.id));
  const parts: string[] = [];
  for (const slot of roomSlots(scope)) {
    if (!known.has(slot.id)) continue;
    const raw = plan.assignments[slot.id];
    if (!raw) continue;
    const label = cleanLabel(raw.label, true);
    const count = clampCount(raw.count, ceiling);
    const priority = isAccessPriority(raw.priority) ? raw.priority : 'open';
    if (!label && count === 0 && priority === 'open') continue;
    parts.push([slot.id, PRIORITY_CODE[priority], String(count), encodeToken(label)].join('~'));
  }
  return [HASH_VERSION, scope, encodeToken(cleanLabel(plan.reunion, true)), parts.join(';')].join('.');
}

export function decodeRoomPlanHash(fragment: string | null | undefined): RoomPlan | null {
  if (typeof fragment !== 'string') return null;
  const text = fragment.trim().replace(/^#/, '');
  if (!text) return null;
  const pieces = text.split('.');
  if (pieces.length < 4 || pieces[0] !== HASH_VERSION) return null;
  const scope = pieces[1];
  if (!isRoomScope(scope)) return null;
  const reunion = cleanLabel(safeDecode(pieces[2] ?? ''), true);
  const body = pieces.slice(3).join('.');
  const known = new Set(roomSlots(scope).map((slot) => slot.id));
  const ceiling = assignmentCeiling(scope);
  const assignments: Record<string, RoomAssignment> = {};
  if (body) {
    for (const segment of body.split(';')) {
      if (!segment) continue;
      const bits = segment.split('~');
      if (bits.length < 4) continue;
      const id = bits[0] ?? '';
      if (!known.has(id)) continue;
      const priority = CODE_PRIORITY[bits[1] ?? ''];
      if (!priority) continue;
      const count = parseCount(bits[2] ?? '', ceiling);
      if (count === null) continue;
      const label = cleanLabel(safeDecode(bits.slice(3).join('~')), true);
      if (!label && count === 0 && priority === 'open') continue;
      assignments[id] = { label, count, priority };
    }
  }
  return { scope, reunion, assignments };
}

function riverCap(): number {
  const wings = RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.sleeps, 0);
  return Math.min(SLEEPS.river, wings);
}

function riverSlots(): RoomSlot[] {
  const units = [...RIVER_UNIT_DETAIL].sort((a, b) => b.sleeps - a.sleeps || a.name.localeCompare(b.name));
  const slots: RoomSlot[] = [];
  for (const unit of units) {
    const capacities = splitWing(unit.sleeps, unit.bedrooms);
    const where = riverWhere(unit.name);
    const base = capacities[0] ?? 0;
    capacities.forEach((capacity, index) => {
      const only = capacities.length === 1;
      const last = index === capacities.length - 1;
      const short = wingShort(unit.name);
      slots.push({
        id: `${unit.id}-${index + 1}`,
        house: 'river',
        name: only ? short : `${short} bedroom ${index + 1}`,
        beds: only
          ? `${countNoun(unit.bedrooms, 'bedroom')} · ${countNoun(unit.beds, 'bed')} · ${countNoun(unit.baths, 'bath')}`
          : `Bedroom ${index + 1} of ${unit.bedrooms}`,
        where,
        wingId: unit.id,
        wing: unit.name,
        note: last && capacity > base ? 'The extra sleepers published for this wing are in this bedroom. No bedroom is added.' : '',
        capacity,
        mainFloor: mainFloorText(where, short, ''),
        casita: false,
        bunks: false,
      });
    });
  }
  return slots;
}

function catalogSlots(house: HouseId): RoomSlot[] {
  if (house === 'river') return [];
  return houseProfile(house).rooms.flatMap((room) => {
    if (!isSleepingPlace(room.name, room.beds)) return [];
    const note = room.note ?? '';
    return [
      {
        id: `${house}-${slug(room.name)}`,
        house,
        name: room.name,
        beds: room.beds,
        where: room.where,
        wingId: null,
        wing: null,
        note,
        capacity: sleepersInBeds(room.beds, note),
        mainFloor: mainFloorText(room.where, room.name, note),
        casita: casitaText(room.where, room.name, note),
        bunks: bunkText(room.beds, note),
      },
    ];
  });
}

function splitWing(sleeps: number, bedrooms: number): number[] {
  if (!Number.isInteger(bedrooms) || bedrooms < 1) return [];
  if (!Number.isInteger(sleeps) || sleeps < 0) return Array.from({ length: bedrooms }, () => 0);
  const base = Math.floor(sleeps / bedrooms);
  const remainder = sleeps - base * bedrooms;
  const caps = Array.from({ length: bedrooms }, () => base);
  caps[bedrooms - 1] = base + remainder;
  return caps;
}

function riverWhere(unitName: string): string {
  const short = wingShort(unitName);
  const room = houseProfile('river').rooms.find((item) => item.name === short);
  const where = room?.where?.trim() ?? '';
  return where || short;
}

function wingShort(name: string): string {
  return name.replace(/^River\s+/i, '').trim();
}

function isSleepingPlace(name: string, beds: string): boolean {
  if (/^baths?$/i.test(name.trim())) return false;
  if (/whole house/i.test(name)) return false;
  return /(king|queen|twin|bunk|futon|sofa|\bbed\b)/i.test(beds);
}

function sleepersInBeds(beds: string, note: string): number {
  const named = note.match(/\bsleeps\s+(one|two|three|four|five|six|seven|eight)\b/i);
  if (named?.[1]) {
    const fromNote = sleeperWord(named[1]);
    if (fromNote > 0) return fromNote;
  }
  let total = 0;
  for (const match of beds.matchAll(/(\d+)\s+twin bunks?\b/gi)) {
    const parsed = Number(match[1]);
    if (Number.isInteger(parsed) && parsed > 0) total += parsed * COUPLE;
  }
  const withoutBunks = beds.replace(/(\d+)\s+twin bunks?\b/gi, ' ');
  for (const match of withoutBunks.matchAll(/(\d+)\s+(king|queen|sofa bed|futon|double)\b/gi)) {
    const parsed = Number(match[1]);
    if (Number.isInteger(parsed) && parsed > 0) total += parsed * COUPLE;
  }
  return total;
}

function sleeperWord(word: string): number {
  const index = SLEEPER_WORDS.indexOf(word.toLowerCase() as (typeof SLEEPER_WORDS)[number]);
  if (index < 0) return 0;
  return index + 1;
}

function mainFloorText(where: string, name: string, note: string): boolean {
  return /main level|main floor/i.test(`${where} ${name} ${note}`);
}

function casitaText(where: string, name: string, note: string): boolean {
  return /\bcasita\b/i.test(`${where} ${name} ${note}`);
}

function bunkText(beds: string, note: string): boolean {
  return /\bbunks?\b/i.test(`${beds} ${note}`);
}

function stairMessage(slot: RoomSlot, slots: readonly RoomSlot[], mainByHouse: ReadonlyMap<HouseId, string[]>): string {
  const here = mainByHouse.get(slot.house) ?? [];
  if (slot.casita) {
    return `${slot.name} is tagged for grandparents / minimal stairs. It is published as a detached casita (${slot.where}), not as a main-floor bedroom.`;
  }
  if (here.length > 0) {
    return `${slot.name} is tagged for grandparents / minimal stairs. Published main-floor rooms here: ${here.join(', ')}.`;
  }
  const other = slots.find((item) => item.mainFloor);
  if (other) {
    const names = (mainByHouse.get(other.house) ?? [other.name]).join(', ');
    return `${slot.name} is tagged for grandparents / minimal stairs. ${HOUSE_LABEL[slot.house]} does not publish a main-floor bedroom. ${HOUSE_LABEL[other.house]} does: ${names}.`;
  }
  return `${slot.name} is tagged for grandparents / minimal stairs. This listing does not publish a main-floor bedroom.`;
}

function housesInScope(scope: RoomScope): HouseId[] {
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

function scopeHeading(scope: RoomScope): string {
  if (scope === 'together') return `${HOUSE_LABEL.river} and ${HOUSE_LABEL.ranch}`;
  return HOUSE_LABEL[scope];
}

function capSentence(scope: RoomScope, cap: number): string {
  if (scope === 'together') return `${scopeHeading(scope)} together sleep ${cap}.`;
  return `${scopeHeading(scope)} sleeps ${cap}.`;
}

function assignSentence(headcount: number): string {
  return `This chart assigns ${headcount}.`;
}

function normalizeScope(value: RoomScope): RoomScope {
  return isRoomScope(value) ? value : 'river';
}

function wholeCount(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) return null;
  return value;
}

function clampCount(value: number, ceiling: number): number {
  const count = wholeCount(value);
  if (count === null) return 0;
  if (count > ceiling) return ceiling;
  return count;
}

function parseCount(raw: string, ceiling: number): number | null {
  if (!/^\d{1,4}$/.test(raw)) return null;
  return clampCount(Number(raw), ceiling);
}

function countNoun(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function cleanLabel(raw: string, trim: boolean): string {
  const stripped = raw
    .replace(/[\u0000-\u001f]/g, ' ')
    .replace(/[|;~#]/g, ' ')
    .replace(MONEY, '')
    .replaceAll(PRICE, '')
    .replace(PHONE, '')
    .replace(SECRET, '')
    .replace(BOOKING, '')
    .replace(PERCENT, '');
  SECRET.lastIndex = 0;
  BOOKING.lastIndex = 0;
  PERCENT.lastIndex = 0;
  const collapsed = stripped.replace(/[ ]{2,}/g, ' ');
  const next = trim ? collapsed.trim() : collapsed.replace(/^\s+/, '');
  return next.slice(0, LABEL_MAX);
}

function scrubText(text: string): string {
  return scrubChart(text).replace(/\n+/g, ' ').trim();
}

function scrubChart(text: string): string {
  return text
    .split('\n')
    .map((line) =>
      line
        .replace(MONEY, '')
        .replaceAll(PRICE, '')
        .replace(PHONE, '')
        .replace(SECRET, '')
        .replace(BOOKING, '')
        .replace(PERCENT, '')
        .replace(/[ ]{2,}/g, ' ')
        .trimEnd(),
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function encodeToken(value: string): string {
  return encodeURIComponent(value).replace(/[.~]/g, (char) => (char === '.' ? '%2E' : '%7E'));
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return '';
  }
}
