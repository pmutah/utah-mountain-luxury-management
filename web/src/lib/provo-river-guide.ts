/**
 * Provo River and Provo Canyon outdoor concierge.
 *
 * Places, elevations, corridors, and drive minutes come from `canyon-map.ts`.
 * House lines come from `house-catalog.ts`.
 * A cubic-feet-per-second figure or a water temperature is printed only when a caller
 * supplies a USGS Vivian Park reading. Bands are the same classifier the public
 * conditions badge uses. An unread gauge is never filled in with a calm river.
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
import { formatRiverBadge } from './public-conditions';
import {
  VIVIAN_PARK_SITE,
  classifyRiver,
  riverStateLine,
  type RiverFlow,
  type RiverState,
} from './platform/river-flow';

const LEAK = new RegExp(
  [
    'door\\s*codes?',
    '\\bwi-?fi\\b',
    '\\bpass' + 'words?\\b',
    '\\b801[-.\\s]*\\d{3}\\b',
    '\\b\\d{3}[-.\\s]\\d{3}[-.\\s]\\d{4}\\b',
    'book\\s+now',
    'instantly\\s+book',
    'pay\\s+now',
    `${String.fromCharCode(36)}\\s?\\d`,
  ].join('|'),
  'i',
);

/** Cold-water caution once a reading actually includes a temperature. Same cutoff the packing list uses for this gauge. */
export const COLD_WATER_F = 55;

export const RIVER_GUIDE_HOUSES: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const HOUSE_ORDER: readonly HouseId[] = ['river', 'ranch', 'lindon'];

export const RIVER_SEASONS = [
  { id: 'spring', label: 'Spring', months: 'March–May' },
  { id: 'summer', label: 'Summer', months: 'June–August' },
  { id: 'fall', label: 'Fall', months: 'September–November' },
  { id: 'winter', label: 'Winter', months: 'December–February' },
] as const;

export const RIVER_ACTIVITIES = [
  { id: 'fly-fishing', label: 'Fly Fishing' },
  { id: 'float-trail', label: 'River Float & Trail' },
  { id: 'deer-creek', label: 'Deer Creek' },
  { id: 'vivian-access', label: 'Vivian Park Access' },
] as const;

export type RiverSeason = (typeof RIVER_SEASONS)[number]['id'];
export type RiverActivityId = (typeof RIVER_ACTIVITIES)[number]['id'];
export type ConditionsPhase = 'loading' | 'off' | 'ready';

export type VivianGaugeInput =
  | { ok: false; site?: string; reason?: string }
  | {
      ok: true;
      site?: string;
      cfs: number;
      tempF?: number | null;
      state?: RiverState;
      observedAt?: string | null;
    };

export type GaugeStatus = 'loading' | 'unread' | 'unavailable' | 'live';
export type WadingAdvice = 'hold' | 'prime' | 'experienced' | 'bank';
export type TubingAdvice = 'hold' | 'window' | 'closed';

export type GaugeAssessment = {
  status: GaugeStatus;
  site: typeof VIVIAN_PARK_SITE;
  /** Present only for a live Vivian Park reading. */
  cfs: number | null;
  tempF: number | null;
  state: RiverState | null;
  observedAt: string | null;
  badge: string;
  reason: string | null;
  wading: WadingAdvice;
  tubing: TubingAdvice;
  /** True only when a live reading classifies as high. */
  highRunoff: boolean;
  /** Spring, with no live reading below the high band. Not a measured flow. */
  springBankPlan: boolean;
};

export type HouseDistance = {
  house: HouseId;
  name: string;
  minutes: number;
  stepsFromVivianPark: boolean;
  relation: string;
};

export type GuidePlaceId = 'vivian' | 'bridal' | 'deercreek' | 'riverwoods';

export type GuidePlace = {
  id: GuidePlaceId;
  name: string;
  corridor: string;
  elevationFt: number;
  note: string;
  minutes: Record<HouseId, number>;
  mapsQuery: string;
  drives: string;
  directionsUrl: string | null;
};

export type SeasonCalendar = {
  id: RiverSeason;
  label: string;
  months: string;
  hatch: string;
  recreation: string;
  lowerProvo: string;
  middleProvo: string;
  parkway: string;
  deerCreek: string;
  highway: string;
};

export type ChecklistItem = {
  id: string;
  label: string;
  detail: string;
};

export type ProvoRiverGuide = {
  house: HouseId | null;
  houseName: string | null;
  season: (typeof RIVER_SEASONS)[number];
  activity: (typeof RIVER_ACTIVITIES)[number];
  intro: string;
  focus: string;
  gauge: GaugeAssessment;
  advisory: { title: string; body: string; tone: 'live' | 'hold' };
  calendar: SeasonCalendar;
  places: GuidePlace[];
  featuredPlaces: GuidePlace[];
  distances: HouseDistance[];
  license: string;
  licenseUrl: string;
  safety: readonly string[];
  checklist: ChecklistItem[];
  portals: Array<{ id: string; title: string; provider: string; href: string }>;
  plainText: string;
};

export const DWR_LICENSE_URL = 'https://wildlife.utah.gov/';

export const DWR_LICENSE_NOTE =
  'A Utah fishing license from the Utah Division of Wildlife Resources is required before anyone fishes. This stay does not include a license. This page does not sell one and does not quote a fee.';

export const WADING_SAFETY = [
  `Enter the Provo only on a live prime or swift reading from USGS gauge ${VIVIAN_PARK_SITE} at Vivian Park.`,
  'On a high band, stay on the bank and leave tubes off the water.',
  'An unread gauge is not a calm river and is not permission to wade or tube.',
  'Children stay on the bank unless a responsible adult is already in a cleared current with them.',
  'Wear a life jacket for a tube or any other float.',
] as const;

export const GUIDE_DISCLAIMER =
  'Planning guide from the published canyon map and house page. Drive minutes are not live traffic. No prices. Dates are not held. A guide is not arranged from this page.';

const FEATURED: Record<RiverActivityId, readonly GuidePlaceId[]> = {
  'fly-fishing': ['vivian', 'deercreek', 'riverwoods'],
  'float-trail': ['vivian', 'bridal'],
  'deer-creek': ['deercreek'],
  'vivian-access': ['vivian', 'bridal'],
};

const LAYER: Record<RiverSeason, { label: string; detail: string }> = {
  winter: {
    label: 'Winter coat and shoes with grip',
    detail: 'Dress for a cold canyon day. This follows the season you selected. It is not a forecast.',
  },
  spring: {
    label: 'A shell and shoes that can get wet',
    detail: 'The bank is often muddy in runoff season. This follows the season you selected. It is not a gauge reading.',
  },
  summer: {
    label: 'Sun protection, water, and a light evening layer',
    detail: 'The canyon cools after the sun drops. This follows the season you selected. It is not a forecast.',
  },
  fall: {
    label: 'Layers you can peel',
    detail: 'The paved path is the easy walk. This follows the season you selected. It is not a forecast.',
  },
};

function requirePin(id: string) {
  const pin = CANYON_PINS.find((row) => row.id === id);
  if (!pin) throw new Error(`Canyon map is missing the ${id} pin.`);
  return pin;
}

function requireOrigin(id: string): string {
  const origin = TRAVEL_ORIGINS.find((row) => row.id === id);
  if (!origin) throw new Error(`Canyon map is missing travel origin ${id}.`);
  return origin.winterNote;
}

function requirePortal(id: string) {
  const portal = CANYON_LIVE_PORTALS.find((row) => row.id === id);
  if (!portal) throw new Error(`Canyon map is missing portal ${id}.`);
  return portal;
}

function quote(text: string | undefined): string {
  if (!text) return '';
  const trimmed = text.trim();
  if (!trimmed || LEAK.test(trimmed)) return '';
  return trimmed;
}

function cleanReason(reason: string | undefined, fallback: string): string {
  if (!reason) return fallback;
  const text = reason.trim();
  if (!text || LEAK.test(text) || /\d+(\.\d+)?\s*cfs/i.test(text) || /°\s?F/.test(text)) return fallback;
  return text;
}

function cleanStamp(value: string | null | undefined): string | null {
  if (!value) return null;
  const stamp = value.trim();
  if (!stamp || stamp.length > 40 || LEAK.test(stamp) || /\bcfs\b/i.test(stamp) || /°/.test(stamp)) return null;
  return stamp;
}

function seal(text: string): string {
  return text
    .split('\n')
    .filter((line) => line.trim().length === 0 || !LEAK.test(line))
    .join('\n')
    .trim();
}

export function seasonFromMonth(month: number): RiverSeason {
  const index = ((Math.trunc(month) - 1) % 12 + 12) % 12;
  if (index === 11 || index <= 1) return 'winter';
  if (index <= 4) return 'spring';
  if (index <= 7) return 'summer';
  return 'fall';
}

export function housesByVivianDistance(): HouseDistance[] {
  const vivian = requirePin('vivian');
  const rows = HOUSE_ORDER.map((house) => {
    const minutes = vivian.minutes[house];
    const stepsFromVivianPark = minutes === 0;
    const relation = stepsFromVivianPark
      ? `Steps from Vivian Park. The canyon drive table lists ${minutes} minutes because the house is on this pin.`
      : `${minutes} minutes to Vivian Park on the canyon drive table. Not live traffic.`;
    return {
      house,
      name: RIVER_GUIDE_HOUSES[house],
      minutes,
      stepsFromVivianPark,
      relation,
    };
  });
  return rows.sort((a, b) => a.minutes - b.minutes || HOUSE_ORDER.indexOf(a.house) - HOUSE_ORDER.indexOf(b.house));
}

function holdGauge(status: GaugeStatus, badge: string, reason: string | null, season: RiverSeason): GaugeAssessment {
  const spring = season === 'spring';
  return {
    status,
    site: VIVIAN_PARK_SITE,
    cfs: null,
    tempF: null,
    state: null,
    observedAt: null,
    badge,
    reason,
    wading: spring ? 'bank' : 'hold',
    tubing: spring ? 'closed' : 'hold',
    highRunoff: false,
    springBankPlan: spring,
  };
}

export function evaluateVivianGauge(
  gauge: VivianGaugeInput | null | undefined,
  season: RiverSeason,
  phase: ConditionsPhase = 'ready',
): GaugeAssessment {
  const site = VIVIAN_PARK_SITE;

  if (phase === 'loading') {
    return holdGauge('loading', `Reading USGS ${site} at Vivian Park. No discharge number yet.`, null, season);
  }

  if (phase === 'off') {
    const reason = cleanReason(
      gauge && gauge.ok === false ? gauge.reason : undefined,
      'Live conditions could not be read.',
    );
    return holdGauge('unavailable', formatRiverBadge({ ok: false, site, reason }), reason, season);
  }

  if (!gauge) {
    return holdGauge('unread', formatRiverBadge(undefined), null, season);
  }

  if (!gauge.ok) {
    const reason = cleanReason(gauge.reason, 'USGS could not be read.');
    return holdGauge('unavailable', formatRiverBadge({ ok: false, site, reason }), reason, season);
  }

  if (gauge.site && gauge.site !== site) {
    const reason = `That reading was not USGS ${site} at Vivian Park, so no flow was taken from it.`;
    return holdGauge('unavailable', formatRiverBadge({ ok: false, site, reason }), reason, season);
  }

  if (!Number.isFinite(gauge.cfs) || gauge.cfs < 0) {
    const reason = `USGS ${site} did not include a usable discharge, so no flow is shown.`;
    return holdGauge('unavailable', formatRiverBadge({ ok: false, site, reason }), reason, season);
  }

  const cfs = gauge.cfs;
  const state = classifyRiver(cfs);
  const tempF = typeof gauge.tempF === 'number' && Number.isFinite(gauge.tempF) ? gauge.tempF : null;
  const observedAt = cleanStamp(gauge.observedAt);
  const flow = {
    ok: true as const,
    site,
    cfs,
    tempF,
    observedAt,
    state,
    line: riverStateLine(cfs, state),
  } satisfies RiverFlow;

  return {
    status: 'live',
    site,
    cfs,
    tempF,
    state,
    observedAt,
    badge: formatRiverBadge(flow),
    reason: null,
    wading: state === 'prime' ? 'prime' : state === 'swift' ? 'experienced' : 'bank',
    tubing: state === 'high' ? 'closed' : state === 'swift' ? 'window' : 'hold',
    highRunoff: state === 'high',
    springBankPlan: season === 'spring' && state === 'high',
  };
}

function liveAdvisory(gauge: GaugeAssessment): { title: string; body: string } {
  const state = gauge.state;
  const cfs = gauge.cfs;
  if (state === null || cfs === null) return { title: 'Gauge', body: gauge.badge };
  const measured = riverStateLine(cfs, state);
  const temp =
    gauge.tempF === null
      ? ' Water temperature was not in this reading.'
      : ` Water is ${gauge.tempF}°F.${gauge.tempF <= COLD_WATER_F ? ' That is cold-water wading.' : ''}`;
  const observed = gauge.observedAt ? ` Observed ${gauge.observedAt}.` : '';
  const tube =
    gauge.tubing === 'closed'
      ? ' Tubing is closed on this reading.'
      : gauge.tubing === 'window'
        ? ' Tubing is only the window named for this swift reading. An operator still decides the day. This page does not hold a tube.'
        : ' A prime reading does not name a tubing window, so this page does not clear a tube.';
  const title = state === 'high' ? 'High runoff' : state === 'swift' ? 'Swift current' : 'Prime wading';
  return { title, body: `${measured}${temp}${observed}${tube}` };
}

function advisoryFor(season: RiverSeason, gauge: GaugeAssessment): ProvoRiverGuide['advisory'] {
  if (gauge.status === 'live') {
    const live = liveAdvisory(gauge);
    return { ...live, tone: 'live' };
  }
  const failed = gauge.status === 'unavailable';
  const why = gauge.reason ? ` ${gauge.reason}` : '';
  const spring = season === 'spring'
    ? ' High spring runoff is the conservative assumption while the gauge has not produced a usable reading. Stay on the bank. Tubing is not cleared.'
    : ' Stay off the water until a reading is in. Tubing is not cleared.';
  const title =
    gauge.status === 'loading' ? 'Gauge still loading' : failed ? 'Gauge could not be read' : 'Gauge unread';
  const lead = failed
    ? 'That is not a calm river.'
    : gauge.status === 'loading'
      ? 'No discharge and no water temperature are shown yet.'
      : 'No flow and no water temperature were supplied.';
  return {
    title,
    tone: 'hold',
    body: `${gauge.badge}.${why} ${lead}${spring}`,
  };
}

function driveLine(id: GuidePlaceId, minutes: Record<HouseId, number>): string {
  const rows = HOUSE_ORDER.map((house) => ({ house, minutes: minutes[house] })).sort(
    (a, b) => a.minutes - b.minutes || HOUSE_ORDER.indexOf(a.house) - HOUSE_ORDER.indexOf(b.house),
  );
  return rows
    .map((row) =>
      id === 'vivian' && row.minutes === 0
        ? `${RIVER_GUIDE_HOUSES[row.house]}: steps from Vivian Park`
        : `${RIVER_GUIDE_HOUSES[row.house]}: ${row.minutes} min`,
    )
    .join(', ');
}

function buildPlace(id: GuidePlaceId, house: HouseId | null): GuidePlace {
  const pin = requirePin(id);
  const minutes = { ranch: pin.minutes.ranch, lindon: pin.minutes.lindon, river: pin.minutes.river };
  const directionsUrl =
    house && minutes[house] > 0 ? googleDirectionsUrl(HOUSE_DESTINATION_QUERY[house], pin.mapsQuery) : null;
  return {
    id,
    name: pin.name,
    corridor: pin.corridor,
    elevationFt: pin.elevationFt,
    note: pin.note,
    minutes,
    mapsQuery: pin.mapsQuery,
    drives: driveLine(id, minutes),
    directionsUrl,
  };
}

function buildCalendar(season: RiverSeason): SeasonCalendar {
  const meta = RIVER_SEASONS.find((row) => row.id === season) ?? RIVER_SEASONS[1];
  const vivian = requirePin('vivian');
  const bridal = requirePin('bridal');
  const deer = requirePin('deercreek');
  const hatch: Record<RiverSeason, string> = {
    spring:
      'Spring hatch chart: not published on the canyon map or the house page. Do not treat runoff as a dry-fly promise.',
    summer:
      'Summer hatch chart: not published on the canyon map or the house page. A prime gauge is the fly-fishing window this site will name. No insect date is invented here.',
    fall: 'Fall hatch chart: not published on the canyon map or the house page. No insect date is invented here.',
    winter:
      'Winter hatch chart: not published on the canyon map or the house page. Cold water is a bank plan unless a live reading is prime.',
  };
  const recreation: Record<RiverSeason, string> = {
    spring:
      'Spring recreation is the paved parkway and Bridal Veil Falls while runoff is the conservative river plan. Fly fishing and a float wait on a live gauge that is not high.',
    summer:
      'Summer recreation is a careful wade on the Lower Provo when the gauge is prime, the paved Provo River Parkway to Bridal Veil Falls, and Deer Creek for the uses printed on the canyon map.',
    fall: 'Fall recreation keeps the Vivian Park stretch, the paved Provo River Parkway, and Deer Creek upstream. A license and a live gauge still decide any fishing.',
    winter:
      'Winter recreation is a bank view, the plowed canyon highway, and the Deer Creek route as a drive. Boating is not a winter claim on this page. Wading waits on a live prime reading.',
  };
  const deerCreek =
    season === 'winter'
      ? `${deer.note} ${requireOrigin('parkcity')} A winter stop here is the drive, not a claim that boats are launching.`
      : `${deer.note} Those are the published reservoir uses on the canyon map.`;
  return {
    id: meta.id,
    label: meta.label,
    months: meta.months,
    hatch: hatch[season],
    recreation: recreation[season],
    lowerProvo: `Lower Provo: ${vivian.name}, ${vivian.corridor}, ${vivian.elevationFt} ft. ${vivian.note} The rail line is the meeting place on this pin, not a departure this page can promise.`,
    middleProvo: `Middle Provo access on this map is ${deer.name}, ${deer.corridor}, ${deer.elevationFt} ft, upstream of Vivian Park. Named pullouts above the reservoir are not on the canyon map, so none are invented here.`,
    parkway: `Provo River Parkway: ${bridal.name}, ${bridal.corridor}, ${bridal.elevationFt} ft. ${bridal.note}`,
    deerCreek,
    highway: season === 'winter' ? requireOrigin('slc') : '',
  };
}

function houseIntro(house: HouseId | null, distances: HouseDistance[]): string {
  if (!house) {
    return 'Planning distances for the Ranch House, the Lindon House, and the River House, ordered from Vivian Park. The River House is the pin itself.';
  }
  const row = distances.find((item) => item.house === house);
  const drive = row?.relation ?? '';
  const profile = houseProfile(house);
  if (house === 'river') {
    const water = profile.highlights.find((item) => item.title === 'On the Provo River');
    const outside = profile.story.find((paragraph) => /hot tub/i.test(paragraph));
    const sundance = requirePin('sundance');
    return [
      drive,
      water ? `${water.title}. ${quote(water.detail)}` : '',
      quote(outside),
      `Sundance Mountain Resort is ${sundance.minutes.river} minutes up SR-92 on the canyon drive table.`,
    ]
      .filter(Boolean)
      .join(' ');
  }
  return `${RIVER_GUIDE_HOUSES[house]}. ${drive} ${quote(profile.setting)}`;
}

function focusLine(activity: RiverActivityId, gauge: GaugeAssessment): string {
  if (activity === 'fly-fishing') {
    return 'Fly fishing the Lower Provo starts on the Vivian Park stretch. Middle Provo access on this map is the Deer Creek pin upstream. Shops at Riverwoods is the published outfitter stop at the canyon mouth. This page does not quote a shop or a guide.';
  }
  if (activity === 'float-trail') {
    const tube =
      gauge.tubing === 'window'
        ? 'This swift reading is the tubing window the gauge names.'
        : gauge.tubing === 'closed'
          ? 'Tubing stays closed on this plan.'
          : 'Tubing is not cleared.';
    return `The float depends on the gauge. ${tube} The trail does not: the paved Provo River Parkway runs to Bridal Veil Falls.`;
  }
  if (activity === 'deer-creek') {
    return 'Deer Creek Reservoir is the upstream water on US-189. Use the canyon-map note for what the reservoir is published for, and the drive table for how long it takes.';
  }
  return 'Vivian Park is the River House pin, where the paved canyon trail meets the river. Guests at the other houses use the drive table. The rail line on the pin is not a departure this page can promise.';
}

function pushItem(items: ChecklistItem[], item: ChecklistItem) {
  if (items.some((row) => row.id === item.id)) return;
  items.push(item);
}

function buildChecklist(
  activity: RiverActivityId,
  season: RiverSeason,
  gauge: GaugeAssessment,
  house: HouseId | null,
  distances: HouseDistance[],
): ChecklistItem[] {
  const items: ChecklistItem[] = [];
  pushItem(items, {
    id: 'dwr-license',
    label: 'Utah Division of Wildlife Resources fishing license',
    detail: DWR_LICENSE_NOTE,
  });
  pushItem(items, {
    id: 'gauge',
    label: `Check USGS ${VIVIAN_PARK_SITE} before anyone enters the water`,
    detail: gauge.badge,
  });

  if (gauge.wading === 'prime') {
    pushItem(items, {
      id: 'wading',
      label: 'Wade with a belt, a staff, and a partner',
      detail: 'This reading is the prime band. It is still a river.',
    });
  } else if (gauge.wading === 'experienced') {
    pushItem(items, {
      id: 'wading',
      label: 'Experienced wading only',
      detail: 'This reading is the swift band. It is not a first step into the current.',
    });
  } else if (gauge.highRunoff) {
    pushItem(items, {
      id: 'wading',
      label: 'Stay on the bank',
      detail: 'This reading is high runoff. Leave the wade and the tube.',
    });
  } else if (gauge.springBankPlan) {
    pushItem(items, {
      id: 'wading',
      label: 'Stay on the bank',
      detail: `Spring stays a bank day until USGS ${VIVIAN_PARK_SITE} returns a reading that is not high.`,
    });
  } else {
    pushItem(items, {
      id: 'wading',
      label: 'Do not wade yet',
      detail: 'The gauge is not a live prime or swift reading, so the water is not cleared.',
    });
  }

  if (activity === 'float-trail' || gauge.tubing !== 'hold') {
    if (gauge.tubing === 'window') {
      pushItem(items, {
        id: 'tube',
        label: 'Tube only if an operator confirms the day',
        detail: 'A swift reading names the window. This page does not hold a tube.',
      });
    } else {
      pushItem(items, {
        id: 'tube',
        label: 'Leave the tube at the house',
        detail: 'This plan does not clear a float.',
      });
    }
  }

  if (activity === 'float-trail' || activity === 'deer-creek' || gauge.tubing === 'window') {
    pushItem(items, {
      id: 'life-jacket',
      label: 'Life jackets for anyone on the water',
      detail: 'A tube, a board, or a boat still needs a jacket. The bank does not.',
    });
  }

  if (activity === 'float-trail' || activity === 'vivian-access') {
    pushItem(items, {
      id: 'parkway',
      label: 'Shoes for the paved Provo River Parkway',
      detail: 'The trail to Bridal Veil Falls is the walk. It is paved on the canyon map.',
    });
  }

  if (activity === 'fly-fishing') {
    const woods = requirePin('riverwoods');
    pushItem(items, {
      id: 'outfitter',
      label: 'Canyon-mouth outfitters, if you need gear',
      detail: `${woods.name}: ${woods.note} This page does not quote a shop.`,
    });
  }

  if (activity === 'deer-creek') {
    const deer = requirePin('deercreek');
    const from = house ? `${RIVER_GUIDE_HOUSES[house]}: ${deer.minutes[house]} min. ` : '';
    pushItem(items, {
      id: 'reservoir',
      label: 'Deer Creek uses from the canyon map',
      detail: `${from}${deer.note} This page does not reserve a boat.`,
    });
  }

  if (activity === 'vivian-access') {
    const row = house ? distances.find((item) => item.house === house) : distances[0];
    pushItem(items, {
      id: 'arrival',
      label: 'Vivian Park arrival',
      detail: row?.relation ?? 'Use the canyon drive table.',
    });
  }

  const layers = LAYER[season];
  pushItem(items, { id: 'layers', label: layers.label, detail: layers.detail });
  pushItem(items, {
    id: 'kids-bank',
    label: 'Tell children the bank rule before the walk down',
    detail: 'The bank rule stands on a prime day and on a high day.',
  });
  return items;
}

export function buildProvoRiverGuide(input: {
  house?: HouseId | null;
  season?: RiverSeason;
  activity?: RiverActivityId;
  phase?: ConditionsPhase;
  gauge?: VivianGaugeInput | null;
  feedReadAt?: string | null;
} = {}): ProvoRiverGuide {
  const seasonId = input.season ?? seasonFromMonth(new Date().getMonth() + 1);
  const activityId = input.activity ?? 'fly-fishing';
  const phase = input.phase ?? 'ready';
  const house = input.house ?? null;
  const season = RIVER_SEASONS.find((row) => row.id === seasonId) ?? RIVER_SEASONS[1];
  const activity = RIVER_ACTIVITIES.find((row) => row.id === activityId) ?? RIVER_ACTIVITIES[0];
  const gauge = evaluateVivianGauge(phase === 'loading' ? null : input.gauge, season.id, phase);
  const distances = housesByVivianDistance();
  const calendar = buildCalendar(season.id);
  const places = (['vivian', 'bridal', 'deercreek', 'riverwoods'] as const).map((id) => buildPlace(id, house));
  const featuredPlaces = places.filter((place) => FEATURED[activity.id].includes(place.id));
  const advisory = advisoryFor(season.id, gauge);
  const intro = houseIntro(house, distances);
  const focus = focusLine(activity.id, gauge);
  const checklist = buildChecklist(activity.id, season.id, gauge, house, distances);
  const portals = ['usgs-vivian', 'udot-canyon'].map((id) => {
    const portal = requirePortal(id);
    return { id: portal.id, title: portal.title, provider: portal.provider, href: portal.href };
  });
  const feedReadAt = phase === 'loading' ? null : cleanStamp(input.feedReadAt ?? null);

  const lines = [
    'Provo River day briefing',
    intro,
    `Season: ${season.label} (${season.months})`,
    `Focus: ${activity.label}`,
    focus,
    'Gauge',
    gauge.badge,
    feedReadAt ? `Conditions feed read at ${feedReadAt}.` : '',
    advisory.title,
    advisory.body,
    'Hatch and recreation',
    calendar.hatch,
    calendar.recreation,
    calendar.lowerProvo,
    calendar.middleProvo,
    calendar.parkway,
    calendar.deerCreek,
    calendar.highway,
    'Drives',
    ...places.flatMap((place) => [
      `${place.name}. ${place.corridor}. ${place.elevationFt} ft.`,
      place.drives,
      place.directionsUrl ?? '',
    ]),
    'License',
    DWR_LICENSE_NOTE,
    DWR_LICENSE_URL,
    'Wading safety',
    ...WADING_SAFETY,
    'Outing checklist',
    ...checklist.map((item) => `- ${item.label}. ${item.detail}`),
    'Official links',
    ...portals.map((portal) => `${portal.title} (${portal.provider}) ${portal.href}`),
    GUIDE_DISCLAIMER,
  ];

  return {
    house,
    houseName: house ? RIVER_GUIDE_HOUSES[house] : null,
    season,
    activity,
    intro,
    focus,
    gauge,
    advisory,
    calendar,
    places,
    featuredPlaces,
    distances,
    license: DWR_LICENSE_NOTE,
    licenseUrl: DWR_LICENSE_URL,
    safety: WADING_SAFETY,
    checklist,
    portals,
    plainText: seal(lines.filter((line) => line.trim() !== '').join('\n')),
  };
}
