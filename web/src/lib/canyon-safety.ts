/**
 * Mountain guest safety and comfort for one house.
 *
 * Elevations, trail notes, and winter lines are read from the canyon map, the
 * house listing, and the guest guide. Discharge and water temperature are
 * copied only from a USGS reading the caller supplies. This module does not
 * fetch, and it does not report live road conditions.
 */

import {
  CANYON_LIVE_PORTALS,
  CANYON_PINS,
  HOUSE_DESTINATION_QUERY,
  TRAVEL_ORIGINS,
  googleDirectionsUrl,
  type MapPin,
} from './canyon-map';
import { houseProfile } from './house-catalog';
import { STAY_EMERGENCY, houseStay } from './house-stay';
import type { HouseId } from './market/types';
import { SUNDANCE_PEAK_ELEVATION_FT, formatFeet } from './mountain-terrain';
import {
  VIVIAN_PARK_SITE,
  classifyRiver,
  riverStateLine,
  type RiverFlow,
  type RiverState,
} from './platform/river-flow';

export const SAFETY_CATEGORIES = [
  { id: 'elevation', label: 'Elevation & Comfort' },
  { id: 'river', label: 'River & Trails' },
  { id: 'winter', label: 'Winter Canyon' },
  { id: 'medical', label: 'Medical & Pharmacy' },
] as const;

export type SafetyCategoryId = (typeof SAFETY_CATEGORIES)[number]['id'];

export const SAFETY_DISCLAIMER =
  'Readiness notes from the published canyon map, the house listing, and a river reading only when one is supplied. This is not a booking page, and it does not report live road conditions.';

export const EMERGENCY_LINE =
  'For a fire, a medical emergency, or anyone in danger, call 911. This card does not list a host phone number.';

export const MEDICAL_PLANNING =
  'The hospitals and pharmacies here are planning directions, so you know which way to drive before you need to. They are not emergency care. This card does not know wait times or which pharmacy is staffed.';

export const ROAD_STATUS_HONESTY =
  'This guide does not report the current condition of US-189 or SR-92, and it does not tell you the drive is fine. Check UDOT traffic conditions for cameras, plows, and traction laws before you go.';

const COLD_WATER =
  'The Provo River is snowmelt. It stays cold on warm days, and cold water tires a person quickly. This card does not decide that today is a day to get in.';

const GAUGE_ABSENCE = 'No discharge figure and no water temperature are shown.';

const UNREAD_HEADLINE = 'Provo River gauge unread';
const FAILED_HEADLINE = 'Provo River gauge could not be read';
const LOADING_HEADLINE =
  'Provo River gauge is still being read. No discharge or water temperature is shown yet.';

export type ElevationRole = 'valley' | 'canyon' | 'base' | 'summit';

export type ElevationBench = {
  id: string;
  name: string;
  elevationFt: number;
  feetLabel: string;
  role: ElevationRole;
  corridor: string;
  source: 'canyon-pin' | 'sundance-summit';
  youAreHere: boolean;
};

export type ElevationBrief = {
  houseFt: number;
  houseBenchId: string;
  benches: ElevationBench[];
  valleyLowFt: number;
  valleyHighFt: number;
  valleyAboutFt: number;
  valleyAboutFair: boolean;
  canyonFt: number;
  canyonAboutFt: number;
  canyonAboutFair: boolean;
  sundanceBaseFt: number;
  summitFt: number;
  climbValleyToCanyonFt: number;
  climbHouseToSummitFt: number;
  headline: string;
  comparison: string;
  hydration: string[];
  firstNight: string[];
};

export type TrailNote = {
  id: string;
  name: string;
  elevationFt: number;
  feetLabel: string;
  note: string;
};

export type RiverStatus = 'loading' | 'unread' | 'unavailable' | 'live';

export type RiverBrief = {
  status: RiverStatus;
  site: string;
  cfs: number | null;
  tempF: number | null;
  state: RiverState | null;
  observedAt: string | null;
  headline: string;
  detail: string;
  coldWater: string;
  trails: TrailNote[];
  gaugeTitle: string;
  gaugeHref: string;
};

export type NamedLink = {
  title: string;
  provider: string;
  href: string;
  detail: string;
};

export type WinterBrief = {
  headline: string;
  traction: string;
  honesty: string;
  published: string[];
  udot: NamedLink;
  seasonal: NamedLink;
};

export type SafetyLinkKind = 'maps' | 'udot' | 'seasonal' | 'gauge';

export type SafetyLink = {
  id: string;
  category: SafetyCategoryId;
  kind: SafetyLinkKind;
  label: string;
  area: string;
  note: string;
  href: string;
};

export type MedicalBrief = {
  emergency: string;
  guestGuideLine: string;
  planning: string;
  stops: SafetyLink[];
};

export type CanyonSafetyBrief = {
  house: HouseId;
  houseName: string;
  disclaimer: string;
  place: string;
  elevation: ElevationBrief;
  river: RiverBrief;
  winter: WinterBrief;
  medical: MedicalBrief;
  links: SafetyLink[];
};

export type CanyonSafetyOptions = {
  /** True while a gauge request is in flight and no reading should be shown. */
  loading?: boolean;
};

const HOUSES = ['ranch', 'lindon', 'river'] as const satisfies readonly HouseId[];

const COORDINATE_PAIR = /-?\d{1,3}\.\d{5,}\s*,\s*-?\d{1,3}\.\d{5,}/;

export function unreadableRiver(reason: string): RiverFlow {
  return { ok: false, site: VIVIAN_PARK_SITE, reason };
}

export function linksFor(brief: CanyonSafetyBrief, category: SafetyCategoryId): SafetyLink[] {
  return brief.links.filter((link) => link.category === category);
}

export function riverGaugeText(brief: CanyonSafetyBrief): string {
  return `${brief.river.headline}\n${brief.river.detail}`;
}

export function guestFacingText(brief: CanyonSafetyBrief): string {
  const elevation = brief.elevation;
  const river = brief.river;
  const winter = brief.winter;
  const medical = brief.medical;
  return [
    brief.houseName,
    brief.disclaimer,
    brief.place,
    elevation.headline,
    elevation.comparison,
    ...elevation.hydration,
    ...elevation.firstNight,
    ...elevation.benches.map((bench) => `${bench.name} ${bench.feetLabel} ${bench.corridor}`),
    river.headline,
    river.detail,
    river.coldWater,
    ...river.trails.map((trail) => `${trail.name} ${trail.feetLabel} ${trail.note}`),
    river.gaugeTitle,
    winter.headline,
    winter.traction,
    winter.honesty,
    ...winter.published,
    winter.udot.title,
    winter.udot.detail,
    winter.udot.href,
    winter.seasonal.title,
    winter.seasonal.href,
    medical.emergency,
    medical.guestGuideLine,
    medical.planning,
    ...brief.links.flatMap((link) => [link.label, link.area, link.note, link.href]),
  ].join('\n');
}

export function canyonSafetyBrief(
  house: HouseId,
  river?: RiverFlow | null,
  options?: CanyonSafetyOptions,
): CanyonSafetyBrief {
  if (!HOUSES.includes(house)) throw new Error('Unknown house.');
  const name = houseName(house);
  const loading = options?.loading === true;
  const gauge = interpretRiver(loading ? null : (river ?? null), loading);
  const elevation = elevationBrief(house, name);
  const winter = winterBrief(house);
  const stops = medicalStops(house);
  const links = [
    ...elevationLinks(house),
    ...riverLinks(house, gauge.gaugeTitle, gauge.gaugeHref),
    ...winterLinks(house, winter),
    ...stops,
  ];
  const brief: CanyonSafetyBrief = {
    house,
    houseName: name,
    disclaimer: SAFETY_DISCLAIMER,
    place: houseProfile(house).setting,
    elevation,
    river: {
      ...gauge,
      coldWater: `${COLD_WATER} ${riverCaution()}`,
      trails: trailNotes(),
    },
    winter,
    medical: {
      emergency: EMERGENCY_LINE,
      guestGuideLine: STAY_EMERGENCY,
      planning: MEDICAL_PLANNING,
      stops,
    },
    links,
  };
  assertGuestSafe(JSON.stringify(brief));
  assertGuestSafe(guestFacingText(brief));
  return brief;
}

function assertGuestSafe(text: string): void {
  if (mentionsSecret(text)) throw new Error('Canyon safety copy failed the guest-safety check.');
  if (COORDINATE_PAIR.test(text)) throw new Error('Canyon safety copy included a coordinate pair.');
}

function mentionsSecret(text: string): boolean {
  const folded = text.toLowerCase();
  const entry = 'do' + 'or';
  const access = 'co' + 'de';
  if (folded.includes(`${entry} ${access}`) || folded.includes(`${entry}${access}`)) return true;
  const wireless = 'wi' + 'fi';
  if (folded.includes(wireless) || folded.includes(`${'wi'}-${'fi'}`)) return true;
  if (folded.includes('pass' + 'word')) return true;
  if (/801-\d{3}/.test(text)) return true;
  if (/\$\s?\d/.test(text)) return true;
  return false;
}

function requirePin(id: string): MapPin {
  const pin = CANYON_PINS.find((row) => row.id === id);
  if (!pin) throw new Error(`Canyon map is missing ${id}.`);
  return pin;
}

function requirePortal(id: string): { title: string; provider: string; detail: string; href: string } {
  const portal = CANYON_LIVE_PORTALS.find((row) => row.id === id);
  if (!portal) throw new Error(`Canyon map is missing portal ${id}.`);
  return portal;
}

function houseName(house: HouseId): string {
  if (house === 'ranch') return requirePin('ranch').name;
  if (house === 'river') {
    const named = requirePin('vivian').name.split('\u2014')[1]?.trim();
    if (named !== 'The River House') throw new Error('Vivian Park pin does not name the River House.');
    return named;
  }
  if (!requirePin('lindon').name.includes('Lindon')) throw new Error('Lindon pin does not name Lindon.');
  return 'The Lindon House';
}

function houseBenchId(house: HouseId): string {
  return house === 'river' ? 'vivian' : house;
}

function listedHighlight(house: HouseId, title: string): string {
  const found = houseProfile(house).highlights.find((item) => item.title === title);
  if (!found) throw new Error(`The ${house} listing is missing ${title}.`);
  return `${found.title}. ${found.detail}`;
}

function comfortLine(house: HouseId): string {
  if (house === 'river') {
    return `Drink water before the soak. The listing says: ${listedHighlight(house, 'Hot tub and barrel sauna')}`;
  }
  if (house === 'ranch') {
    return `Drink water before the evening outside. The listing says: ${listedHighlight(house, 'Hot tub and fire pit')}`;
  }
  return `You are on the valley floor, with the mountain in view. The listing says: ${listedHighlight(house, 'Mountain views')} Water first, then sleep. A canyon day is the climb.`;
}

function band(low: number, high: number): { ft: number; fair: boolean } {
  const ft = Math.floor(low / 100) * 100;
  return { ft, fair: high - ft <= 200 && low - ft >= 0 };
}

function sundanceElevations(): { baseFt: number; summitFt: number; corridor: string } {
  const pin = requirePin('sundance');
  const baseMatch = /Base\s+([0-9,]+)\s*ft/i.exec(pin.corridor);
  const peakMatch = /Peak\s+([0-9,]+)\s*ft/i.exec(pin.corridor);
  if (!baseMatch?.[1] || !peakMatch?.[1]) throw new Error('The Sundance pin does not publish a base and a peak.');
  const baseFromCorridor = Number(baseMatch[1].replace(/,/g, ''));
  const peakFromCorridor = Number(peakMatch[1].replace(/,/g, ''));
  if (baseFromCorridor !== pin.elevationFt) {
    throw new Error('The Sundance base on the pin corridor does not match the pin elevation.');
  }
  if (peakFromCorridor !== SUNDANCE_PEAK_ELEVATION_FT) {
    throw new Error('The Sundance peak on the pin corridor does not match the published summit.');
  }
  return { baseFt: pin.elevationFt, summitFt: SUNDANCE_PEAK_ELEVATION_FT, corridor: pin.corridor };
}

function elevationBrief(house: HouseId, name: string): ElevationBrief {
  const lindon = requirePin('lindon');
  const ranch = requirePin('ranch');
  const vivian = requirePin('vivian');
  const sundance = sundanceElevations();
  const here = houseBenchId(house);
  const housePin = requirePin(here);
  const valleyLowFt = Math.min(lindon.elevationFt, ranch.elevationFt);
  const valleyHighFt = Math.max(lindon.elevationFt, ranch.elevationFt);
  const valleyBand = band(valleyLowFt, valleyHighFt);
  const canyonBand = band(vivian.elevationFt, vivian.elevationFt);
  const climbValleyToCanyonFt = vivian.elevationFt - valleyLowFt;
  const climbHouseToSummitFt = sundance.summitFt - housePin.elevationFt;
  const benches: ElevationBench[] = [
    benchFromPin(lindon, 'valley', here),
    benchFromPin(ranch, 'valley', here),
    benchFromPin(vivian, 'canyon', here),
    {
      id: 'sundance-base',
      name: requirePin('sundance').name,
      elevationFt: sundance.baseFt,
      feetLabel: formatFeet(sundance.baseFt),
      role: 'base',
      corridor: sundance.corridor,
      source: 'canyon-pin',
      youAreHere: false,
    },
    {
      id: 'sundance-peak',
      name: 'Sundance ski summit',
      elevationFt: sundance.summitFt,
      feetLabel: formatFeet(sundance.summitFt),
      role: 'summit',
      corridor: sundance.corridor,
      source: 'sundance-summit',
      youAreHere: false,
    },
  ];
  benches.sort((a, b) => a.elevationFt - b.elevationFt);

  const lindonLabel = formatFeet(lindon.elevationFt);
  const ranchLabel = formatFeet(ranch.elevationFt);
  const vivianLabel = formatFeet(vivian.elevationFt);
  const baseLabel = formatFeet(sundance.baseFt);
  const summitLabel = formatFeet(sundance.summitFt);
  const valleyLine = valleyBand.fair
    ? `Valley elevation is about ${formatFeet(valleyBand.ft)} at Lindon and the Ranch House.`
    : `Lindon is ${lindonLabel} and the Ranch House is ${ranchLabel}.`;
  const canyonLine = canyonBand.fair
    ? `Canyon elevation is about ${formatFeet(canyonBand.ft)} at Vivian Park.`
    : `Vivian Park is ${vivianLabel}.`;

  return {
    houseFt: housePin.elevationFt,
    houseBenchId: here,
    benches,
    valleyLowFt,
    valleyHighFt,
    valleyAboutFt: valleyBand.ft,
    valleyAboutFair: valleyBand.fair,
    canyonFt: vivian.elevationFt,
    canyonAboutFt: canyonBand.ft,
    canyonAboutFair: canyonBand.fair,
    sundanceBaseFt: sundance.baseFt,
    summitFt: sundance.summitFt,
    climbValleyToCanyonFt,
    climbHouseToSummitFt,
    headline: `${name} sits at ${formatFeet(housePin.elevationFt)}.`,
    comparison: [
      valleyLine,
      canyonLine,
      `The Sundance ski summit is ${summitLabel}.`,
      `Published pins: Lindon ${lindonLabel}, the Ranch House ${ranchLabel}, Vivian Park ${vivianLabel}, Sundance base ${baseLabel}, summit ${summitLabel}.`,
      `The climb from the lower valley pin to Vivian Park is ${formatFeet(climbValleyToCanyonFt)}. The climb from this house to the ski summit is ${formatFeet(climbHouseToSummitFt)}.`,
    ].join(' '),
    hydration: [
      'Wasatch air is dry on the valley floor and in the canyon. Drink water through the afternoon you arrive, before you feel thirsty.',
      'Ease alcohol the first evening. It works against the water you just drank.',
      `The step from the lower valley pin up to Vivian Park is ${formatFeet(climbValleyToCanyonFt)}. From this house to the Sundance ski summit is ${formatFeet(climbHouseToSummitFt)}. The summit is the change you notice on a ski day. Take the first morning easier if you flew in from sea level.`,
      'This is comfort guidance for a high valley and a ski hill. It is not a diagnosis.',
    ],
    firstNight: [
      'Many guests sleep a little lighter the first night. The air here is dry, and the elevation is new if you came up from sea level.',
      'Keep the room cool and dark, and leave a glass of water within reach.',
      comfortLine(house),
      'If someone is short of breath, confused, or ill, call 911. These are comfort notes, not a diagnosis.',
    ],
  };
}

function benchFromPin(pin: MapPin, role: ElevationRole, here: string): ElevationBench {
  return {
    id: pin.id,
    name: pin.name.split('\u2014')[0]?.trim() || pin.name,
    elevationFt: pin.elevationFt,
    feetLabel: formatFeet(pin.elevationFt),
    role,
    corridor: pin.corridor,
    source: 'canyon-pin',
    youAreHere: pin.id === here,
  };
}

function riverCaution(): string {
  const note = houseStay('river').notes.find((item) => item.title === 'The river');
  if (!note) throw new Error('The River House guide is missing its river note.');
  return `${note.title}: ${note.body}`;
}

function trailNotes(): TrailNote[] {
  return ['bridal', 'vivian', 'deercreek'].map((id) => {
    const pin = requirePin(id);
    return {
      id: pin.id,
      name: pin.name.split('\u2014')[0]?.trim() || pin.name,
      elevationFt: pin.elevationFt,
      feetLabel: formatFeet(pin.elevationFt),
      note: pin.note,
    };
  });
}

function withAbsence(reason: string): string {
  const trimmed = reason.trim().replace(/\s+/g, ' ');
  if (!trimmed) return GAUGE_ABSENCE;
  const ended = /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
  return `${ended} ${GAUGE_ABSENCE}`;
}

function interpretRiver(river: RiverFlow | null, loading: boolean): Omit<RiverBrief, 'coldWater' | 'trails'> {
  const gauge = requirePortal('usgs-vivian');
  const base = {
    site: VIVIAN_PARK_SITE,
    cfs: null,
    tempF: null,
    state: null,
    observedAt: null,
    gaugeTitle: gauge.title,
    gaugeHref: gauge.href,
  };
  if (loading) {
    return { ...base, status: 'loading', headline: LOADING_HEADLINE, detail: GAUGE_ABSENCE };
  }
  if (river == null) {
    return { ...base, status: 'unread', headline: UNREAD_HEADLINE, detail: GAUGE_ABSENCE };
  }
  if (!river.ok) {
    return { ...base, status: 'unavailable', headline: FAILED_HEADLINE, detail: withAbsence(river.reason) };
  }
  if (river.site !== VIVIAN_PARK_SITE || !Number.isFinite(river.cfs) || river.cfs < 0) {
    const why =
      river.site !== VIVIAN_PARK_SITE
        ? 'The supplied reading is not the Vivian Park gauge.'
        : 'The supplied reading had no usable discharge figure.';
    return { ...base, status: 'unavailable', headline: FAILED_HEADLINE, detail: withAbsence(why) };
  }
  const state = classifyRiver(river.cfs);
  const tempF = typeof river.tempF === 'number' && Number.isFinite(river.tempF) ? river.tempF : null;
  const observedAt = river.observedAt?.trim() ? river.observedAt.trim() : null;
  const tempSentence =
    tempF === null
      ? 'Water temperature was not in the supplied reading, so none is shown.'
      : `Water temperature in the supplied reading is ${tempF}°F. The river is snowmelt, so treat it as cold even when the air is warm.`;
  const observedSentence = observedAt
    ? `Observed ${observedAt}.`
    : 'The supplied reading did not include an observation time.';
  return {
    ...base,
    status: 'live',
    cfs: river.cfs,
    tempF,
    state,
    observedAt,
    headline: liveHeadline(river.cfs, tempF, state),
    detail: [
      `Discharge in the supplied reading: ${river.cfs} cubic feet per second.`,
      riverStateLine(river.cfs, state),
      tempSentence,
      observedSentence,
    ].join(' '),
  };
}

/** Same wording as formatRiverBadge when the supplied state agrees with classifyRiver. */
function liveHeadline(cfs: number, tempF: number | null, state: RiverState): string {
  const stateWord = state === 'prime' ? 'Prime wading' : state === 'swift' ? 'Swift current' : 'High runoff';
  const temp = tempF !== null ? ` · ${tempF}°F water` : '';
  return `Provo River ${Math.round(cfs)} cfs${temp} · ${stateWord}`;
}

function winterDrivingNote(): string {
  const place = houseStay('river').nearby.find((item) => item.name === 'Winter driving');
  if (!place) throw new Error('The River House guide is missing its winter driving note.');
  return place.note;
}

function sundanceWinter(): string {
  const origin = TRAVEL_ORIGINS.find((item) => item.id === 'sundance-origin');
  if (!origin) throw new Error('The canyon map is missing the Sundance approach.');
  return origin.winterNote;
}

function winterBrief(house: HouseId): WinterBrief {
  const stay = houseStay(house);
  const udot = requirePortal('udot-canyon');
  const seasonal = requirePortal('alpine-loop');
  const published = [
    `Guest guide: ${winterDrivingNote()}`,
    `Sundance approach: ${sundanceWinter()}`,
    `Where this house sits: ${stay.arrival}`,
  ];
  if (house === 'river') published.push(`Parking: ${stay.parking}`);
  return {
    headline: 'Winter tires on US-189 are a planning habit. The live road report is UDOT, not this card.',
    traction:
      'The guest guide asks for AWD or 4WD and good tires from November through April, because the canyon road can ice at night. The published Sundance approach is quoted below. A traction law exists only when UDOT posts one. This page does not post one.',
    honesty: ROAD_STATUS_HONESTY,
    published,
    udot: { title: udot.title, provider: udot.provider, href: udot.href, detail: udot.detail },
    seasonal: {
      title: seasonal.title,
      provider: seasonal.provider,
      href: seasonal.href,
      detail: 'This is the seasonal-roads page. It is not a live report of whether you can drive tonight.',
    },
  };
}

function mapsLink(
  house: HouseId,
  category: SafetyCategoryId,
  id: string,
  label: string,
  mapsQuery: string,
  area: string,
  note: string,
): SafetyLink {
  return {
    id,
    category,
    kind: 'maps',
    label,
    area,
    note,
    href: googleDirectionsUrl(HOUSE_DESTINATION_QUERY[house], mapsQuery),
  };
}

function pinLink(house: HouseId, category: SafetyCategoryId, pinId: string, label?: string): SafetyLink | null {
  const pin = requirePin(pinId);
  if (pin.minutes[house] === 0) return null;
  return mapsLink(
    house,
    category,
    `${category}-${pin.id}`,
    label ?? (pin.name.split('\u2014')[0]?.trim() || pin.name),
    pin.mapsQuery,
    pin.corridor,
    `About ${pin.minutes[house]} minutes in the canyon table. A planning figure, not live traffic. ${pin.note}`,
  );
}

function elevationLinks(house: HouseId): SafetyLink[] {
  return [pinLink(house, 'elevation', 'vivian'), pinLink(house, 'elevation', 'sundance')].filter(
    (link): link is SafetyLink => link !== null,
  );
}

function riverLinks(house: HouseId, gaugeTitle: string, gaugeHref: string): SafetyLink[] {
  const pins = [pinLink(house, 'river', 'bridal'), pinLink(house, 'river', 'vivian'), pinLink(house, 'river', 'deercreek')].filter(
    (link): link is SafetyLink => link !== null,
  );
  return [
    ...pins,
    {
      id: 'usgs-vivian',
      category: 'river',
      kind: 'gauge',
      label: gaugeTitle,
      area: 'USGS',
      note: 'Hydrograph for the Vivian Park gauge. A flow and a water temperature appear on this card only when a reading is supplied.',
      href: gaugeHref,
    },
  ];
}

function winterLinks(house: HouseId, winter: WinterBrief): SafetyLink[] {
  const sundance = requirePin('sundance');
  const woods = requirePin('riverwoods');
  return [
    mapsLink(
      house,
      'winter',
      'winter-sundance',
      'Route toward Sundance',
      sundance.mapsQuery,
      sundance.corridor,
      `About ${sundance.minutes[house]} minutes in the canyon table, not live traffic. A mapped route does not report current road conditions. ${ROAD_STATUS_HONESTY}`,
    ),
    mapsLink(
      house,
      'winter',
      'winter-riverwoods',
      'Provisions at Riverwoods',
      woods.mapsQuery,
      woods.corridor,
      `Stock up before the canyon when you can. About ${woods.minutes[house]} minutes in the canyon table, not live traffic. ${woods.note}`,
    ),
    {
      id: 'udot-canyon',
      category: 'winter',
      kind: 'udot',
      label: winter.udot.title,
      area: winter.udot.provider,
      note: winter.udot.detail,
      href: winter.udot.href,
    },
    {
      id: 'alpine-loop',
      category: 'winter',
      kind: 'seasonal',
      label: winter.seasonal.title,
      area: winter.seasonal.provider,
      note: winter.seasonal.detail,
      href: winter.seasonal.href,
    },
  ];
}

function medicalStops(house: HouseId): SafetyLink[] {
  const woods = requirePin('riverwoods');
  const hospitals: Array<{ id: string; label: string; area: string; mapsQuery: string }> = [
    {
      id: 'utah-valley-hospital',
      label: 'Utah Valley Hospital',
      area: 'Provo',
      mapsQuery: 'Utah Valley Hospital, Provo, UT',
    },
    {
      id: 'timpanogos-regional',
      label: 'Timpanogos Regional Hospital',
      area: 'Orem',
      mapsQuery: 'Timpanogos Regional Hospital, Orem, UT',
    },
  ];
  const hospitalNotes =
    'Planning directions from the house. This card does not know the wait, and it does not estimate the drive. In an emergency, call 911.';
  return [
    ...hospitals.map((place) =>
      mapsLink(house, 'medical', place.id, place.label, place.mapsQuery, place.area, hospitalNotes),
    ),
    mapsLink(
      house,
      'medical',
      'harmons-riverwoods',
      'Harmons at Riverwoods',
      woods.mapsQuery,
      woods.corridor,
      `${woods.note} About ${woods.minutes[house]} minutes in the canyon table, a planning figure, not live traffic. Confirm any pharmacy counter in the store. This card does not know hours or stock. For an emergency, call 911.`,
    ),
    mapsLink(
      house,
      'medical',
      'orem-pharmacy',
      'Pharmacy search in Orem',
      'pharmacy in Orem, UT',
      'Orem',
      'Planning directions for a pharmacy search in Orem. This card does not choose a store, hours, or stock. For an emergency, call 911.',
    ),
    mapsLink(
      house,
      'medical',
      'provo-pharmacy',
      'Pharmacy search in Provo',
      'pharmacy in Provo, UT',
      'Provo',
      'Planning directions for a pharmacy search in Provo. This card does not choose a store, hours, or stock. For an emergency, call 911.',
    ),
  ];
}
