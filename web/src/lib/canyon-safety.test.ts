import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CANYON_LIVE_PORTALS, CANYON_PINS, HOUSE_DESTINATION_QUERY, TRAVEL_ORIGINS, googleDirectionsUrl } from './canyon-map.ts';
import {
  EMERGENCY_LINE,
  MEDICAL_PLANNING,
  ROAD_STATUS_HONESTY,
  SAFETY_CATEGORIES,
  canyonSafetyBrief,
  guestFacingText,
  linksFor,
  riverGaugeText,
  unreadableRiver,
  type CanyonSafetyBrief,
} from './canyon-safety.ts';
import { houseStay, STAY_EMERGENCY } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import { SUNDANCE_PEAK_ELEVATION_FT, formatFeet } from './mountain-terrain.ts';
import { formatRiverBadge } from './public-conditions.ts';
import { VIVIAN_PARK_SITE, classifyRiver, riverStateLine, type RiverFlow } from './platform/river-flow.ts';

const HOUSES = ['ranch', 'lindon', 'river'] as const satisfies readonly HouseId[];
const LIB = readFileSync(new URL('./canyon-safety.ts', import.meta.url), 'utf8');
const UI = readFileSync(new URL('../components/CanyonSafetyGuide.tsx', import.meta.url), 'utf8');
const SECRET = /door\s*code|wi-?fi|password|801-\d{3}|\$\s?\d/i;
const ROAD_PROMISE =
  /\b(?:is|are|remains)\s+open\b|\broad is clear\b|\broads are clear\b|\bhighway is (?:open|clear)\b|\bus-189 is open\b|\bsr-92 is open\b/i;

function pin(id: string) {
  const found = CANYON_PINS.find((row) => row.id === id);
  assert.ok(found, id);
  return found;
}

function portal(id: string) {
  const found = CANYON_LIVE_PORTALS.find((row) => row.id === id);
  assert.ok(found, id);
  return found;
}

function live(cfs: number, tempF: number | null, observedAt: string | null = null): RiverFlow {
  const state = classifyRiver(cfs);
  return {
    ok: true,
    site: VIVIAN_PARK_SITE,
    cfs,
    tempF,
    observedAt,
    state,
    line: riverStateLine(cfs, state),
  };
}

function winterBlob(brief: CanyonSafetyBrief): string {
  const winter = brief.winter;
  const links = linksFor(brief, 'winter');
  return [winter.headline, winter.traction, winter.honesty, ...winter.published, winter.udot.detail, winter.seasonal.detail, ...links.map((link) => link.note)].join('\n');
}

test('published elevations climb from the valley floor to the Sundance summit', () => {
  const lindon = pin('lindon');
  const ranch = pin('ranch');
  const vivian = pin('vivian');
  const sundance = pin('sundance');
  const brief = canyonSafetyBrief('ranch');
  const benches = brief.elevation.benches;

  assert.deepEqual(
    benches.map((bench) => bench.id),
    ['lindon', 'ranch', 'vivian', 'sundance-base', 'sundance-peak'],
  );
  assert.deepEqual(
    benches.map((bench) => bench.role),
    ['valley', 'valley', 'canyon', 'base', 'summit'],
  );
  for (let index = 1; index < benches.length; index += 1) {
    assert.ok(benches[index]!.elevationFt > benches[index - 1]!.elevationFt);
  }
  assert.equal(benches[0]!.elevationFt, lindon.elevationFt);
  assert.equal(benches[1]!.elevationFt, ranch.elevationFt);
  assert.equal(benches[2]!.elevationFt, vivian.elevationFt);
  assert.equal(benches[3]!.elevationFt, sundance.elevationFt);
  assert.equal(benches[4]!.elevationFt, SUNDANCE_PEAK_ELEVATION_FT);
  assert.equal(benches[4]!.source, 'sundance-summit');
  assert.equal(brief.elevation.valleyLowFt, Math.min(lindon.elevationFt, ranch.elevationFt));
  assert.equal(brief.elevation.valleyHighFt, Math.max(lindon.elevationFt, ranch.elevationFt));
  assert.equal(brief.elevation.valleyAboutFt, 4600);
  assert.equal(brief.elevation.valleyAboutFair, true);
  assert.equal(brief.elevation.canyonFt, vivian.elevationFt);
  assert.equal(brief.elevation.canyonAboutFt, 5200);
  assert.equal(brief.elevation.summitFt, 8250);
  assert.equal(brief.elevation.climbValleyToCanyonFt, vivian.elevationFt - brief.elevation.valleyLowFt);
  assert.ok(brief.elevation.summitFt > brief.elevation.sundanceBaseFt);
  assert.ok(brief.elevation.sundanceBaseFt > brief.elevation.canyonFt);
  assert.ok(brief.elevation.canyonFt > brief.elevation.valleyHighFt);
});

test('every house hears the valley, canyon, and summit comparison', () => {
  const sundance = pin('sundance');
  for (const house of HOUSES) {
    const brief = canyonSafetyBrief(house);
    const elevation = brief.elevation;
    assert.equal(elevation.houseFt, pin(elevation.houseBenchId).elevationFt);
    assert.equal(elevation.climbHouseToSummitFt, SUNDANCE_PEAK_ELEVATION_FT - elevation.houseFt);
    assert.match(elevation.comparison, /Valley elevation is about 4,600 ft at Lindon and the Ranch House/);
    assert.match(elevation.comparison, /Canyon elevation is about 5,200 ft at Vivian Park/);
    assert.match(elevation.comparison, /The Sundance ski summit is 8,250 ft/);
    assert.ok(elevation.comparison.includes(formatFeet(pin('lindon').elevationFt)));
    assert.ok(elevation.comparison.includes(formatFeet(pin('ranch').elevationFt)));
    assert.ok(elevation.comparison.includes(formatFeet(pin('vivian').elevationFt)));
    assert.ok(elevation.comparison.includes(formatFeet(sundance.elevationFt)));
    assert.ok(elevation.comparison.includes(formatFeet(elevation.climbValleyToCanyonFt)));
    assert.ok(elevation.comparison.includes(formatFeet(elevation.climbHouseToSummitFt)));
    assert.match(elevation.headline, new RegExp(formatFeet(elevation.houseFt)));
    assert.match(elevation.hydration.join(' '), /drink water/i);
    assert.match(elevation.firstNight.join(' '), /first night/i);
    assert.match(elevation.firstNight.join(' '), /911/);
    assert.equal(elevation.benches.some((bench) => bench.youAreHere && bench.id === elevation.houseBenchId), true);

    const day = linksFor(brief, 'elevation');
    const resort = day.find((link) => link.id === 'elevation-sundance');
    assert.ok(resort);
    assert.equal(resort.href, googleDirectionsUrl(HOUSE_DESTINATION_QUERY[house], sundance.mapsQuery));
    assert.match(resort.note, new RegExp(`About ${sundance.minutes[house]} minutes`));
    assert.match(resort.note, /not live traffic/i);
    if (house === 'river') assert.equal(day.some((link) => link.id === 'elevation-vivian'), false);
    else assert.equal(day.some((link) => link.id === 'elevation-vivian'), true);
  }
  assert.equal(canyonSafetyBrief('lindon').houseName, 'The Lindon House');
  assert.equal(canyonSafetyBrief('ranch').houseName, 'The Ranch House');
  assert.equal(canyonSafetyBrief('river').houseName, 'The River House');
});

test('the guide invents no coordinates and no hardcoded pin feet', () => {
  const sources = `${LIB}\n${UI}`;
  assert.doesNotMatch(sources, /latitude|longitude/i);
  assert.doesNotMatch(sources, /-?\d{1,3}\.\d{5,}\s*,\s*-?\d{1,3}\.\d{5,}/);
  for (const digits of ['4640', '4720', '5260', '6100', '8250', '4,600', '5,200', '8,250', '10163000', '4801']) {
    assert.equal(LIB.includes(digits), false, digits);
    assert.equal(UI.includes(digits), false, digits);
  }
  assert.equal(LIB.includes('udottraffic.utah.gov'), false);
  assert.equal(LIB.includes('from November to April'), false);
  assert.equal(LIB.includes('strongly recommended'), false);
  assert.equal(LIB.includes('Watch kids near the bank'), false);
  assert.doesNotMatch(LIB, /\bfetch\s*\(/);
  assert.equal(LIB.includes('readRiverFlow'), false);
  const brief = canyonSafetyBrief('river');
  assert.match(brief.river.coldWater, /Watch kids near the bank/);
  assert.match(brief.river.trails.map((trail) => trail.name).join(' '), /Bridal Veil Falls/);
  assert.match(brief.river.trails.map((trail) => trail.name).join(' '), /Deer Creek/);
});

test('an unread or in-flight gauge shows no flow and no water temperature', () => {
  const unread = canyonSafetyBrief('river', null);
  const omitted = canyonSafetyBrief('lindon');
  const loading = canyonSafetyBrief('ranch', live(400, 45), { loading: true });
  for (const brief of [unread, omitted]) {
    assert.equal(brief.river.status, 'unread');
    assert.equal(brief.river.headline, 'Provo River gauge unread');
    assert.equal(brief.river.cfs, null);
    assert.equal(brief.river.tempF, null);
    assert.equal(brief.river.state, null);
    assert.doesNotMatch(riverGaugeText(brief), /\bcfs\b|°F|\b\d{2,}\b/);
    assert.match(riverGaugeText(brief), /No discharge figure and no water temperature are shown/);
  }
  assert.equal(loading.river.status, 'loading');
  assert.equal(loading.river.cfs, null);
  assert.equal(loading.river.tempF, null);
  assert.match(loading.river.headline, /still being read/i);
  assert.doesNotMatch(riverGaugeText(loading), /\b400\b|\b45\b|°F|\bcfs\b/);
  assert.equal(unread.river.gaugeHref, portal('usgs-vivian').href);
});

test('a failed gauge keeps the reason and invents no reading', () => {
  const brief = canyonSafetyBrief('river', unreadableRiver('USGS could not be reached.'));
  assert.equal(brief.river.status, 'unavailable');
  assert.equal(brief.river.headline, 'Provo River gauge could not be read');
  assert.equal(brief.river.cfs, null);
  assert.equal(brief.river.tempF, null);
  assert.match(brief.river.detail, /USGS could not be reached/);
  assert.match(brief.river.detail, /No discharge figure and no water temperature are shown/);
  assert.doesNotMatch(riverGaugeText(brief), /\bcfs\b|°F/);
});

test('a live reading repeats the supplied flow and matches the public river badge', () => {
  const flow = live(412.5, 44, '2026-08-01T15:00:00.000-06:00');
  const brief = canyonSafetyBrief('river', flow);
  assert.equal(brief.river.status, 'live');
  assert.equal(brief.river.cfs, 412.5);
  assert.equal(brief.river.tempF, 44);
  assert.equal(brief.river.state, 'swift');
  assert.equal(brief.river.headline, formatRiverBadge(flow));
  assert.match(riverGaugeText(brief), /412\.5/);
  assert.match(riverGaugeText(brief), /44°F/);
  assert.match(brief.river.detail, /2026-08-01T15:00:00\.000-06:00/);
  assert.match(brief.river.coldWater, /life jacket/i);
});

test('a live reading without a water temperature does not invent one', () => {
  const flow = live(280, null, null);
  const brief = canyonSafetyBrief('ranch', flow);
  assert.equal(brief.river.headline, formatRiverBadge(flow));
  assert.equal(brief.river.tempF, null);
  assert.match(brief.river.headline, /\b280 cfs\b/);
  assert.match(brief.river.detail, /Water temperature was not in the supplied reading/);
  assert.match(brief.river.detail, /did not include an observation time/);
  assert.doesNotMatch(riverGaugeText(brief), /°F/);
});

test('a new reading changes the words, and a bad or foreign gauge is refused', () => {
  const low = canyonSafetyBrief('river', live(180, 41));
  const high = canyonSafetyBrief('river', live(900, 36));
  assert.equal(low.river.state, 'prime');
  assert.equal(high.river.state, 'high');
  assert.notEqual(riverGaugeText(low), riverGaugeText(high));
  assert.match(riverGaugeText(low), /\b180\b/);
  assert.match(riverGaugeText(high), /\b900\b/);
  assert.doesNotMatch(riverGaugeText(low), /\b900\b/);
  assert.doesNotMatch(riverGaugeText(high), /\b180\b/);

  const lying: RiverFlow = {
    ok: true,
    site: VIVIAN_PARK_SITE,
    cfs: 1200,
    tempF: 38,
    observedAt: null,
    state: 'prime',
    line: 'Prime and warm at 10 cfs.',
  };
  const corrected = canyonSafetyBrief('lindon', lying);
  assert.equal(corrected.river.state, 'high');
  assert.match(riverGaugeText(corrected), /1200/);
  assert.match(corrected.river.detail, /Stay on the bank/);
  assert.doesNotMatch(riverGaugeText(corrected), /Prime and warm|\b10 cfs\b/);

  const foreign = canyonSafetyBrief('river', {
    ok: true,
    site: '00000000',
    cfs: 9999,
    tempF: 99,
    observedAt: null,
    state: 'prime',
    line: '9999 cfs',
  });
  assert.equal(foreign.river.status, 'unavailable');
  assert.equal(foreign.river.cfs, null);
  assert.equal(foreign.river.tempF, null);
  assert.match(foreign.river.detail, /not the Vivian Park gauge/);
  assert.doesNotMatch(riverGaugeText(foreign), /9999|99°F/);

  const broken = canyonSafetyBrief('river', {
    ok: true,
    site: VIVIAN_PARK_SITE,
    cfs: Number.NaN,
    tempF: 70,
    observedAt: null,
    state: 'prime',
    line: '999 cfs',
  });
  assert.equal(broken.river.cfs, null);
  assert.equal(broken.river.tempF, null);
  assert.doesNotMatch(riverGaugeText(broken), /\b999\b|\b70\b|°F/);
});

test('cold water stays in the warning when the gauge says the river is prime or high', () => {
  const prime = canyonSafetyBrief('river', live(200, 48));
  const high = canyonSafetyBrief('river', live(980, 39));
  assert.match(prime.river.coldWater, /snowmelt/i);
  assert.match(prime.river.coldWater, /life jacket/i);
  assert.doesNotMatch(prime.river.detail, /Stay on the bank/);
  assert.match(high.river.detail, /Stay on the bank/);
  assert.match(high.river.coldWater, /does not decide that today is a day to get in/i);
  assert.match(prime.river.detail, /treat it as cold/i);
});

test('winter copy never promises the highway and sends guests to UDOT', () => {
  const udot = portal('udot-canyon');
  const seasonal = portal('alpine-loop');
  const approach = TRAVEL_ORIGINS.find((origin) => origin.id === 'sundance-origin');
  const driving = houseStay('river').nearby.find((place) => place.name === 'Winter driving');
  assert.ok(approach);
  assert.ok(driving);
  for (const house of HOUSES) {
    const brief = canyonSafetyBrief(house);
    const blob = winterBlob(brief);
    assert.equal(brief.winter.honesty, ROAD_STATUS_HONESTY);
    assert.equal(brief.winter.udot.href, udot.href);
    assert.equal(brief.winter.udot.detail, udot.detail);
    assert.equal(brief.winter.seasonal.href, seasonal.href);
    assert.doesNotMatch(brief.winter.seasonal.detail, /remains open/i);
    assert.doesNotMatch(blob, ROAD_PROMISE);
    assert.doesNotMatch(blob, /kept plowed/i);
    assert.match(blob, /does not report the current condition/i);
    assert.ok(brief.winter.published.some((line) => line.includes(driving.note)));
    assert.ok(brief.winter.published.some((line) => line.includes(approach.winterNote)));
    assert.ok(brief.winter.published.some((line) => line.includes(houseStay(house).arrival)));
    const route = linksFor(brief, 'winter').find((link) => link.id === 'winter-sundance');
    assert.ok(route);
    assert.match(route.note, /does not report current road conditions/i);
    assert.equal(route.href, googleDirectionsUrl(HOUSE_DESTINATION_QUERY[house], pin('sundance').mapsQuery));
    const udotLink = linksFor(brief, 'winter').find((link) => link.kind === 'udot');
    assert.equal(udotLink?.href, udot.href);
  }
  const river = canyonSafetyBrief('river');
  const ranch = canyonSafetyBrief('ranch');
  assert.ok(river.winter.published.some((line) => line.includes(houseStay('river').parking)));
  assert.equal(ranch.winter.published.some((line) => line.includes(houseStay('river').parking)), false);
});

test('medical orientation is planning directions with 911 and both hospitals', () => {
  for (const house of HOUSES) {
    const brief = canyonSafetyBrief(house);
    const stops = brief.medical.stops;
    assert.equal(brief.medical.emergency, EMERGENCY_LINE);
    assert.equal(brief.medical.guestGuideLine, STAY_EMERGENCY);
    assert.equal(brief.medical.planning, MEDICAL_PLANNING);
    assert.match(brief.medical.emergency, /911/);
    assert.match(brief.medical.planning, /planning directions/i);
    const utah = stops.find((stop) => stop.id === 'utah-valley-hospital');
    const timpanogos = stops.find((stop) => stop.id === 'timpanogos-regional');
    const harmons = stops.find((stop) => stop.id === 'harmons-riverwoods');
    const orem = stops.find((stop) => stop.id === 'orem-pharmacy');
    const provo = stops.find((stop) => stop.id === 'provo-pharmacy');
    assert.ok(utah && timpanogos && harmons && orem && provo);
    assert.equal(utah.href, googleDirectionsUrl(HOUSE_DESTINATION_QUERY[house], 'Utah Valley Hospital, Provo, UT'));
    assert.equal(timpanogos.href, googleDirectionsUrl(HOUSE_DESTINATION_QUERY[house], 'Timpanogos Regional Hospital, Orem, UT'));
    assert.equal(harmons.href, googleDirectionsUrl(HOUSE_DESTINATION_QUERY[house], pin('riverwoods').mapsQuery));
    assert.match(harmons.note, new RegExp(`About ${pin('riverwoods').minutes[house]} minutes`));
    assert.match(harmons.note, /planning figure/i);
    for (const hospital of [utah, timpanogos]) {
      assert.match(hospital.note, /Planning directions/i);
      assert.match(hospital.note, /911/);
      assert.doesNotMatch(hospital.note, /minute/i);
      assert.match(hospital.href, /^https:\/\/www\.google\.com\/maps\/dir\/\?/);
    }
    for (const stop of stops) {
      assert.equal(stop.kind, 'maps');
      assert.equal(stop.category, 'medical');
      assert.match(stop.note, /911/);
    }
  }
});

test('guest copy and the source files carry no host number, door code, Wi-Fi secret, or price', () => {
  const payloads: Array<RiverFlow | null | undefined> = [
    undefined,
    null,
    unreadableRiver('USGS could not be reached.'),
    live(180, 41),
    live(520, null),
    live(1100, 37, '2026-12-01T12:00:00.000-07:00'),
  ];
  for (const house of HOUSES) {
    for (const payload of payloads) {
      const brief = canyonSafetyBrief(house, payload);
      const blob = `${guestFacingText(brief)}\n${JSON.stringify(brief)}`;
      assert.equal(SECRET.test(blob), false, `${house} ${brief.river.status}`);
      assert.doesNotMatch(blob, ROAD_PROMISE);
      assert.doesNotMatch(blob, /latitude|longitude/i);
    }
    const loading = canyonSafetyBrief(house, live(250, 50), { loading: true });
    assert.equal(SECRET.test(JSON.stringify(loading)), false);
  }
  for (const src of [LIB, UI]) {
    assert.equal(SECRET.test(src), false);
    assert.doesNotMatch(src, /\bdoorCode\b|\bwifiPassword\b/);
    assert.doesNotMatch(src, /\bbook now\b|\bpay now\b|\binstantly book\b/i);
  }
});

test('the card honors Alpine Pine, Fresh Snow, reduced motion, and the four tabs', () => {
  assert.deepEqual(
    SAFETY_CATEGORIES.map((category) => category.label),
    ['Elevation & Comfort', 'River & Trails', 'Winter Canyon', 'Medical & Pharmacy'],
  );
  for (const label of SAFETY_CATEGORIES.map((category) => category.label)) {
    assert.equal(UI.includes(label), true, label);
  }
  assert.match(UI, /data-bot="canyon-safety-guide"/);
  assert.match(UI, /data-themes="alpine-pine fresh-snow"/);
  assert.match(UI, /alpine-pine/);
  assert.match(UI, /fresh-snow/);
  assert.match(UI, /data-theme="snow"/);
  assert.match(UI, /:root:not\(\[data-theme="snow"\]\)/);
  assert.match(UI, /@media \(prefers-reduced-motion: no-preference\)/);
  assert.match(UI, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(UI, /animation:\s*none !important/);
  assert.match(UI, /Google Maps/);
  assert.match(UI, /UDOT traffic conditions/);
  assert.match(UI, /role="tablist"/);
  assert.match(UI, /data-bot="canyon-safety-emergency"/);
  assert.match(UI, /data-bot="canyon-safety-river-status"/);
  for (const token of [
    '--uml-ink',
    '--uml-muted',
    '--uml-gold',
    '--uml-gold-ink',
    '--uml-line',
    '--uml-card',
    '--uml-surface-2',
    '--uml-danger',
    '--uml-success',
    '--uml-glacier',
    '--uml-bg',
    '--uml-shadow',
  ]) {
    assert.equal(UI.includes(token), true, token);
  }
  assert.match(LIB, /SAFETY_CATEGORIES/);
  assert.equal(UI.includes('CanyonSafetyGuide'), true);
});
