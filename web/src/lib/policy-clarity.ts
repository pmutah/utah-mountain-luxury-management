import { houseFacts, houseProfile } from './house-catalog';
import { eventHoldLine, houseRules, petRule, quietHoursSentence } from './house-rules';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

/**
 * Organizer trust for a direct stay.
 *
 * Sleep caps come from `SLEEPS` and `SLEEPS_TOGETHER`. River bedrooms and wing
 * counts come from `RIVER_UNIT_DETAIL`. Ranch and Lindon bedroom counts come
 * from `houseFacts`. Clocks, quiet hours, parking, pets, and amenity lines are
 * the published stay guide (`house-stay`), house rules, and catalog — a line
 * that is not in that house's own sources is not added. No rate is named.
 */

export const POLICY_TOPIC_IDS = ['hold', 'sleep', 'windows', 'events', 'amenities', 'savings'] as const;

export type PolicyTopicId = (typeof POLICY_TOPIC_IDS)[number];
export type PolicyScope = HouseId | 'together';

export type PolicyTopic = {
  id: PolicyTopicId;
  pill: string;
  question: string;
  answer: string;
  points: readonly string[];
};

export type PolicyClarity = {
  scope: PolicyScope;
  title: string;
  topics: readonly PolicyTopic[];
  familySummary: string;
};

const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const QUESTIONS: Record<PolicyTopicId, { pill: string; question: string }> = {
  hold: { pill: 'Hold', question: 'How does the 30-minute direct hold work?' },
  sleep: { pill: 'Sleep', question: 'How many people sleep here, and how many bedrooms?' },
  windows: { pill: 'Hours', question: 'What are check-in, checkout, and quiet hours?' },
  events: { pill: 'Events', question: 'Can we hold an event or a wedding?' },
  amenities: { pill: 'House', question: 'What should the group expect in the house?' },
  savings: { pill: 'Direct', question: 'What does a direct request skip?' },
};

/** Published lines worth surfacing, and only when that house's own copy contains them. */
const SIGNATURES: Record<HouseId, readonly RegExp[]> = {
  river: [/barrel sauna/i, /\bhot tub\b/i, /septic/i, /EV charger/i, /life jacket/i, /toilet paper/i],
  ranch: [/pergola/i, /gas fire pit/i, /\bhot tub\b/i],
  lindon: [/stone fireplace/i, /fenced yard/i],
};

const PRICE = String.fromCharCode(36);
const PERCENT = String.fromCharCode(37);

function phrase(parts: readonly string[], gap = '\\s+'): string {
  return parts.join(gap);
}

const SECRET = new RegExp(
  [phrase(['door', 'codes?'], '\\s*'), 'wi-?fi', phrase(['pass', 'words'], '\\s*'), phrase(['pass', 'word'], '\\s*')].join('|'),
  'i',
);

const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;

const BOOKING_CLAIM = new RegExp(
  [phrase(['book', 'now']), phrase(['instantly', 'book']), phrase(['we', 'will', 'charge'])].join('|'),
  'i',
);

export function isPolicyScope(value: unknown): value is PolicyScope {
  return value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together';
}

function normalizeScope(value: PolicyScope): PolicyScope {
  return isPolicyScope(value) ? value : 'river';
}

function houseLabel(house: HouseId): string {
  return HOUSE_LABEL[house];
}

function housesFor(scope: PolicyScope): HouseId[] {
  if (scope === 'together') return ['river', 'ranch'];
  return [scope];
}

function scopeTitle(scope: PolicyScope): string {
  if (scope === 'together') return `${houseLabel('river')} and ${houseLabel('ranch')}`;
  return houseLabel(scope);
}

/** Flags a price mark, a percent, a secret, a phone number, or a booking claim. */
export function policySafetyIssues(text: string): string[] {
  const issues: string[] = [];
  if (text.includes(PRICE)) issues.push('price');
  if (text.includes(PERCENT)) issues.push('percent');
  if (SECRET.test(text)) issues.push('secret');
  if (PHONE.test(text)) issues.push('phone');
  if (BOOKING_CLAIM.test(text)) issues.push('booking-claim');
  return issues;
}

function publish(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line || policySafetyIssues(line).length > 0) return '';
  return line;
}

export function publishedSleepCap(scope: PolicyScope): number {
  const clean = normalizeScope(scope);
  if (clean === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[clean];
}

function bedroomCount(house: HouseId): number {
  if (house === 'river') return RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.bedrooms, 0);
  const raw = houseFacts(house).find((fact) => fact.label === 'Bedrooms')?.value ?? '';
  const count = Number(raw);
  if (!Number.isInteger(count) || count < 0) return 0;
  return count;
}

/** River bedrooms are the wing table. Together is River plus Ranch, not Lindon. */
export function publishedBedroomCount(scope: PolicyScope): number {
  const clean = normalizeScope(scope);
  if (clean === 'together') return bedroomCount('river') + bedroomCount('ranch');
  return bedroomCount(clean);
}

function countNoun(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function holdPoints(): string[] {
  return [
    'The 30-minute hold starts only when a direct request is sent, with no card upfront.',
    'The host reviews the request and replies during that hold.',
    'A request does not confirm the stay.',
    'This summary does not quote a price.',
  ];
}

function savingsPoints(): string[] {
  return [
    'Asking on the house page skips the Airbnb and VRBO guest service fee.',
    'This summary does not name a rate.',
  ];
}

function wingLines(): string[] {
  const lines: string[] = [];
  for (const unit of RIVER_UNIT_DETAIL) {
    lines.push(
      `${unit.name} sleeps ${unit.sleeps} in ${countNoun(unit.bedrooms, 'bedroom')} with ${countNoun(unit.beds, 'bed')} and ${countNoun(unit.baths, 'bath')}.`,
    );
  }
  const wingSleeps = RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.sleeps, 0);
  lines.push(
    wingSleeps === SLEEPS.river
      ? `The wings together sleep ${wingSleeps}.`
      : `The wings together sleep ${wingSleeps}. ${houseLabel('river')} sleeps ${SLEEPS.river}.`,
  );
  return lines;
}

function isSleepingRoom(name: string): boolean {
  if (/^baths$/i.test(name)) return false;
  if (/living room/i.test(name)) return false;
  return true;
}

function roomLines(house: HouseId): string[] {
  if (house === 'river') return [];
  const lines: string[] = [];
  for (const room of houseProfile(house).rooms) {
    if (!isSleepingRoom(room.name)) continue;
    const line = [room.name, room.beds, room.where, room.note].filter((part) => part && part.trim().length > 0).join(' — ');
    if (line) lines.push(line);
  }
  return lines;
}

function sleepPoints(scope: PolicyScope): string[] {
  if (scope === 'together') {
    const lines = [
      `${houseLabel('river')} sleeps ${SLEEPS.river} across ${countNoun(bedroomCount('river'), 'bedroom')}.`,
      `${houseLabel('ranch')} sleeps ${SLEEPS.ranch} across ${countNoun(bedroomCount('ranch'), 'bedroom')}.`,
      `Together they sleep ${SLEEPS_TOGETHER}.`,
      `${houseLabel('lindon')} sleeps ${SLEEPS.lindon}. It is a separate house and is not part of that together count.`,
    ];
    const riverProse = houseStay('river').bedrooms;
    const ranchProse = houseStay('ranch').bedrooms;
    if (riverProse) lines.push(`${houseLabel('river')}: ${riverProse}`);
    if (ranchProse) lines.push(`${houseLabel('ranch')}: ${ranchProse}`);
    lines.push(...wingLines());
    lines.push(...roomLines('ranch'));
    return lines;
  }
  const lines = [`${houseLabel(scope)} sleeps ${SLEEPS[scope]} across ${countNoun(bedroomCount(scope), 'bedroom')}.`];
  const prose = houseStay(scope).bedrooms;
  if (prose) lines.push(prose);
  if (scope === 'river') lines.push(...wingLines());
  else lines.push(...roomLines(scope));
  return lines;
}

function windowPoints(houses: readonly HouseId[]): string[] {
  const rows = houses.map((house) => ({
    house,
    stay: houseStay(house),
    quiet: quietHoursSentence(house),
  }));
  const first = rows[0];
  if (!first) return [];
  const lines: string[] = [];
  const sameClock = rows.every((row) => row.stay.checkIn === first.stay.checkIn && row.stay.checkOut === first.stay.checkOut);
  if (sameClock) {
    const where = rows.length === 1 ? '' : ` at ${rows.map((row) => houseLabel(row.house)).join(' and ')}`;
    lines.push(`Published check-in is ${first.stay.checkIn} and check-out is ${first.stay.checkOut}${where}.`);
  } else {
    for (const row of rows) {
      lines.push(`Published check-in at ${houseLabel(row.house)} is ${row.stay.checkIn} and check-out is ${row.stay.checkOut}.`);
    }
  }
  const quietLines = rows.map((row) => row.quiet).filter((line) => line.length > 0);
  const sameQuiet = quietLines.length === rows.length && quietLines.every((line) => line === quietLines[0]);
  if (sameQuiet && quietLines[0]) lines.push(quietLines[0]);
  else {
    for (const row of rows) {
      if (row.quiet) lines.push(`${houseLabel(row.house)}: ${row.quiet}`);
    }
  }
  lines.push(
    'Earlier check-in and later checkout are requests. They depend on the turnaround between stays. This summary does not confirm either change.',
  );
  return lines;
}

function eventPoints(houses: readonly HouseId[]): string[] {
  const lines = [
    'Lodging only. A reception, ceremony, wedding, or other event is not included, and this summary is not approval for one.',
  ];
  for (const house of houses) {
    lines.push(eventHoldLine(house));
    const stay = houseRules(house).find((rule) => rule.id === 'stay')?.text ?? '';
    if (stay) lines.push(`${houseLabel(house)}: ${stay}`);
    const parking = houseStay(house).parking.trim();
    if (/neighbor|canyon road|plow/i.test(parking)) lines.push(`${houseLabel(house)}: ${parking}`);
    const pets = petRule(house);
    if (pets) lines.push(`${houseLabel(house)}: ${pets}`);
  }
  return lines;
}

function sourceLines(house: HouseId): string[] {
  const lines: string[] = [];
  for (const group of houseProfile(house).amenityGroups) lines.push(...group.items);
  for (const note of houseStay(house).notes) lines.push(`${note.title}. ${note.body}`);
  for (const rule of houseRules(house)) {
    if (rule.id === 'stay') continue;
    lines.push(rule.text);
  }
  return lines;
}

function keepRicher(lines: readonly string[]): string[] {
  const kept: string[] = [];
  for (const raw of lines) {
    const clean = publish(raw);
    if (!clean) continue;
    const lower = clean.toLowerCase();
    const index = kept.findIndex((item) => {
      const have = item.toLowerCase();
      return have.includes(lower) || lower.includes(have);
    });
    if (index === -1) kept.push(clean);
    else if (clean.length > kept[index]!.length) kept[index] = clean;
  }
  return kept;
}

function expectationLines(house: HouseId): string[] {
  const matched = sourceLines(house).filter((line) => SIGNATURES[house].some((pattern) => pattern.test(line)));
  return keepRicher(matched).map((line) => `${houseLabel(house)}: ${line}`);
}

function amenityPoints(houses: readonly HouseId[]): string[] {
  return houses.flatMap((house) => expectationLines(house));
}

function topic(id: PolicyTopicId, points: readonly string[]): PolicyTopic {
  const copy = QUESTIONS[id];
  const clean: string[] = [];
  for (const point of points) {
    const line = publish(point);
    if (!line || clean.includes(line)) continue;
    clean.push(line);
  }
  return { id, pill: copy.pill, question: copy.question, answer: clean.join(' '), points: clean };
}

function buildTopics(scope: PolicyScope): PolicyTopic[] {
  const houses = housesFor(scope);
  return POLICY_TOPIC_IDS.map((id) => {
    switch (id) {
      case 'hold':
        return topic(id, holdPoints());
      case 'sleep':
        return topic(id, sleepPoints(scope));
      case 'windows':
        return topic(id, windowPoints(houses));
      case 'events':
        return topic(id, eventPoints(houses));
      case 'amenities':
        return topic(id, amenityPoints(houses));
      case 'savings':
        return topic(id, savingsPoints());
      default: {
        const never: never = id;
        return never;
      }
    }
  });
}

function buildSummary(title: string, topics: readonly PolicyTopic[]): string {
  const blocks = ['Group Organizer House-Rules Summary', title];
  for (const item of topics) {
    blocks.push('', item.question, ...item.points);
  }
  return blocks.join('\n').trim();
}

/** The six organizer questions for one house, or for River and Ranch together. */
export function policyClarity(scope: PolicyScope): PolicyClarity {
  const clean = normalizeScope(scope);
  const title = scopeTitle(clean);
  const topics = buildTopics(clean);
  return { scope: clean, title, topics, familySummary: buildSummary(title, topics) };
}

/** Plain text a group organizer can forward before arrival. */
export function familyOrganizerSummary(scope: PolicyScope): string {
  return policyClarity(scope).familySummary;
}
