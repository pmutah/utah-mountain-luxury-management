import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CANYON_PINS, HOUSE_DESTINATION_QUERY, TRAVEL_ORIGINS, googleDirectionsUrl } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import type { HouseId } from './market/types.ts';
import { formatRiverBadge } from './public-conditions.ts';
import { VIVIAN_PARK_SITE, classifyRiver, riverStateLine } from './platform/river-flow.ts';
import {
  COLD_WATER_F,
  DWR_LICENSE_NOTE,
  DWR_LICENSE_URL,
  GUIDE_DISCLAIMER,
  RIVER_ACTIVITIES,
  RIVER_GUIDE_HOUSES,
  RIVER_SEASONS,
  WADING_SAFETY,
  buildProvoRiverGuide,
  evaluateVivianGauge,
  housesByVivianDistance,
  seasonFromMonth,
  type RiverActivityId,
  type RiverSeason,
  type VivianGaugeInput,
} from './provo-river-guide.ts';

const LEAK =
  /door\s*codes?|wi-?fi|passwords?|\b801[-.\s]*\d{3}\b|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b|book\s+now|instantly\s+book|pay\s+now|\$\s?\d/i;

const FLOW = /\b\d+(\.\d+)?\s*cfs\b/i;
const DEGREES = /°\s?F/;

const houses: HouseId[] = ['river', 'ranch', 'lindon'];

function pin(id: string) {
  const row = CANYON_PINS.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
}

function guide(input: {
  house?: HouseId | null;
  season?: RiverSeason;
  activity?: RiverActivityId;
  phase?: 'loading' | 'off' | 'ready';
  gauge?: VivianGaugeInput | null;
  feedReadAt?: string | null;
} = {}) {
  return buildProvoRiverGuide({ season: 'summer', activity: 'fly-fishing', ...input });
}

test('seasonFromMonth follows the canyon year', () => {
  assert.equal(seasonFromMonth(12), 'winter');
  assert.equal(seasonFromMonth(1), 'winter');
  assert.equal(seasonFromMonth(2), 'winter');
  assert.equal(seasonFromMonth(3), 'spring');
  assert.equal(seasonFromMonth(5), 'spring');
  assert.equal(seasonFromMonth(6), 'summer');
  assert.equal(seasonFromMonth(8), 'summer');
  assert.equal(seasonFromMonth(9), 'fall');
  assert.equal(seasonFromMonth(11), 'fall');
});

test('season and activity tabs use the guest labels', () => {
  assert.deepEqual(
    RIVER_SEASONS.map((item) => item.id),
    ['spring', 'summer', 'fall', 'winter'],
  );
  assert.deepEqual(
    RIVER_ACTIVITIES.map((item) => item.label),
    ['Fly Fishing', 'River Float & Trail', 'Deer Creek', 'Vivian Park Access'],
  );
});

test('houses are ordered from Vivian Park, and the River House is steps away', () => {
  const vivian = pin('vivian');
  assert.equal(vivian.minutes.river, 0);
  assert.ok(vivian.minutes.ranch < vivian.minutes.lindon);

  const rows = housesByVivianDistance();
  assert.deepEqual(
    rows.map((row) => row.house),
    ['river', 'ranch', 'lindon'],
  );
  assert.deepEqual(
    rows.map((row) => row.minutes),
    [vivian.minutes.river, vivian.minutes.ranch, vivian.minutes.lindon],
  );
  assert.equal(rows[0]?.stepsFromVivianPark, true);
  assert.match(rows[0]?.relation ?? '', /Steps from Vivian Park/);
  assert.match(rows[0]?.relation ?? '', new RegExp(`lists ${vivian.minutes.river} minutes`));
  assert.equal(rows.filter((row) => row.stepsFromVivianPark).length, 1);
  assert.match(rows[1]?.relation ?? '', new RegExp(`${vivian.minutes.ranch} minutes to Vivian Park`));
  assert.match(rows[2]?.relation ?? '', new RegExp(`${vivian.minutes.lindon} minutes to Vivian Park`));

  const briefing = guide({ house: 'river', season: 'summer' });
  assert.equal(briefing.houseName, RIVER_GUIDE_HOUSES.river);
  assert.match(briefing.plainText, /Steps from Vivian Park/);
  assert.match(briefing.plainText, /The River House: steps from Vivian Park, The Ranch House: \d+ min, The Lindon House: \d+ min/);
  assert.match(
    briefing.places.find((place) => place.id === 'vivian')?.drives ?? '',
    new RegExp(
      `The River House: steps from Vivian Park, The Ranch House: ${vivian.minutes.ranch} min, The Lindon House: ${vivian.minutes.lindon} min`,
    ),
  );
});

test('access cards quote the canyon pins, including Bridal Veil and Deer Creek', () => {
  const vivian = pin('vivian');
  const bridal = pin('bridal');
  const deer = pin('deercreek');
  const woods = pin('riverwoods');
  const briefing = guide({ season: 'summer', house: 'river' });

  assert.equal(briefing.places.find((place) => place.id === 'vivian')?.elevationFt, vivian.elevationFt);
  assert.equal(briefing.places.find((place) => place.id === 'bridal')?.corridor, bridal.corridor);
  assert.equal(briefing.places.find((place) => place.id === 'deercreek')?.note, deer.note);
  assert.equal(briefing.places.find((place) => place.id === 'riverwoods')?.note, woods.note);
  assert.ok(briefing.calendar.lowerProvo.includes(vivian.note));
  assert.ok(briefing.calendar.parkway.includes(bridal.note));
  assert.ok(briefing.calendar.parkway.includes('607-foot'));
  assert.ok(briefing.calendar.deerCreek.includes(deer.note));
  assert.match(briefing.calendar.middleProvo, /Middle Provo/);
  assert.match(briefing.calendar.middleProvo, /none are invented/);
  assert.match(briefing.calendar.lowerProvo, /Lower Provo/);
  assert.match(briefing.calendar.lowerProvo, /Heber Creeper/);
  assert.match(briefing.calendar.lowerProvo, /not a departure/);
  assert.equal(briefing.places.find((place) => place.id === 'bridal')?.minutes.river, bridal.minutes.river);
  assert.equal(briefing.places.find((place) => place.id === 'deercreek')?.minutes.river, deer.minutes.river);
  assert.doesNotMatch(briefing.plainText, /Charleston|Olmstead|Legacy Bridge|\bRiver Road\b/i);
});

test('every season covers the Lower Provo, the parkway, Middle Provo, and Deer Creek', () => {
  for (const season of RIVER_SEASONS) {
    const briefing = guide({ season: season.id, activity: 'vivian-access' });
    assert.match(briefing.plainText, /Lower Provo/);
    assert.match(briefing.plainText, /Vivian Park/);
    assert.match(briefing.plainText, /Provo River Parkway/);
    assert.match(briefing.plainText, /Bridal Veil Falls/);
    assert.match(briefing.plainText, /Middle Provo/);
    assert.match(briefing.plainText, /Deer Creek/);
    assert.match(briefing.calendar.hatch, /not published/i);
    assert.match(briefing.plainText, /Division of Wildlife Resources/);
    assert.equal(briefing.license, DWR_LICENSE_NOTE);
    assert.equal(briefing.licenseUrl, DWR_LICENSE_URL);
  }
});

test('winter quotes the published highway notes and summer does not turn them into a boating day', () => {
  const slc = TRAVEL_ORIGINS.find((origin) => origin.id === 'slc');
  const parkCity = TRAVEL_ORIGINS.find((origin) => origin.id === 'parkcity');
  assert.ok(slc);
  assert.ok(parkCity);
  const winter = guide({ season: 'winter', activity: 'deer-creek' });
  const summer = guide({ season: 'summer', activity: 'deer-creek' });
  assert.ok(winter.calendar.highway.includes(slc.winterNote));
  assert.match(winter.plainText, /kept plowed by UDOT/);
  assert.match(winter.plainText, /no mountain pass/i);
  assert.match(winter.plainText, /not a claim that boats are launching/);
  assert.equal(summer.calendar.highway, '');
  assert.doesNotMatch(summer.plainText, /kept plowed by UDOT/);
  assert.doesNotMatch(summer.plainText, /no mountain pass/i);
  assert.match(summer.plainText, /paddleboarding/);
});

test('an unread gauge does not invent a flow or a water temperature', () => {
  const briefing = guide({ season: 'summer', gauge: null, house: 'lindon' });
  assert.equal(briefing.gauge.status, 'unread');
  assert.equal(briefing.gauge.cfs, null);
  assert.equal(briefing.gauge.tempF, null);
  assert.equal(briefing.gauge.state, null);
  assert.equal(briefing.gauge.highRunoff, false);
  assert.equal(briefing.gauge.site, VIVIAN_PARK_SITE);
  assert.equal(briefing.gauge.badge, formatRiverBadge(undefined));
  assert.equal(briefing.gauge.wading, 'hold');
  assert.equal(briefing.gauge.tubing, 'hold');
  assert.doesNotMatch(briefing.plainText, FLOW);
  assert.doesNotMatch(briefing.plainText, DEGREES);
  assert.match(briefing.plainText, /No flow and no water temperature were supplied/);
  assert.match(briefing.plainText, new RegExp(VIVIAN_PARK_SITE));
  assert.match(briefing.plainText, /607-foot/);
});

test('a loading phase ignores a reading that was passed in beside it', () => {
  const briefing = guide({
    phase: 'loading',
    gauge: { ok: true, cfs: 10, tempF: 10 },
    season: 'fall',
  });
  assert.equal(briefing.gauge.status, 'loading');
  assert.equal(briefing.gauge.cfs, null);
  assert.equal(briefing.gauge.tempF, null);
  assert.doesNotMatch(briefing.plainText, /10 cfs/);
  assert.doesNotMatch(briefing.plainText, DEGREES);
  assert.match(briefing.plainText, /No discharge number yet/);
});

test('a failed gauge is not a calm river, and a reason cannot smuggle a flow', () => {
  const briefing = guide({
    season: 'fall',
    gauge: { ok: false, site: VIVIAN_PARK_SITE, reason: 'Looks like 999 cfs and 40°F, but the read failed.' },
  });
  assert.equal(briefing.gauge.status, 'unavailable');
  assert.equal(briefing.gauge.cfs, null);
  assert.equal(briefing.gauge.tempF, null);
  assert.match(briefing.advisory.body, /not a calm river/);
  assert.doesNotMatch(briefing.plainText, /999/);
  assert.doesNotMatch(briefing.plainText, DEGREES);
  assert.doesNotMatch(briefing.plainText, FLOW);
  assert.match(briefing.gauge.badge, /could not be read/);
});

test('a different site or an unusable discharge is not treated as Vivian Park', () => {
  const foreign = guide({
    gauge: { ok: true, site: '10163100', cfs: 400, tempF: 55 },
    season: 'summer',
  });
  assert.equal(foreign.gauge.status, 'unavailable');
  assert.equal(foreign.gauge.cfs, null);
  assert.doesNotMatch(foreign.plainText, /400 cfs/);
  assert.doesNotMatch(foreign.plainText, DEGREES);
  assert.match(foreign.plainText, new RegExp(`not USGS ${VIVIAN_PARK_SITE}`));

  for (const cfs of [Number.NaN, Number.POSITIVE_INFINITY, -5]) {
    const bad = guide({ gauge: { ok: true, cfs }, season: 'summer' });
    assert.equal(bad.gauge.status, 'unavailable', String(cfs));
    assert.equal(bad.gauge.cfs, null);
    assert.doesNotMatch(bad.plainText, FLOW);
  }
});

test('a live reading uses the public classifier, not a friendlier label', () => {
  const cases = [0, 180, 349, 350, 750, 751, 2000];
  for (const cfs of cases) {
    const state = classifyRiver(cfs);
    const briefing = guide({
      gauge: { ok: true, site: VIVIAN_PARK_SITE, cfs, tempF: null, state: 'prime' },
      season: 'summer',
    });
    assert.equal(briefing.gauge.status, 'live');
    assert.equal(briefing.gauge.cfs, cfs);
    assert.equal(briefing.gauge.tempF, null);
    assert.equal(briefing.gauge.state, state);
    assert.equal(briefing.gauge.highRunoff, state === 'high');
    assert.equal(
      briefing.gauge.wading,
      state === 'prime' ? 'prime' : state === 'swift' ? 'experienced' : 'bank',
    );
    assert.equal(briefing.gauge.tubing, state === 'high' ? 'closed' : state === 'swift' ? 'window' : 'hold');
    assert.equal(
      briefing.gauge.badge,
      formatRiverBadge({
        ok: true,
        site: VIVIAN_PARK_SITE,
        cfs,
        tempF: null,
        observedAt: null,
        state,
        line: riverStateLine(cfs, state),
      }),
    );
    assert.match(briefing.advisory.body, new RegExp(riverStateLine(cfs, state).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(briefing.advisory.body, /Water temperature was not in this reading/);
    assert.doesNotMatch(briefing.gauge.badge, DEGREES);
  }

  const lied = evaluateVivianGauge({ ok: true, cfs: 1200, state: 'prime', tempF: 60 }, 'summer');
  assert.equal(lied.state, 'high');
  assert.equal(lied.highRunoff, true);
  assert.notEqual(lied.state, 'prime');
});

test('water temperature is shown only when the reading includes one', () => {
  const cold = guide({ gauge: { ok: true, cfs: 180, tempF: COLD_WATER_F }, season: 'fall' });
  const mild = guide({ gauge: { ok: true, cfs: 180, tempF: COLD_WATER_F + 1 }, season: 'fall' });
  const blank = guide({ gauge: { ok: true, cfs: 180 }, season: 'fall' });
  assert.match(cold.advisory.body, new RegExp(`Water is ${COLD_WATER_F}°F`));
  assert.match(cold.advisory.body, /cold-water wading/);
  assert.match(mild.advisory.body, /Water is 56°F/);
  assert.doesNotMatch(mild.advisory.body, /cold-water wading/);
  assert.doesNotMatch(blank.plainText, DEGREES);
  assert.match(blank.advisory.body, /Water temperature was not in this reading/);

  const stamped = guide({
    gauge: { ok: true, cfs: 180, tempF: 48, observedAt: '2026-06-01T15:00:00.000-06:00' },
    feedReadAt: '2026-06-01T16:00:00Z',
    season: 'summer',
  });
  assert.match(stamped.plainText, /Observed 2026-06-01T15:00:00.000-06:00/);
  assert.match(stamped.plainText, /Conditions feed read at 2026-06-01T16:00:00Z/);
  assert.match(stamped.plainText, /48°F/);
});

test('high flow closes wading and tubing', () => {
  const briefing = guide({
    house: 'river',
    season: 'spring',
    activity: 'float-trail',
    gauge: { ok: true, site: VIVIAN_PARK_SITE, cfs: 980, tempF: 42 },
  });
  assert.equal(briefing.gauge.highRunoff, true);
  assert.equal(briefing.gauge.springBankPlan, true);
  assert.equal(briefing.gauge.wading, 'bank');
  assert.equal(briefing.gauge.tubing, 'closed');
  assert.match(briefing.advisory.body, /980 cfs at Vivian Park\. High spring runoff\. Stay on the bank\./);
  assert.match(briefing.advisory.body, /42°F/);
  assert.match(briefing.advisory.body, /Tubing is closed on this reading/);
  assert.match(briefing.plainText, /Leave the tube at the house/);
  const tube = briefing.checklist.find((item) => item.id === 'tube');
  assert.equal(tube?.label, 'Leave the tube at the house');
});

test('swift is the tubing window, and prime does not claim high runoff', () => {
  const swift = guide({
    season: 'summer',
    activity: 'float-trail',
    gauge: { ok: true, cfs: 500, tempF: 58 },
  });
  assert.equal(swift.gauge.state, 'swift');
  assert.equal(swift.gauge.tubing, 'window');
  assert.equal(swift.gauge.wading, 'experienced');
  assert.equal(swift.gauge.highRunoff, false);
  assert.match(swift.advisory.body, /Swift — experienced wading, and a tubing window/);
  assert.match(swift.advisory.body, /does not hold a tube/);
  assert.doesNotMatch(swift.advisory.body, /High spring runoff/);

  const prime = guide({
    season: 'spring',
    activity: 'fly-fishing',
    gauge: { ok: true, cfs: 220, tempF: 52 },
  });
  assert.equal(prime.gauge.springBankPlan, false);
  assert.equal(prime.gauge.wading, 'prime');
  assert.equal(prime.gauge.tubing, 'hold');
  assert.match(prime.advisory.body, /Prime for wading and fly fishing/);
  assert.match(prime.advisory.body, /does not clear a tube/);
  assert.doesNotMatch(prime.advisory.body, /High spring runoff/);
  assert.doesNotMatch(prime.advisory.body, /conservative assumption/);
});

test('unread spring stays on the bank without inventing a discharge', () => {
  const briefing = guide({ season: 'spring', gauge: undefined, activity: 'float-trail', house: 'ranch' });
  assert.equal(briefing.gauge.status, 'unread');
  assert.equal(briefing.gauge.cfs, null);
  assert.equal(briefing.gauge.tempF, null);
  assert.equal(briefing.gauge.highRunoff, false);
  assert.equal(briefing.gauge.springBankPlan, true);
  assert.equal(briefing.gauge.wading, 'bank');
  assert.equal(briefing.gauge.tubing, 'closed');
  assert.match(briefing.advisory.body, /conservative assumption/);
  assert.match(briefing.advisory.body, /Stay on the bank/);
  assert.match(briefing.advisory.body, /Tubing is not cleared/);
  assert.doesNotMatch(briefing.plainText, FLOW);
  assert.doesNotMatch(briefing.plainText, DEGREES);
  assert.doesNotMatch(briefing.advisory.body, /High spring runoff\. Stay on the bank\./);
});

test('an off phase does not keep a discharge that arrived with the failed feed', () => {
  const briefing = guide({
    phase: 'off',
    season: 'winter',
    gauge: { ok: true, cfs: 300, tempF: 39 },
  });
  assert.equal(briefing.gauge.status, 'unavailable');
  assert.equal(briefing.gauge.cfs, null);
  assert.doesNotMatch(briefing.plainText, /300 cfs/);
  assert.doesNotMatch(briefing.plainText, DEGREES);
  assert.match(briefing.plainText, /not a calm river/);
});

test('directions use the canyon-map destinations, and the River House does not route to itself', () => {
  const ranch = guide({ house: 'ranch', season: 'fall', activity: 'deer-creek' });
  const deer = pin('deercreek');
  assert.equal(
    ranch.places.find((place) => place.id === 'deercreek')?.directionsUrl,
    googleDirectionsUrl(HOUSE_DESTINATION_QUERY.ranch, deer.mapsQuery),
  );

  const river = guide({ house: 'river', season: 'summer', activity: 'vivian-access' });
  assert.equal(river.places.find((place) => place.id === 'vivian')?.directionsUrl, null);
  const bridal = pin('bridal');
  assert.equal(
    river.places.find((place) => place.id === 'bridal')?.directionsUrl,
    googleDirectionsUrl(HOUSE_DESTINATION_QUERY.river, bridal.mapsQuery),
  );

  const all = guide({ house: null, season: 'fall' });
  assert.ok(all.places.every((place) => place.directionsUrl === null));
});

test('the River House briefing quotes the published frontage and skips the house Wi-Fi line', () => {
  const profile = houseProfile('river');
  const water = profile.highlights.find((item) => item.title === 'On the Provo River');
  assert.ok(water);
  const briefing = guide({ house: 'river', season: 'summer' });
  assert.match(briefing.intro, /Steps from Vivian Park/);
  assert.ok(briefing.intro.includes(water.detail));
  assert.match(briefing.intro, /hot tub/i);
  assert.doesNotMatch(briefing.plainText, /wi-?fi/i);
  assert.match(profile.amenityGroups.flatMap((group) => group.items).join('\n'), /wi-?fi/i);
});

test('the copyable briefing carries the checklist, the license, and no prices or secrets', () => {
  const seasons: RiverSeason[] = ['spring', 'summer', 'fall', 'winter'];
  const activities = RIVER_ACTIVITIES.map((item) => item.id);
  const gauges: Array<VivianGaugeInput | null> = [
    null,
    { ok: false, reason: 'USGS could not be reached.' },
    { ok: true, cfs: 180, tempF: 49 },
    { ok: true, cfs: 500, tempF: null },
    { ok: true, cfs: 980, tempF: 41 },
  ];

  for (const house of [undefined, ...houses]) {
    for (const season of seasons) {
      for (const activity of activities) {
        for (const row of gauges) {
          const briefing = guide({ house, season, activity, gauge: row });
          assert.equal(new Set(briefing.checklist.map((item) => item.id)).size, briefing.checklist.length);
          assert.ok(briefing.checklist.some((item) => item.id === 'dwr-license'));
          assert.ok(briefing.checklist.some((item) => item.id === 'gauge'));
          for (const item of briefing.checklist) {
            assert.ok(briefing.plainText.includes(item.label), item.id);
          }
          for (const line of WADING_SAFETY) assert.ok(briefing.plainText.includes(line));
          assert.ok(briefing.plainText.includes(GUIDE_DISCLAIMER));
          assert.ok(briefing.plainText.includes(DWR_LICENSE_URL));
          assert.doesNotMatch(briefing.plainText, LEAK);
          assert.doesNotMatch(briefing.focus, LEAK);
          assert.equal(briefing.plainText.includes('book now'), false);
        }
      }
    }
  }
});

test('the studio reads live conditions and stays on the Alpine Pine and Fresh Snow tokens', () => {
  const source = readFileSync(new URL('../components/ProvoRiverGuideStudio.tsx', import.meta.url), 'utf8');
  assert.match(source, /data-bot="provo-river-guide-studio"/);
  assert.match(source, /usePublicConditions\(/);
  assert.match(source, /data-theme="snow"/);
  assert.match(source, /--uml-ink/);
  assert.match(source, /--uml-card/);
  assert.match(source, /--uml-gold/);
  assert.match(source, /--uml-gold-ink/);
  assert.match(source, /--uml-line/);
  assert.match(source, /--uml-muted/);
  assert.match(source, /provo-season-/);
  assert.match(source, /provo-activity-/);
  assert.match(source, /provo-copy-briefing/);
  assert.match(source, /provo-outing-checklist/);
  assert.match(source, /Steps from Vivian Park/);
  assert.doesNotMatch(source, LEAK);
  assert.doesNotMatch(source, /\$\d/);
});
