import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map';
import { compoundSplitLine } from './compound';
import { CANCELLATION_ANSWER, houseFaq } from './guest-content';
import { guideDeskAnswer } from './guide-desk';
import { houseProfile } from './house-catalog';
import { houseRules, petRule } from './house-rules';
import { houseStay, partyFits, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

/**
 * Pre-booking concierge for the public house pages.
 *
 * Nora answers from the published guide only: capacities come from `SLEEPS` and `RIVER_UNIT_DETAIL`,
 * rooms from `houseProfile`, and rules from `houseRules` / `houseFaq`. A missing fact is left unsaid.
 * Entry codes, network passwords, owner splits, and dollar quotes never leave this module.
 */

export type ConciergeAction = {
  kind: 'house' | 'section' | 'prompt';
  label: string;
  href?: string;
  prompt?: string;
};

export type ConciergeReply = {
  reply: string;
  suggestions: ConciergeAction[];
  followUps: string[];
  source: 'ai' | 'guide';
};

export type ConciergeHistoryTurn = {
  role: 'user' | 'assistant';
  text: string;
};

export type ConciergeContext = {
  house?: HouseId;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  children?: number;
};

export type ConciergeConditions = {
  advisory?: string;
  snowLine?: string;
  riverLine?: string;
  houseLines?: string[];
};

export type PublicConditionsInput = {
  advisory?: string;
  sundance?: {
    snow48: number | null;
    days?: Array<{ name: string; short: string; high: number | null; low: number | null }>;
  } | null;
  river?: { ok: boolean; line?: string };
  houses?: Array<{
    label: string;
    days: Array<{ name: string; short: string; high: number | null; low: number | null }>;
  }>;
};

const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];

const NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const HOLD =
  'A request holds your dates for 30 minutes. No card is taken up front, and nothing is charged when you send it. Our local Utah team confirms the stay.';

const NO_QUOTE = 'I will not quote a dollar amount. The booking page shows the total for the dates you choose.';

const SECRET = /\b(?:door|lock)\s*codes?\b|\bwi-?fi\s*passwords?\b|\bwifi\s*passwords?\b/i;
const PHONE = /\b801[-.\s)]*\d{3}[-.\s]*\d{4}\b/;
const SPLIT = /\b(management fee|owner split|ledger|todd|stephanie)\b|\bsplits? in half\b/i;
const INSTANT = /instantly booked|card will be charged now|confirmed automatically/i;
const DOLLAR = /\$\s?\d[\d,]*(?:\.\d{2})?|\b\d[\d,]*\s+dollars\b/i;
const REFUND =
  /\b(?:full refund|free cancellation|refund window|refund if you cancel|cancel(?:lation)? (?:within|up to|before) \d+|\d+[- ]day (?:cancellation|refund))\b/i;

const DATES: ConciergeAction = { kind: 'section', label: 'Jump to Dates →', href: '#dates' };
const AVAILABILITY: ConciergeAction = { kind: 'section', label: 'Check availability →', href: '#availability' };
const ITINERARY: ConciergeAction = { kind: 'section', label: 'Open 4-Season Itinerary →', href: '#itinerary' };
const CANYON: ConciergeAction = { kind: 'section', label: 'See the canyon →', href: '#canyon' };
const ROOMS: ConciergeAction = { kind: 'section', label: 'See the rooms →', href: '#rooms' };

function houseAction(house: HouseId): ConciergeAction {
  return { kind: 'house', label: `Explore ${NAME[house].replace(/^The /, '')} →`, href: `/houses/${house}/` };
}

function normalize(message: string): string {
  return message.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

function namedHouses(question: string): HouseId[] {
  const found: HouseId[] = [];
  if (/\briver\b/.test(question)) found.push('river');
  if (/\branch\b/.test(question)) found.push('ranch');
  if (/\blindon\b/.test(question)) found.push('lindon');
  return found;
}

function housesIn(question: string, context: ConciergeContext): HouseId[] {
  const named = namedHouses(question);
  if (named.length > 0) return named;
  if (context.house) return [context.house];
  return HOUSES;
}

function publishable(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line || SECRET.test(line) || PHONE.test(line) || SPLIT.test(line) || DOLLAR.test(line)) return '';
  return line;
}

function scrubInline(text: string): string {
  return text
    .replace(/\*\*/g, '')
    .replace(/^#+\s*/gm, '')
    .replace(/\b801[-.\s)]*\d{3}[-.\s]*\d{4}\b/g, '')
    .replace(/\$\s?\d[\d,]*(?:\.\d{2})?/g, '')
    .replace(/\b\d[\d,]*\s+dollars\b/gi, '')
    .replace(/\b(?:door|lock)\s*codes?\b/gi, '')
    .replace(/\bwi-?fi\s*passwords?\b/gi, '')
    .replace(/\bwifi\s*passwords?\b/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([.!?])/g, '$1')
    .trim();
}

/** Removes secrets, owner-ledger details, invented prices, and instant-booking claims. */
export function sanitizeConciergeReply(input: string): string {
  const raw = input.replace(/\r\n/g, '\n').trim();
  if (!raw) return '';
  let sawInstant = false;
  let sawDollar = false;
  let sawCancel = false;
  const blocks: string[] = [];
  for (const block of raw.split(/\n{2,}/)) {
    const sentences = block.replace(/[ \t]+/g, ' ').trim().split(/(?<=[.!?])\s+/).filter(Boolean);
    const kept: string[] = [];
    for (const sentence of sentences) {
      if (SECRET.test(sentence) || PHONE.test(sentence) || SPLIT.test(sentence)) continue;
      if (DOLLAR.test(sentence)) {
        sawDollar = true;
        continue;
      }
      if (REFUND.test(sentence)) {
        sawCancel = true;
        continue;
      }
      if (INSTANT.test(sentence)) {
        sawInstant = true;
        continue;
      }
      const cleaned = scrubInline(sentence);
      if (cleaned) kept.push(cleaned);
    }
    if (kept.length > 0) blocks.push(kept.join(' '));
  }
  if (sawInstant && !blocks.some((block) => /30 minutes/.test(block))) blocks.unshift(HOLD);
  if (sawDollar && !blocks.some((block) => /will not quote a dollar/.test(block))) blocks.push(NO_QUOTE);
  if (sawCancel && !blocks.some((block) => /cancellation terms are confirmed in writing/.test(block))) {
    blocks.push(CANCELLATION_ANSWER);
  }
  const text = scrubInline(blocks.join('\n\n')).trim();
  if (text) return text;
  if (sawInstant) return HOLD;
  return 'I can help with the houses, the canyon, and how a request holds dates. I will not guess a price or a private detail.';
}

function keepFact(line: string): string | null {
  const text = publishable(line);
  return text || null;
}

function daySentence(
  label: string,
  day: { name: string; short: string; high: number | null; low: number | null } | undefined,
): string {
  if (!day?.short) return '';
  const temps = [day.high != null ? `high ${day.high}` : '', day.low != null ? `low ${day.low}` : '']
    .filter(Boolean)
    .join(', ');
  return publishable(`${label}: ${day.name}, ${day.short}${temps ? ` (${temps})` : ''}.`);
}

/** A short live brief. Empty or failed reads become null so Nora does not invent weather. */
export function toConciergeConditions(input: PublicConditionsInput | null | undefined): ConciergeConditions | null {
  if (!input) return null;
  const snow =
    input.sundance && typeof input.sundance.snow48 === 'number'
      ? publishable(`${input.sundance.snow48} in of snow is in the Sundance forecast for the next 48 hours.`)
      : '';
  const river = input.river?.ok && input.river.line ? publishable(input.river.line) : '';
  const houseLines = [
    daySentence('Sundance', input.sundance?.days?.[0]),
    ...(input.houses ?? []).map((house) => daySentence(house.label, house.days[0])),
  ].filter((line) => line.length > 0);
  const advisory = input.advisory ? publishable(input.advisory) : '';
  if (!advisory && !snow && !river && houseLines.length === 0) return null;
  return {
    ...(advisory ? { advisory } : {}),
    ...(snow ? { snowLine: snow } : {}),
    ...(river ? { riverLine: river } : {}),
    ...(houseLines.length > 0 ? { houseLines } : {}),
  };
}

function conditionsText(conditions: ConciergeConditions | null | undefined): string {
  if (!conditions) return '';
  return [conditions.advisory, conditions.snowLine, conditions.riverLine, ...(conditions.houseLines ?? [])]
    .map((line) => (line ? publishable(line) : ''))
    .filter(Boolean)
    .join(' ');
}

/** Every public fact Nora is allowed to know, for one house or the whole collection. */
export function buildPublicKnowledgeBrief(focus: HouseId | 'all' = 'all'): string {
  const sections: string[] = [
    focus === 'all'
      ? 'The guest is browsing all three Utah Mountain Luxury houses.'
      : `The guest is looking at ${NAME[focus]}. The other houses are included so a comparison stays accurate.`,
    `Ranch and River together sleep ${SLEEPS_TOGETHER}. A request holds dates for 30 minutes. No card is taken up front. Our local Utah team confirms the stay. Booking direct skips the marketplace guest service fee. Do not invent a dollar amount, a review, or a cancellation window.`,
    CANCELLATION_ANSWER,
  ];

  for (const house of HOUSES) {
    const stay = houseStay(house);
    const profile = houseProfile(house);
    const facts = [
      `${NAME[house]}. Sleeps ${stay.sleeps}. Check-in ${stay.checkIn}. Check-out ${stay.checkOut}.`,
      stay.bedrooms ?? '',
      stay.arrival,
      stay.parking,
      profile.tagline,
      profile.scale,
      profile.setting,
      ...profile.story,
      ...profile.highlights.map((item) => `${item.title}: ${item.detail}`),
      ...profile.rooms.map((room) => `${room.name}: ${room.beds}. ${room.where}. ${room.note ?? ''}`),
      ...profile.amenityGroups.flatMap((group) => group.items.map((item) => `${group.title}: ${item}`)),
      ...houseRules(house).map((rule) => rule.text),
      ...houseFaq(house).map((row) => `${row.question} ${row.answer}`),
      ...stay.notes.map((note) => `${note.title}: ${note.body}`),
      ...stay.nearby.map((place) => `${place.name}. ${place.area ?? ''} ${place.note}`),
    ];
    const clean = facts.map(keepFact).filter((line): line is string => Boolean(line));
    sections.push(clean.join(' '));
  }

  const wings = RIVER_UNIT_DETAIL.map((unit) =>
    keepFact(
      `${unit.name} sleeps ${unit.sleeps}, with ${unit.bedrooms} bedrooms, ${unit.beds} beds, and ${unit.baths} baths.`,
    ),
  ).filter((line): line is string => Boolean(line));
  sections.push(`River House wings, booked on their own or together: ${wings.join(' ')}`);

  for (const pin of CANYON_PINS) {
    const drives = HOUSES.map((house) => `${NAME[house]} ${pin.minutes[house]} minutes`).join(', ');
    const line = keepFact(`${pin.name}. ${pin.corridor}. Elevation ${pin.elevationFt} ft. ${pin.note} Drives: ${drives}.`);
    if (line) sections.push(line);
  }

  for (const origin of TRAVEL_ORIGINS) {
    const drives = HOUSES.map(
      (house) =>
        `${NAME[house]}: ${origin.minutesTo[house]} minutes, ${origin.milesTo[house]} miles, ${origin.routeTo[house]}.`,
    ).join(' ');
    const line = keepFact(`${origin.label}. ${drives} ${origin.winterNote}`);
    if (line) sections.push(line);
  }

  return sections.filter(Boolean).join('\n\n');
}

export function conciergeStarterPrompts(focus: HouseId | 'all' = 'all'): string[] {
  if (focus === 'river') {
    return [
      'Which River wing fits 6 guests?',
      'Plan a Sundance ski and sauna weekend',
      'What is fly fishing on the Provo River like?',
      'How does direct booking hold dates?',
    ];
  }
  if (focus === 'ranch') {
    return [
      'Which house fits 18 guests and grandparents?',
      'How far is the Ranch House from BYU?',
      'Are dogs allowed?',
      'How does direct booking hold dates?',
    ];
  }
  if (focus === 'lindon') {
    return [
      'Does the Lindon House fit a family of 8?',
      'Tell me about the Lindon Aquatics Center',
      'How far is BYU from the Lindon House?',
      'How does direct booking hold dates?',
    ];
  }
  return [
    'Which house fits 18 guests and grandparents?',
    'Plan a Sundance ski and sauna weekend',
    'Compare River House vs. Ranch House',
    'How does direct booking hold dates?',
  ];
}

export function conciergeSystemPrompt(
  brief: string,
  context: ConciergeContext = {},
  conditions?: ConciergeConditions | null,
): string {
  const chosen = [
    context.house ? `They are viewing ${NAME[context.house]}.` : '',
    context.checkIn && context.checkOut
      ? `Dates they are considering: ${context.checkIn} to ${context.checkOut}. Those dates are not held, and this does not say a house is open.`
      : '',
    context.guests
      ? `Party they typed: ${context.guests} overnight guests${context.children ? `, including ${context.children} children` : ''}.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
  const live = conditionsText(conditions);
  return `You are Nora, the concierge for Utah Mountain Luxury. Warm, specific, and brief. Luxury editorial tone. Plain sentences. No markdown headings. Usually two short paragraphs.

Answer only from the public knowledge and the live conditions below. If a fact is not listed, say you do not have it. Never invent an amenity, a bed count, a guest review, a dollar amount, or a cancellation window.

${HOLD} Never say a stay is instantly booked, that a card will be charged now, or that a stay is confirmed automatically.

Booking direct skips the marketplace guest service fee. ${NO_QUOTE}

Never share entry codes, network passwords, owner splits, ledger figures, or phone numbers. No guest reviews are published. Do not invent one.

${chosen}

Live conditions:
${live || 'No live conditions were read. Do not invent weather, snow, or river flow.'}

Public knowledge:
${brief}`;
}

function integerIn(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) return null;
  return value;
}

/** Validates the public POST body. History is capped at six turns. */
export function readConciergeBody(
  body: Record<string, unknown>,
):
  | { ok: true; message: string; history: ConciergeHistoryTurn[]; context: ConciergeContext }
  | { ok: false; error: string } {
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) return { ok: false, error: 'Type a question for Nora.' };
  if (message.length > 600) return { ok: false, error: 'Keep the question under 600 characters.' };
  return { ok: true, message, history: readHistory(body.history), context: readContext(body.context) };
}

function readHistory(value: unknown): ConciergeHistoryTurn[] {
  if (!Array.isArray(value)) return [];
  const turns: ConciergeHistoryTurn[] = [];
  for (const row of value) {
    if (!row || typeof row !== 'object') continue;
    const record = row as Record<string, unknown>;
    const roleRaw = record.role ?? record.from;
    const textRaw = record.text ?? record.content;
    if (typeof textRaw !== 'string') continue;
    const text = scrubInline(textRaw).slice(0, 600);
    if (!text) continue;
    const role =
      roleRaw === 'assistant' || roleRaw === 'nora' || roleRaw === 'model'
        ? 'assistant'
        : roleRaw === 'user' || roleRaw === 'guest'
          ? 'user'
          : null;
    if (!role) continue;
    const safe = role === 'assistant' ? sanitizeConciergeReply(text) : text;
    if (safe) turns.push({ role, text: safe });
  }
  return turns.slice(-6);
}

function readContext(value: unknown): ConciergeContext {
  if (!value || typeof value !== 'object') return {};
  const record = value as Record<string, unknown>;
  const context: ConciergeContext = {};
  if (record.house === 'river' || record.house === 'ranch' || record.house === 'lindon') context.house = record.house;
  const checkIn = typeof record.checkIn === 'string' ? record.checkIn : '';
  const checkOut = typeof record.checkOut === 'string' ? record.checkOut : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(checkIn) && /^\d{4}-\d{2}-\d{2}$/.test(checkOut) && checkOut > checkIn) {
    context.checkIn = checkIn;
    context.checkOut = checkOut;
  }
  const guests = integerIn(record.guests, 1, 99);
  if (guests) context.guests = guests;
  const children = integerIn(record.children, 0, 99);
  if (children != null && (context.guests == null || children <= context.guests)) context.children = children;
  return context;
}

function deskSupplement(message: string, only?: HouseId): string {
  try {
    const softened = guideDeskAnswer(message, undefined, only, false)
      .replace(/\s*This desk does not send a message\./gi, '')
      .replace(/\s*Nothing is sent\./gi, '')
      .trim();
    return publishable(softened);
  } catch {
    return '';
  }
}

function blend(primary: string, message: string, only?: HouseId): string {
  const extra = deskSupplement(message, only);
  if (!extra) return primary;
  const fresh = extra
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => {
      const probe = sentence.toLowerCase().slice(0, 42);
      return probe.length > 18 && !primary.toLowerCase().includes(probe);
    })
    .slice(0, 2);
  if (fresh.length === 0) return primary;
  return `${primary}\n\n${fresh.join(' ')}`;
}

function finish(reply: string, suggestions: ConciergeAction[], followUps: string[]): ConciergeReply {
  const clean = sanitizeConciergeReply(reply);
  return {
    reply: clean || 'I can help you choose a house, a canyon day, or how a request holds dates.',
    suggestions: suggestions.slice(0, 4),
    followUps: followUps.slice(0, 3),
    source: 'guide',
  };
}

function followUps(question: string, extras: string[]): string[] {
  return extras.filter((item) => !question.includes(item.toLowerCase().slice(0, 24))).slice(0, 3);
}

function parseGuestCount(question: string): number | null {
  const patterns = [
    /\b(\d{1,2})\s*(?:overnight\s+)?(?:guests?|people|persons?|adults?|of us|pax)\b/,
    /\b(?:party|group|family|reunion)\s+of\s+(\d{1,2})\b/,
    /\b(\d{1,2})\s*(?:with|including)\s+(?:grandparents|kids|children|family)\b/,
  ];
  for (const pattern of patterns) {
    const match = question.match(pattern);
    if (!match) continue;
    const count = Number(match[1]);
    if (count >= 1 && count <= 99) return count;
  }
  return null;
}

function childCount(question: string): number | undefined {
  const match =
    question.match(/\b(\d{1,2})\s*(?:kids|children|child)\b/) ??
    question.match(/\b(?:kids|children|child)\s+(\d{1,2})\b/);
  if (!match) return undefined;
  const count = Number(match[1]);
  return Number.isInteger(count) ? count : undefined;
}

function generationSentence(house: HouseId): string {
  const profile = houseProfile(house);
  const rooms = profile.rooms.filter((room) => room.name !== 'Baths' && room.name !== 'Whole house');
  const kings = rooms.filter((room) => /king/i.test(room.beds) && /main/i.test(`${room.where} ${room.note ?? ''}`));
  const bunks = rooms.filter((room) => /bunk/i.test(`${room.beds} ${room.note ?? ''}`));
  const bits: string[] = [];
  if (kings.length > 0) {
    bits.push(`Main-level king rooms: ${kings.map((room) => `${room.name} (${room.beds})`).join(', ')}.`);
  }
  if (bunks.length > 0) {
    bits.push(`Bunk rooms for children: ${bunks.map((room) => `${room.name}, ${room.beds}, ${room.where}`).join('; ')}.`);
  }
  const story = profile.story.find((paragraph) => /king|bunk/i.test(paragraph));
  if (story && (bits.length === 0 || (bunks.length === 0 && /bunk/i.test(story)))) bits.push(story);
  return bits.join(' ');
}

function layoutLine(house: HouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  const rooms = profile.rooms
    .filter((room) => room.name !== 'Baths')
    .map((room) => `${room.name}: ${room.beds} (${room.where}${room.note ? `; ${room.note}` : ''})`)
    .join('; ');
  return `${NAME[house]} sleeps ${stay.sleeps}. ${profile.scale}. ${profile.tagline} ${rooms}.`;
}

function wingSentence(guests: number): string {
  const fits = RIVER_UNIT_DETAIL.filter((unit) => unit.sleeps >= guests);
  if (fits.length === 0) return '';
  const parts = fits.map(
    (unit) => `${unit.name} sleeps ${unit.sleeps}, with ${unit.bedrooms} bedrooms, ${unit.beds} beds, and ${unit.baths} baths`,
  );
  return `A River House wing can be booked on its own. ${parts.join('. ')}.`;
}

function partyReply(guests: number, question: string, context: ConciergeContext): string {
  const children = childCount(question) ?? context.children;
  if (children != null && (children >= guests || children < 0)) {
    return 'Children count toward the overnight guests. A stay needs an adult.';
  }
  const generations = /\b(grandparent|grandma|grandpa|kids|children|child|bunk)\b/.test(question);
  const opener = /\bgrandparent/.test(question) ? 'For a party with grandparents and children, ' : '';
  const largest = Math.max(SLEEPS.river, SLEEPS.ranch, SLEEPS.lindon);
  if (guests > SLEEPS_TOGETHER) {
    return `${opener}This party is ${guests} guests. Ranch and River together sleep ${SLEEPS_TOGETHER}, which is still smaller than this party. I will not stretch a house past the published count.`;
  }
  if (guests > largest) {
    const split = compoundSplitLine(guests, children);
    return `${opener}This party is larger than any one house. Ranch and River together sleep ${SLEEPS_TOGETHER}. ${split} Each house is a separate stay. This does not say either house is open. ${HOLD}`;
  }
  const wings = RIVER_UNIT_DETAIL.filter((unit) => unit.sleeps >= guests);
  if (guests <= SLEEPS.lindon && wings.length > 0) {
    const lindon = partyFits('lindon', guests, children);
    const lead = lindon.ok
      ? `${NAME.lindon} sleeps ${SLEEPS.lindon} and fits this party. ${houseProfile('lindon').tagline}`
      : `${NAME.lindon} sleeps ${SLEEPS.lindon}. ${lindon.reason ?? ''}`.trim();
    const larger = (['ranch', 'river'] as HouseId[]).filter((house) => partyFits(house, guests, children).ok);
    const more =
      larger.length > 0
        ? `${larger.map((house) => NAME[house]).join(' and ')} also ${larger.length === 1 ? 'fits' : 'fit'} if you want a larger house.`
        : '';
    const rooms = generations ? `${generationSentence('lindon')} ${generationSentence('ranch')}`.trim() : '';
    return [opener + lead, wingSentence(guests), more, rooms].filter(Boolean).join(' ');
  }
  const fitting = HOUSES.filter((house) => partyFits(house, guests, children).ok);
  const smaller = HOUSES.filter((house) => guests > SLEEPS[house]);
  const both = fitting.length >= 2 ? `${fitting.map((house) => NAME[house]).join(' and ')} both fit this party.` : '';
  const layouts = fitting.map((house) => `${layoutLine(house)} ${generations ? generationSentence(house) : ''}`.trim());
  const smallNote = smaller
    .map((house) => `${NAME[house]} sleeps ${SLEEPS[house]}, which is smaller than this party.`)
    .join(' ');
  return [opener + both, smallNote, ...layouts].filter(Boolean).join('\n\n');
}

function partyActions(guests: number): ConciergeAction[] {
  if (guests > Math.max(SLEEPS.river, SLEEPS.ranch, SLEEPS.lindon) && guests <= SLEEPS_TOGETHER) {
    return [houseAction('river'), houseAction('ranch'), DATES];
  }
  const fitting = HOUSES.filter((house) => partyFits(house, guests).ok);
  const wings = guests <= SLEEPS.lindon && RIVER_UNIT_DETAIL.some((unit) => unit.sleeps >= guests);
  const actions = (wings ? [houseAction('lindon'), houseAction('river')] : fitting.map(houseAction)).concat(ROOMS, DATES);
  return actions;
}

function compareReply(houses: HouseId[]): string {
  const scope = houses.length >= 2 ? houses : (['river', 'ranch'] as HouseId[]);
  const lines = scope.map((house) => {
    const profile = houseProfile(house);
    const stay = houseStay(house);
    const highlights = profile.highlights
      .slice(0, 3)
      .map((item) => item.title)
      .join(', ');
    return `${NAME[house]} sleeps ${stay.sleeps}. ${profile.scale}. ${profile.tagline} Highlights: ${highlights}. ${profile.setting}`;
  });
  return `${lines.join(' ')} Nothing is held, and this is not a price.`;
}

function pinSentence(id: string, from: HouseId): string {
  const pin = CANYON_PINS.find((item) => item.id === id);
  if (!pin) return '';
  return `${pin.name} (${pin.corridor}): ${pin.note} About ${pin.minutes[from]} minutes from ${NAME[from]}.`;
}

function originSentence(id: string, from: HouseId): string {
  const origin = TRAVEL_ORIGINS.find((item) => item.id === id);
  if (!origin) return '';
  return `${origin.label}: about ${origin.minutesTo[from]} minutes and ${origin.milesTo[from]} miles from ${NAME[from]}. ${origin.routeTo[from]} ${origin.winterNote}`;
}

function nearbySentence(house: HouseId, patterns: RegExp[]): string {
  const places = houseStay(house).nearby;
  for (const pattern of patterns) {
    const place = places.find((item) => pattern.test(`${item.name} ${item.note}`));
    if (place) return `${place.name}. ${place.area ? `${place.area}. ` : ''}${place.note}`;
  }
  return '';
}

function saunaSentence(): string {
  for (const house of HOUSES) {
    const hit = houseProfile(house).highlights.find((item) => /sauna/i.test(`${item.title} ${item.detail}`));
    if (hit) return `${NAME[house]}: ${hit.title}. ${hit.detail}`;
  }
  return '';
}

function aquaticsSentence(): string {
  const hit = houseProfile('lindon').highlights.find((item) => /aquatic|pool|flowrider/i.test(`${item.title} ${item.detail}`));
  const pin = pinSentence('lindon', 'lindon');
  return [hit ? `${NAME.lindon}: ${hit.title}. ${hit.detail}` : '', pin].filter(Boolean).join(' ');
}

function tripReply(question: string, scope: HouseId[]): string {
  const from = scope.includes('river') ? 'river' : (scope[0] ?? 'river');
  const ski = /\b(ski|snowboard|sundance|sauna|powder)\b/.test(question);
  const fish = /\b(fly\s*fish|fishing|trout|tubing|raft)\b/.test(question);
  const bridal = /\bbridal\b/.test(question);
  const deer = /\bdeer creek\b/.test(question);
  const park = /\bpark city\b/.test(question);
  const byu = /\bbyu\b/.test(question);
  const pool = /\b(aquatic|flowrider|lazy river)\b/.test(question);
  const general = /\b(weekend|itinerary|plan|summer|winter|what should we do)\b/.test(question);
  const lines: string[] = [];
  if (ski) lines.push(pinSentence('sundance', from), saunaSentence());
  if (fish) {
    const fly = /\b(fly\s*fish|fishing|trout)\b/.test(question);
    lines.push(nearbySentence('river', fly ? [/fly fish|trout/i] : [/tubing|raft/i, /fly fish|trout/i]));
  }
  if (bridal) lines.push(pinSentence('bridal', from));
  if (deer) lines.push(pinSentence('deercreek', from));
  if (park) lines.push(originSentence('parkcity', from));
  if (byu) lines.push(originSentence('byu', from));
  if (pool) lines.push(aquaticsSentence());
  if (!ski && !fish && !bridal && !deer && !park && !byu && !pool && general) {
    lines.push(
      pinSentence('sundance', from),
      saunaSentence(),
      nearbySentence('river', [/fly fish|trout/i]),
      pinSentence('bridal', from),
      pinSentence('deercreek', from),
      originSentence('parkcity', from),
      originSentence('byu', from),
      aquaticsSentence(),
    );
  }
  const clean = lines.map(publishable).filter(Boolean);
  const unique = [...new Set(clean)];
  if (unique.length > 0) return unique.slice(0, 5).join(' ');
  const place = houseStay(from).nearby[0];
  return place ? `${NAME[from]}: ${place.name}. ${place.note}` : '';
}

function bookingReply(): string {
  const rows = houseFaq('river');
  const book = rows.find((row) => /book/i.test(row.question))?.answer ?? HOLD;
  const cancel = rows.find((row) => /cancel/i.test(row.question))?.answer ?? CANCELLATION_ANSWER;
  const team = /local Utah team/i.test(book) ? '' : 'Our local Utah team confirms the stay.';
  return `${book} ${team} ${cancel} Booking direct skips the marketplace guest service fee. ${NO_QUOTE}`;
}

function petReply(scope: HouseId[]): string {
  const lines = scope.map((house) => {
    const rule = petRule(house);
    return rule ? `${NAME[house]}: ${rule}` : `${NAME[house]}: the published guide does not list a pet rule.`;
  });
  const bodies = [...new Set(lines.map((line) => line.split(': ').slice(1).join(': ')))];
  if (bodies.length === 1 && scope.length > 1) return `At our houses: ${bodies[0]} I will not invent the fee.`;
  return `${lines.join(' ')} I will not invent the fee.`;
}

function clockReply(scope: HouseId[]): string {
  return scope
    .map((house) => {
      const stay = houseStay(house);
      return `${NAME[house]}: check-in ${stay.checkIn}, check-out ${stay.checkOut}. ${stay.arrival}`;
    })
    .join(' ');
}

function weatherReply(conditions: ConciergeConditions | null | undefined): string {
  const live = conditionsText(conditions);
  if (live) return live;
  return 'I do not have a live weather, snow, or river reading in this answer, so I will not guess the forecast or the flow. The canyon section on the house page reads the National Weather Service and the USGS gauge at Vivian Park.';
}

function livePrefix(question: string, conditions: ConciergeConditions | null | undefined): string {
  if (!/\b(weather|forecast|snow|river|ski|fish|canyon|weekend|itinerary)\b/.test(question)) return '';
  return conditionsText(conditions);
}

function asksSecret(question: string): boolean {
  return /\b(door\s*codes?|lock\s*codes?|wi-?fi\s*passwords?|wifi\s*passwords?|gate\s*codes?)\b/.test(question);
}

function asksLedger(question: string): boolean {
  return SPLIT.test(question);
}

function asksCompare(question: string): boolean {
  const houses = namedHouses(question);
  if (houses.length >= 2 && /\b(compare|versus|vs|difference|between|or)\b/.test(question)) return true;
  return /\bcompare\b/.test(question);
}

function asksBooking(question: string): boolean {
  return (
    /\b(direct book|book direct|booking|how do i book|how does\b.{0,24}\bbook|savings|platform fee|service fee|when do i pay|cancellation|cancel)\b/.test(
      question,
    ) ||
    (/\bhold\b/.test(question) && /\b(date|dates|night|nights)\b/.test(question))
  );
}

function asksPets(question: string): boolean {
  return /\b(pets?|dogs?|cats?|animals?)\b/.test(question);
}

function asksClock(question: string): boolean {
  return /\b(check\s*in|check\s*out|checkout)\b/.test(question);
}

function asksWeather(question: string): boolean {
  return /\b(weather|forecast|snowfall|snow report|snow|river flow|cfs|how cold)\b/.test(question);
}

function asksTrip(question: string): boolean {
  return /\b(ski|sundance|snowboard|sauna|fly\s*fish|fishing|trout|tubing|raft|bridal|deer creek|park city|byu|aquatic|flowrider|itinerary|hike|waterfall)\b/.test(
    question,
  );
}

function asksDates(question: string): boolean {
  return (
    /\b(available|availability|these dates|those dates)\b/.test(question) ||
    /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}\b/.test(
      question,
    ) ||
    /\b20\d{2} \d{2} \d{2}\b/.test(question)
  );
}

function asksPrice(question: string): boolean {
  return /\b(price|priced|cost|rate|dollar|how much)\b/.test(question);
}

/**
 * A full answer with no model key. The house guide is consulted, then the structured handlers
 * fill in party fit, canyon days, and the direct-booking hold.
 */
export function localConciergeReply(
  message: string,
  context: ConciergeContext = {},
  conditions?: ConciergeConditions | null,
): ConciergeReply {
  const question = normalize(message);
  const scope = housesIn(question, context);
  const only = scope.length === 1 ? scope[0] : undefined;
  const baseFollow = followUps(question, [
    'How does direct booking hold dates?',
    scope.includes('river') ? 'Plan a Sundance ski and sauna weekend' : 'What is nearby for a canyon day?',
    'Are dogs allowed?',
  ]);

  if (!question) {
    return finish(
      'Ask me which house fits your party, how a request holds dates, or what to do between Sundance and the river.',
      [houseAction(context.house ?? 'river'), ITINERARY, DATES],
      conciergeStarterPrompts(context.house ?? 'all').slice(0, 3),
    );
  }
  if (asksSecret(question)) {
    return finish(
      'Entry codes and network passwords are shared only inside a confirmed stay, in the guest app. I cannot send them here.',
      [DATES, AVAILABILITY],
      ['How does direct booking hold dates?'],
    );
  }
  if (asksLedger(question)) {
    return finish('I can help you choose a house and request dates. Owner accounts stay off this chat.', [DATES], baseFollow);
  }

  const parsedGuests = parseGuestCount(question);
  const guests =
    parsedGuests ??
    (context.guests && /\b(fit|fits|sleep|party|group|which house|recommend)\b/.test(question) ? context.guests : null);

  if (guests != null && (parsedGuests != null || guests === context.guests)) {
    const primary = partyReply(guests, question, context);
    const outing = asksTrip(question) ? tripReply(question, scope) : '';
    const live = livePrefix(question, conditions);
    return finish(
      blend([live, primary, outing].filter(Boolean).join('\n\n'), message, only),
      partyActions(guests),
      baseFollow,
    );
  }
  if (asksCompare(question)) {
    const houses = namedHouses(question);
    return finish(blend(compareReply(houses), message, only), [...(houses.length > 0 ? houses : (['river', 'ranch'] as HouseId[])).map(houseAction), ROOMS], baseFollow);
  }
  if (asksBooking(question)) {
    return finish(blend(bookingReply(), message, only), [DATES, AVAILABILITY], ['Which house fits 18 guests and grandparents?']);
  }
  if (asksPets(question)) {
    return finish(blend(petReply(scope), message, only), scope.slice(0, 2).map(houseAction), ['How does direct booking hold dates?']);
  }
  if (asksClock(question)) {
    return finish(blend(clockReply(scope), message, only), [DATES, ...scope.slice(0, 2).map(houseAction)], baseFollow);
  }
  if (asksWeather(question)) {
    const live = weatherReply(conditions);
    const outing = asksTrip(question) ? tripReply(question, scope) : '';
    return finish([live, outing].filter(Boolean).join('\n\n'), [CANYON, ITINERARY], baseFollow);
  }
  if (asksTrip(question)) {
    const live = livePrefix(question, conditions);
    return finish(blend([live, tripReply(question, scope)].filter(Boolean).join('\n\n'), message, only), [ITINERARY, CANYON, houseAction(scope.includes('river') ? 'river' : scope[0]!)], baseFollow);
  }
  if (asksDates(question)) {
    const desk = deskSupplement(message, only);
    const hold = `Choosing dates on the page does not hold them. ${HOLD} This does not say the house is open.`;
    return finish(blend(`${desk ? `${desk} ` : ''}${hold}`, message, only), [AVAILABILITY, DATES], baseFollow);
  }
  if (asksPrice(question)) {
    return finish(`${NO_QUOTE} ${HOLD}`, [DATES, AVAILABILITY], ['How does direct booking hold dates?']);
  }

  const desk = deskSupplement(message, only);
  if (desk) return finish(desk, [houseAction(scope[0] ?? 'river'), DATES, ITINERARY], baseFollow);
  return finish(
    'I can answer from the published house guide: how many a house sleeps, check-in, pets, parking, and the canyon. I will not guess a price.',
    [houseAction(context.house ?? 'river'), DATES, ITINERARY],
    conciergeStarterPrompts(context.house ?? 'all').slice(0, 3),
  );
}
