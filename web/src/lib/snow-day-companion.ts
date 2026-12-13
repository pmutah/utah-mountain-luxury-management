/**
 * Storm-day backup plans for the River House, the Ranch House, and the Lindon House.
 *
 * Stay-in blocks are read from the published house catalog and the guest guide.
 * A sauna, a hot tub, a game room, or a fireplace is included only when that
 * listing already says so. Valley stops are the published Thanksgiving Point,
 * BYU, and Riverwoods notes, with a Sunday-hours reminder and a Google Maps
 * search. This module does not report live road conditions.
 */

import { CANYON_LIVE_PORTALS, CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map';
import { houseProfile, type HouseProfile } from './house-catalog';
import { houseStay } from './house-stay';
import type { HouseId } from './market/types';

export const SNOW_DAY_MODES = [
  { id: 'stay-in', label: 'Stay in', detail: 'Zero driving. The day stays on the property.' },
  { id: 'valley-indoor', label: 'Valley indoor', detail: 'Indoor Utah Valley stops after you check UDOT yourself.' },
] as const;

export type SnowDayMode = (typeof SNOW_DAY_MODES)[number]['id'];

export const SNOW_DAY_GROUPS = [
  { id: 'families-with-kids', label: 'Families with kids' },
  { id: 'couples', label: 'Couples' },
  { id: 'multi-gen', label: 'Multi-gen' },
  { id: 'ski-crew', label: 'Ski crew' },
] as const;

export type SnowDayGroup = (typeof SNOW_DAY_GROUPS)[number]['id'];

export const SNOW_HOUSES = [
  { id: 'river', label: 'River House' },
  { id: 'ranch', label: 'Ranch House' },
  { id: 'lindon', label: 'Lindon House' },
] as const satisfies readonly { id: HouseId; label: string }[];

export const STORM_PLAN_HEADING = 'Storm-Day Backup Plan';

export const UDOT_SNOW_SAFETY_NOTE =
  'Heavy snow in Provo Canyon is a reason to favor the house. This plan does not report live road conditions and does not decide whether US-189 should be driven. Check UDOT cameras, plows, and traction laws before any drive.';

export const SUNDAY_HOURS_REMINDER =
  'Hours change, and many Utah Valley museums and shops close or shorten hours on Sundays — confirm before you leave the house.';

export type SnowPlace = 'indoor' | 'property';

export type SnowAmenityFlags = {
  sauna: boolean;
  hotTub: boolean;
  pergola: boolean;
  gameGarage: boolean;
  gameRoom: boolean;
  fireplace: boolean;
  kitchen: boolean;
  smartTv: boolean;
};

export type SnowDayBlock = {
  id: string;
  title: string;
  detail: string;
  source: string;
  place: SnowPlace;
  lead: boolean;
};

export type SnowDayOuting = {
  id: string;
  name: string;
  detail: string;
  source: string;
  mapsQuery: string;
  mapsUrl: string;
  sundayNote: string;
};

export type SnowDayPlan = {
  house: HouseId;
  houseName: string;
  mode: SnowDayMode;
  modeLabel: string;
  group: SnowDayGroup;
  groupLabel: string;
  safetyNote: string;
  udotTitle: string;
  udotHref: string;
  udotDetail: string;
  drivingLine: string;
  groupNote: string;
  blocks: readonly SnowDayBlock[];
  outings: readonly SnowDayOuting[];
  card: string;
};

export type SnowDayPlanInput = {
  house: HouseId;
  mode?: SnowDayMode | string | null;
  group?: SnowDayGroup | string | null;
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const RIVER_LEAD: Record<SnowDayGroup, string> = {
  'families-with-kids': 'game-garage',
  couples: 'barrel-sauna',
  'multi-gen': 'fireplace',
  'ski-crew': 'hot-tub-snow',
};

const RANCH_LEAD: Record<SnowDayGroup, string> = {
  'families-with-kids': 'game-room',
  couples: 'pergola-tub',
  'multi-gen': 'bake-off',
  'ski-crew': 'brick-fireplace',
};

const LINDON_LEAD: Record<SnowDayGroup, string> = {
  'families-with-kids': 'board-game',
  couples: 'movie-lounge',
  'multi-gen': 'stone-fireplace',
  'ski-crew': 'kitchen-baking',
};

const STAY_NOTE: Record<HouseId, Record<SnowDayGroup, string>> = {
  river: {
    'families-with-kids':
      'Kids lead in the heated game garage. The barrel sauna, the hot tub in the snow, and the fireplace stay on the property.',
    couples: 'Couples lead with the barrel sauna, then the hot tub in the snow, and close at the fireplace.',
    'multi-gen':
      'Multi-gen leads at the fireplace, with the heated game garage between the barrel sauna and the hot tub.',
    'ski-crew': 'Ski crew leads with the hot tub in the snow after the barrel sauna, then the heated game garage.',
  },
  ranch: {
    'families-with-kids':
      'Kids lead in the game room. The pergola hot tub and the family kitchen bake-off stay at the house.',
    couples: 'Couples lead with the pergola hot tub, then the brick fireplace.',
    'multi-gen': 'Multi-gen leads with a family kitchen bake-off, then the game room.',
    'ski-crew': 'Ski crew leads at the brick fireplace after the pergola hot tub.',
  },
  lindon: {
    'families-with-kids': 'Kids lead with a board game you brought, then kitchen baking and the movie lounge.',
    couples: 'Couples lead in the movie lounge by the stone fireplace.',
    'multi-gen': 'Multi-gen leads at the stone fireplace, with baking and a board game you brought.',
    'ski-crew': 'Ski crew leads with kitchen baking, then the movie lounge.',
  },
};

const VALLEY_NOTE: Record<SnowDayGroup, string> = {
  'families-with-kids': 'Families start with the Thanksgiving Point museums, then indoor shops at Riverwoods.',
  couples: 'Couples start at the BYU Museum of Art, then Riverwoods indoor shops and a cinema search.',
  'multi-gen': 'Multi-gen starts with the Thanksgiving Point museums, then the BYU Museum of Art.',
  'ski-crew':
    'Ski crew starts with Riverwoods indoor shops and a cinema search, then the BYU Museum of Art if you want galleries.',
};

const VALLEY_ORDER: Record<SnowDayGroup, readonly string[]> = {
  'families-with-kids': ['thanksgiving-museums', 'riverwoods-indoor'],
  couples: ['byu-museum-of-art', 'riverwoods-indoor'],
  'multi-gen': ['thanksgiving-museums', 'byu-museum-of-art'],
  'ski-crew': ['riverwoods-indoor', 'byu-museum-of-art'],
};

const SECRET =
  /\$|door\s*code|wi-?fi|\bwifi\b|password|\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b|book now|instant book|instantly book|reserve now|pay now|\bfees?\b|\btickets?\b/i;

const ROAD_PROMISE =
  /passable|\bkept plowed\b|\bsafe to drive\b|\broad is open\b|\broads are open\b|\bcanyon is open\b|\bhighway is open\b|\bUS-189 is open\b|\bUS-189 is clear\b|\bcanyon is clear\b|\byou can get through\b/i;

const VALLEY_DRIVING =
  'Valley indoor stops are for after you have checked UDOT and chosen to leave. This plan does not decide the drive.';

export function normalizeSnowMode(value: string | null | undefined): SnowDayMode {
  const found = SNOW_DAY_MODES.find((item) => item.id === value);
  return found ? found.id : 'stay-in';
}

export function normalizeSnowGroup(value: string | null | undefined): SnowDayGroup {
  const found = SNOW_DAY_GROUPS.find((item) => item.id === value);
  return found ? found.id : 'families-with-kids';
}

export function googleMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function publishedSnowFlags(house: HouseId): SnowAmenityFlags {
  const text = catalogBlob(assertHouse(house));
  return {
    sauna: /\bsauna\b/i.test(text),
    hotTub: /\bhot tub\b/i.test(text),
    pergola: /\bpergola\b/i.test(text),
    gameGarage: /\bgame garage\b/i.test(text),
    gameRoom: /\bgame room\b|\bpool table\b/i.test(text),
    fireplace: /\bfireplace\b/i.test(text),
    kitchen: /\bkitchen\b/i.test(text),
    smartTv: /\bsmart tvs\b/i.test(text),
  };
}

export function formatStormDayBackupPlan(plan: Omit<SnowDayPlan, 'card'>): string {
  const lines = [
    STORM_PLAN_HEADING,
    plan.houseName,
    `${plan.modeLabel} · ${plan.groupLabel}`,
    '',
    plan.safetyNote,
    `UDOT: ${plan.udotTitle}`,
    plan.udotDetail,
    plan.udotHref,
    '',
    plan.drivingLine,
    plan.groupNote,
    '',
  ];

  if (plan.mode === 'stay-in') {
    lines.push('THE DAY AT THE HOUSE');
    for (const block of plan.blocks) {
      const where = block.place === 'property' ? 'On the property' : 'Indoors';
      const lead = block.lead ? ' · Leads the day' : '';
      lines.push(`${block.title} — ${where}${lead}`, block.detail, `From the house: ${block.source}`, '');
    }
    lines.push('Zero driving. Copy this into the group chat. This plan quotes no prices.');
  } else {
    lines.push(SUNDAY_HOURS_REMINDER, '', 'INDOOR UTAH VALLEY');
    for (const outing of plan.outings) {
      lines.push(outing.name, outing.detail, `Published: ${outing.source}`, outing.sundayNote, outing.mapsUrl, '');
    }
    lines.push('Confirm hours before you leave. This plan quotes no prices.');
  }

  return lines.join('\n').trim();
}

export function buildSnowDayPlan(input: SnowDayPlanInput): SnowDayPlan {
  const house = assertHouse(input.house);
  const mode = normalizeSnowMode(input.mode);
  const group = normalizeSnowGroup(input.group);
  const portal = udotPortal();
  const draft: Omit<SnowDayPlan, 'card'> = {
    house,
    houseName: HOUSE_NAME[house],
    mode,
    modeLabel: modeLabel(mode),
    group,
    groupLabel: groupLabel(group),
    safetyNote: UDOT_SNOW_SAFETY_NOTE,
    udotTitle: portal.title,
    udotHref: portal.href,
    udotDetail: portal.detail,
    drivingLine: drivingLine(house, mode),
    groupNote: mode === 'valley-indoor' ? VALLEY_NOTE[group] : STAY_NOTE[house][group],
    blocks: mode === 'stay-in' ? stayBlocks(house, group) : [],
    outings: mode === 'valley-indoor' ? valleyOutings(group) : [],
  };
  return { ...draft, card: formatStormDayBackupPlan(draft) };
}

export function snowDayViolations(plan: SnowDayPlan): string[] {
  const errors: string[] = [];
  const blob = JSON.stringify(plan);
  if (SECRET.test(blob)) errors.push('secret');
  if (ROAD_PROMISE.test(blob)) errors.push('road-promise');
  if (plan.safetyNote !== UDOT_SNOW_SAFETY_NOTE) errors.push('safety-note');
  if (!plan.card.includes(plan.udotHref)) errors.push('udot-href');
  if (!plan.card.startsWith(STORM_PLAN_HEADING)) errors.push('heading');

  const { card, ...draft } = plan;
  if (card !== formatStormDayBackupPlan(draft)) errors.push('card');

  if (plan.mode === 'stay-in') {
    if (plan.outings.length !== 0) errors.push('stay-outings');
    if (plan.blocks.length === 0) errors.push('stay-blocks');
    if (plan.blocks.filter((block) => block.lead).length !== 1) errors.push('lead');
    if (!/zero driving/i.test(plan.drivingLine)) errors.push('zero-driving');
    if (plan.card.includes(SUNDAY_HOURS_REMINDER)) errors.push('sunday-on-stay');
    if (/google\.com\/maps\/search/i.test(plan.card)) errors.push('maps-on-stay');
    const flags = publishedSnowFlags(plan.house);
    const ritual = plan.blocks.map((block) => `${block.title}\n${block.detail}\n${block.source}`).join('\n');
    if (!flags.sauna && /\bsauna\b/i.test(ritual)) errors.push('sauna');
    if (!flags.hotTub && /\bhot tub\b/i.test(ritual)) errors.push('hot-tub');
    const published = catalogBlob(plan.house);
    for (const block of plan.blocks) {
      if (!published.includes(block.source)) errors.push(`source:${block.id}`);
    }
  } else {
    if (plan.blocks.length !== 0) errors.push('valley-blocks');
    if (plan.outings.length === 0) errors.push('valley-outings');
    if (!plan.card.includes(SUNDAY_HOURS_REMINDER)) errors.push('sunday');
    const expected = VALLEY_ORDER[plan.group];
    if (plan.outings.map((outing) => outing.id).join('|') !== expected.join('|')) errors.push('group-order');
    for (const outing of plan.outings) {
      if (outing.sundayNote !== SUNDAY_HOURS_REMINDER) errors.push(`sunday:${outing.id}`);
      if (outing.mapsUrl !== googleMapsSearchUrl(outing.mapsQuery)) errors.push(`maps:${outing.id}`);
      if (!isMapsSearch(outing.mapsUrl)) errors.push(`maps-shape:${outing.id}`);
      if (!valleySourceOk(outing)) errors.push(`outing-source:${outing.id}`);
    }
  }

  return errors;
}

function modeLabel(mode: SnowDayMode): string {
  const found = SNOW_DAY_MODES.find((item) => item.id === mode);
  if (!found) throw new Error('Unknown snow-day mode.');
  return found.label;
}

function groupLabel(group: SnowDayGroup): string {
  const found = SNOW_DAY_GROUPS.find((item) => item.id === group);
  if (!found) throw new Error('Unknown snow-day group.');
  return found.label;
}

function assertHouse(house: HouseId): HouseId {
  if (house !== 'river' && house !== 'ranch' && house !== 'lindon') {
    throw new Error('That house is not in the portfolio.');
  }
  return house;
}

function catalogBlob(house: HouseId): string {
  const profile: HouseProfile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
  ].join('\n');
}

function requireAmenity(house: HouseId, pattern: RegExp): string {
  for (const group of houseProfile(house).amenityGroups) {
    const hit = group.items.find((item) => pattern.test(item));
    if (hit) return hit;
  }
  throw new Error(`Published amenity missing for ${house}.`);
}

function requireHighlight(house: HouseId, pattern: RegExp): string {
  const hit = houseProfile(house).highlights.find((item) => pattern.test(`${item.title} ${item.detail}`));
  if (!hit) throw new Error(`Published highlight missing for ${house}.`);
  return hit.detail;
}

function requireStory(house: HouseId, pattern: RegExp): string {
  for (const paragraph of houseProfile(house).story) {
    for (const sentence of paragraph.split(/(?<=\.)\s+/)) {
      const line = sentence.trim();
      if (pattern.test(line)) return line;
    }
  }
  throw new Error(`Published story line missing for ${house}.`);
}

function requireNote(house: HouseId, pattern: RegExp): string {
  const note = houseStay(house).notes.find((item) => pattern.test(item.title));
  if (!note) throw new Error(`Published house note missing for ${house}.`);
  return note.body;
}

function nearbyPlace(house: HouseId, pattern: RegExp): { name: string; note: string; area?: string } {
  const place = houseStay(house).nearby.find((item) => pattern.test(item.name));
  if (!place) throw new Error(`Published nearby place missing for ${house}.`);
  return place;
}

function pin(id: string) {
  const row = CANYON_PINS.find((item) => item.id === id);
  if (!row) throw new Error(`Published canyon pin missing: ${id}.`);
  return row;
}

function origin(id: string) {
  const row = TRAVEL_ORIGINS.find((item) => item.id === id);
  if (!row) throw new Error(`Published travel origin missing: ${id}.`);
  return row;
}

function udotPortal() {
  const portal = CANYON_LIVE_PORTALS.find((item) => item.id === 'udot-canyon');
  if (!portal) throw new Error('UDOT canyon portal is missing from the canyon map.');
  return portal;
}

function drivingLine(house: HouseId, mode: SnowDayMode): string {
  if (mode === 'stay-in') {
    return 'Stay-in means zero driving. Every block is on this property while snow is heavy in Provo Canyon.';
  }
  if (house === 'river') {
    const vivian = pin('vivian');
    return `${VALLEY_DRIVING} The published pin is ${vivian.name}, on ${vivian.corridor}. A valley stop from here drives Provo Canyon. This plan does not decide that drive.`;
  }
  return `${VALLEY_DRIVING} ${HOUSE_NAME[house]} is in Lindon, on the valley floor, and these stops stay in Utah Valley.`;
}

function stayBlocks(house: HouseId, group: SnowDayGroup): SnowDayBlock[] {
  const flags = publishedSnowFlags(house);
  if (house === 'river') {
    if (!flags.sauna || !flags.hotTub || !flags.gameGarage || !flags.fireplace) {
      throw new Error('River House storm blocks are missing from the published listing.');
    }
    return leadFirst(riverBlocks(), RIVER_LEAD[group]);
  }
  if (house === 'ranch') {
    if (flags.sauna || !flags.hotTub || !flags.pergola || !flags.gameRoom || !flags.kitchen || !flags.fireplace) {
      throw new Error('Ranch House storm blocks do not match the published listing.');
    }
    return leadFirst(ranchBlocks(), RANCH_LEAD[group]);
  }
  if (flags.sauna || flags.hotTub || flags.gameGarage || !flags.fireplace || !flags.smartTv || !flags.kitchen) {
    throw new Error('Lindon House storm blocks do not match the published listing.');
  }
  return leadFirst(lindonBlocks(), LINDON_LEAD[group]);
}

function riverBlocks(): SnowDayBlock[] {
  const sauna = requireAmenity('river', /^Barrel sauna$/i);
  const tub = requireAmenity('river', /^Hot tub$/i);
  const garage = requireAmenity('river', /^Heated game garage$/i);
  const hearth = requireAmenity('river', /fireplace/i);
  const outside = requireHighlight('river', /barrel sauna|hot tub/i);
  const games = requireHighlight('river', /game garage/i);
  return [
    block(
      'barrel-sauna',
      'Barrel sauna in the snow',
      'property',
      sauna,
      `${sauna}. ${outside} Heat the barrel sauna and step into the snow beside it. Stay on the property.`,
    ),
    block(
      'hot-tub-snow',
      'Hot tub in the snow',
      'property',
      tub,
      `${tub}. Soak in the snow on the property. Stay on the grounds.`,
    ),
    block('game-garage', 'Heated game garage', 'indoor', garage, `${garage}. ${games} Keep the round indoors.`),
    block(
      'fireplace',
      'Great-room fireplace',
      'indoor',
      hearth,
      `${hearth}. The great room carries the rest of the storm day.`,
    ),
  ];
}

function ranchBlocks(): SnowDayBlock[] {
  const tub = requireAmenity('ranch', /hot tub/i);
  const lights = requireHighlight('ranch', /pergola/i);
  const cover = requireNote('ranch', /hot tub/i);
  const games = requireHighlight('ranch', /pool table|game room|arcade/i);
  const kitchen = requireAmenity('ranch', /full kitchen/i);
  const table = requireAmenity('ranch', /dining table/i);
  const hearth = requireStory('ranch', /brick fireplace/i);
  return [
    block('game-room', 'Game room', 'indoor', games, `${games} Keep the tournament indoors.`),
    block(
      'pergola-tub',
      'Pergola hot tub',
      'property',
      tub,
      `${tub}. ${lights} ${cover} The soak stays on the property.`,
    ),
    block(
      'bake-off',
      'Family kitchen bake-off',
      'indoor',
      kitchen,
      `${kitchen}. ${table}. Family kitchen bake-off while the snow stays outside.`,
    ),
    block('brick-fireplace', 'Brick fireplace', 'indoor', hearth, `${hearth} The brick fireplace holds the indoor hours.`),
  ];
}

function lindonBlocks(): SnowDayBlock[] {
  const hearth = requireAmenity('lindon', /stone fireplace/i);
  const story = requireStory('lindon', /stone fireplace/i);
  const screens = requireAmenity('lindon', /smart tvs/i);
  const kitchen = requireAmenity('lindon', /^Full kitchen$/i);
  const coffee = requireAmenity('lindon', /coffee and tea/i);
  return [
    block(
      'stone-fireplace',
      'Stone fireplace',
      'indoor',
      hearth,
      `${story} The stone fireplace is the indoor hearth for the storm.`,
    ),
    block(
      'movie-lounge',
      'Movie lounge',
      'indoor',
      screens,
      `${screens}. Movie lounge on the Smart TVs in the living room. Stay in for the storm.`,
    ),
    block(
      'board-game',
      'Board games you brought',
      'indoor',
      story,
      'A board game you brought can share the living room. The Lindon House does not publish a game room, so the game is one the group packs.',
    ),
    block(
      'kitchen-baking',
      'Kitchen baking',
      'indoor',
      kitchen,
      `${kitchen}. ${coffee}. Baking stays in the kitchen for the storm.`,
    ),
  ];
}

function block(id: string, title: string, place: SnowPlace, source: string, detail: string): SnowDayBlock {
  return { id, title, detail, source, place, lead: false };
}

function leadFirst(blocks: readonly SnowDayBlock[], leadId: string): SnowDayBlock[] {
  const lead = blocks.find((item) => item.id === leadId);
  if (!lead) throw new Error(`Missing snow-day block ${leadId}.`);
  return [
    { ...lead, lead: true },
    ...blocks.filter((item) => item.id !== leadId).map((item) => ({ ...item, lead: false })),
  ];
}

function valleyOutings(group: SnowDayGroup): SnowDayOuting[] {
  const catalog = new Map(valleyCatalog().map((outing) => [outing.id, outing]));
  return VALLEY_ORDER[group].map((id) => {
    const outing = catalog.get(id);
    if (!outing) throw new Error(`Missing valley outing ${id}.`);
    return outing;
  });
}

function valleyCatalog(): SnowDayOuting[] {
  const thanksgiving = nearbyPlace('lindon', /^Thanksgiving Point$/i);
  const byu = nearbyPlace('lindon', /^BYU campus$/i);
  const shops = pin('riverwoods');
  const point = origin('siliconslopes');
  return [
    outing(
      'thanksgiving-museums',
      'Thanksgiving Point museums',
      `Indoor museums from the guest guide: Museum of Natural Curiosity and the dinosaur museum. Gardens and the farm are outdoor, so they stay off this snow list. ${thanksgiving.note}`,
      `${thanksgiving.name}. ${thanksgiving.area ?? 'Lehi'}. ${thanksgiving.note}`,
      point.originQuery,
    ),
    outing(
      'byu-museum-of-art',
      'BYU Museum of Art',
      `${byu.note} This indoor stop is the BYU Museum of Art. Stadium games stay off a storm day.`,
      `${byu.name}. ${byu.area ?? 'Provo'}. ${byu.note}`,
      'BYU Museum of Art, Provo, UT',
    ),
    outing(
      'riverwoods-indoor',
      'Riverwoods indoor shops and cinema',
      `Indoor shops at ${shops.name}. ${shops.note} A cinema search uses this same pin. Confirm hours on the day. This plan quotes no prices.`,
      `${shops.name}. ${shops.corridor}. ${shops.note}`,
      shops.mapsQuery,
    ),
  ];
}

function outing(id: string, name: string, detail: string, source: string, mapsQuery: string): SnowDayOuting {
  return {
    id,
    name,
    detail,
    source,
    mapsQuery,
    mapsUrl: googleMapsSearchUrl(mapsQuery),
    sundayNote: SUNDAY_HOURS_REMINDER,
  };
}

function valleySourceOk(item: SnowDayOuting): boolean {
  if (item.id === 'thanksgiving-museums') {
    const place = nearbyPlace('lindon', /^Thanksgiving Point$/i);
    return item.source.includes(place.note) && item.mapsQuery === origin('siliconslopes').originQuery;
  }
  if (item.id === 'byu-museum-of-art') {
    const place = nearbyPlace('lindon', /^BYU campus$/i);
    return item.source.includes(place.note) && item.mapsQuery === 'BYU Museum of Art, Provo, UT';
  }
  if (item.id === 'riverwoods-indoor') {
    const shops = pin('riverwoods');
    return item.source.includes(shops.note) && item.mapsQuery === shops.mapsQuery;
  }
  return false;
}

function isMapsSearch(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.origin === 'https://www.google.com' &&
      url.pathname === '/maps/search/' &&
      url.searchParams.get('api') === '1' &&
      Boolean(url.searchParams.get('query'))
    );
  } catch {
    return false;
  }
}
