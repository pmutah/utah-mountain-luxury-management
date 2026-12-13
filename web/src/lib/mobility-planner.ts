import { CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map';
import { houseProfile } from './house-catalog';
import { houseStay } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

/**
 * Multi-generational comfort notes for River, Ranch, Lindon, and River + Ranch.
 *
 * Room levels, gear, yards, and trail lines are read from `houseProfile`, `houseStay`,
 * `CANYON_PINS`, `TRAVEL_ORIGINS`, and `RIVER_UNIT_DETAIL`. This file does not certify
 * access, and it does not add a doorway width, a ramp grade, a price, or a secret.
 */

export const MOBILITY_NOTE_TITLE = 'Family Mobility & Stroller Readiness Note';

export const MOBILITY_HONESTY =
  'None of these homes publish a formal ADA certification. This guide does not claim ADA compliance, a step-free route, a ramp, or a measured doorway.';

export const MOBILITY_ASK_NORA =
  'If a wheelchair, a walker, or a doorway width matters, ask Nora before you hold.';

export const MOBILITY_LENSES = [
  {
    id: 'grandparents-stairs',
    label: 'Grandparents & Stairs',
    summary: 'Main-floor rooms the listings name, and rooms placed on other levels or in a separate wing.',
  },
  {
    id: 'strollers-toddlers',
    label: 'Strollers & Toddlers',
    summary: 'Gear and yards on the amenity lists, plus the paved Provo River Parkway to Bridal Veil Falls.',
  },
  {
    id: 'paved-outings',
    label: 'Paved Outings',
    summary: 'The paved Provo River Parkway to Bridal Veil Falls, with planning drives from the canyon map.',
  },
  {
    id: 'winter-footing',
    label: 'Winter Footing',
    summary:
      'Published snow and ice notes. Wear traction footwear. This guide does not promise ice-free roads or walkways.',
  },
] as const;

export type MobilityLensId = (typeof MOBILITY_LENSES)[number]['id'];
export type MobilityScope = HouseId | 'together';

export type MobilityCard = {
  id: MobilityScope;
  name: string;
  points: string[];
  gaps: string[];
};

export type MobilityLens = {
  id: MobilityLensId;
  label: string;
  summary: string;
  houses: MobilityCard[];
};

export type MobilityBrief = {
  stayLabel: string;
  honesty: string;
  askNora: string;
  lenses: MobilityLens[];
  note: string;
};

const SCOPE_LABEL: Record<MobilityScope, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
  together: 'River + Ranch',
};

const LEVEL_GAP =
  'No doorway width, entrance step count, or step count between levels is published. A main-level room is not a step-free entrance.';

const TRAIL_GAP = 'Paved is the published surface. This guide does not promise a clear trail in snow.';

const FOOTING =
  'Snow and ice can stay on walkways, driveways, and the paved canyon path after a road is plowed. Wear traction footwear. This guide does not promise ice-free roads or walkways.';

function period(text: string): string {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (!trimmed) return '';
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

function keep(lines: Array<string | null | undefined | false>): string[] {
  return lines.map((line) => (line ? period(line) : '')).filter((line) => line.length > 0);
}

function countNoun(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function sentencesOf(house: HouseId): string[] {
  return houseProfile(house).story.flatMap((paragraph) =>
    paragraph
      .split(/(?<=[.!?])\s+/)
      .map((sentence) => sentence.trim())
      .filter((sentence) => sentence.length > 0),
  );
}

function sentence(house: HouseId, pattern: RegExp): string | null {
  return sentencesOf(house).find((line) => pattern.test(line)) ?? null;
}

function pin(id: string) {
  const found = CANYON_PINS.find((item) => item.id === id);
  if (!found) throw new Error(`Missing canyon pin: ${id}`);
  return found;
}

function origin(id: string) {
  const found = TRAVEL_ORIGINS.find((item) => item.id === id);
  if (!found) throw new Error(`Missing travel origin: ${id}`);
  return found;
}

function nearby(house: HouseId, name: string) {
  const found = houseStay(house).nearby.find((item) => item.name === name);
  if (!found) throw new Error(`Missing nearby place: ${house} ${name}`);
  return found;
}

function groupWith(house: HouseId, pattern: RegExp): { title: string; item: string } | null {
  for (const group of houseProfile(house).amenityGroups) {
    const item = group.items.find((entry) => pattern.test(entry));
    if (item) return { title: group.title, item };
  }
  return null;
}

function roomsOf(house: HouseId) {
  return houseProfile(house).rooms.filter((room) => !/^baths$/i.test(room.name) && !/whole house/i.test(room.name));
}

function mainFloorSleepNamed(house: HouseId): boolean {
  return roomsOf(house).some((room) => {
    if (!/bedroom|suite|casita|master/i.test(room.name)) return false;
    return /main floor|main level/i.test(`${room.where} ${room.note ?? ''}`);
  });
}

function levelPoint(house: HouseId, where: RegExp, label: string): string | null {
  const names = roomsOf(house)
    .filter((room) => where.test(room.where))
    .map((room) => room.name);
  if (names.length === 0) return null;
  return `${SCOPE_LABEL[house]} ${label}: ${names.join(', ')}.`;
}

function bathPoint(house: HouseId): string | null {
  const baths = houseProfile(house).rooms.find((room) => /^baths$/i.test(room.name));
  if (!baths) return null;
  return `${SCOPE_LABEL[house]} baths: ${baths.beds}. ${baths.where}.`;
}

function gearPoint(house: HouseId): string | null {
  const pack = groupWith(house, /pack\s*.\s*n\s*play/i);
  const chair = groupWith(house, /\bhigh chair\b/i);
  if (pack && chair && pack.title === chair.title) {
    return `${SCOPE_LABEL[house]} publishes ${pack.item} and ${chair.item} on the ${pack.title} list.`;
  }
  const found = [pack, chair].filter((entry): entry is { title: string; item: string } => entry !== null);
  if (found.length === 0) return null;
  return found.map((entry) => `${SCOPE_LABEL[house]} publishes ${entry.item} on the ${entry.title} list.`).join(' ');
}

function yardPoint(house: HouseId): string | null {
  const yard = groupWith(house, /fenced yard/i);
  if (!yard) return null;
  return `${SCOPE_LABEL[house]} publishes ${yard.item} on the ${yard.title} list.`;
}

function missingGear(house: HouseId, pattern: RegExp, label: string): string | null {
  if (groupWith(house, pattern)) return null;
  return `${SCOPE_LABEL[house]} listing does not name a ${label}.`;
}

function parkwayPointer(house: HouseId): string {
  const bridal = pin('bridal');
  return `${SCOPE_LABEL[house]}: the paved Provo River Parkway to ${bridal.name} is the published walking and biking trail. Canyon map planning drive: ${bridal.minutes[house]} minutes.`;
}

function placeLine(house: HouseId, name: string): string {
  const item = nearby(house, name);
  const area = item.area ? `, ${item.area}` : '';
  return `${SCOPE_LABEL[house]} guest guide: ${item.name}${area}. ${item.note}`;
}

function riverWingPoints(): string[] {
  return RIVER_UNIT_DETAIL.map((unit) => {
    const room = houseProfile('river').rooms.find((item) => item.name === unit.name.replace(/^River\s+/, ''));
    const where = room?.where ? ` (${room.where})` : '';
    const garage =
      room?.where && /over the garage/i.test(room.where)
        ? ' The listing places it over the garage, so this guide does not treat it as a main-floor room.'
        : '';
    return period(
      `${unit.name}${where}: ${countNoun(unit.bedrooms, 'bedroom')}, ${countNoun(unit.beds, 'bed')}, ${countNoun(unit.baths, 'bath')}, sleeps ${unit.sleeps}.${garage}`,
    );
  });
}

function stairGaps(house: HouseId): string[] {
  const gaps = [LEVEL_GAP];
  if (house === 'river' && !mainFloorSleepNamed(house)) {
    gaps.push('The River House published room list does not name a bedroom on the main floor.');
  }
  if (house === 'ranch') {
    gaps.push('The Ranch House listing does not say the main-floor master opens into its own bath.');
  }
  if (house === 'lindon') {
    gaps.push(
      'The Lindon House listing publishes one bath on each level and does not say which room opens into the main-level bath.',
    );
  }
  return gaps;
}

function card(id: MobilityScope, points: Array<string | null | undefined | false>, gaps: Array<string | null | undefined | false>): MobilityCard {
  return { id, name: SCOPE_LABEL[id], points: keep(points), gaps: keep(gaps) };
}

function joinCards(cards: MobilityCard[], lead?: string): MobilityCard {
  return card(
    'together',
    [lead, ...cards.flatMap((item) => item.points)],
    cards.flatMap((item) => item.gaps),
  );
}

function dedupe(lines: string[]): string[] {
  return [...new Set(lines)];
}

function grandparentsHouse(house: HouseId): MobilityCard {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  const master = profile.rooms.find((room) => /master/i.test(room.name));
  const casita = profile.rooms.find((room) => /casita/i.test(room.name));
  const living = profile.rooms.find((room) => /living room/i.test(room.name));
  const mainBeds = roomsOf(house).filter((room) => /bedroom/i.test(room.name) && /main level/i.test(room.where));
  const lower = roomsOf(house).filter((room) => /lower|basement/i.test(room.where));
  const points = [
    house === 'river' ? null : stay.bedrooms ? `${SCOPE_LABEL[house]} listing: ${stay.bedrooms}` : null,
    sentence(house, /main floor holds the kitchen/i),
    sentence(house, /lower level is the fun one/i),
    sentence(house, /main floor is one open room/i),
    sentence(house, /second kitchen in the recreation wing/i),
    sentence(house, /stone fireplace in the living room/i),
    master
      ? `${SCOPE_LABEL[house]} ${master.name}: ${master.beds}, ${master.where}. ${master.note ?? ''}`
      : null,
    casita
      ? `${SCOPE_LABEL[house]} ${casita.name}: ${casita.beds}, ${casita.where}. ${casita.note ?? ''} The listing does not describe the walk from the garage to this room.`
      : null,
    mainBeds.length > 0
      ? `${SCOPE_LABEL[house]} main-level bedrooms: ${mainBeds.map((room) => `${room.name} (${room.beds})`).join('; ')}.`
      : null,
    living && /main level/i.test(living.where)
      ? `${SCOPE_LABEL[house]} main-floor living: ${living.name}, ${living.beds}, ${living.where}.`
      : null,
    lower.length > 0
      ? `${SCOPE_LABEL[house]} lower level: ${lower.map((room) => `${room.name}${room.note ? ` (${room.note})` : ''}`).join('; ')}.`
      : null,
    levelPoint(house, /upper/i, 'upper level'),
    bathPoint(house),
  ];
  if (house === 'river') points.push(...riverWingPoints());
  return card(house, points, stairGaps(house));
}

function strollerGaps(house: HouseId): string[] {
  const gaps = [
    missingGear(house, /pack\s*.\s*n\s*play/i, 'pack \u2019n play'),
    missingGear(house, /\bhigh chair\b/i, 'high chair'),
    missingGear(house, /fenced yard/i, 'fenced yard'),
  ];
  const bunks = roomsOf(house).filter((room) => /bunk/i.test(`${room.beds} ${room.note ?? ''}`));
  if (bunks.length > 0) {
    gaps.push(
      `${bunks.map((room) => room.name).join(' and ')}: the listing does not describe these bunks as toddler beds, and it does not publish guardrail or ladder details.`,
    );
  }
  if (house === 'river' && sentence(house, /bunks for the kids/i)) {
    gaps.push('The River House story mentions bunks for the kids. Guardrail and ladder details are not published.');
  }
  return gaps.filter((gap): gap is string => Boolean(gap));
}

function strollersHouse(house: HouseId): MobilityCard {
  const hot = houseStay(house).notes.find((note) => /hot tub/i.test(note.title) && /kid/i.test(note.body));
  const water = house === 'river' ? houseStay(house).notes.find((note) => /^the river$/i.test(note.title)) : undefined;
  const across = house === 'lindon' ? sentence(house, /across the street/i) : null;
  const aquatics =
    house === 'lindon'
      ? houseProfile(house).highlights.find((item) => /aquatics/i.test(`${item.title} ${item.detail}`))
      : undefined;
  return card(
    house,
    [
      gearPoint(house),
      yardPoint(house),
      hot ? `At ${SCOPE_LABEL[house]}, ${hot.title}: ${hot.body}` : null,
      water ? `At ${SCOPE_LABEL[house]}, ${water.title}: ${water.body}` : null,
      across,
      aquatics ? `${aquatics.title}: ${aquatics.detail} A street is part of that published walk.` : null,
      house === 'river' ? sentence(house, /bunks for the kids/i) : null,
      parkwayPointer(house),
    ],
    strollerGaps(house),
  );
}

function pavedHouse(house: HouseId): MobilityCard {
  const bridal = pin('bridal');
  const vivian = pin('vivian');
  const trailEnd = house === 'river' ? sentence(house, /paved river trail/i) : null;
  return card(
    house,
    [
      `${SCOPE_LABEL[house]}: ${bridal.name}, ${bridal.corridor}. ${bridal.note}`,
      `Canyon map planning drive from ${SCOPE_LABEL[house]}: ${bridal.minutes[house]} minutes.`,
      placeLine(house, 'Provo River Parkway'),
      placeLine(house, 'Bridal Veil Falls'),
      house === 'river' ? `${vivian.name}: ${vivian.note}` : null,
      trailEnd,
    ],
    [TRAIL_GAP],
  );
}

function ownWinter(house: HouseId): string[] {
  const stay = houseStay(house);
  const lines: string[] = [];
  if (/winter|ice|snow|plow|AWD|4WD/i.test(stay.arrival)) lines.push(`${SCOPE_LABEL[house]} arrival: ${stay.arrival}`);
  if (/winter|ice|snow|plow|AWD|4WD/i.test(stay.parking)) lines.push(`${SCOPE_LABEL[house]} parking: ${stay.parking}`);
  if (lines.length === 0) {
    lines.push(
      `${SCOPE_LABEL[house]} arrival and parking do not publish a winter ice line. A Provo Canyon drive still uses the notes below.`,
    );
  }
  return lines;
}

function canyonWinter(): string[] {
  const driving = nearby('river', 'Winter driving');
  const slc = origin('slc');
  const ridge = origin('sundance-origin');
  return [
    `River guest guide, ${driving.name}: ${driving.note}`,
    `Canyon map, ${slc.label}: ${slc.winterNote}`,
    `Canyon map, ${ridge.label}: ${ridge.winterNote}`,
    FOOTING,
  ];
}

function winterHouse(house: HouseId): MobilityCard {
  return card(house, [...ownWinter(house), ...canyonWinter()], []);
}

function togetherLead(): string {
  const vivian = pin('vivian');
  return `River + Ranch is two houses. The canyon map planning drive from the Ranch House to ${vivian.name} is ${vivian.minutes.ranch} minutes.`;
}

function grandparentsTogether(): MobilityCard {
  const joined = joinCards([grandparentsHouse('river'), grandparentsHouse('ranch')], togetherLead());
  return { ...joined, points: dedupe(joined.points), gaps: dedupe(joined.gaps) };
}

function strollersTogether(): MobilityCard {
  const joined = joinCards([strollersHouse('river'), strollersHouse('ranch')]);
  return { ...joined, points: dedupe(joined.points), gaps: dedupe(joined.gaps) };
}

function pavedTogether(): MobilityCard {
  const bridal = pin('bridal');
  const vivian = pin('vivian');
  return card(
    'together',
    [
      togetherLead(),
      `${bridal.name}, ${bridal.corridor}. ${bridal.note}`,
      `Canyon map planning drives: ${SCOPE_LABEL.river} ${bridal.minutes.river} minutes, ${SCOPE_LABEL.ranch} ${bridal.minutes.ranch} minutes.`,
      placeLine('river', 'Provo River Parkway'),
      placeLine('ranch', 'Provo River Parkway'),
      placeLine('river', 'Bridal Veil Falls'),
      placeLine('ranch', 'Bridal Veil Falls'),
      `${vivian.name}: ${vivian.note}`,
      sentence('river', /paved river trail/i),
    ],
    [TRAIL_GAP],
  );
}

function winterTogether(): MobilityCard {
  const canyon = canyonWinter();
  const riverOwn = winterHouse('river').points.filter((line) => !canyon.includes(line));
  const ranchOwn = winterHouse('ranch').points.filter((line) => !canyon.includes(line));
  return card('together', [...ranchOwn, ...riverOwn, ...canyon], []);
}

function cardsFor(lens: MobilityLensId, scope: MobilityScope): MobilityCard {
  if (scope === 'together') {
    if (lens === 'grandparents-stairs') return grandparentsTogether();
    if (lens === 'strollers-toddlers') return strollersTogether();
    if (lens === 'paved-outings') return pavedTogether();
    return winterTogether();
  }
  if (lens === 'grandparents-stairs') return grandparentsHouse(scope);
  if (lens === 'strollers-toddlers') return strollersHouse(scope);
  if (lens === 'paved-outings') return pavedHouse(scope);
  return winterHouse(scope);
}

function scopesFor(house?: MobilityScope): MobilityScope[] {
  if (house === 'together') return ['together'];
  if (house) return [house];
  return ['river', 'ranch', 'lindon', 'together'];
}

function stayLabel(house?: MobilityScope): string {
  if (!house) return 'River, Ranch, Lindon, and River + Ranch';
  return SCOPE_LABEL[house];
}

function renderNote(stay: string, lenses: MobilityLens[]): string {
  const lines: string[] = [MOBILITY_NOTE_TITLE, `Stay: ${stay}`, ''];
  for (const lens of lenses) {
    lines.push(lens.label, lens.summary);
    for (const house of lens.houses) {
      lines.push(house.name);
      for (const point of house.points) lines.push(`- ${point}`);
      for (const gap of house.gaps) lines.push(`- ${gap}`);
    }
    lines.push('');
  }
  lines.push(MOBILITY_HONESTY, MOBILITY_ASK_NORA);
  return lines.join('\n').trim();
}

/** Published mobility notes for one house, River + Ranch, or the full comparison. */
export function mobilityBrief(house?: MobilityScope): MobilityBrief {
  const scopes = scopesFor(house);
  const lenses: MobilityLens[] = MOBILITY_LENSES.map((lens) => ({
    id: lens.id,
    label: lens.label,
    summary: lens.summary,
    houses: scopes.map((scope) => cardsFor(lens.id, scope)),
  }));
  const stay = stayLabel(house);
  return {
    stayLabel: stay,
    honesty: MOBILITY_HONESTY,
    askNora: MOBILITY_ASK_NORA,
    lenses,
    note: renderNote(stay, lenses),
  };
}

/** Copyable note for Nora chat or an extended-family text. */
export function familyMobilityNote(house?: MobilityScope): string {
  return mobilityBrief(house).note;
}
