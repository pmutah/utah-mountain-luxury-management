import { houseProfile } from './house-catalog';
import { houseRules, quietHoursSentence } from './house-rules';
import { houseStay } from './house-stay';
import { PAGES_ORIGIN } from './domain-cutover';
import type { HouseId } from './market/types';
import { qrModules } from './qr-svg';
import { RIVER_UNIT_DETAIL } from './river-units';

/**
 * Printable bedside cards for a house.
 *
 * Facts come from the published catalog, rules, stay guide, and River unit table.
 * A house that has not published a sauna, tub, or fire pit does not get that card.
 * Entry details stay off the paper. The mark opens the guest's time-gated stay app.
 *
 * The QR matrix is the in-repo byte-mode encoder (error correction M, no package).
 * This file paints that matrix as SVG shapes. No image URL is embedded.
 */

const SECRET = /door\s*code|wi-?fi|password/i;
const PHONE = /(?:\+?1[\s.-]?)?(?:\(?\d{3}\)?[\s.-])\d{3}[\s.-]\d{4}\b/;
const PRICE = /\$/;
const LONG_NUMBER = /\b\d{4,}\b/;

export const STAY_LINK_NOTE =
  "Live codes stay off this printed card. They appear only inside the guest's time-gated /stay/:token/ link.";

export const BINDER_HOUSES = [
  { id: 'river', label: 'River House' },
  { id: 'ranch', label: 'Ranch House' },
  { id: 'lindon', label: 'Lindon House' },
] as const;

export const RIVER_WINGS = [
  { id: 'whole', label: 'Whole house' },
  { id: 'main', label: 'Main lodge' },
  { id: 'rec', label: 'Recreation wing' },
  { id: 'garage', label: 'Garage suite' },
] as const;

export type RiverWingMode = (typeof RIVER_WINGS)[number]['id'];

export const BINDER_STYLES = [
  { id: 'alpine', label: 'Alpine Pine', ink: '#1c2b27', gold: '#8c6b2f', paper: '#f6f3ec' },
  { id: 'snow', label: 'Fresh Snow', ink: '#1c2b27', gold: '#8c6b2f', paper: '#fffdf8' },
  { id: 'glacier', label: 'Glacier', ink: '#102421', gold: '#2e7a76', paper: '#f3f7f6' },
] as const;

export type BinderStyleId = (typeof BINDER_STYLES)[number]['id'];
export type BinderCardKind = 'bedside' | 'quick-start' | 'quiet-hours';
export type HeatAmenityId = 'hot-tub' | 'sauna' | 'fire-pit';

export type BinderSection = { heading: string; lines: string[] };

export type BinderCard = {
  kind: BinderCardKind;
  kicker: string;
  title: string;
  sections: BinderSection[];
  footnote: string;
  qrUrl?: string;
  qrSvg?: string;
};

export type WelcomeBinder = {
  house: HouseId;
  wing: RiverWingMode | null;
  style: BinderStyleId;
  placeName: string;
  heat: HeatAmenityId[];
  cards: BinderCard[];
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const WING_UNIT = {
  main: 'main-lodge',
  rec: 'recreation-wing',
  garage: 'garage-suite',
} as const;

const HEAT_ORDER: readonly HeatAmenityId[] = ['hot-tub', 'sauna', 'fire-pit'];

const HEAT_PATTERN: Record<HeatAmenityId, RegExp> = {
  'hot-tub': /hot tub/i,
  sauna: /\bsauna\b/i,
  'fire-pit': /fire pit/i,
};

const HEAT_LABEL: Record<HeatAmenityId, string> = {
  'hot-tub': 'Hot tub',
  sauna: 'Sauna',
  'fire-pit': 'Fire pit',
};

const HEAT_ANY = /hot tub|\bsauna\b|fire pit/i;

type PartialWing = Exclude<RiverWingMode, 'whole'>;
type TaggedLine = { line: string; kinds: HeatAmenityId[] };

function normalizeSpace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/** A prose line that is safe to print. Links and long digit runs stay off the card. */
export function isBinderProseSafe(text: string): boolean {
  const line = normalizeSpace(text);
  if (!line) return false;
  if (SECRET.test(line) || PHONE.test(line) || PRICE.test(line)) return false;
  if (LONG_NUMBER.test(line)) return false;
  if (/https?:\/\//i.test(line)) return false;
  return true;
}

function uniqueSafe(lines: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of lines) {
    const line = normalizeSpace(raw);
    const key = line.toLowerCase();
    if (!line || seen.has(key) || !isBinderProseSafe(line)) continue;
    seen.add(key);
    out.push(line);
  }
  return out;
}

function preferDetailed(lines: readonly string[]): string[] {
  return lines.filter((line) => {
    const key = line.toLowerCase();
    return !lines.some((other) => {
      const longer = other.toLowerCase();
      return longer !== key && longer.includes(key);
    });
  });
}

function sentences(text: string): string[] {
  const line = normalizeSpace(text);
  if (!line) return [];
  if (!line.includes('. ') && !line.endsWith('.')) return [line];
  return line
    .split(/(?<=\.)\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function heatMatches(line: string): HeatAmenityId[] {
  return HEAT_ORDER.filter((kind) => HEAT_PATTERN[kind].test(line));
}

function assertHouse(house: HouseId): HouseId {
  if (house !== 'river' && house !== 'ranch' && house !== 'lindon') {
    throw new Error('That house is not in the portfolio.');
  }
  return house;
}

/** River wings apply only at the River House. Anywhere else prints as one place. */
export function resolveWing(house: HouseId, wing: string | null | undefined): RiverWingMode | null {
  if (house !== 'river') return null;
  if (wing === 'main' || wing === 'rec' || wing === 'garage' || wing === 'whole') return wing;
  return 'whole';
}

export function binderStyle(style: string | null | undefined): BinderStyleId {
  const found = BINDER_STYLES.find((item) => item.id === style);
  return found?.id ?? 'alpine';
}

/** Guest stay links are served on the pages host. Any other origin is ignored. */
export function stayAppOrigin(origin?: string | null): string {
  const raw = (origin ?? '').trim().replace(/\/+$/, '');
  return raw === PAGES_ORIGIN ? raw : PAGES_ORIGIN;
}

/**
 * A stay token, or null when the text is a short digit code, a phone, or a secret word.
 * A full `/stay/:token/` link is accepted. A hyphenated UUID is stored without hyphens.
 */
export function readStayToken(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return null;
  const fromUrl = trimmed.match(/\/stay\/([A-Za-z0-9_-]{8,64})(?:[/?#]|$)/);
  let token = fromUrl?.[1] ?? trimmed;
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) {
    token = token.replace(/-/g, '');
  }
  if (!/^[A-Za-z0-9_-]{8,40}$/.test(token)) return null;
  if (/^\d{4,12}$/.test(token)) return null;
  if (SECRET.test(token) || PHONE.test(token) || PRICE.test(token)) return null;
  return token;
}

export function stayAppUrl(input?: { origin?: string | null; stayToken?: string | null }): string {
  const origin = stayAppOrigin(input?.origin);
  const token = readStayToken(input?.stayToken);
  const url = token ? `${origin}/stay/${token}` : `${origin}/stay/`;
  if (!url.startsWith(`${PAGES_ORIGIN}/stay/`)) return `${PAGES_ORIGIN}/stay/`;
  if (SECRET.test(url) || PHONE.test(url) || PRICE.test(url)) return `${PAGES_ORIGIN}/stay/`;
  return url;
}

/** Square QR modules for a stay link. Finder squares sit in the three corners. */
export function binderQrModules(text: string): boolean[][] {
  const payload = text.trim();
  if (!payload) throw new Error('The stay mark needs a link.');
  const modules = qrModules(payload);
  if (modules.length === 0 || modules.some((row) => row.length !== modules.length)) {
    throw new Error('The stay mark is not square.');
  }
  return modules;
}

/** Paint a QR matrix as SVG rectangles. The only URL is the SVG namespace. */
export function binderQrSvg(text: string, module = 4): string {
  const modules = binderQrModules(text);
  const quiet = 4;
  const cells = modules.length + quiet * 2;
  const px = cells * module;
  let marks = '';
  for (let y = 0; y < modules.length; y += 1) {
    const row = modules[y] ?? [];
    for (let x = 0; x < row.length; x += 1) {
      if (!row[x]) continue;
      marks += `<rect x="${(x + quiet) * module}" y="${(y + quiet) * module}" width="${module}" height="${module}"/>`;
    }
  }
  const painted = marks.replaceAll('<rect ', '<rect fill="#1c2b27" ');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${px} ${px}" width="${px}" height="${px}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/>${painted}</svg>`;
  if (/<image\b|href\s*=|xlink:/i.test(svg)) throw new Error('The stay mark must be drawn as shapes.');
  return svg;
}

function riverUnit(wing: PartialWing) {
  const unit = RIVER_UNIT_DETAIL.find((row) => row.id === WING_UNIT[wing]);
  if (!unit) throw new Error('That River wing is not in the unit table.');
  return unit;
}

function interiorPool(): string[] {
  const profile = houseProfile('river');
  return uniqueSafe([
    ...profile.story.flatMap(sentences),
    ...profile.highlights.map((item) => `${item.title}. ${item.detail}`),
    ...profile.amenityGroups.flatMap((group) => group.items),
  ]);
}

function wingInterior(wing: PartialWing): string[] {
  const lines = interiorPool();
  const picked = lines.filter((line) => {
    if (wing === 'main') {
      return /main floor|great room|long island/i.test(line) && !/recreation wing|second kitchen|game garage|garage suite/i.test(line);
    }
    if (wing === 'rec') {
      return /second kitchen|recreation wing|recreation room/i.test(line) && !/great room|game garage|main kitchen|main floor/i.test(line);
    }
    return /game garage/i.test(line) && !/great room|recreation wing|second kitchen/i.test(line);
  });
  return preferDetailed(picked);
}

function bedsideAmenityLines(house: HouseId): string[] {
  const groups = houseProfile(house).amenityGroups.filter((group) => !/nearby/i.test(group.title));
  return uniqueSafe(groups.flatMap((group) => group.items)).filter((line) => !HEAT_ANY.test(line));
}

function heatTitle(kinds: readonly HeatAmenityId[]): string {
  const labels = kinds.map((kind) => HEAT_LABEL[kind]);
  const [first, second, third] = labels;
  if (!first) return 'Quick start';
  if (!second) return `${first} quick start`;
  if (!third) return `${first} & ${second} quick start`;
  return `${first}, ${second} & ${third} quick start`;
}

function taggedHeatLines(house: HouseId): TaggedLine[] {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  const loose = [
    ...profile.story.flatMap(sentences),
    ...profile.highlights.map((item) => `${item.title}. ${item.detail}`),
    ...profile.amenityGroups.flatMap((group) => group.items),
    ...stay.notes.map((note) => note.body),
    ...stay.checkout,
  ];
  const rows: TaggedLine[] = [];
  for (const raw of loose) {
    const line = normalizeSpace(raw);
    const kinds = heatMatches(line);
    if (!line || kinds.length === 0 || !isBinderProseSafe(line)) continue;
    rows.push({ line, kinds });
  }
  for (const rule of houseRules(house)) {
    const parent = heatMatches(rule.text);
    if (parent.length === 0) continue;
    for (const part of sentences(rule.text)) {
      const line = normalizeSpace(part);
      if (!isBinderProseSafe(line)) continue;
      const own = heatMatches(line);
      rows.push({ line, kinds: own.length > 0 ? own : parent });
    }
  }
  const seen = new Set<string>();
  const unique: TaggedLine[] = [];
  for (const row of rows) {
    const key = row.line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(row);
  }
  const kept = new Set(preferDetailed(unique.map((row) => row.line)).map((line) => line.toLowerCase()));
  return unique.filter((row) => kept.has(row.line.toLowerCase()));
}

function heatCard(house: HouseId, wing: RiverWingMode | null): BinderCard | null {
  const tagged = taggedHeatLines(house);
  const kinds = HEAT_ORDER.filter((kind) => tagged.some((row) => heatMatches(row.line).includes(kind)));
  if (kinds.length === 0) return null;

  const sections: BinderSection[] = [];
  if (house === 'river' && wing && wing !== 'whole') {
    sections.push({
      heading: 'On the grounds',
      lines: ['These are outside on the River House grounds.'],
    });
  }
  const shared = tagged.filter((row) => heatMatches(row.line).length > 1).map((row) => row.line);
  if (shared.length > 0) sections.push({ heading: 'Outside', lines: shared });
  for (const kind of HEAT_ORDER) {
    const lines = tagged
      .filter((row) => {
        const own = heatMatches(row.line);
        if (own.length !== 1) return false;
        return own[0] === kind;
      })
      .map((row) => row.line);
    const siblings = tagged
      .filter((row) => heatMatches(row.line).length === 0 && row.kinds.length === 1 && row.kinds[0] === kind)
      .map((row) => row.line);
    const combined = [...lines, ...siblings];
    if (combined.length === 0) continue;
    sections.push({ heading: HEAT_LABEL[kind], lines: combined });
  }
  const water = sentences(houseRules(house).find((rule) => rule.id === 'river')?.text ?? '').filter(isBinderProseSafe);
  if (water.length > 0) sections.push({ heading: 'The water', lines: water });

  return {
    kind: 'quick-start',
    kicker: 'Quick start',
    title: heatTitle(kinds),
    sections,
    footnote: STAY_LINK_NOTE,
  };
}

function quietCard(house: HouseId): BinderCard {
  const stay = houseStay(house);
  const quiet = quietHoursSentence(house);
  const ruleLines = uniqueSafe(houseRules(house).flatMap((rule) => sentences(rule.text))).filter((line) => line !== quiet);
  const sections: BinderSection[] = [];
  if (quiet && isBinderProseSafe(quiet)) sections.push({ heading: 'Quiet hours', lines: [quiet] });
  sections.push({
    heading: 'Check-in and checkout',
    lines: uniqueSafe([`Check-in is ${stay.checkIn}.`, `Checkout is ${stay.checkOut}.`]),
  });
  if (ruleLines.length > 0) sections.push({ heading: 'House rules', lines: ruleLines });
  const leaving = uniqueSafe(stay.checkout);
  if (leaving.length > 0) sections.push({ heading: 'Before you leave', lines: leaving });
  const arrival = uniqueSafe([stay.arrival, stay.parking]);
  if (arrival.length > 0) sections.push({ heading: 'Arrival', lines: arrival });
  if (isBinderProseSafe(stay.emergency)) sections.push({ heading: 'If something is wrong', lines: [stay.emergency] });
  return {
    kind: 'quiet-hours',
    kicker: 'Mountain quiet hours',
    title: 'Check-in, checkout, and quiet hours',
    sections,
    footnote: STAY_LINK_NOTE,
  };
}

function bedsideCard(house: HouseId, wing: RiverWingMode | null, url: string, svg: string | undefined): BinderCard {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  const partial = wing && wing !== 'whole' ? wing : null;
  const placeName = partial ? riverUnit(partial).name : HOUSE_NAME[house];
  const sections: BinderSection[] = [];

  if (partial) {
    const unit = riverUnit(partial);
    const room = profile.rooms.find((item) => item.name === unit.name.replace(/^River /, ''));
    sections.push({
      heading: 'This part',
      lines: uniqueSafe([
        `${unit.name} is part of the River House.`,
        room?.where ?? '',
        room?.beds ?? '',
        room?.note ?? `Sleeps ${unit.sleeps}.`,
      ]),
    });
    const interior = wingInterior(partial);
    if (interior.length > 0) sections.push({ heading: 'In this part', lines: interior });
  } else {
    const about = uniqueSafe([
      profile.tagline,
      profile.scale,
      stay.bedrooms ?? '',
      `Sleeps ${stay.sleeps}.`,
      house === 'river' ? `Three parts: ${RIVER_UNIT_DETAIL.map((unit) => unit.name).join(', ')}.` : '',
      ...bedsideAmenityLines(house),
    ]);
    sections.push({ heading: 'This house', lines: about });
  }

  const finding = uniqueSafe([profile.setting, stay.arrival, stay.parking]);
  if (finding.length > 0) sections.push({ heading: 'Finding it', lines: finding });
  sections.push({
    heading: 'Ask Nora',
    lines: ['Ask Nora is inside the private stay app on this card.'],
  });

  return {
    kind: 'bedside',
    kicker: 'Bedside concierge',
    title: placeName,
    sections,
    footnote: STAY_LINK_NOTE,
    qrUrl: url,
    ...(svg ? { qrSvg: svg } : {}),
  };
}

function seal(card: BinderCard): BinderCard {
  const sections = card.sections
    .map((section) => ({
      heading: section.heading,
      lines: section.lines.filter(isBinderProseSafe),
    }))
    .filter((section) => section.heading.trim().length > 0 && section.lines.length > 0);
  const footnote = isBinderProseSafe(card.footnote) ? card.footnote : STAY_LINK_NOTE;
  return { ...card, sections, footnote };
}

export function buildWelcomeBinder(input: {
  house: HouseId;
  wing?: string | null;
  style?: string | null;
  stayToken?: string | null;
  origin?: string | null;
}): WelcomeBinder {
  const house = assertHouse(input.house);
  const wing = resolveWing(house, input.wing);
  const style = binderStyle(input.style);
  const url = stayAppUrl({ origin: input.origin, stayToken: input.stayToken });
  let svg: string | undefined;
  try {
    svg = binderQrSvg(url);
  } catch {
    svg = undefined;
  }
  const bedside = seal(bedsideCard(house, wing, url, svg));
  const quick = heatCard(house, wing);
  const quiet = seal(quietCard(house));
  const cards = [bedside, quick ? seal(quick) : null, quiet].filter((card): card is BinderCard => card !== null);
  const heat = HEAT_ORDER.filter((kind) =>
    cards.some((card) => card.kind === 'quick-start' && (card.title.includes(HEAT_LABEL[kind]) || card.sections.some((section) => section.lines.some((line) => HEAT_PATTERN[kind].test(line)) || HEAT_PATTERN[kind].test(section.heading)))),
  );
  return {
    house,
    wing,
    style,
    placeName: bedside.title,
    heat,
    cards,
  };
}

/** Every printed word, including the stay link and not the SVG mark. */
export function binderText(binder: WelcomeBinder): string {
  const chunks: string[] = [binder.placeName];
  for (const card of binder.cards) {
    chunks.push(card.kicker, card.title, card.footnote);
    if (card.qrUrl) chunks.push(card.qrUrl);
    for (const section of card.sections) chunks.push(section.heading, ...section.lines);
  }
  return chunks.filter((chunk) => chunk.trim().length > 0).join('\n');
}
