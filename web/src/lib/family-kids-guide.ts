/**
 * Family, toddler, and kids trip prep for the River House, the Ranch House, and the Lindon House.
 *
 * Play spaces, yards, soaks, and infant gear are read from `houseProfile` and `houseStay`.
 * A crib, pack ’n play, high chair, stair gate, or baby monitor is named only when that
 * listing already publishes it. Parents are told to bring the gear they prefer or to
 * confirm availability with Nora before arrival. This module has no DOM and no prices.
 */

import { houseProfile } from './house-catalog';
import { houseStay } from './house-stay';
import type { HouseId } from './market/types';

export const FAMILY_SHEET_HEADING = 'Family & Kids Prep Sheet';

export const FAMILY_SHEET_CLOSE = 'Copy this into the family text. This sheet quotes no prices.';

export const INFANT_GEAR_ASK =
  'Bring the infant gear you prefer, or confirm availability with Nora before arrival.';

export const SUNDAY_ERRAND_REMINDER =
  'Utah shops often close or shorten hours on Sunday. Buy diapers, groceries, and pharmacy items before Sunday, and confirm hours before you leave the house.';

export const FAMILY_AGE_BANDS = [
  {
    id: 'infants_toddlers',
    label: 'Infants & toddlers',
    detail: 'Sleep gear you trust, and an adult in reach.',
  },
  {
    id: 'young_kids',
    label: 'Young kids',
    detail: 'Supervised play in the spaces the listing names.',
  },
  {
    id: 'tweens_teens',
    label: 'Tweens & teens',
    detail: 'Published hangouts, with an adult still assigned.',
  },
  {
    id: 'mixed_ages',
    label: 'Mixed ages',
    detail: 'Little ones and older kids in the same plan.',
  },
] as const;

export type FamilyAgeBand = (typeof FAMILY_AGE_BANDS)[number]['id'];

export const FAMILY_SEASONS = [
  { id: 'winter', label: 'Winter', detail: 'Snow-play layers' },
  { id: 'warm', label: 'Warm season', detail: 'Sun and river layers' },
] as const;

export type FamilySeason = (typeof FAMILY_SEASONS)[number]['id'];

export const FAMILY_HOUSES = [
  { id: 'river', label: 'River House' },
  { id: 'ranch', label: 'Ranch House' },
  { id: 'lindon', label: 'Lindon House' },
] as const satisfies readonly { id: HouseId; label: string }[];

export const FAMILY_CHECK_GROUPS = [
  { id: 'bring', label: 'Bring' },
  { id: 'layers', label: 'Layers' },
  { id: 'safety', label: 'Safety' },
  { id: 'errands', label: 'Errands' },
] as const;

export type FamilyCheckGroup = (typeof FAMILY_CHECK_GROUPS)[number]['id'];

export type FamilyGearLine = {
  id: string;
  status: 'published' | 'unpublished';
  label: string;
  detail: string;
};

export type FamilyPlayHighlight = {
  id: string;
  title: string;
  detail: string;
  source: string;
};

export type FamilySafetyNote = {
  id: string;
  title: string;
  detail: string;
  source: string;
};

export type FamilyStop = {
  id: string;
  name: string;
  detail: string;
  source: string;
  mapsQuery: string;
  mapsUrl: string;
};

export type FamilyCheckItem = {
  id: string;
  group: FamilyCheckGroup;
  label: string;
  detail: string;
};

export type FamilyLayerPlan = {
  season: FamilySeason;
  title: string;
  detail: string;
  items: readonly string[];
};

export type PublishedFamilyFacts = {
  house: HouseId;
  crib: string | null;
  packPlay: string | null;
  highChair: string | null;
  stairGate: string | null;
  babyMonitor: string | null;
  sauna: string | null;
  hotTub: string | null;
  pergolaHotTub: string | null;
  gameGarage: string | null;
  fencedYard: string | null;
  stoneFireplace: string | null;
  gameRoom: boolean;
  riverFrontage: boolean;
  aquaticsAcrossStreet: boolean;
};

export type FamilyKidsGuide = {
  house: HouseId;
  houseName: string;
  age: FamilyAgeBand;
  ageLabel: string;
  season: FamilySeason;
  seasonLabel: string;
  ageLead: string;
  askNora: string;
  gear: readonly FamilyGearLine[];
  play: readonly FamilyPlayHighlight[];
  safety: readonly FamilySafetyNote[];
  layers: FamilyLayerPlan;
  stops: readonly FamilyStop[];
  sundayErrand: string;
  errandNote: string | null;
  checklist: readonly FamilyCheckItem[];
  sheet: string;
};

export type FamilyKidsInput = {
  house: HouseId;
  age?: FamilyAgeBand | string | null;
  season?: FamilySeason | string | null;
};

type InfantGearKey = 'crib' | 'packPlay' | 'highChair' | 'stairGate' | 'babyMonitor';

const GEAR_SPECS = [
  { id: 'gear-crib', fact: 'crib', gap: 'a crib' },
  { id: 'gear-pack-play', fact: 'packPlay', gap: 'a pack \u2019n play' },
  { id: 'gear-high-chair', fact: 'highChair', gap: 'a high chair' },
  { id: 'gear-stair-gate', fact: 'stairGate', gap: 'a stair gate' },
  { id: 'gear-baby-monitor', fact: 'babyMonitor', gap: 'a baby monitor' },
] as const satisfies readonly { id: string; fact: InfantGearKey; gap: string }[];

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const WINTER_ITEMS = [
  'Waterproof shell',
  'Warm mid-layer',
  'Hat that covers the ears',
  'Waterproof mittens and a spare pair',
  'Wool or synthetic socks and a dry spare pair',
  'Boots with tread',
  'A full dry change of clothes in a bag',
] as const;

const WARM_ITEMS = [
  'Sun hat',
  'Light long sleeves',
  'Swim clothes from home',
  'Refillable water bottles',
  'A dry change after water or a long walk',
] as const;

const SECRET =
  /\$|door\s*code|\bwi-?fi\b|\bwifi\b|\bpassword\b|801-|435-|\bbook now\b|\binstantly book\b|\binstant book\b|\bpay now\b/i;

const RATINGS = /\b\d(?:\.\d)?\s*\/\s*5\b|\b\d(?:\.\d)?-star\b|\bstar rating\b|\brated\b|\breview score\b/i;

const BOOKING = /\bbook now\b|\binstantly book\b|\binstant book\b|\bpay now\b/i;

export function normalizeFamilyAge(value: string | null | undefined): FamilyAgeBand {
  const found = FAMILY_AGE_BANDS.find((item) => item.id === value);
  return found ? found.id : 'mixed_ages';
}

export function normalizeFamilySeason(value: string | null | undefined): FamilySeason {
  const found = FAMILY_SEASONS.find((item) => item.id === value);
  return found ? found.id : 'winter';
}

export function googleMapsFamilySearch(query: string): string {
  const params = new URLSearchParams({ api: '1', query });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function publishedFamilyFacts(house: HouseId): PublishedFamilyFacts {
  const id = assertHouse(house);
  const profile = houseProfile(id);
  const blob = [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => group.items),
  ].join('\n');
  return {
    house: id,
    crib: amenity(id, /\bcribs?\b/i),
    packPlay: amenity(id, /pack\s*.?\s*n play/i),
    highChair: amenity(id, /\bhigh chair\b/i),
    stairGate: amenity(id, /stair gate|baby gate/i),
    babyMonitor: amenity(id, /baby monitor/i),
    sauna: amenity(id, /\bsauna\b/i),
    hotTub: amenity(id, /\bhot tub\b/i),
    pergolaHotTub: amenity(id, /pergola/i),
    gameGarage: amenity(id, /game garage/i),
    fencedYard: amenity(id, /fenced yard/i),
    stoneFireplace: amenity(id, /stone fireplace/i),
    gameRoom: /game room|pool table/i.test(blob),
    riverFrontage: /provo river|river frontage/i.test(blob),
    aquaticsAcrossStreet: /aquatic/i.test(blob),
  };
}

export function formatFamilyKidsSheet(guide: Omit<FamilyKidsGuide, 'sheet'>): string {
  const lines = [
    FAMILY_SHEET_HEADING,
    guide.houseName,
    `${guide.ageLabel} · ${guide.seasonLabel}`,
    '',
    guide.ageLead,
    '',
    'GEAR BOUNDARY',
    guide.askNora,
  ];
  for (const line of guide.gear) {
    lines.push(line.label, line.detail, '');
  }
  lines.push('PLAY AT THE HOUSE');
  for (const play of guide.play) {
    lines.push(play.title, play.detail, `From the house: ${play.source}`, '');
  }
  lines.push('SAFETY');
  for (const note of guide.safety) {
    lines.push(note.title, note.detail, `From the house: ${note.source}`, '');
  }
  lines.push(guide.layers.title, guide.layers.detail);
  for (const item of guide.layers.items) lines.push(`• ${item}`);
  lines.push('', 'FAMILY STOPS');
  for (const stop of guide.stops) {
    lines.push(stop.name, stop.detail, `Published: ${stop.source}`, stop.mapsUrl, '');
  }
  lines.push('SUNDAY ERRANDS', guide.sundayErrand);
  if (guide.errandNote) lines.push(guide.errandNote);
  lines.push('', 'PARENT CHECKLIST');
  for (const item of guide.checklist) {
    lines.push(`[ ] ${item.label} — ${item.detail}`);
  }
  lines.push('', FAMILY_SHEET_CLOSE);
  return lines.join('\n').trim();
}

export function buildFamilyKidsGuide(input: FamilyKidsInput): FamilyKidsGuide {
  const house = assertHouse(input.house);
  const age = normalizeFamilyAge(input.age);
  const season = normalizeFamilySeason(input.season);
  const facts = publishedFamilyFacts(house);
  assertHouseShape(facts);
  const ageMeta = FAMILY_AGE_BANDS.find((item) => item.id === age);
  const seasonMeta = FAMILY_SEASONS.find((item) => item.id === season);
  if (!ageMeta || !seasonMeta) throw new Error('Family age or season is missing.');
  const draft: Omit<FamilyKidsGuide, 'sheet'> = {
    house,
    houseName: HOUSE_NAME[house],
    age,
    ageLabel: ageMeta.label,
    season,
    seasonLabel: seasonMeta.label,
    ageLead: ageLead(house, age),
    askNora: INFANT_GEAR_ASK,
    gear: gearLines(facts),
    play: playFor(house),
    safety: safetyFor(house, facts),
    layers: layerPlan(house, season),
    stops: stopsFor(house),
    sundayErrand: SUNDAY_ERRAND_REMINDER,
    errandNote: errandNote(house),
    checklist: checklistFor(house, age, season),
  };
  return { ...draft, sheet: formatFamilyKidsSheet(draft) };
}

export function familyKidsViolations(guide: FamilyKidsGuide): string[] {
  const errors: string[] = [];
  const blob = JSON.stringify(guide);
  const facts = publishedFamilyFacts(guide.house);
  const published = catalogBlob(guide.house);
  const { sheet, ...draft } = guide;

  if (SECRET.test(blob)) errors.push('secret');
  if (RATINGS.test(blob)) errors.push('rating');
  if (BOOKING.test(blob)) errors.push('booking');
  if (sheet !== formatFamilyKidsSheet(draft)) errors.push('sheet');
  if (!sheet.startsWith(FAMILY_SHEET_HEADING)) errors.push('heading');
  if (!sheet.endsWith(FAMILY_SHEET_CLOSE)) errors.push('close');
  if (guide.askNora !== INFANT_GEAR_ASK || !sheet.includes(INFANT_GEAR_ASK)) errors.push('nora');
  if (guide.sundayErrand !== SUNDAY_ERRAND_REMINDER || !sheet.includes(SUNDAY_ERRAND_REMINDER)) errors.push('sunday');
  if (!/diaper/i.test(guide.sundayErrand) || !/grocer/i.test(guide.sundayErrand) || !/pharmac/i.test(guide.sundayErrand)) {
    errors.push('errands');
  }
  if (!/adult supervision is required/i.test(blob)) errors.push('supervision');

  if (facts.sauna && !/\bsauna\b/i.test(blob)) errors.push('missing-sauna');
  if (!facts.sauna && /\bsauna\b/i.test(blob)) errors.push('sauna-leak');
  if (facts.hotTub && !/hot tub/i.test(blob)) errors.push('missing-hot-tub');
  if (!facts.hotTub && /hot tub/i.test(blob)) errors.push('hot-tub-leak');
  if (facts.gameGarage && !/game garage/i.test(blob)) errors.push('missing-garage');
  if (!facts.gameGarage && /game garage/i.test(blob)) errors.push('garage-leak');
  if (facts.gameRoom && !/game room/i.test(blob)) errors.push('missing-game-room');
  if (!facts.gameRoom && /game room/i.test(blob)) errors.push('game-room-leak');
  if (facts.fencedYard && !/fenced yard/i.test(blob)) errors.push('missing-fence');
  if (!facts.fencedYard && /fenced yard/i.test(blob)) errors.push('fence-leak');
  if (facts.stoneFireplace && !/\bhearth\b/i.test(blob)) errors.push('missing-hearth');
  if (!facts.stoneFireplace && /\bhearth\b/i.test(blob)) errors.push('hearth-leak');
  if (facts.aquaticsAcrossStreet && !/aquatic/i.test(blob)) errors.push('missing-aquatics');
  if (!facts.aquaticsAcrossStreet && /aquatic/i.test(blob)) errors.push('aquatics-leak');
  if (facts.riverFrontage && !/cold and fast/i.test(blob)) errors.push('river-supervision');
  if (!facts.riverFrontage && /cold and fast/i.test(blob)) errors.push('river-water-leak');

  if (guide.season === 'winter' && (guide.layers.title !== 'Snow-play layers' || /sun and river layers/i.test(blob))) {
    errors.push('winter-layers');
  }
  if (guide.season === 'warm' && (guide.layers.title !== 'Sun and river layers' || /snow-play layers/i.test(blob))) {
    errors.push('warm-layers');
  }

  const ids = guide.checklist.map((item) => item.id);
  if (new Set(ids).size !== ids.length) errors.push('check-ids');
  for (const item of guide.checklist) {
    if (!sheet.includes(item.label) || !sheet.includes(item.detail)) errors.push(`check:${item.id}`);
  }

  for (const spec of GEAR_SPECS) {
    const line = guide.gear.find((item) => item.id === spec.id);
    const named = facts[spec.fact];
    if (!line) {
      errors.push(`gear-missing:${spec.id}`);
      continue;
    }
    if (named) {
      if (line.status !== 'published' || line.label !== named) errors.push(`gear-claim:${spec.id}`);
      if (/does not publish/i.test(line.detail)) errors.push(`gear-denial:${spec.id}`);
    } else if (line.status !== 'unpublished' || line.label !== spec.gap || !/does not publish/i.test(line.detail)) {
      errors.push(`gear-gap:${spec.id}`);
    }
  }

  for (const play of guide.play) {
    if (!published.includes(play.source)) errors.push(`play-source:${play.id}`);
  }
  for (const note of guide.safety) {
    if (!published.includes(note.source)) errors.push(`safety-source:${note.id}`);
  }
  for (const stop of guide.stops) {
    if (stop.mapsUrl !== googleMapsFamilySearch(stop.mapsQuery)) errors.push(`maps:${stop.id}`);
    if (!isMapsSearch(stop.mapsUrl)) errors.push(`maps-shape:${stop.id}`);
    if (!sheet.includes(stop.mapsUrl)) errors.push(`sheet-maps:${stop.id}`);
    if (!published.includes(stop.source)) errors.push(`stop-source:${stop.id}`);
  }

  return errors;
}

function ageLead(house: HouseId, age: FamilyAgeBand): string {
  const watch: Record<HouseId, string> = {
    river: 'Adult supervision is required at the river, the barrel sauna, and the hot tub.',
    ranch: 'Adult supervision is required at the pergola hot tub, and the cover goes back on.',
    lindon: 'Adult supervision is required in the fenced yard, at the stone hearth, and for the crossing to the aquatics center.',
  };
  const play: Record<HouseId, string> = {
    river: 'The heated game garage is the indoor play space.',
    ranch: 'The game room is the indoor play space, and the fenced yard and lawn are open for play outside.',
    lindon: 'The fenced yard is the outdoor play space for younger kids, with an adult in the yard.',
  };
  if (age === 'infants_toddlers') {
    return `Infants and toddlers need a sleep setup you bring from home. ${play[house]} ${watch[house]}`;
  }
  if (age === 'young_kids') {
    return `Young kids play where an adult can see them. ${play[house]} ${watch[house]}`;
  }
  if (age === 'tweens_teens') {
    return `Tweens and teens can use the published hangout. ${play[house]} ${watch[house]}`;
  }
  return `Mixed ages need two kinds of attention at once. ${play[house]} ${watch[house]} One adult stays with the little ones.`;
}

function gearLines(facts: PublishedFamilyFacts): FamilyGearLine[] {
  return GEAR_SPECS.map((spec) => {
    const named = facts[spec.fact];
    if (named) {
      return {
        id: spec.id,
        status: 'published',
        label: named,
        detail: `The listing names ${named}. Confirm availability with Nora before you count on it, and still bring the infant gear you prefer.`,
      };
    }
    return {
      id: spec.id,
      status: 'unpublished',
      label: spec.gap,
      detail: `The listing does not publish ${spec.gap}.`,
    };
  });
}

function playFor(house: HouseId): FamilyPlayHighlight[] {
  if (house === 'river') {
    const garage = requireAmenity(house, /^Heated game garage$/i);
    const highlight = requireHighlight(house, /game garage/i);
    const bunks = storySentence(house, /bunks for the kids/i);
    return [
      {
        id: 'game-garage',
        title: 'Heated game garage',
        detail: `${highlight.detail} This is the indoor play space. Adult supervision is required when younger kids are in the garage.`,
        source: garage,
      },
      {
        id: 'bunks',
        title: 'Bunks for the kids',
        detail: `${bunks} Bunk guardrails and ladder details are not published. The listing does not describe these bunks as toddler beds.`,
        source: bunks,
      },
    ];
  }
  if (house === 'ranch') {
    const yard = requireAmenity(house, /fenced yard/i);
    const games = requireHighlight(house, /game room/i);
    const bunks = requireHighlight(house, /bunk rooms/i);
    const canyon = settingSentence(house, /canyon mouth/i);
    return [
      {
        id: 'game-room',
        title: 'Game room',
        detail: `${games.detail} Younger kids use it with an adult nearby. The bar is not a play station.`,
        source: games.detail,
      },
      {
        id: 'fenced-yard',
        title: 'Fenced yard and lawn',
        detail: `${yard} is open for play, and adult supervision is required outside. ${canyon} The play space is this published yard.`,
        source: yard,
      },
      {
        id: 'bunks',
        title: 'Bunk rooms',
        detail: `${bunks.detail} Bunk guardrails and ladder details are not published. The listing does not describe these bunks as toddler beds.`,
        source: bunks.detail,
      },
    ];
  }
  const yard = requireAmenity(house, /^Fenced yard$/i);
  const screens = requireAmenity(house, /^Smart TVs$/i);
  return [
    {
      id: 'fenced-yard',
      title: 'Fenced yard',
      detail: `${yard} is a good spot for younger kids. Adult supervision is required in the yard. A fence does not replace an adult.`,
      source: yard,
    },
    {
      id: 'quiet-afternoon',
      title: 'Slow afternoon inside',
      detail: `${screens} and the full kitchen cover a quiet afternoon. Bring a game from home.`,
      source: screens,
    },
  ];
}

function safetyFor(house: HouseId, facts: PublishedFamilyFacts): FamilySafetyNote[] {
  if (house === 'river') {
    const water = requireNote(house, /river/i);
    const soak = requireHighlight(house, /barrel sauna/i);
    const bunks = storySentence(house, /bunks for the kids/i);
    return [
      {
        id: 'river-water',
        title: 'Cold, fast water',
        detail: `${water.body} Adult supervision is required for every child near the bank. Bring life jackets if anyone will be on the water. The listing does not say the house stocks them.`,
        source: water.body,
      },
      {
        id: 'sauna-tub',
        title: 'Barrel sauna and hot tub',
        detail: `${soak.title}. ${soak.detail} Adult supervision is required at the barrel sauna and the hot tub. Leave both when an adult is not watching.`,
        source: soak.title,
      },
      {
        id: 'bunk-ladders',
        title: 'Bunk ladders',
        detail: 'Bunk guardrails and ladder details are not published. The listing does not describe these bunks as toddler beds. Adult supervision is required on the ladders.',
        source: bunks,
      },
    ];
  }
  if (house === 'ranch') {
    const tub = requireAmenity(house, /hot tub/i);
    const note = requireNote(house, /^Hot tub$/i);
    const bunks = requireHighlight(house, /bunk rooms/i);
    return [
      {
        id: 'pergola-tub',
        title: 'Pergola hot tub',
        detail: `${tub}. ${note.body} Adult supervision is required.`,
        source: note.body,
      },
      {
        id: 'bunk-ladders',
        title: 'Bunk ladders',
        detail: 'Bunk guardrails and ladder details are not published. The listing does not describe these bunks as toddler beds. Adult supervision is required on the ladders.',
        source: bunks.detail,
      },
    ];
  }
  const hearth = storySentence(house, /stone fireplace/i);
  const yard = requireAmenity(house, /^Fenced yard$/i);
  const street = storySentence(house, /across the street/i);
  if (!facts.stoneFireplace || !facts.fencedYard) {
    throw new Error('Lindon House family safety is missing a published yard or fireplace.');
  }
  return [
    {
      id: 'hearth',
      title: 'Stone fireplace hearth',
      detail: `${hearth} Keep children off the hearth, and do not leave a fire burning with nobody watching. Adult supervision is required.`,
      source: hearth,
    },
    {
      id: 'yard',
      title: 'Fenced yard',
      detail: `${yard} can hold younger kids only while an adult is in the yard with them. Adult supervision is required.`,
      source: yard,
    },
    {
      id: 'street',
      title: 'Across the street',
      detail: `${street} The aquatics center is not a pool in the yard. Little kids need an adult to cross. Adult supervision is required.`,
      source: street,
    },
  ];
}

function layerPlan(house: HouseId, season: FamilySeason): FamilyLayerPlan {
  if (season === 'winter') {
    const detail =
      house === 'river'
        ? 'Snow-play layers for the canyon and the cold riverbank. Adult supervision is required near the water.'
        : house === 'ranch'
          ? 'Snow-play layers for the fenced yard and lawn. Adult supervision is required at the pergola hot tub, and the cover stays seated when the tub is idle.'
          : 'Snow-play layers for the fenced yard. The stone hearth is the watch point when everyone comes back inside.';
    return { season, title: 'Snow-play layers', detail, items: WINTER_ITEMS };
  }
  if (house === 'river') {
    return {
      season,
      title: 'Sun and river layers',
      detail: 'Sun and river layers for the Provo River and warm days outside. Bring life jackets if anyone enters the water. Adult supervision is required.',
      items: [...WARM_ITEMS, 'Water shoes', 'Life jackets you bring if anyone enters the water'],
    };
  }
  return {
    season,
    title: 'Sun and river layers',
    detail: 'Sun and river layers for warm days and a Provo River Parkway outing. This house is not on the river. Adult supervision is required on the outing.',
    items: [...WARM_ITEMS, 'Shoes for a paved trail'],
  };
}

function stopsFor(house: HouseId): FamilyStop[] {
  if (house === 'river') {
    const scale = houseProfile(house).scale;
    return [
      {
        id: 'vivian-park',
        name: 'Vivian Park',
        detail: 'The house is on the Provo River at Vivian Park. Stay back from the water with children. Adult supervision is required.',
        source: scale,
        mapsQuery: 'Vivian Park, Provo Canyon, Utah',
        mapsUrl: googleMapsFamilySearch('Vivian Park, Provo Canyon, Utah'),
      },
      stopFromNearby(house, 'provo-river-parkway', /^Provo River Parkway$/i, 'Provo River Parkway, Utah'),
      stopFromNearby(house, 'bridal-veil-falls', /^Bridal Veil Falls$/i, 'Bridal Veil Falls, Provo Canyon, Utah'),
    ];
  }
  if (house === 'ranch') {
    return [
      stopFromNearby(house, 'thanksgiving-point', /^Thanksgiving Point$/i, 'Thanksgiving Point Museum of Natural Curiosity, Lehi, Utah'),
      stopFromNearby(house, 'provo-river-parkway', /^Provo River Parkway$/i, 'Provo River Parkway, Utah'),
      stopFromNearby(house, 'byu-campus', /^BYU campus$/i, 'BYU campus, Provo, Utah'),
    ];
  }
  const aquatics = requireAmenity(house, /Lindon Aquatics Center/i);
  const street = storySentence(house, /across the street/i);
  return [
    stopFromNearby(house, 'thanksgiving-point', /^Thanksgiving Point$/i, 'Thanksgiving Point Museum of Natural Curiosity, Lehi, Utah'),
    {
      id: 'lindon-aquatics',
      name: 'Lindon Aquatics Center',
      detail: `${street} ${aquatics}. Little kids need an adult to cross.`,
      source: aquatics,
      mapsQuery: 'Lindon Aquatics Center, Lindon, Utah',
      mapsUrl: googleMapsFamilySearch('Lindon Aquatics Center, Lindon, Utah'),
    },
    stopFromNearby(house, 'provo-river-parkway', /^Provo River Parkway$/i, 'Provo River Parkway, Utah'),
  ];
}

function errandNote(house: HouseId): string | null {
  if (house === 'river') {
    const groceries = requireNearby(house, /^Groceries$/i);
    return groceries.note;
  }
  const sunday = requireNearby(house, /Sundays/i);
  return `${sunday.name}. ${sunday.note}`;
}

function checklistFor(house: HouseId, age: FamilyAgeBand, season: FamilySeason): FamilyCheckItem[] {
  const layers = layerPlan(house, season);
  const items: FamilyCheckItem[] = [
    {
      id: 'ask-nora',
      group: 'bring',
      label: 'Infant gear plan',
      detail: INFANT_GEAR_ASK,
    },
  ];
  if (age === 'infants_toddlers' || age === 'mixed_ages') {
    items.push(
      {
        id: 'own-sleep',
        group: 'bring',
        label: 'Sleep setup from home',
        detail: 'Pack the sleep space your child already uses. Confirm anything else with Nora before arrival.',
      },
      {
        id: 'diapers-wipes',
        group: 'bring',
        label: 'Diapers and familiar food',
        detail: 'Pack the diapers, wipes, and snacks you already use. The listing does not name a stocked diaper supply.',
      },
    );
  }
  if (age === 'young_kids') {
    items.push(
      {
        id: 'car-kit',
        group: 'bring',
        label: 'Quiet car kit',
        detail: 'Pack a quiet activity for the car and the first hour in the house.',
      },
      {
        id: 'closed-shoes',
        group: 'bring',
        label: 'Closed-toe shoes',
        detail: 'Pack closed-toe shoes they can run in.',
      },
    );
  }
  if (age === 'tweens_teens') {
    items.push({
      id: 'group-agreement',
      group: 'bring',
      label: 'Adult agreement',
      detail: agreement(house),
    });
  }
  if (age === 'mixed_ages') {
    items.push({
      id: 'who-watches',
      group: 'bring',
      label: 'Who watches whom',
      detail: 'Name the adult who stays with the little ones and the adult who can see the older kids.',
    });
  }
  items.push({
    id: 'season-layers',
    group: 'layers',
    label: layers.title,
    detail: `Pack the ${layers.title.toLowerCase()} listed on this sheet.`,
  });
  items.push(...safetyChecks(house, age));
  items.push({
    id: 'sunday-errands',
    group: 'errands',
    label: 'Sunday errands',
    detail: SUNDAY_ERRAND_REMINDER,
  });
  return items;
}

function agreement(house: HouseId): string {
  if (house === 'river') {
    return 'Agree which adult has the river, the barrel sauna, and the hot tub before anyone heads outside.';
  }
  if (house === 'ranch') {
    return 'Agree which adult has the pergola hot tub, and who puts the cover back on.';
  }
  return 'Agree which adult has the street crossing and the hearth before anyone heads out.';
}

function safetyChecks(house: HouseId, age: FamilyAgeBand): FamilyCheckItem[] {
  const stairs =
    house === 'lindon'
      ? 'Stair gates are not published. The listing places rooms on more than one level. Decide who watches the stairs.'
      : 'Stair gates are not published. Bunk guardrails are not published, and these bunks are not toddler beds. Decide who watches stairs and ladders.';
  const shared: FamilyCheckItem[] =
    age === 'tweens_teens'
      ? []
      : [
          {
            id: 'watch-stairs',
            group: 'safety',
            label: 'Stairs and climbs',
            detail: stairs,
          },
        ];
  if (house === 'river') {
    return [
      ...shared,
      {
        id: 'river-bank',
        group: 'safety',
        label: 'Riverbank watch',
        detail: 'Adult supervision is required for every child near the cold, fast Provo River.',
      },
      {
        id: 'sauna-tub-watch',
        group: 'safety',
        label: 'Sauna and hot tub watch',
        detail: 'Adult supervision is required at the barrel sauna and the hot tub.',
      },
      {
        id: 'game-garage-plan',
        group: 'safety',
        label: 'Game garage plan',
        detail: 'Plan indoor play in the heated game garage, with an adult who can see the kids.',
      },
    ];
  }
  if (house === 'ranch') {
    return [
      ...shared,
      {
        id: 'tub-cover',
        group: 'safety',
        label: 'Hot tub cover',
        detail: 'Adult supervision is required at the pergola hot tub. Seat the cover when nobody is in the water.',
      },
      {
        id: 'game-room-plan',
        group: 'safety',
        label: 'Game room plan',
        detail: 'Use the game room with an adult nearby. The bar is not a play station.',
      },
      {
        id: 'yard-watch',
        group: 'safety',
        label: 'Yard watch',
        detail: 'Adult supervision is required while children are on the fenced yard and lawn.',
      },
    ];
  }
  return [
    ...shared,
    {
      id: 'hearth-watch',
      group: 'safety',
      label: 'Hearth watch',
      detail: 'Keep children off the stone fireplace hearth. Adult supervision is required whenever a fire is burning.',
    },
    {
      id: 'yard-watch',
      group: 'safety',
      label: 'Yard watch',
      detail: 'Adult supervision is required in the fenced yard, including for younger kids.',
    },
    {
      id: 'street-cross',
      group: 'safety',
      label: 'Street crossing',
      detail: 'An adult crosses with little kids to the Lindon Aquatics Center. It is across the street, not in the yard.',
    },
  ];
}

function assertHouseShape(facts: PublishedFamilyFacts): void {
  if (facts.house === 'river') {
    if (!facts.sauna || !facts.hotTub || !facts.gameGarage || !facts.riverFrontage) {
      throw new Error('River House family guide is missing a published river, sauna, hot tub, or game garage.');
    }
    if (facts.fencedYard || facts.aquaticsAcrossStreet) {
      throw new Error('River House family guide picked up a yard or aquatics line from another house.');
    }
  }
  if (facts.house === 'ranch') {
    if (facts.sauna || facts.gameGarage || facts.stoneFireplace || facts.aquaticsAcrossStreet) {
      throw new Error('Ranch House family guide picked up a sauna, game garage, stone hearth, or aquatics center.');
    }
    if (!facts.hotTub || !facts.pergolaHotTub || !facts.gameRoom || !facts.fencedYard || !facts.packPlay || !facts.highChair) {
      throw new Error('Ranch House family guide is missing the published game room, yard, hot tub, pack ’n play, or high chair.');
    }
  }
  if (facts.house === 'lindon') {
    if (facts.sauna || facts.hotTub || facts.gameGarage || facts.gameRoom || facts.packPlay || facts.highChair) {
      throw new Error('Lindon House family guide picked up a soak, game room, or unpublished infant gear.');
    }
    if (!facts.fencedYard || !facts.stoneFireplace || !facts.aquaticsAcrossStreet) {
      throw new Error('Lindon House family guide is missing the published yard, stone fireplace, or aquatics center.');
    }
  }
}

function assertHouse(house: HouseId): HouseId {
  if (house !== 'river' && house !== 'ranch' && house !== 'lindon') {
    throw new Error('That house is not in the portfolio.');
  }
  return house;
}

function amenity(house: HouseId, pattern: RegExp): string | null {
  for (const group of houseProfile(house).amenityGroups) {
    const hit = group.items.find((item) => pattern.test(item));
    if (hit) return hit;
  }
  return null;
}

function requireAmenity(house: HouseId, pattern: RegExp): string {
  const hit = amenity(house, pattern);
  if (!hit) throw new Error(`Published amenity missing for ${house}.`);
  return hit;
}

function requireHighlight(house: HouseId, pattern: RegExp): { title: string; detail: string } {
  const hit = houseProfile(house).highlights.find((item) => pattern.test(`${item.title} ${item.detail}`));
  if (!hit) throw new Error(`Published highlight missing for ${house}.`);
  return hit;
}

function storySentence(house: HouseId, pattern: RegExp): string {
  for (const paragraph of houseProfile(house).story) {
    for (const sentence of paragraph.split(/(?<=\.)\s+/)) {
      const line = sentence.trim();
      if (pattern.test(line)) return line;
    }
  }
  throw new Error(`Published story line missing for ${house}.`);
}

function settingSentence(house: HouseId, pattern: RegExp): string {
  for (const sentence of houseProfile(house).setting.split(/(?<=\.)\s+/)) {
    const line = sentence.trim();
    if (pattern.test(line)) return line;
  }
  throw new Error(`Published setting line missing for ${house}.`);
}

function requireNote(house: HouseId, pattern: RegExp): { title: string; body: string } {
  const note = houseStay(house).notes.find((item) => pattern.test(item.title));
  if (!note) throw new Error(`Published house note missing for ${house}.`);
  return note;
}

function requireNearby(house: HouseId, pattern: RegExp): { name: string; note: string; area?: string } {
  const place = houseStay(house).nearby.find((item) => pattern.test(item.name));
  if (!place) throw new Error(`Published nearby place missing for ${house}.`);
  return place;
}

function stopFromNearby(house: HouseId, id: string, pattern: RegExp, mapsQuery: string): FamilyStop {
  const place = requireNearby(house, pattern);
  const detail = place.area ? `${place.note} ${place.area}.` : place.note;
  return {
    id,
    name: place.name,
    detail,
    source: place.note,
    mapsQuery,
    mapsUrl: googleMapsFamilySearch(mapsQuery),
  };
}

function catalogBlob(house: HouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    stay.arrival,
    stay.parking,
    stay.bedrooms ?? '',
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...stay.nearby.flatMap((place) => [place.name, place.note, place.area ?? '']),
  ].join('\n');
}

function isMapsSearch(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.origin === 'https://www.google.com' && parsed.pathname === '/maps/search/' && parsed.searchParams.get('api') === '1' && parsed.searchParams.has('query');
  } catch {
    return false;
  }
}
