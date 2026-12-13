/**
 * Extended-stay excursions from a Provo Canyon basecamp.
 *
 * Drive minutes come from `canyon-map` pins and travel origins. House lines come from
 * `house-catalog`. Timpanogos Cave, Mirror Lake, Salt Lake stops beyond the airport row,
 * and the Mighty 5 parks are not canyon-map minutes: those drives stay approximate
 * planning estimates. This module does not quote admission or ticket prices, promise a
 * live drive time, or hold a reservation.
 */

import {
  CANYON_LIVE_PORTALS,
  CANYON_PINS,
  HOUSE_DESTINATION_QUERY,
  TRAVEL_ORIGINS,
  googleDirectionsUrl,
} from './canyon-map';
import { houseProfile } from './house-catalog';
import type { HouseId } from './market/types';

export const EXCURSION_SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;
export type ExcursionSeason = (typeof EXCURSION_SEASONS)[number];

export const EXCURSION_SPANS = ['half-day', 'full-day', 'road-trip-pair'] as const;
export type ExcursionSpan = (typeof EXCURSION_SPANS)[number];

export const EXCURSION_SPAN_FILTERS = ['all', ...EXCURSION_SPANS] as const;
export type ExcursionSpanFilter = (typeof EXCURSION_SPAN_FILTERS)[number];

export const EXCURSION_BASECAMPS = ['together', 'river', 'ranch', 'lindon'] as const;
export type ExcursionBasecamp = (typeof EXCURSION_BASECAMPS)[number];

export const EXCURSION_SEASON_LABEL: Record<ExcursionSeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  fall: 'Fall',
};

export const EXCURSION_SPAN_LABEL: Record<ExcursionSpan, string> = {
  'half-day': 'Half day',
  'full-day': 'Full day',
  'road-trip-pair': 'Road-trip pair',
};

export const SPAN_FILTER_LABEL: Record<ExcursionSpanFilter, string> = {
  all: 'All spans',
  'half-day': 'Half day',
  'full-day': 'Full day',
  'road-trip-pair': 'Road-trip pair',
};

export const EXCURSION_SPAN_DETAIL: Record<ExcursionSpan, string> = {
  'half-day':
    'Half day. Under an hour from Provo Canyon for these outings, using published canyon-map minutes where a pin or travel origin exists.',
  'full-day':
    'Full day, about one to two hours when the drive is the long part of the outing. The Heber Valley day uses the short Deer Creek approach plus a full day on site.',
  'road-trip-pair':
    'Road-trip pair. A Provo Canyon basecamp paired with a Mighty 5 national park on a multi-day Utah itinerary. Several hours each way.',
};

export const ALL_SPANS_LINE =
  'Half days stay near Provo Canyon. Full days take Salt Lake, the Heber Valley, or the Mirror Lake byway. Mighty 5 parks are multi-day road pairs.';

export const EXCURSION_HOUSE_LABEL: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const EXCURSION_BASECAMP_LABEL: Record<ExcursionBasecamp, string> = {
  together: 'All three houses',
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const BRIEF_TITLE = 'Utah Excursion Day-Trip Brief';

export const EXCURSION_HONESTY =
  'Planning minutes come from the canyon map where a pin or a travel origin exists. A regional drive without that minute is an approximate planning estimate. This guide does not promise a live drive time, does not quote admission or ticket prices, and does not hold a reservation.';

export const NO_PRICE_NOTE = 'Admission and ticket prices are not quoted here.';

export const PUBLISHED_MINUTE_NOTE =
  'Published planning minutes from the canyon map. These are typical figures. This guide does not promise a live drive time.';

export const BRIEF_CLOSING =
  'This Utah Excursion Day-Trip Brief quotes no admission or ticket prices. It does not promise a live drive time. It does not hold a reservation, a tour time, or a payment.';

const DISPLAY_HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];
const TIE_ORDER = ['ranch', 'lindon', 'river'] as const satisfies readonly HouseId[];
const WINTER_SPRING = ['winter', 'spring'] as const satisfies readonly ExcursionSeason[];
const NO_CAUTION = [] as const satisfies readonly ExcursionSeason[];

const MIGHTY_FRAME =
  'Road-trip pair for a Provo Canyon basecamp on an extended Utah itinerary. Approximate planning estimate. The canyon map publishes no minute for this park. The drive is a multi-hour road trip, several hours each way. This guide does not promise a live drive time. This guide does not report live road status.';

const MIGHTY_SEASON =
  'Mighty 5 parks can sit on an extended Utah stay in any season you choose to drive. This guide does not report live road status or entrance conditions.';

export type DriveRole = 'destination' | 'approach' | 'corridor-reference';

export type PublishedDrive = {
  role: DriveRole;
  kind: 'canyon-pin' | 'travel-origin';
  sourceId: string;
  what: string;
  minutes: Record<HouseId, number>;
  corridorNote: string | null;
  routeTo: Record<HouseId, string> | null;
};

export type ExcursionMapLink = {
  label: string;
  query: string;
};

export type ExcursionLink = {
  label: string;
  href: string;
};

export type Excursion = {
  id: string;
  span: ExcursionSpan;
  name: string;
  spanReason: string;
  summary: string;
  seasonNote: string;
  cautionSeasons: readonly ExcursionSeason[];
  maps: readonly ExcursionMapLink[];
  links: readonly ExcursionLink[];
  published: readonly PublishedDrive[];
  approximateNote: string | null;
};

export type ClosestPublishedDrive = {
  house: HouseId;
  minutes: number;
  what: string;
};

function requirePin(id: string) {
  const pin = CANYON_PINS.find((row) => row.id === id);
  if (!pin) throw new Error(`Canyon map is missing the ${id} pin.`);
  return pin;
}

function requireOrigin(id: string) {
  const origin = TRAVEL_ORIGINS.find((row) => row.id === id);
  if (!origin) throw new Error(`Canyon map is missing the ${id} origin.`);
  return origin;
}

function minutesFromPin(id: string): Record<HouseId, number> {
  const pin = requirePin(id);
  return { ranch: pin.minutes.ranch, lindon: pin.minutes.lindon, river: pin.minutes.river };
}

function minutesFromOrigin(id: string): Record<HouseId, number> {
  const origin = requireOrigin(id);
  return {
    ranch: origin.minutesTo.ranch,
    lindon: origin.minutesTo.lindon,
    river: origin.minutesTo.river,
  };
}

function pinDrive(sourceId: string, what: string, role: DriveRole): PublishedDrive {
  return {
    role,
    kind: 'canyon-pin',
    sourceId,
    what,
    minutes: minutesFromPin(sourceId),
    corridorNote: null,
    routeTo: null,
  };
}

function originDrive(
  sourceId: string,
  what: string,
  role: DriveRole,
  includeCorridor: boolean,
): PublishedDrive {
  const origin = requireOrigin(sourceId);
  return {
    role,
    kind: 'travel-origin',
    sourceId,
    what,
    minutes: minutesFromOrigin(sourceId),
    corridorNote: includeCorridor ? origin.winterNote : null,
    routeTo: includeCorridor ? origin.routeTo : null,
  };
}

/** Official seasonal-roads page from the canyon map. The portal blurb is not copied. */
export function seasonalRoadsHref(): string {
  const portal = CANYON_LIVE_PORTALS.find((row) => row.id === 'alpine-loop');
  if (!portal) throw new Error('Canyon map is missing the seasonal-roads portal.');
  return portal.href;
}

export function googleMapsSearchUrl(query: string): string {
  const params = new URLSearchParams({ api: '1', query });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function excursionSeasonForMonth(month: number): ExcursionSeason {
  if (month === 12 || month === 1 || month === 2 || month === 3) return 'winter';
  if (month === 4 || month === 5) return 'spring';
  if (month === 6 || month === 7 || month === 8) return 'summer';
  if (month === 9 || month === 10 || month === 11) return 'fall';
  throw new Error(`Month ${month} is outside 1-12.`);
}

export function defaultExcursionSeason(now = new Date()): ExcursionSeason {
  const month = Number(
    new Intl.DateTimeFormat('en-US', { timeZone: 'America/Denver', month: 'numeric' }).format(now),
  );
  return excursionSeasonForMonth(month);
}

function buildExcursions(): Excursion[] {
  const sundance = requirePin('sundance');
  const sundanceOrigin = requireOrigin('sundance-origin');
  const deer = requirePin('deercreek');
  const lindon = requirePin('lindon');
  const park = requireOrigin('parkcity');
  const point = requireOrigin('siliconslopes');
  const roads = seasonalRoadsHref();

  const sundanceDrive = pinDrive('sundance', sundance.name, 'destination');
  sundanceDrive.corridorNote = sundanceOrigin.winterNote;
  sundanceDrive.routeTo = sundanceOrigin.routeTo;

  const rows: Excursion[] = [
    {
      id: 'timpanogos-cave',
      span: 'half-day',
      name: 'Timpanogos Cave National Monument',
      spanReason:
        'Half day from a Provo Canyon basecamp. The canyon map publishes no minute for the cave, so no minute is shown.',
      summary: `${lindon.note} The monument is in American Fork Canyon, on the west side of that massif. The usual drive climbs American Fork Canyon from the Utah Valley side. The Alpine Loop summit from Sundance is a different, seasonal road.`,
      seasonNote:
        'Timpanogos Cave tours are published for May through October. A reservation on Recreation.gov is required before a tour. Winter and spring sit outside that published tour season. No ticket price is quoted here. This guide does not hold a reservation.',
      cautionSeasons: WINTER_SPRING,
      maps: [
        {
          label: 'Timpanogos Cave National Monument',
          query: 'Timpanogos Cave National Monument, American Fork Canyon, UT',
        },
      ],
      links: [
        { label: 'National Park Service — Timpanogos Cave', href: 'https://www.nps.gov/tica' },
        { label: 'Recreation.gov reservations', href: 'https://www.recreation.gov/' },
        { label: 'UDOT seasonal roads', href: roads },
      ],
      published: [],
      approximateNote:
        'Approximate planning estimate. The canyon map publishes no minute for Timpanogos Cave or American Fork Canyon, so no minute is shown. This guide does not promise a live drive time. This guide does not report live road status.',
    },
    {
      id: 'sundance-stewart',
      span: 'half-day',
      name: 'Sundance Scenic Lift & Stewart Falls',
      spanReason: 'Half day. Minutes are the Sundance Mountain Resort pin on the canyon map.',
      summary: `${sundance.note} Stewart Falls is a waterfall hike on foot from this side of the Alpine Loop. The published minutes are the drive to the resort. The trail itself is on foot.`,
      seasonNote:
        'Scenic lift rides and the Stewart Falls trail are warm-season plans for summer and fall. Winter at this same pin is ski season on the published Sundance drive. The canyon map treats SR-92 to Sundance as the year-round approach. This guide does not report live road status or a lift schedule.',
      cautionSeasons: NO_CAUTION,
      maps: [
        { label: 'Sundance Mountain Resort', query: sundance.mapsQuery },
        { label: 'Stewart Falls', query: 'Stewart Falls Trailhead, Sundance, UT' },
      ],
      links: [
        { label: 'Sundance Mountain Resort', href: 'https://www.sundanceresort.com' },
        { label: 'UDOT seasonal roads', href: roads },
      ],
      published: [sundanceDrive],
      approximateNote: null,
    },
    {
      id: 'park-city-main',
      span: 'half-day',
      name: 'Park City Historic Main Street',
      spanReason: `Half day from Provo Canyon. Published minutes: River House ${park.minutesTo.river}, Ranch House ${park.minutesTo.ranch}, Lindon House ${park.minutesTo.lindon}. The River House catalog setting rounds Park City to an hour. Use these canyon-map minutes.`,
      summary:
        'Historic Main Street on the Wasatch Back. The canyon map carries this as the Park City travel origin, via Heber Valley and Deer Creek, with no mountain pass on that corridor.',
      seasonNote:
        'Main Street is a year-round town stop. This guide does not report a live drive time or a resort schedule.',
      cautionSeasons: NO_CAUTION,
      maps: [{ label: 'Historic Main Street', query: park.originQuery }],
      links: [],
      published: [
        originDrive('parkcity', 'Park City (Main Street / Deer Valley)', 'destination', true),
      ],
      approximateNote: null,
    },
    {
      id: 'thanksgiving-point',
      span: 'half-day',
      name: 'Thanksgiving Point Gardens & Museums',
      spanReason:
        'Half day. Minutes are the Silicon Slopes travel origin, whose map query is Thanksgiving Point in Lehi.',
      summary:
        'Gardens, museums, and the farm at Thanksgiving Point in Lehi, on the published Silicon Slopes row. A valley outing from the Lindon houses, and a canyon drive from Vivian Park.',
      seasonNote:
        'Gardens and museums are a year-round planning stop. Hours and tickets stay with Thanksgiving Point. No ticket price is quoted here.',
      cautionSeasons: NO_CAUTION,
      maps: [{ label: 'Thanksgiving Point', query: point.originQuery }],
      links: [{ label: 'Thanksgiving Point', href: 'https://www.thanksgivingpoint.org' }],
      published: [
        originDrive(
          'siliconslopes',
          'Thanksgiving Point (Silicon Slopes / Lehi Tech Corridor row)',
          'destination',
          true,
        ),
      ],
      approximateNote: null,
    },
    {
      id: 'slc-museum',
      span: 'full-day',
      name: 'Salt Lake City Natural History Museum & Downtown',
      spanReason:
        'Full day on the east bench and downtown. The airport minute is a corridor reference. The museum drive is an approximate planning estimate.',
      summary:
        'The Natural History Museum of Utah at the Rio Tinto Center on the University of Utah campus, paired with downtown Salt Lake City. Both sit in the Salt Lake Valley, north of Utah Valley. They are not the airport.',
      seasonNote:
        'The museum and downtown are year-round planning stops. Hours and tickets stay with each place. No ticket price is quoted here.',
      cautionSeasons: NO_CAUTION,
      maps: [
        {
          label: 'Natural History Museum of Utah',
          query: 'Natural History Museum of Utah, Salt Lake City, UT',
        },
        { label: 'Downtown Salt Lake City', query: 'Downtown Salt Lake City, UT' },
      ],
      links: [{ label: 'Natural History Museum of Utah', href: 'https://nhmu.utah.edu' }],
      published: [
        originDrive(
          'slc',
          'the Salt Lake City International Airport row, a corridor reference',
          'corridor-reference',
          false,
        ),
      ],
      approximateNote:
        'Approximate planning estimate for the Natural History Museum of Utah and downtown Salt Lake City. The canyon map publishes no minute for either stop. The airport figure above stays a corridor reference. This guide does not promise a live drive time.',
    },
    {
      id: 'midway-homestead',
      span: 'full-day',
      name: 'Midway Homestead Crater & Heber Valley',
      spanReason:
        'Full day in Midway and the Heber Valley. The drive is the published Deer Creek approach plus a short continuation.',
      summary: `${deer.note} Homestead Crater is a geothermal crater in Midway, in the Heber Valley past that reservoir. The full day is the time in the crater and the valley.`,
      seasonNote:
        'The Heber Valley towns are a year-round planning day. A crater soak is arranged with the resort. This guide does not quote a rate or hold a time.',
      cautionSeasons: NO_CAUTION,
      maps: [
        { label: 'Homestead Crater', query: 'Homestead Crater, Midway, UT' },
        { label: 'Deer Creek Reservoir', query: deer.mapsQuery },
        { label: 'Heber Valley', query: 'Heber Valley, UT' },
      ],
      links: [{ label: 'The Homestead', href: 'https://www.homesteadresort.com' }],
      published: [pinDrive('deercreek', deer.name, 'approach')],
      approximateNote:
        'Approximate planning estimate for the short continuation from Deer Creek Reservoir into Midway, the Homestead Crater, and the Heber Valley. The canyon map publishes no minute for that continuation, so none is added. This guide does not promise a live drive time.',
    },
    {
      id: 'mirror-lake',
      span: 'full-day',
      name: 'Mirror Lake Scenic Byway',
      spanReason:
        'Full day. The scenic byway is a long drive from Provo Canyon and a summer and fall road.',
      summary:
        'UT-150, the Mirror Lake Scenic Byway, leaves the Wasatch Back at Kamas and climbs into the Uinta Mountains. From Provo Canyon the approach runs through the Heber Valley first.',
      seasonNote:
        'The Mirror Lake Scenic Byway is a summer and fall drive. Winter snow shuts the byway, and spring often still has the byway shut. Confirm the seasonal-roads page before a drive. This guide does not report live road status.',
      cautionSeasons: WINTER_SPRING,
      maps: [{ label: 'Mirror Lake Scenic Byway', query: 'Mirror Lake Scenic Byway, Kamas, UT' }],
      links: [{ label: 'UDOT seasonal roads', href: roads }],
      published: [],
      approximateNote:
        'Approximate planning estimate for UT-150, the Mirror Lake Scenic Byway, from Provo Canyon through the Heber Valley and Kamas into the Uinta Mountains. The canyon map publishes no minute for this byway, so no minute is shown. Plan a full day. This guide does not promise a live drive time.',
    },
    {
      id: 'mighty-arches',
      span: 'road-trip-pair',
      name: 'Arches & Moab (Mighty 5)',
      spanReason: 'Multi-day Utah loop pairing. Several hours each way from Provo Canyon.',
      summary:
        'Arches National Park and Moab. Canyonlands National Park shares this Moab pairing. It is the fifth Mighty 5 park, on the same multi-hour approach from a Provo Canyon basecamp. On the order of four hours each way.',
      seasonNote: MIGHTY_SEASON,
      cautionSeasons: NO_CAUTION,
      maps: [
        { label: 'Arches National Park', query: 'Arches National Park, Moab, UT' },
        { label: 'Canyonlands National Park', query: 'Canyonlands National Park, UT' },
      ],
      links: [
        { label: 'Arches National Park', href: 'https://www.nps.gov/arch' },
        { label: 'Canyonlands National Park', href: 'https://www.nps.gov/cany' },
      ],
      published: [],
      approximateNote: `South and east across US-6 and the desert to Moab. ${MIGHTY_FRAME}`,
    },
    {
      id: 'mighty-capitol-reef',
      span: 'road-trip-pair',
      name: 'Capitol Reef (Mighty 5)',
      spanReason: 'Multi-day Utah loop pairing. Several hours each way from Provo Canyon.',
      summary:
        'Capitol Reef National Park along UT-24 at Fruita, in the Waterpocket Fold of central Utah. On the order of four hours each way from a Provo Canyon basecamp.',
      seasonNote: MIGHTY_SEASON,
      cautionSeasons: NO_CAUTION,
      maps: [{ label: 'Capitol Reef National Park', query: 'Capitol Reef National Park, UT' }],
      links: [{ label: 'Capitol Reef National Park', href: 'https://www.nps.gov/care' }],
      published: [],
      approximateNote: `South into central Utah toward Fruita on UT-24. ${MIGHTY_FRAME}`,
    },
    {
      id: 'mighty-bryce',
      span: 'road-trip-pair',
      name: 'Bryce Canyon (Mighty 5)',
      spanReason: 'Multi-day Utah loop pairing. Several hours each way from Provo Canyon.',
      summary:
        'Bryce Canyon National Park on the Paunsaugunt Plateau, the long southern run from Utah Valley. On the order of four to five hours each way.',
      seasonNote: MIGHTY_SEASON,
      cautionSeasons: NO_CAUTION,
      maps: [{ label: 'Bryce Canyon National Park', query: 'Bryce Canyon National Park, UT' }],
      links: [{ label: 'Bryce Canyon National Park', href: 'https://www.nps.gov/brca' }],
      published: [],
      approximateNote: `South from Utah Valley, then up to the Paunsaugunt Plateau. ${MIGHTY_FRAME}`,
    },
    {
      id: 'mighty-zion',
      span: 'road-trip-pair',
      name: 'Zion (Mighty 5)',
      spanReason: 'Multi-day Utah loop pairing. Several hours each way from Provo Canyon.',
      summary:
        'Zion National Park and Springdale. This is the long southern pairing from Utah Valley. On the order of four to five hours each way.',
      seasonNote: MIGHTY_SEASON,
      cautionSeasons: NO_CAUTION,
      maps: [{ label: 'Zion National Park', query: 'Zion National Park, Springdale, UT' }],
      links: [{ label: 'Zion National Park', href: 'https://www.nps.gov/zion' }],
      published: [],
      approximateNote: `South from Utah Valley to the Springdale entrance of Zion Canyon. ${MIGHTY_FRAME}`,
    },
  ];

  const ids = new Set<string>();
  for (const row of rows) {
    if (ids.has(row.id)) throw new Error(`Duplicate excursion ${row.id}.`);
    ids.add(row.id);
    if (row.maps.length === 0) throw new Error(`Excursion ${row.id} needs a map query.`);
    for (const link of row.links) {
      if (!link.href.startsWith('https://')) {
        throw new Error(`Excursion ${row.id} link must use https.`);
      }
    }
  }
  return rows;
}

export const UTAH_EXCURSIONS: readonly Excursion[] = buildExcursions();

export function excursionById(id: string): Excursion | null {
  return UTAH_EXCURSIONS.find((row) => row.id === id) ?? null;
}

export function excursionsFor(span: ExcursionSpanFilter = 'all'): readonly Excursion[] {
  if (span === 'all') return UTAH_EXCURSIONS;
  return UTAH_EXCURSIONS.filter((row) => row.span === span);
}

export function cautionActive(row: Excursion, season: ExcursionSeason): boolean {
  return row.cautionSeasons.includes(season);
}

export function seasonalCautionExcursions(season: ExcursionSeason): Excursion[] {
  return UTAH_EXCURSIONS.filter((row) => cautionActive(row, season));
}

export function excursionDirectionsUrl(row: Excursion, house: HouseId): string {
  const destination = row.maps[0]?.query;
  if (!destination) throw new Error(`Excursion ${row.id} has no map query.`);
  return googleDirectionsUrl(HOUSE_DESTINATION_QUERY[house], destination);
}

export function excursionDriveLines(row: Excursion, house: HouseId): string[] {
  const label = EXCURSION_HOUSE_LABEL[house];
  return row.published.flatMap((drive) => {
    const minutes = drive.minutes[house];
    const head =
      drive.role === 'corridor-reference'
        ? `${minutes} published planning minutes for ${drive.what}, counted from ${label}. ${PUBLISHED_MINUTE_NOTE}`
        : `${minutes} published planning minutes from ${label} to ${drive.what}. ${PUBLISHED_MINUTE_NOTE}`;
    if (!drive.routeTo) return [head];
    return [
      head,
      `Published corridor from this origin back toward ${label}: ${drive.routeTo[house]}`,
    ];
  });
}

export function excursionCorridorNotes(row: Excursion): string[] {
  const notes: string[] = [];
  for (const drive of row.published) {
    if (drive.corridorNote && !notes.includes(drive.corridorNote)) notes.push(drive.corridorNote);
  }
  return notes;
}

export function closestPublishedHouse(row: Excursion): ClosestPublishedDrive | null {
  const drive = row.published.find((item) => item.role === 'destination' || item.role === 'approach');
  if (!drive) return null;
  let best: HouseId = TIE_ORDER[0];
  for (const house of TIE_ORDER) {
    if (drive.minutes[house] < drive.minutes[best]) best = house;
  }
  return { house: best, minutes: drive.minutes[best], what: drive.what };
}

export function basecampHouses(house: ExcursionBasecamp): readonly HouseId[] {
  if (house === 'together') return DISPLAY_HOUSES;
  return [house];
}

export type ExcursionBriefOptions = {
  house?: ExcursionBasecamp;
  season?: ExcursionSeason;
  span?: ExcursionSpanFilter;
};

export function formatUtahExcursionBrief(options: ExcursionBriefOptions = {}): string {
  const house = options.house ?? 'together';
  const season = options.season ?? 'summer';
  const span = options.span ?? 'all';
  const rows = excursionsFor(span);
  const cautions = seasonalCautionExcursions(season);
  const lines: string[] = [
    BRIEF_TITLE,
    `Season: ${EXCURSION_SEASON_LABEL[season]}`,
    `Span: ${SPAN_FILTER_LABEL[span]}`,
    span === 'all' ? ALL_SPANS_LINE : EXCURSION_SPAN_DETAIL[span],
    `Basecamp: ${EXCURSION_BASECAMP_LABEL[house]}`,
  ];
  if (house === 'together') {
    lines.push(
      'Together lists published minutes from each house. Provo Canyon basecamp is the River House at Vivian Park.',
    );
  }
  for (const id of basecampHouses(house)) {
    const profile = houseProfile(id);
    lines.push(`House catalog tagline for ${EXCURSION_HOUSE_LABEL[id]}: ${profile.tagline}`);
    lines.push(`House catalog setting for ${EXCURSION_HOUSE_LABEL[id]}: ${profile.setting}`);
  }
  lines.push(EXCURSION_HONESTY, NO_PRICE_NOTE);
  if (cautions.length === 0) {
    lines.push('Seasonal cautions this season: none.');
  } else {
    lines.push('Seasonal cautions this season:');
    for (const row of cautions) lines.push(`- ${row.name}: ${row.seasonNote}`);
  }
  if (rows.length === 0) lines.push('No excursions are on this brief.');
  rows.forEach((row, index) => {
    lines.push(
      '',
      `${index + 1}. ${row.name}`,
      `Span: ${EXCURSION_SPAN_LABEL[row.span]}`,
      row.spanReason,
      row.summary,
      row.seasonNote,
    );
    if (cautionActive(row, season)) {
      lines.push(`Seasonal caution is on for ${EXCURSION_SEASON_LABEL[season]}.`);
    }
    const drives = basecampHouses(house).flatMap((id) => excursionDriveLines(row, id));
    if (drives.length > 0) {
      lines.push('Drives:');
      for (const line of drives) lines.push(line);
    }
    for (const note of excursionCorridorNotes(row)) lines.push(note);
    if (row.approximateNote) lines.push(row.approximateNote);
    const closest = closestPublishedHouse(row);
    if (closest) {
      lines.push(
        `Closest published drive: ${EXCURSION_HOUSE_LABEL[closest.house]}, ${closest.minutes} published planning minutes to ${closest.what}.`,
      );
    }
    lines.push('Maps:');
    for (const map of row.maps) {
      lines.push(`- ${map.label}: ${map.query}`);
      lines.push(`  ${googleMapsSearchUrl(map.query)}`);
    }
    for (const id of basecampHouses(house)) {
      lines.push(
        `Directions from ${EXCURSION_HOUSE_LABEL[id]}: ${excursionDirectionsUrl(row, id)}`,
      );
    }
    for (const link of row.links) lines.push(`${link.label}: ${link.href}`);
  });
  lines.push('', BRIEF_CLOSING);
  return lines.join('\n');
}
