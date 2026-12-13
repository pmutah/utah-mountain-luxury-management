/**
 * Season intelligence for a guest who is picturing a different month than today.
 *
 * Live Today follows the calendar, plus a public snow hint when one was actually read.
 * The other four settings preview Winter Powder, Spring Runoff, Summer River, and Autumn Aspens.
 * Copy stays inside published house facts and canyon pins. No rates, no checkout language,
 * and no access credentials. Winter roads stay a UDOT question.
 */

import { CANYON_PINS } from './canyon-map';
import { computeMountainLight, type MountainLightWindow } from './mountain-alpenglow';
import { formatFeet, SUNDANCE_PEAK_ELEVATION_FT, TIMPANOGOS_ELEVATION_FT } from './mountain-terrain';
import { denverToday, isRealDay } from './market/dates';
import type { HouseId } from './market/types';

export type DatasetSeason = 'ski' | 'spring' | 'river' | 'fall';
export type SeasonChoice = DatasetSeason | 'live';
export type SeasonHouse = HouseId | 'all';
export type SeasonSource = 'live' | 'preview';
export type AmbientKind = 'powder' | 'mist' | 'fireflies' | 'embers';

export type WeatherSeasonHint = {
  snow48?: number | null;
  forecast?: string | null;
};

export type SeasonExperienceOptions = {
  /** Calendar day for Live Today. Defaults to the current Denver date. */
  today?: string;
  weather?: WeatherSeasonHint;
};

export type PackItem = {
  item: string;
  why: string;
};

export type SeasonExperience = {
  season: DatasetSeason;
  source: SeasonSource;
  house: SeasonHouse;
  choiceLabel: string;
  kicker: string;
  title: string;
  highlight: string;
  climate: string;
  moonLine: string;
  previewNote: string;
  roadNote: string;
  lightDate: string;
  lightPlace: string;
  /** True when `lightDate` is the guest's own check-in, because it already falls in this season. */
  usesStayDate: boolean;
  daylight: MountainLightWindow | null;
  pack: PackItem[];
  ambient: AmbientKind;
};

export const SEASON_TITLES: Record<DatasetSeason, string> = {
  ski: 'Winter Powder',
  spring: 'Spring Runoff',
  river: 'Summer River',
  fall: 'Autumn Aspens',
};

export const UDOT_ROAD_NOTE =
  'Check UDOT before you drive. Winter traction laws, canyon plows, and the seasonal closure of the upper Alpine Loop are UDOT decisions. Nothing on this card promises a clear road.';

const LIGHT_PLACE: Record<SeasonHouse, string> = {
  river: 'Vivian Park in Provo Canyon',
  ranch: 'Center Street in Lindon',
  lindon: 'Harcliff Circle in Lindon',
  all: 'Vivian Park in Provo Canyon, the daylight reference for the three houses',
};

const AMBIENT: Record<DatasetSeason, AmbientKind> = {
  ski: 'powder',
  spring: 'mist',
  river: 'fireflies',
  fall: 'embers',
};

const CLIMATE: Record<DatasetSeason, string> = {
  ski: 'Winter is the cold season here: snow is common on the mountain and possible on the valley floor.',
  spring: 'Spring lengthens fast. Snowmelt swells the Provo River and Bridal Veil while the foothills turn green.',
  river: 'Summer is the warm season on the valley floor. The canyon and Deer Creek stay the cooler part of the afternoon.',
  fall: 'Autumn is crisp, with aspens turning on the benches before winter reaches the high ridges.',
};

function pinElevation(pinId: string): number {
  const pin = CANYON_PINS.find((row) => row.id === pinId);
  if (!pin) throw new Error(`Missing canyon pin ${pinId}`);
  return pin.elevationFt;
}

/** Planning phrase built only from `CANYON_PINS` minutes. */
export function typicalDrive(house: SeasonHouse, pinId: string): string {
  const pin = CANYON_PINS.find((row) => row.id === pinId);
  if (!pin) return 'a canyon drive';
  if (house === 'all') {
    return `typically ${pin.minutes.lindon} minutes from the Lindon House, ${pin.minutes.ranch} from the Ranch House, and ${pin.minutes.river} from the River House`;
  }
  const mins = pin.minutes[house];
  if (mins === 0) return 'right where you are staying';
  return `a typical ${mins}-minute drive from this house`;
}

/**
 * Calendar season for a real `YYYY-MM-DD`.
 * June through August stay on the river. April and November can move to ski when the
 * public snow hint actually says snow. Invalid dates fall through as spring so a bad
 * string does not invent a powder day.
 */
export function detectDatasetSeason(isoDate: string, weather?: WeatherSeasonHint): DatasetSeason {
  if (!isRealDay(isoDate)) return 'spring';
  const month = Number(isoDate.slice(5, 7));
  const forecast = (weather?.forecast ?? '').toLowerCase();
  const snowInches = weather?.snow48;
  const snowSignal =
    (typeof snowInches === 'number' && snowInches >= 2) || /snow|blizzard|wintry/.test(forecast);

  if (month === 12 || month <= 3) return 'ski';
  if (month >= 6 && month <= 8) return 'river';
  if (month === 9 || month === 10) return 'fall';
  if (month === 11) return snowSignal ? 'ski' : 'fall';
  if (month === 4) return snowSignal ? 'ski' : 'spring';
  return 'spring';
}

export function representativeDate(season: DatasetSeason, year: number): string {
  if (season === 'ski') return `${year}-01-15`;
  if (season === 'spring') return `${year}-05-10`;
  if (season === 'river') return `${year}-07-20`;
  return `${year}-10-05`;
}

function closestRepresentative(season: DatasetSeason, targetIso: string): string {
  const year = Number(targetIso.slice(0, 4));
  const target = Date.parse(`${targetIso}T00:00:00Z`);
  let best = representativeDate(season, year);
  let bestScore = Number.POSITIVE_INFINITY;
  for (const candidateYear of [year - 1, year, year + 1]) {
    const candidate = representativeDate(season, candidateYear);
    const delta = Date.parse(`${candidate}T00:00:00Z`) - target;
    const score = Math.abs(delta) - (delta >= 0 ? 0.5 : 0);
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}

export function lightDateFor(
  season: DatasetSeason,
  checkIn: string | undefined,
  todayIso: string,
): { date: string; usesStayDate: boolean } {
  if (checkIn && isRealDay(checkIn) && detectDatasetSeason(checkIn) === season) {
    return { date: checkIn, usesStayDate: true };
  }
  const anchorDate = checkIn && isRealDay(checkIn) ? checkIn : todayIso;
  return { date: closestRepresentative(season, anchorDate), usesStayDate: false };
}

function lightHouse(house: SeasonHouse): HouseId {
  return house === 'all' ? 'river' : house;
}

function elevationSentence(house: SeasonHouse): string {
  if (house === 'all') {
    return `The houses sit between ${formatFeet(pinElevation('lindon'))} in Lindon and ${formatFeet(pinElevation('vivian'))} at Vivian Park, under Mt. Timpanogos at ${formatFeet(TIMPANOGOS_ELEVATION_FT)}.`;
  }
  if (house === 'river') {
    return `The River House is at Vivian Park, ${formatFeet(pinElevation('vivian'))}.`;
  }
  if (house === 'ranch') {
    return `The Ranch House is on Center Street in Lindon, ${formatFeet(pinElevation('ranch'))}.`;
  }
  return `The Lindon House is on the valley floor, ${formatFeet(pinElevation('lindon'))}.`;
}

function moonLine(light: MountainLightWindow | null, house: SeasonHouse): string {
  if (!light) return 'Daylight for this date could not be calculated.';
  let note = light.moon.stargazingNote;
  if (house === 'lindon') note = note.replace(/hot-tub/gi, 'balcony');
  return `${light.moon.name}, ${light.moon.illuminationPct}% lit — ${note}.`;
}

function climateParagraph(
  house: SeasonHouse,
  season: DatasetSeason,
  light: MountainLightWindow | null,
  voice: 'stay' | 'today' | 'reference',
): string {
  const sun = light
    ? voice === 'stay'
      ? `On your date ${light.date}, daylight at ${LIGHT_PLACE[house]} runs about ${light.daylightHours} hours — sunrise ${light.sunrise}, alpenglow ${light.goldenHourStart}, sunset ${light.sunset}, stars ${light.stargazingStart}.`
      : voice === 'today'
        ? `Today, ${light.date}, daylight at ${LIGHT_PLACE[house]} runs about ${light.daylightHours} hours — sunrise ${light.sunrise}, alpenglow ${light.goldenHourStart}, sunset ${light.sunset}, stars ${light.stargazingStart}.`
        : `A reference ${SEASON_TITLES[season]} day (${light.date}) at ${LIGHT_PLACE[house]} has about ${light.daylightHours} hours of daylight — sunrise ${light.sunrise}, alpenglow ${light.goldenHourStart}, sunset ${light.sunset}, stars ${light.stargazingStart}.`
    : '';
  return `${elevationSentence(house)} ${CLIMATE[season]} ${sun} This is the sun and the elevation, not a weather forecast.`.replace(/\s+/g, ' ').trim();
}

function highlightFor(season: DatasetSeason, house: SeasonHouse): string {
  const sundance = typicalDrive(house, 'sundance');
  const bridal = typicalDrive(house, 'bridal');
  const deer = typicalDrive(house, 'deercreek');

  if (season === 'ski' && house === 'river') {
    return `Winter powder at the River House. Sundance Mountain Resort — ski lifts, the Tree Room and Foundry Grill, the Owl Bar, and Nordic trails — is ${sundance}. The lodge has a hot tub and a barrel sauna beside the Provo River. SR-92 is steep in storms; plan on AWD, 4WD, or winter tires, then check UDOT the morning you drive.`;
  }
  if (season === 'ski' && house === 'ranch') {
    return `Winter at the Ranch House is a valley base under Mount Timpanogos, with the hot tub under the pergola and the fire pit in the yard. Sundance is ${sundance}. SR-92 above the canyon is steep in storms; AWD, 4WD, or winter tires are the right plan, and UDOT sets any traction law.`;
  }
  if (season === 'ski' && house === 'lindon') {
    return `The Lindon House looks at Mount Timpanogos from the valley floor, across the street from the Lindon Aquatics Center. A ski day at Sundance is ${sundance}. Plan winter traction for SR-92 and check UDOT before you climb out of the valley.`;
  }
  if (season === 'ski') {
    return `Winter powder runs from the Lindon valley up to Sundance, base ${formatFeet(pinElevation('sundance'))} and resort peak ${formatFeet(SUNDANCE_PEAK_ELEVATION_FT)}, with Mt. Timpanogos at ${formatFeet(TIMPANOGOS_ELEVATION_FT)}. The River House has a hot tub and a barrel sauna, the Ranch House has a hot tub under the pergola, and the Lindon House sits across from the Lindon Aquatics Center. Sundance is ${sundance}. Plan winter traction on SR-92 and check UDOT.`;
  }

  if (season === 'spring' && house === 'river') {
    return `Spring runoff at Vivian Park. Bridal Veil Falls — a 607-foot double cataract on the paved Provo River Parkway — is ${bridal}. The river beside the house can run high; stay on the bank when the water is up. The hot tub and barrel sauna are here when you come back.`;
  }
  if (season === 'spring' && house === 'ranch') {
    return `Spring at the Ranch House is canyon green and waterfall weather. Bridal Veil Falls, the 607-foot double cataract on the Provo River Parkway, is ${bridal}. The hot tub under the pergola is the evening. If the river is high, keep it as a view and stay on the bank.`;
  }
  if (season === 'spring' && house === 'lindon') {
    return `Spring at the Lindon House still has the Lindon Aquatics Center across the street, and the canyon wakes up. Bridal Veil Falls — 607 feet, a double cataract on the paved Provo River Parkway — is ${bridal}. High runoff is common; stay on the bank and walk the trail.`;
  }
  if (season === 'spring') {
    return `Spring runoff fills Bridal Veil Falls, the 607-foot double cataract along the Provo River Parkway, and greens the canyon between the valley houses and Vivian Park. The River House is on that water; when the river is high, stay on the bank. The Lindon Aquatics Center is across from the Lindon House when you want a swim away from the snowmelt.`;
  }

  if (season === 'river' && house === 'river') {
    return `Summer on the Provo River at Vivian Park. Fly fishing and a careful wade belong here when the gauge is friendly, and Deer Creek Reservoir — boating, paddleboarding, the sandy beach, and wakeboarding — is ${deer}. Rafting outfits run the canyon in season. The hot tub and barrel sauna are waiting when you get back.`;
  }
  if (season === 'river' && house === 'ranch') {
    return `Summer at the Ranch House is the hot tub under the pergola, the fire pit after dark, and a canyon afternoon when you want water. Deer Creek — boating, paddleboarding, the beach, and wakeboarding — is ${deer}. Sundance's summer lift rides are ${sundance}.`;
  }
  if (season === 'river' && house === 'lindon') {
    return `Summer at the Lindon House is the Lindon Aquatics Center across the street — lazy river, slides, and a FlowRider — with Utah Lake to the west. Deer Creek for boating and wakeboarding is ${deer}. Sundance's summer lift rides are ${sundance}.`;
  }
  if (season === 'river') {
    return `Summer is the river season: fly fishing and a careful wade at Vivian Park, rafting in Provo Canyon when outfitters are running, and Deer Creek for boating, paddleboarding, and wakeboarding. The Lindon Aquatics Center is across from the Lindon House. Sundance adds summer lift rides. Evenings belong to the River House hot tub and barrel sauna, or the Ranch House hot tub.`;
  }

  if (season === 'fall' && house === 'river') {
    return `Autumn aspens above the River House. Provo Canyon and the Alpine Loop turn gold and crimson on the benches between the river and the high ridges, roughly 5,200 to 8,500 ft. Sundance, where the resort road meets that loop, is ${sundance}. The upper Alpine Loop is seasonal — check UDOT before a summit drive. The hot tub and barrel sauna stay on the river.`;
  }
  if (season === 'fall' && house === 'ranch') {
    return `Fall at the Ranch House is Mount Timpanogos in clear air and aspens up the canyon. The Alpine Loop and Provo Canyon color is the day trip; Sundance is ${sundance}. The upper loop is seasonal, so check UDOT before you go over the top. Evening is the pergola hot tub and the fire pit.`;
  }
  if (season === 'fall' && house === 'lindon') {
    return `Fall at the Lindon House is the valley looking up at turning mountains, with the Lindon Aquatics Center still across the street. A color drive toward Sundance and the Alpine Loop aspens is ${sundance}. Check UDOT before the upper Alpine Loop; it is a seasonal road.`;
  }
  return `Autumn aspens light Provo Canyon and the Alpine Loop, gold and crimson between about 5,200 and 8,500 ft, with the valley houses below and Mt. Timpanogos above. The upper Alpine Loop is seasonal. Check UDOT before you drive it.`;
}

function packFor(season: DatasetSeason, house: SeasonHouse): PackItem[] {
  const traction: PackItem = {
    item: 'Winter traction for SR-92',
    why: 'AWD, 4WD, or winter tires for the road up to Sundance. UDOT decides whether a traction law is posted.',
  };

  if (season === 'ski' && house === 'lindon') {
    return [
      { item: 'Swimsuit', why: 'The Lindon Aquatics Center is across the street.' },
      { item: 'Warm layers and a real coat', why: 'A canyon or resort day starts cold, even when the valley looks mild.' },
      traction,
      { item: 'Sunglasses', why: 'Snow glare on the resort and the valley is bright after a storm.' },
    ];
  }
  if (season === 'ski' && house === 'ranch') {
    return [
      { item: 'Swimsuit', why: 'The hot tub is under the pergola, and it is part of the house year round.' },
      { item: 'Layers for the yard', why: 'The fire pit is outdoors. Evenings on Center Street drop off fast.' },
      traction,
      { item: 'Easy indoor shoes', why: 'The game room, pool table, and theater seating are downstairs.' },
    ];
  }
  if (season === 'ski' && house === 'river') {
    return [
      { item: 'Swimsuit', why: 'The hot tub and barrel sauna sit outside on the river.' },
      { item: 'Warm layers and a real coat', why: 'Vivian Park is at 5,260 ft, and January nights are long.' },
      traction,
      { item: 'Sunglasses', why: 'Snow glare at Sundance is bright once the sun clears the ridge.' },
    ];
  }
  if (season === 'ski') {
    return [
      {
        item: 'Swimsuit',
        why: 'Sauna and hot tub at the River House, hot tub at the Ranch House, or the Lindon Aquatics Center across from the Lindon House.',
      },
      { item: 'Warm layers', why: 'The valley, the canyon, and the resort are three different temperatures on the same day.' },
      traction,
      { item: 'Sunglasses', why: 'Bring them for snow glare if the resort is in the plan.' },
    ];
  }

  if (season === 'spring') {
    const shared: PackItem[] = [
      { item: 'Waterproof hiking shoes', why: 'Bridal Veil Falls and the paved Provo River Parkway are the walk.' },
      { item: 'A light shell', why: 'Canyon showers show up while the valley is still sunny.' },
      { item: 'River sandals, if you go near the water', why: 'Spring runoff runs high. Stay on the bank when it does.' },
    ];
    if (house === 'lindon') {
      return [...shared, { item: 'Swimsuit', why: 'The Lindon Aquatics Center is across the street if the canyon is still cold.' }];
    }
    if (house === 'ranch') {
      return [...shared, { item: 'Swimsuit', why: 'The pergola hot tub is the warm end of a waterfall day.' }];
    }
    if (house === 'river') {
      return [...shared, { item: 'Swimsuit', why: 'The hot tub and barrel sauna are on the river when you get back.' }];
    }
    return [
      ...shared,
      {
        item: 'Swimsuit',
        why: 'Aquatics Center across from the Lindon House, hot tub at the Ranch House, sauna and hot tub at the River House.',
      },
    ];
  }

  if (season === 'river' && house === 'river') {
    return [
      { item: 'Swimsuit', why: 'Hot tub, barrel sauna, and a Deer Creek afternoon.' },
      { item: 'River sandals', why: 'The Vivian Park shoreline is right outside.' },
      { item: 'A fly rod, if you fish', why: 'Bring your own Utah fishing license. The gauge tells you if the water is a wade or a view.' },
      { item: 'Sun shirt and a hat', why: 'Light off the river is bright even when the canyon feels cool.' },
    ];
  }
  if (season === 'river' && house === 'lindon') {
    return [
      { item: 'Swimsuit', why: 'The Lindon Aquatics Center — lazy river, slides, and a FlowRider — is across the street.' },
      { item: 'Sun layer', why: 'Utah Lake to the west and Deer Creek up the canyon are both full-sun places.' },
      { item: 'Sandals', why: 'Useful for the aquatics center and a reservoir beach.' },
      { item: 'A light layer', why: 'Provo Canyon stays cooler than the Lindon yard.' },
    ];
  }
  if (season === 'river' && house === 'ranch') {
    return [
      { item: 'Swimsuit', why: 'The hot tub under the pergola, plus Deer Creek if you go up the canyon.' },
      { item: 'Sun layer', why: 'The yard is bright, and so is the reservoir beach.' },
      { item: 'Sandals', why: 'Pergola to driveway to a canyon afternoon.' },
      { item: 'A light layer for the canyon', why: 'Bridal Veil and the river are cooler than Center Street.' },
    ];
  }
  if (season === 'river') {
    return [
      {
        item: 'Swimsuit',
        why: 'Lindon Aquatics Center, Deer Creek, the Ranch House hot tub, or the River House sauna and hot tub.',
      },
      { item: 'River sandals', why: 'Worth packing if Vivian Park or Deer Creek is on the day.' },
      { item: 'Sun layer and a hat', why: 'Valley sun and water reflection add up.' },
      { item: 'A fly rod, only if you fish the Provo', why: 'That day belongs at Vivian Park. Bring your own Utah fishing license.' },
    ];
  }

  const fallShared: PackItem[] = [
    { item: 'Layers you can peel', why: 'Aspen overlooks, canyon shade, and the valley are different temperatures.' },
    { item: 'Walking shoes', why: 'The Provo River Parkway and the resort paths are the easy color walks.' },
    { item: 'A camera or a phone with room', why: 'The Alpine Loop and Provo Canyon aspens are the reason for the drive.' },
  ];
  if (house === 'lindon') {
    return [...fallShared, { item: 'Swimsuit', why: 'The Lindon Aquatics Center stays across the street after the leaves turn.' }];
  }
  if (house === 'ranch') {
    return [...fallShared, { item: 'Swimsuit', why: 'The pergola hot tub and the fire pit split the evening.' }];
  }
  if (house === 'river') {
    return [...fallShared, { item: 'Swimsuit', why: 'Hot tub and barrel sauna after an aspen drive.' }];
  }
  return [
    ...fallShared,
    {
      item: 'Swimsuit',
      why: 'Aquatics Center by the Lindon House, hot tub at the Ranch House, sauna and hot tub at the River House.',
    },
  ];
}

function liveOrPreviewNote(
  source: SeasonSource,
  season: DatasetSeason,
  checkIn: string | undefined,
  lightDate: string,
  weather: WeatherSeasonHint | undefined,
): string {
  if (source === 'preview') {
    if (checkIn && isRealDay(checkIn) && detectDatasetSeason(checkIn) !== season) {
      return `Your date ${checkIn} falls in another season. These notes preview ${SEASON_TITLES[season]} around ${lightDate}.`;
    }
    return `Showing ${SEASON_TITLES[season]} for ${lightDate}.`;
  }
  if (!weather) {
    return 'Live today, from the date. Public conditions were not read, so this does not claim a forecast.';
  }
  const bits = ['Live today, from the date'];
  if (typeof weather.snow48 === 'number') bits.push(`with the Sundance 48-hour snow hint at ${weather.snow48} inches`);
  const forecast = (weather.forecast ?? '').replace(/\s+/g, ' ').trim();
  if (forecast) bits.push(`and the forecast line "${forecast.slice(0, 80)}"`);
  return `${bits.join(' ')}. This does not promise a future week.`;
}

/**
 * Season card for one house, or `'all'` for the portfolio.
 * `targetDate` is the guest's check-in when they have one. Live mode still detects from `options.today`.
 */
export function seasonalExperienceFor(
  season: SeasonChoice,
  house: SeasonHouse,
  targetDate?: string,
  options?: SeasonExperienceOptions,
): SeasonExperience {
  const todayIso = options?.today && isRealDay(options.today) ? options.today : denverToday();
  const checkIn = targetDate && isRealDay(targetDate) ? targetDate : undefined;
  const source: SeasonSource = season === 'live' ? 'live' : 'preview';
  const resolved = season === 'live' ? detectDatasetSeason(todayIso, options?.weather) : season;
  const stayMatches = Boolean(checkIn && detectDatasetSeason(checkIn) === resolved);
  const light =
    source === 'live'
      ? stayMatches
        ? { date: checkIn as string, usesStayDate: true }
        : { date: todayIso, usesStayDate: false }
      : lightDateFor(resolved, checkIn, todayIso);
  const voice = light.usesStayDate ? 'stay' : source === 'live' ? 'today' : 'reference';
  const daylight = computeMountainLight(light.date, lightHouse(house));

  return {
    season: resolved,
    source,
    house,
    choiceLabel: source === 'live' ? 'Live Today' : SEASON_TITLES[resolved],
    kicker: 'Season intelligence',
    title: SEASON_TITLES[resolved],
    highlight: highlightFor(resolved, house),
    climate: climateParagraph(house, resolved, daylight, voice),
    moonLine: moonLine(daylight, house),
    previewNote: liveOrPreviewNote(source, resolved, checkIn, light.date, options?.weather),
    roadNote: UDOT_ROAD_NOTE,
    lightDate: light.date,
    lightPlace: LIGHT_PLACE[house],
    usesStayDate: light.usesStayDate,
    daylight,
    pack: packFor(resolved, house),
    ambient: AMBIENT[resolved],
  };
}

/** Guest-facing sentences. Tests scan this, not internal field names. */
export function seasonGuestCopy(experience: SeasonExperience): string {
  const pack = experience.pack.map((row) => `${row.item}. ${row.why}`).join('\n');
  const sun = experience.daylight
    ? `${experience.daylight.sunrise} ${experience.daylight.goldenHourStart} ${experience.daylight.sunset} ${experience.daylight.stargazingStart} ${experience.daylight.alpenglowLine}`
    : '';
  return [
    experience.kicker,
    experience.title,
    experience.choiceLabel,
    experience.highlight,
    experience.climate,
    experience.moonLine,
    experience.previewNote,
    experience.roadNote,
    experience.lightPlace,
    sun,
    pack,
  ].join('\n');
}
