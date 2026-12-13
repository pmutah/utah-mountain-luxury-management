/**
 * Seasonal arts, theatre, film, and mountain-culture plans for Sundance Mountain Resort.
 *
 * Drive minutes, corridors, and road notes come from `canyon-map.ts`. House voice comes from
 * `house-catalog.ts`. Owl Bar and Foundry Grill links are the same published pages as the dining guide.
 * Nothing here is a ticket, a curtain time, or a held table. Live dates and hours stay on
 * the official Sundance Resort schedule.
 */

import {
  CANYON_LIVE_PORTALS,
  CANYON_PINS,
  HOUSE_DESTINATION_QUERY,
  TRAVEL_ORIGINS,
  googleDirectionsUrl,
} from './canyon-map';
import { DINING_SPOTS } from './canyon-dining';
import { houseProfile } from './house-catalog';
import type { HouseId } from './market/types';

export const CULTURE_SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;
export type CultureSeason = (typeof CULTURE_SEASONS)[number];

export const CULTURE_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type CultureHouse = (typeof CULTURE_HOUSES)[number];

export const CULTURE_VIBES = ['couples', 'multigen', 'art-lovers', 'skiers'] as const;
export type CultureVibe = (typeof CULTURE_VIBES)[number];

export const CULTURE_SEASON_LABEL: Record<CultureSeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  fall: 'Fall',
};

export const CULTURE_HOUSE_LABEL: Record<CultureHouse, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
  together: 'All three houses',
};

export const CULTURE_VIBE_LABEL: Record<CultureVibe, string> = {
  couples: 'Couples',
  multigen: 'Multi-generation',
  'art-lovers': 'Art lovers',
  skiers: 'Skiers',
};

export const SUNDANCE_OFFICIAL_URL = 'https://www.sundanceresort.com';

export const CULTURE_HONESTY =
  'Live dates and hours belong to the official Sundance Resort schedule. This guide does not hold a seat, quote a ticket, or publish a calendar day.';

const HOUSE_RANK: Record<HouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const STAYS: readonly HouseId[] = ['river', 'ranch', 'lindon'];

export type CultureLink = {
  label: string;
  href: string;
};

export type CultureHighlight = {
  id: string;
  season: CultureSeason;
  title: string;
  detail: string;
  part: 'evening' | 'weekend';
  links: readonly CultureLink[];
};

export type CultureBeat = {
  part: 'evening' | 'weekend';
  highlightId: string | null;
  title: string;
  detail: string;
};

export type SundanceDriveRow = {
  house: HouseId;
  label: string;
  minutes: number;
};

export type SundanceDrive = {
  house: CultureHouse;
  closest: HouseId;
  rows: readonly SundanceDriveRow[];
  note: string;
  corridor: string;
  mapsQuery: string;
  line: string;
  settingLine: string;
  returnLine: string;
};

export type CultureItinerary = {
  house: CultureHouse;
  houseLabel: string;
  season: CultureSeason;
  seasonLabel: string;
  vibe: CultureVibe;
  vibeLabel: string;
  approach: string;
  driveLine: string;
  settingLine: string;
  returnLine: string;
  beats: readonly CultureBeat[];
  scheduleLine: string;
  honesty: string;
};

const FOCUS: Record<CultureSeason, Record<CultureVibe, { evening: readonly string[]; weekend: readonly string[] }>> = {
  winter: {
    couples: { evening: ['owl-foundry'], weekend: ['film-drive'] },
    multigen: { evening: ['owl-foundry'], weekend: ['ski-days'] },
    'art-lovers': { evening: ['owl-foundry'], weekend: ['film-drive'] },
    skiers: { evening: ['owl-foundry'], weekend: ['ski-days'] },
  },
  spring: {
    couples: { evening: ['canyon-thaw'], weekend: ['zip-art-openings'] },
    multigen: { evening: ['canyon-thaw'], weekend: ['zip-art-openings'] },
    'art-lovers': { evening: ['zip-art-openings'], weekend: ['canyon-thaw'] },
    skiers: { evening: ['canyon-thaw'], weekend: ['zip-art-openings'] },
  },
  summer: {
    couples: { evening: ['summer-theatre'], weekend: ['scenic-lift'] },
    multigen: { evening: ['summer-theatre'], weekend: ['scenic-lift', 'art-studio'] },
    'art-lovers': { evening: ['summer-theatre', 'bluebird-cafe'], weekend: ['art-studio', 'scenic-lift'] },
    skiers: { evening: ['village-evening'], weekend: ['scenic-lift'] },
  },
  fall: {
    couples: { evening: ['harvest-market'], weekend: ['provo-canyon-foliage'] },
    multigen: { evening: ['harvest-market'], weekend: ['alpine-loop'] },
    'art-lovers': { evening: ['harvest-market'], weekend: ['alpine-loop', 'provo-canyon-foliage'] },
    skiers: { evening: ['village-evening'], weekend: ['alpine-loop'] },
  },
};

const APPROACH: Record<CultureSeason, Record<CultureVibe, string>> = {
  winter: {
    couples:
      'A couples winter evening is one village table, then home. Add the Park City Film Festival drive only after the festival calendar confirms a screening city.',
    multigen:
      'A multi-generation winter day starts on the Sundance lifts and ends early at Foundry Grill if the schedule lists it. The Owl Bar can be a short stop, not a late night.',
    'art-lovers':
      'Art lovers can use a winter film drive as the culture day and the Owl Bar as the late village stop, after the festival calendar confirms where films actually are.',
    skiers:
      'Skiers take the mountain first. Owl Bar and Foundry Grill are the evening after the lifts, if the official schedule lists them.',
  },
  spring: {
    couples:
      'A couples spring day is a quiet canyon thaw. Look at the zip line and the Art Studio only if the official schedule says they have opened.',
    multigen:
      'A multi-generation spring day stays on the thaw walk. The zip line is optional, and only after the official schedule shows it is open.',
    'art-lovers':
      'Art lovers lead with the Art Studio opening, then a quiet thaw walk. Both wait on the official schedule.',
    skiers:
      'Spring is not a powder promise. Skiers get a quiet canyon thaw, with the zip line only if the resort has opened it.',
  },
  summer: {
    couples:
      'A couples summer evening is Sundance Summer Theatre when it is listed, with a scenic lift ride on the weekend.',
    multigen:
      'A multi-generation summer day uses the scenic lift, then Summer Theatre if the official schedule shows a performance the whole group can share.',
    'art-lovers':
      'Art lovers lead with pottery and glassblowing at the Art Studio, then Sundance Summer Theatre and the Bluebird Cafe concert series when the official schedule lists them.',
    skiers:
      'Summer skiing is not on this plan. Skiers ride the scenic lift, then a village evening only if Owl Bar or Foundry Grill is listed.',
  },
  fall: {
    couples: 'A couples fall day is the Provo Canyon foliage drive, with Harvest Market if the resort publishes it.',
    multigen:
      'A multi-generation fall day uses the Alpine Loop only while UDOT has the upper loop open, and Harvest Market if it is published.',
    'art-lovers':
      'Art lovers take the foliage drives and Harvest Market. The market day is whatever the official schedule publishes.',
    skiers:
      'Fall is a mountain drive, not a ski day. Skiers take the Alpine Loop when it is open, and a village evening only if it is listed.',
  },
};

function sundancePin() {
  const pin = CANYON_PINS.find((row) => row.id === 'sundance');
  if (!pin) throw new Error('Canyon map is missing the Sundance pin.');
  return pin;
}

function housePin(house: HouseId) {
  const id = house === 'river' ? 'vivian' : house;
  const pin = CANYON_PINS.find((row) => row.id === id);
  if (!pin) throw new Error(`Canyon map is missing the ${house} pin.`);
  return pin;
}

function portal(id: string) {
  const row = CANYON_LIVE_PORTALS.find((item) => item.id === id);
  if (!row) throw new Error(`Canyon map is missing portal ${id}.`);
  return row;
}

function origin(id: string) {
  const row = TRAVEL_ORIGINS.find((item) => item.id === id);
  if (!row) throw new Error(`Canyon map is missing origin ${id}.`);
  return row;
}

function diningWebsite(id: string): string {
  const spot = DINING_SPOTS.find((row) => row.id === id);
  if (!spot?.website) throw new Error(`Published dining site missing for ${id}.`);
  return spot.website;
}

function scheduleLink(): CultureLink {
  return { label: 'Sundance Resort schedule', href: SUNDANCE_OFFICIAL_URL };
}

/** Month index from `Date.getMonth()`, where 0 is the first month. Unknown values fall back to winter. */
export function suggestedCultureSeason(monthIndex: number): CultureSeason {
  if (!Number.isFinite(monthIndex)) return 'winter';
  const normalized = ((Math.trunc(monthIndex) % 12) + 12) % 12;
  if (normalized === 11 || normalized <= 1) return 'winter';
  if (normalized <= 4) return 'spring';
  if (normalized <= 7) return 'summer';
  return 'fall';
}

export function sundanceMinutes(house: HouseId): number {
  return sundancePin().minutes[house];
}

/** Houses sorted by the Sundance pin's planning minutes, closest first. Ties keep River, Ranch, Lindon. */
export function housesClosestToSundance(): HouseId[] {
  return [...STAYS].sort((a, b) => {
    const gap = sundanceMinutes(a) - sundanceMinutes(b);
    if (gap !== 0) return gap;
    return HOUSE_RANK[a] - HOUSE_RANK[b];
  });
}

function settingBits(house: HouseId): string {
  const profile = houseProfile(house);
  return `${profile.tagline} ${profile.setting}`;
}

function settingSentence(house: CultureHouse): string {
  const order = house === 'together' ? housesClosestToSundance() : [house];
  return order.map((id) => `${CULTURE_HOUSE_LABEL[id]}: ${settingBits(id)}`).join(' ');
}

function driveSentence(house: CultureHouse): string {
  const pin = sundancePin();
  const planning = 'Planning minutes from the canyon map, not live traffic.';
  if (house === 'together') {
    const order = housesClosestToSundance();
    const bits = order.map((id) => `${sundanceMinutes(id)} minutes from ${CULTURE_HOUSE_LABEL[id]}`);
    const list = `${bits.slice(0, -1).join(', ')}, and ${bits[bits.length - 1]}`;
    const closest = CULTURE_HOUSE_LABEL[order[0] ?? 'river'];
    return `${pin.name} is typically ${list}. ${closest} is the closest. ${pin.corridor}. ${pin.note} ${planning}`;
  }
  return `${pin.name} is a typical ${sundanceMinutes(house)}-minute drive from ${CULTURE_HOUSE_LABEL[house]}. ${pin.corridor}. ${pin.note} ${planning}`;
}

function returnSentence(house: CultureHouse): string {
  if (house === 'together') {
    const order = housesClosestToSundance();
    const [first, second, third] = order;
    if (!first || !second || !third) throw new Error('Sundance drive is missing a house.');
    return `After the evening, ${CULTURE_HOUSE_LABEL[first]} is the closest return at ${sundanceMinutes(first)} minutes. ${CULTURE_HOUSE_LABEL[second]} is ${sundanceMinutes(second)} minutes, and ${CULTURE_HOUSE_LABEL[third]} is ${sundanceMinutes(third)} minutes.`;
  }
  return `The return to ${CULTURE_HOUSE_LABEL[house]} is typically ${sundanceMinutes(house)} minutes. ${housePin(house).note}`;
}

export function sundanceCultureDrive(house: CultureHouse): SundanceDrive {
  const pin = sundancePin();
  const closestOrder = housesClosestToSundance();
  const closest = closestOrder[0];
  if (!closest) throw new Error('Sundance drive is missing a house.');
  const scope = house === 'together' ? closestOrder : [house];
  return {
    house,
    closest,
    rows: scope.map((id) => ({
      house: id,
      label: CULTURE_HOUSE_LABEL[id],
      minutes: sundanceMinutes(id),
    })),
    note: pin.note,
    corridor: pin.corridor,
    mapsQuery: pin.mapsQuery,
    line: driveSentence(house),
    settingLine: settingSentence(house),
    returnLine: returnSentence(house),
  };
}

export function sundanceDirectionsUrl(house: HouseId): string {
  return googleDirectionsUrl(HOUSE_DESTINATION_QUERY[house], sundancePin().mapsQuery);
}

function originMinuteList(originId: string): string {
  const row = origin(originId);
  const order = [...STAYS].sort((a, b) => {
    const gap = row.minutesTo[a] - row.minutesTo[b];
    if (gap !== 0) return gap;
    return HOUSE_RANK[a] - HOUSE_RANK[b];
  });
  const bits = order.map((house) => `${row.minutesTo[house]} minutes from ${CULTURE_HOUSE_LABEL[house]}`);
  return `${bits.slice(0, -1).join(', ')}, and ${bits[bits.length - 1]}`;
}

function buildHighlights(): readonly CultureHighlight[] {
  const pin = sundancePin();
  const mountain = origin('sundance-origin');
  const park = origin('parkcity');
  const alpine = portal('alpine-loop');
  const traffic = portal('udot-canyon');
  const report = portal('sundance-cams');
  const resort = scheduleLink();

  return [
    {
      id: 'ski-days',
      season: 'winter',
      part: 'weekend',
      title: 'Ski days',
      detail: `Ski days on the lifts at ${pin.name}. ${mountain.winterNote} Snow and lift status live on the official mountain report. This card does not publish a lift schedule.`,
      links: [
        { label: 'Sundance mountain report', href: report.href },
        resort,
      ],
    },
    {
      id: 'owl-foundry',
      season: 'winter',
      part: 'evening',
      title: 'Owl Bar & Foundry Grill evenings',
      detail:
        'Owl Bar and Foundry Grill evenings in the resort village. Seats at the Owl Bar are first come. Foundry Grill is the hearth table. Hours move with the season. Confirm both on the official Sundance Resort schedule before you drive. This plan does not hold a table.',
      links: [
        { label: 'Owl Bar', href: diningWebsite('owl-bar') },
        { label: 'Foundry Grill', href: diningWebsite('foundry-grill') },
      ],
    },
    {
      id: 'film-drive',
      season: 'winter',
      part: 'weekend',
      title: 'Park City Film Festival drive',
      detail: `A Park City Film Festival drive uses the published Park City route: ${originMinuteList('parkcity')}. ${park.winterNote} Confirm the festival calendar for the city and the days before you treat Park City as a screening stop. This card does not list a screening or a ticket.`,
      links: [resort],
    },
    {
      id: 'canyon-thaw',
      season: 'spring',
      part: 'evening',
      title: 'Quiet canyon thaw',
      detail: `A quiet canyon thaw along Provo Canyon and SR-92 up to Sundance. ${alpine.detail} It is a walk and a look. It is not a ticket.`,
      links: [{ label: 'UDOT seasonal roads', href: alpine.href }, resort],
    },
    {
      id: 'zip-art-openings',
      season: 'spring',
      part: 'weekend',
      title: 'Zip line and Art Studio openings',
      detail:
        'Zip line and Art Studio openings. The resort publishes a zip line and an Art Studio. The week they open is on the official Sundance Resort schedule, not on this card.',
      links: [resort],
    },
    {
      id: 'summer-theatre',
      season: 'summer',
      part: 'evening',
      title: 'Sundance Summer Theatre',
      detail:
        'Sundance Summer Theatre stages outdoor musicals at the resort. Which musical is playing, and whether a performance is listed, is on the official Sundance Resort schedule.',
      links: [resort],
    },
    {
      id: 'bluebird-cafe',
      season: 'summer',
      part: 'evening',
      title: 'Bluebird Cafe concert series',
      detail:
        'The Bluebird Cafe concert series is a summer evening at the resort when the official schedule lists it. The lineup is not printed here.',
      links: [resort],
    },
    {
      id: 'scenic-lift',
      season: 'summer',
      part: 'weekend',
      title: 'Scenic lift rides',
      detail: `Scenic lift rides. The canyon map notes summer lift rides at ${pin.name}. Whether a lift is spinning is on the official schedule.`,
      links: [
        { label: 'Sundance mountain report', href: report.href },
        resort,
      ],
    },
    {
      id: 'art-studio',
      season: 'summer',
      part: 'weekend',
      title: 'Art Studio pottery and glassblowing',
      detail:
        'Art Studio pottery and glassblowing in the resort village. Workshops are seasonal. The official Sundance Resort schedule is the list of what is actually running.',
      links: [resort],
    },
    {
      id: 'alpine-loop',
      season: 'fall',
      part: 'weekend',
      title: 'Alpine Loop foliage drive',
      detail: `An Alpine Loop autumn foliage drive when UDOT has the upper loop open. ${alpine.detail} If the summit is closed, keep the color drive on the canyon highway.`,
      links: [{ label: 'UDOT seasonal roads', href: alpine.href }],
    },
    {
      id: 'provo-canyon-foliage',
      season: 'fall',
      part: 'weekend',
      title: 'Provo Canyon foliage drive',
      detail:
        'A Provo Canyon autumn foliage drive along US-189, the highway these houses already use toward Sundance. Color is a drive. This guide does not hold a seat.',
      links: [{ label: 'UDOT canyon traffic', href: traffic.href }],
    },
    {
      id: 'harvest-market',
      season: 'fall',
      part: 'evening',
      title: 'Harvest Market',
      detail:
        'Harvest Market at Sundance, when the resort publishes it for fall. The market day is on the official Sundance Resort schedule.',
      links: [resort],
    },
  ];
}

const HIGHLIGHTS: readonly CultureHighlight[] = buildHighlights();

export function cultureHighlights(season: CultureSeason): readonly CultureHighlight[] {
  return HIGHLIGHTS.filter((row) => row.season === season);
}

function villageEvening(): CultureBeat {
  return {
    part: 'evening',
    highlightId: null,
    title: 'Village evening, if the resort lists it',
    detail:
      'Owl Bar and Foundry Grill are the evening in the village when the official Sundance Resort schedule lists them. If they are not listed, the evening stays at the house. This plan does not hold a table.',
  };
}

function beatFromHighlight(season: CultureSeason, id: string, part: 'evening' | 'weekend'): CultureBeat {
  if (id === 'village-evening') return { ...villageEvening(), part };
  const highlight = cultureHighlights(season).find((row) => row.id === id);
  if (!highlight) throw new Error(`Missing ${season} highlight ${id}.`);
  return {
    part,
    highlightId: highlight.id,
    title: highlight.title,
    detail: highlight.detail,
  };
}

export function buildCultureItinerary(input: {
  house: CultureHouse;
  season: CultureSeason;
  vibe: CultureVibe;
}): CultureItinerary {
  const drive = sundanceCultureDrive(input.house);
  const focus = FOCUS[input.season][input.vibe];
  const beats = [
    ...focus.evening.map((id) => beatFromHighlight(input.season, id, 'evening')),
    ...focus.weekend.map((id) => beatFromHighlight(input.season, id, 'weekend')),
  ];
  return {
    house: input.house,
    houseLabel: CULTURE_HOUSE_LABEL[input.house],
    season: input.season,
    seasonLabel: CULTURE_SEASON_LABEL[input.season],
    vibe: input.vibe,
    vibeLabel: CULTURE_VIBE_LABEL[input.vibe],
    approach: APPROACH[input.season][input.vibe],
    driveLine: drive.line,
    settingLine: drive.settingLine,
    returnLine: drive.returnLine,
    beats,
    scheduleLine: `Official Sundance Resort schedule: ${SUNDANCE_OFFICIAL_URL}`,
    honesty: CULTURE_HONESTY,
  };
}

export function formatCultureItinerary(plan: CultureItinerary): string {
  const linesFor = (part: 'evening' | 'weekend', heading: string) => {
    const rows = plan.beats.filter((beat) => beat.part === part);
    return [heading, ...rows.map((beat) => `- ${beat.title}. ${beat.detail}`)];
  };
  return [
    'Sundance culture plan',
    `House: ${plan.houseLabel}`,
    `Season: ${plan.seasonLabel}`,
    `Vibe: ${plan.vibeLabel}`,
    `Approach: ${plan.approach}`,
    plan.driveLine,
    plan.returnLine,
    plan.settingLine,
    '',
    ...linesFor('evening', 'Evening'),
    '',
    ...linesFor('weekend', 'Weekend'),
    '',
    plan.scheduleLine,
    plan.honesty,
  ].join('\n');
}

const PRICE_MARK = String.fromCharCode(36);
const CLOCK = /\b\d{1,2}:\d{2}\b/;
const CLOCK_WORDS = /\b\d{1,2}\s*(?:am|pm)\b/i;
const ISO_DATE = /\b\d{4}-\d{2}-\d{2}\b/;
const SLASH_DATE = /\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/;
const MONTH_DAY =
  /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}\b/i;
const INSTANT = new RegExp(
  [
    ['book', 'now'].join('\\s+'),
    ['pay', 'now'].join('\\s+'),
    ['reserve', 'now'].join('\\s+'),
    ['instant', 'book'].join('\\s+'),
    ['instantly', 'book'].join('\\s+'),
    ['instant', 'booking'].join('\\s+'),
  ].join('|'),
  'i',
);

function hasPriceMark(text: string): boolean {
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] !== PRICE_MARK) continue;
    if (text[i + 1] === '{') continue;
    return true;
  }
  return false;
}

function hasPhoneNumber(text: string): boolean {
  const chunks = text.match(/\d[\d().\-\s]{8,}\d/g);
  if (!chunks) return false;
  return chunks.some((chunk) => chunk.replace(/\D/g, '').length >= 10);
}

function hasSecret(text: string): boolean {
  const compact = text.toLowerCase();
  const needles = [
    ['pass', 'word'].join(''),
    ['pass', 'code'].join(''),
    ['door', 'code'].join(' '),
    ['door', 'code'].join(''),
    ['wi', 'fi'].join(''),
    ['wi-', 'fi'].join(''),
  ];
  return needles.some((needle) => compact.includes(needle));
}

function hasCalendar(text: string): boolean {
  return ISO_DATE.test(text) || SLASH_DATE.test(text) || MONTH_DAY.test(text);
}

function hasClock(text: string): boolean {
  return CLOCK.test(text) || CLOCK_WORDS.test(text);
}

/** Guest-facing problems: prices, phones, secrets, rush checkout phrasing, curtain times, and calendar dates. */
export function cultureViolations(text: string): string[] {
  const found: string[] = [];
  if (hasPriceMark(text)) found.push('price');
  if (hasPhoneNumber(text)) found.push('phone');
  if (hasSecret(text)) found.push('secret');
  if (INSTANT.test(text)) found.push('instant-booking');
  if (hasClock(text)) found.push('clock');
  if (hasCalendar(text)) found.push('date');
  return found;
}

export function culturePublicCopy(): string {
  const chunks: string[] = [
    CULTURE_HONESTY,
    SUNDANCE_OFFICIAL_URL,
    ...CULTURE_SEASONS.map((season) => CULTURE_SEASON_LABEL[season]),
    ...CULTURE_VIBES.map((vibe) => CULTURE_VIBE_LABEL[vibe]),
    ...CULTURE_HOUSES.map((house) => CULTURE_HOUSE_LABEL[house]),
  ];
  for (const season of CULTURE_SEASONS) {
    for (const highlight of cultureHighlights(season)) {
      chunks.push(highlight.id, highlight.title, highlight.detail, highlight.part);
      for (const link of highlight.links) chunks.push(link.label, link.href);
    }
  }
  for (const house of CULTURE_HOUSES) {
    const drive = sundanceCultureDrive(house);
    chunks.push(drive.line, drive.note, drive.corridor, drive.settingLine, drive.returnLine, drive.mapsQuery);
    for (const row of drive.rows) chunks.push(row.label, String(row.minutes));
    if (house !== 'together') chunks.push(sundanceDirectionsUrl(house));
    for (const season of CULTURE_SEASONS) {
      for (const vibe of CULTURE_VIBES) {
        chunks.push(formatCultureItinerary(buildCultureItinerary({ house, season, vibe })));
      }
    }
  }
  return chunks.join('\n');
}
