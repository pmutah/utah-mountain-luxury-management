import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtahPassesGuide } from '../components/UtahPassesGuide.tsx';
import { CANYON_LIVE_PORTALS, CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import { DWR_LICENSE_NOTE, DWR_LICENSE_URL } from './provo-river-guide.ts';
import { excursionById } from './utah-excursions.ts';
import {
  ALPINE_NO_MINUTE,
  ALPINE_TRAILHEADS,
  ATB_NOT_STATE_PARK,
  CAVE_NO_MINUTE,
  DEER_CREEK_PARK_URL,
  FISHING_OPTIONS,
  FISHING_TACKLE,
  JORDANELLE_NO_MINUTE,
  JORDANELLE_PARK_URL,
  LICENSE_BOUNDARY,
  PARKS_NO_MINUTE,
  PASS_ACTIVITIES,
  PASS_CHECK_IDS,
  PASS_HOUSE_IDS,
  PASS_HOUSES,
  PASS_RESIDENCIES,
  PASSES_EMPTY_PLAN,
  PASSES_HONESTY,
  PASSES_SHEET_CLOSE,
  PASSES_SHEET_HEADING,
  PASSES_STORAGE_PREFIX,
  RECREATION_GOV_URL,
  SUNDANCE_AHEAD,
  SUNDANCE_RECIPROCITY,
  TIMED_ENTRY_RULE,
  aisLaunchSentence,
  buildUtahPassesGuide,
  formatGroupPassSheet,
  kidsLicenseSentence,
  loadPassChecklist,
  normalizeKidsUnder12,
  normalizePassActivities,
  normalizePassResidency,
  passCheckIdsFor,
  passHouseNote,
  passMapsSearchUrl,
  passProgress,
  passScopeHouses,
  passesStorageKey,
  resetPassChecklist,
  savePassChecklist,
  togglePassCheck,
  utahPassesViolations,
  type PassActivity,
  type PassHouse,
  type PassResidency,
  type PassStore,
  type UtahPassesGuide as Guide,
} from './utah-passes.ts';

const HOUSES = PASS_HOUSE_IDS;
const ACTIVITIES = PASS_ACTIVITIES.map((item) => item.id);
const RESIDENCIES = PASS_RESIDENCIES.map((item) => item.id);

const SECRET =
  /\$|door\s*code|\bwi-?fi\b|\bwifi\b|\bpassword\b|801-|435-|\bbook now\b|\binstantly book\b|\binstant book\b|\bpay now\b/i;

function pin(id: string) {
  const row = CANYON_PINS.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
}

function portal(id: string) {
  const row = CANYON_LIVE_PORTALS.find((item) => item.id === id);
  assert.ok(row, id);
  return row;
}

function memory(seed?: Record<string, string>): PassStore & { snapshot(): Record<string, string> } {
  const box = new Map(Object.entries(seed ?? {}));
  return {
    snapshot() {
      return Object.fromEntries(box);
    },
    getItem(key) {
      return box.has(key) ? (box.get(key) ?? null) : null;
    },
    setItem(key, value) {
      box.set(key, value);
    },
    removeItem(key) {
      box.delete(key);
    },
  };
}

function guide(input: {
  house?: PassHouse;
  activities?: readonly PassActivity[];
  residency?: PassResidency;
  kidsUnder12?: boolean;
}): Guide {
  return buildUtahPassesGuide(input);
}

function everyGuide(): Guide[] {
  const activitySets: PassActivity[][] = [[], ...ACTIVITIES.map((id) => [id]), ACTIVITIES];
  const guides: Guide[] = [];
  for (const house of HOUSES) {
    for (const residency of RESIDENCIES) {
      for (const kidsUnder12 of [false, true]) {
        for (const activities of activitySets) {
          guides.push(guide({ house, residency, activities, kidsUnder12 }));
        }
      }
    }
  }
  return guides;
}

test('catalog ids, storage prefix, and checklist order stay stable', () => {
  assert.deepEqual([...PASS_HOUSE_IDS], ['river', 'ranch', 'lindon', 'together']);
  assert.deepEqual(
    PASS_HOUSES.map((item) => item.id),
    [...PASS_HOUSE_IDS],
  );
  assert.deepEqual(ACTIVITIES, [
    'provo_fishing',
    'sundance_ski',
    'alpine_loop',
    'deer_creek_boating',
    'timpanogos_cave',
    'state_parks',
    'national_parks',
  ]);
  assert.equal(PASSES_STORAGE_PREFIX, 'uml-utah-passes-v1');
  for (const house of HOUSES) {
    assert.equal(passesStorageKey(house), `uml-utah-passes-v1:${house}`);
  }
  assert.deepEqual(passCheckIdsFor(ACTIVITIES, true), [...PASS_CHECK_IDS]);
  assert.deepEqual(
    passCheckIdsFor(ACTIVITIES, false),
    PASS_CHECK_IDS.filter((id) => id !== 'dwr-kids-under-12'),
  );
  assert.equal(DWR_LICENSE_NOTE.endsWith(LICENSE_BOUNDARY), true);
  assert.equal(passScopeHouses('together').join(), 'river,ranch');
  assert.deepEqual(passScopeHouses('lindon'), ['lindon']);
});

test('checklist persistence is per house and survives a bad store', () => {
  const store = memory();
  savePassChecklist(store, 'river', ['timed-entry', 'nope', 'confirm-official', 'confirm-official']);
  savePassChecklist(store, 'ranch', ['cave-reservation']);
  assert.deepEqual(loadPassChecklist(store, 'river').checked, ['confirm-official', 'timed-entry']);
  assert.equal(store.snapshot()[passesStorageKey('river')], JSON.stringify(['confirm-official', 'timed-entry']));
  assert.deepEqual(loadPassChecklist(store, 'ranch').checked, ['cave-reservation']);
  assert.deepEqual(resetPassChecklist(store, 'river').checked, []);
  assert.equal(store.snapshot()[passesStorageKey('river')], undefined);
  assert.deepEqual(loadPassChecklist(store, 'ranch').checked, ['cave-reservation']);

  const packed = memory({
    [passesStorageKey('lindon')]: JSON.stringify({ checked: ['alpine-pass', 'made-up', 'alpine-pass'] }),
    [passesStorageKey('together')]: '{',
    [passesStorageKey('river')]: 'null',
  });
  assert.deepEqual(loadPassChecklist(packed, 'lindon').checked, ['alpine-pass']);
  assert.deepEqual(loadPassChecklist(packed, 'together').checked, []);
  assert.deepEqual(loadPassChecklist(packed, 'river').checked, []);
  assert.deepEqual(loadPassChecklist(null, 'ranch').checked, []);
  assert.deepEqual(savePassChecklist(undefined, 'ranch', ['deer-creek-ais']).checked, ['deer-creek-ais']);

  const broken: PassStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
    removeItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadPassChecklist(broken, 'river').checked, []);
  assert.doesNotThrow(() => savePassChecklist(broken, 'river', ['alpine-pass']));
  assert.doesNotThrow(() => resetPassChecklist(broken, 'river'));
});

test('toggle, sanitize, and progress ignore unknown ids', () => {
  assert.deepEqual(togglePassCheck(['confirm-official'], 'confirm-official'), []);
  assert.deepEqual(togglePassCheck(['confirm-official'], 'alpine-pass'), ['confirm-official', 'alpine-pass']);
  assert.deepEqual(togglePassCheck(['alpine-pass'], 'nope'), ['alpine-pass']);
  assert.deepEqual(togglePassCheck(['timed-entry', 'confirm-official'], 'cave-reservation'), [
    'confirm-official',
    'cave-reservation',
    'timed-entry',
  ]);
  assert.deepEqual(passProgress([], ['confirm-official']), { done: 0, total: 0, complete: false });
  assert.deepEqual(passProgress([{ id: 'confirm-official' }, { id: 'alpine-pass' }], ['confirm-official']), {
    done: 1,
    total: 2,
    complete: false,
  });
  assert.deepEqual(
    passProgress([{ id: 'confirm-official' }], ['confirm-official', 'cave-reservation']),
    { done: 1, total: 1, complete: true },
  );
});

test('unknown house throws, and empty or messy profile input falls back', () => {
  assert.equal(normalizePassResidency('utah_resident'), 'utah_resident');
  assert.equal(normalizePassResidency('local'), 'visiting_out_of_state');
  assert.equal(normalizePassResidency(null), 'visiting_out_of_state');
  assert.equal(normalizeKidsUnder12(true), true);
  assert.equal(normalizeKidsUnder12('yes'), false);
  assert.equal(normalizeKidsUnder12(1), false);
  assert.deepEqual(normalizePassActivities(['national_parks', 'nope', 'provo_fishing', 'provo_fishing']), [
    'provo_fishing',
    'national_parks',
  ]);
  assert.deepEqual(normalizePassActivities('provo_fishing'), []);
  const blank = buildUtahPassesGuide();
  assert.equal(blank.house, 'river');
  assert.equal(blank.residency, 'visiting_out_of_state');
  assert.equal(blank.kidsUnder12, false);
  assert.deepEqual(blank.activities, []);
  assert.deepEqual(
    blank.checklist.map((item) => item.id),
    ['confirm-official'],
  );
  assert.equal(buildUtahPassesGuide({ house: null }).house, 'river');
  assert.throws(() => buildUtahPassesGuide({ house: 'cabin' }), /not in the portfolio/);
  assert.throws(() => passesStorageKey('cabin' as PassHouse), /not in the portfolio/);
});

test('Provo River fishing stays on the DWR license, the guidebook, and published pins', () => {
  const vivian = pin('vivian');
  const deer = pin('deercreek');
  const quiet = guide({ house: 'river', activities: ['provo_fishing'], kidsUnder12: false });
  const pass = quiet.passes[0];
  assert.ok(pass);
  assert.match(pass.detail, /Utah Division of Wildlife Resources \(DWR\)/);
  assert.match(pass.detail, /anglers age 12 and older/);
  assert.equal(pass.detail.includes(FISHING_OPTIONS), true);
  assert.equal(pass.detail.includes(FISHING_TACKLE), true);
  assert.match(pass.detail, /Middle vs Lower Provo/);
  assert.match(pass.detail, /before casting/);
  assert.match(pass.detail, /Lower Provo planning starts at Vivian Park/);
  assert.match(pass.detail, /Middle Provo access on this map is the Deer Creek pin/);
  assert.equal(pass.detail.includes(LICENSE_BOUNDARY), true);
  assert.equal(pass.detail.includes(kidsLicenseSentence(false)), true);
  assert.doesNotMatch(pass.detail, /Children under 12/);
  assert.equal(pass.links.some((item) => item.href === DWR_LICENSE_URL), true);
  assert.equal(pass.links.some((item) => item.href === portal('usgs-vivian').href), true);
  assert.equal(pass.drives.length, 2);
  const atHouse = pass.drives.find((row) => row.pinId === 'vivian');
  assert.ok(atHouse);
  assert.equal(atHouse.minutes, vivian.minutes.river);
  assert.equal(atHouse.minutes, 0);
  assert.equal(atHouse.mapsUrl, passMapsSearchUrl(vivian.mapsQuery));
  const parsed = new URL(atHouse.mapsUrl);
  assert.equal(parsed.origin, 'https://www.google.com');
  assert.equal(parsed.pathname, '/maps/search/');
  assert.equal(parsed.searchParams.get('api'), '1');
  assert.equal(parsed.searchParams.get('query'), vivian.mapsQuery);
  assert.equal(pass.drives.find((row) => row.pinId === 'deercreek')?.minutes, deer.minutes.river);

  const withKids = guide({ house: 'ranch', activities: ['provo_fishing'], kidsUnder12: true });
  const kidsPass = withKids.passes[0];
  assert.ok(kidsPass);
  assert.match(kidsPass.detail, /Children under 12 in this group are not asked for a license on this page/);
  assert.equal(withKids.checklist.some((item) => item.id === 'dwr-kids-under-12'), true);
  assert.equal(kidsPass.drives[0]?.house, 'ranch');
  assert.equal(kidsPass.drives[0]?.minutes, vivian.minutes.ranch);
  assert.doesNotMatch(JSON.stringify(quiet), /\$/);
});

test('Sundance prep confirms reciprocity and the year-round approach', () => {
  const origin = TRAVEL_ORIGINS.find((item) => item.id === 'sundance-origin');
  assert.ok(origin);
  const loop = portal('alpine-loop');
  const resort = pin('sundance');
  const pass = guide({ house: 'together', activities: ['sundance_ski'] }).passes[0];
  assert.ok(pass);
  assert.equal(pass.detail.includes(SUNDANCE_AHEAD), true);
  assert.equal(pass.detail.includes(SUNDANCE_RECIPROCITY), true);
  assert.match(pass.detail, /Ikon or Mountain Collective/);
  assert.match(pass.detail, /official site/);
  assert.match(pass.detail, /does not take the place of a Sundance lift ticket/);
  assert.match(pass.detail, /does not quote a ticket price/);
  assert.equal(pass.season.includes(origin.winterNote), true);
  assert.equal(pass.season.includes(loop.detail), true);
  assert.match(loop.detail, /remains open to Sundance year-round/);
  assert.deepEqual(
    pass.drives.map((row) => [row.house, row.minutes]),
    [
      ['river', resort.minutes.river],
      ['ranch', resort.minutes.ranch],
    ],
  );
  assert.equal(pass.drives.some((row) => row.house === 'lindon'), false);
  const excursion = excursionById('sundance-stewart');
  assert.ok(excursion);
  for (const item of excursion.links) {
    assert.equal(pass.links.some((link) => link.href === item.href), true);
  }
  assert.equal(pass.links.some((link) => link.href === portal('sundance-cams').href), true);
});

test('Alpine Loop pass names the fee station, the three trailheads, and the winter closure', () => {
  const loop = portal('alpine-loop');
  const pass = guide({ house: 'lindon', activities: ['alpine_loop'] }).passes[0];
  assert.ok(pass);
  assert.match(pass.agency, /Uinta-Wasatch-Cache/);
  assert.match(pass.summary, /SR-92/);
  assert.equal(pass.detail.includes(ALPINE_TRAILHEADS), true);
  assert.match(pass.detail, /American Fork Canyon fee station/);
  assert.match(pass.detail, /Cascade Springs, Tibble Fork, and Timpooneke/);
  assert.match(pass.detail, /America the Beautiful/);
  assert.match(pass.detail, /does not quote a day-use fee/);
  assert.equal(pass.season.includes(loop.detail), true);
  assert.match(pass.season, /typically late fall through late spring/);
  assert.equal(pass.noMinuteNote, ALPINE_NO_MINUTE);
  assert.equal(pass.drives.length, 0);
  assert.equal(pass.links.some((link) => link.href === loop.href), true);
  assert.equal(pass.links.some((link) => link.href === RECREATION_GOV_URL), true);
  assert.doesNotMatch(pass.season, /Timpooneke \d+ minutes/);
});

test('Timpanogos Cave requires a timed reservation and names the uphill trail', () => {
  const adults = guide({ house: 'river', activities: ['timpanogos_cave'], kidsUnder12: false }).passes[0];
  const kids = guide({ house: 'river', activities: ['timpanogos_cave'], kidsUnder12: true }).passes[0];
  assert.ok(adults);
  assert.ok(kids);
  assert.match(adults.season, /May through October/);
  assert.match(adults.season, /late spring through fall/);
  assert.match(adults.season, /in advance through Recreation\.gov/);
  assert.match(adults.detail, /strenuous paved uphill/);
  assert.match(adults.detail, /No ticket price is quoted here/);
  assert.equal(adults.noMinuteNote, CAVE_NO_MINUTE);
  assert.equal(adults.drives.length, 0);
  assert.doesNotMatch(adults.detail, /Children under 12/);
  assert.match(kids.detail, /Children under 12 walk the same strenuous paved uphill trail/);
  const excursion = excursionById('timpanogos-cave');
  assert.ok(excursion);
  for (const item of excursion.links) {
    assert.equal(adults.links.some((link) => link.href === item.href && link.label === item.label), true);
  }
  assert.equal(excursion.links.some((link) => link.href === RECREATION_GOV_URL), true);
});

test('Deer Creek boating keeps the state-park pass and splits the AIS rule by residency', () => {
  const deer = pin('deercreek');
  const visitor = guide({
    house: 'ranch',
    activities: ['deer_creek_boating'],
    residency: 'visiting_out_of_state',
  }).passes[0];
  const resident = guide({
    house: 'ranch',
    activities: ['deer_creek_boating'],
    residency: 'utah_resident',
  }).passes[0];
  assert.ok(visitor);
  assert.ok(resident);
  assert.equal(visitor.detail.includes(aisLaunchSentence('visiting_out_of_state')), true);
  assert.match(visitor.detail, /Out-of-state trailered or motorized watercraft/);
  assert.match(visitor.detail, /Aquatic Invasive Species \(AIS\)/);
  assert.match(visitor.detail, /inspection or decontamination check before launching/);
  assert.equal(visitor.detail.includes(aisLaunchSentence('utah_resident')), false);
  assert.equal(resident.detail.includes(aisLaunchSentence('utah_resident')), true);
  assert.match(resident.detail, /registered outside Utah/);
  assert.equal(resident.detail.includes(aisLaunchSentence('visiting_out_of_state')), false);
  assert.equal(visitor.detail.includes(ATB_NOT_STATE_PARK), true);
  assert.match(visitor.detail, /does not replace a Utah State Parks day-use pass/);
  assert.match(visitor.detail, /does not quote a day-use fee/);
  assert.match(visitor.detail, /does not reserve a boat/);
  assert.match(visitor.summary, /Wind|Boating|marina|paddle/i);
  assert.doesNotMatch(JSON.stringify(visitor), /Jordanelle/);
  assert.equal(visitor.links.some((link) => link.href === DEER_CREEK_PARK_URL), true);
  assert.equal(visitor.drives.length, 1);
  assert.equal(visitor.drives[0]?.minutes, deer.minutes.ranch);
  assert.equal(visitor.drives[0]?.house, 'ranch');
});

test('Jordanelle has no canyon-map minute, and the federal pass does not replace the state park', () => {
  const pass = guide({ house: 'lindon', activities: ['state_parks'], residency: 'visiting_out_of_state' }).passes[0];
  assert.ok(pass);
  assert.match(pass.summary, /Deer Creek and Jordanelle/);
  assert.equal(pass.detail.includes(JORDANELLE_NO_MINUTE), true);
  assert.equal(pass.noMinuteNote, JORDANELLE_NO_MINUTE);
  assert.equal(pass.detail.includes(ATB_NOT_STATE_PARK), true);
  assert.match(pass.detail, /does not quote a day-use fee/);
  assert.equal(pass.drives.every((row) => row.pinId === 'deercreek'), true);
  assert.equal(pass.drives.length, 1);
  assert.equal(pass.drives[0]?.minutes, pin('deercreek').minutes.lindon);
  assert.equal(pass.links.some((link) => link.href === JORDANELLE_PARK_URL), true);
  assert.equal(pass.links.some((link) => link.href === DEER_CREEK_PARK_URL), true);
  const fishingOnly = JSON.stringify(guide({ house: 'lindon', activities: ['provo_fishing'] }));
  assert.equal(fishingOnly.includes('Jordanelle'), false);
});

test('Southern Utah parks use the federal pass and publish no canyon-map minute', () => {
  const pass = guide({ house: 'river', activities: ['national_parks'] }).passes[0];
  assert.ok(pass);
  for (const name of ['Arches', 'Canyonlands', 'Capitol Reef', 'Bryce Canyon', 'Zion']) {
    assert.equal(pass.summary.includes(name) || pass.detail.includes(name), true, name);
  }
  assert.equal(pass.detail.includes(TIMED_ENTRY_RULE), true);
  assert.match(pass.detail, /several hours each way/);
  assert.equal(pass.noMinuteNote, PARKS_NO_MINUTE);
  assert.equal(pass.drives.length, 0);
  assert.match(pass.detail, /does not promise a live drive time/);
  assert.match(pass.detail, /does not hold a timed entry/);
  const ids = ['mighty-arches', 'mighty-capitol-reef', 'mighty-bryce', 'mighty-zion'];
  for (const id of ids) {
    const row = excursionById(id);
    assert.ok(row, id);
    for (const item of row.links) {
      assert.equal(pass.links.some((link) => link.href === item.href), true, item.href);
    }
  }
  assert.equal(pass.links.some((link) => link.href === 'https://www.nps.gov/planyourvisit/passes.htm'), true);
});

test('house notes follow the canyon map and do not borrow another house', () => {
  const river = passHouseNote('river');
  const ranch = passHouseNote('ranch');
  const lindon = passHouseNote('lindon');
  const together = passHouseNote('together');
  const sundance = pin('sundance');
  const deer = pin('deercreek');
  const vivian = pin('vivian');

  assert.match(river, /Provo River doorstep at Vivian Park/);
  assert.equal(river.includes(houseProfile('river').setting), true);
  assert.equal(river.includes(`${sundance.name} ${sundance.minutes.river}`), true);
  assert.equal(river.includes(`${deer.name} ${deer.minutes.river}`), true);
  assert.equal(river.includes(`${vivian.name} ${vivian.minutes.river}`), true);
  assert.equal(river.includes(houseProfile('ranch').setting), false);
  assert.equal(river.includes('Aquatics Center'), false);

  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /minutes from Sundance and Deer Creek/);
  assert.match(ranch, /Provo Canyon mouth/);
  assert.equal(ranch.includes(houseProfile('ranch').setting), true);
  assert.equal(ranch.includes(`${sundance.name} ${sundance.minutes.ranch}`), true);
  assert.equal(ranch.includes(`${deer.name} ${deer.minutes.ranch}`), true);
  assert.equal(ranch.includes('Provo River doorstep'), false);
  assert.equal(ranch.includes('Aquatics Center'), false);

  assert.match(lindon, /Utah Valley base between American Fork Canyon and SR-92/);
  assert.match(lindon, /Provo Canyon/);
  assert.equal(lindon.includes(houseProfile('lindon').setting), true);
  assert.match(lindon, /Aquatics Center/);
  assert.match(lindon, /no minute is shown/);
  assert.equal(lindon.includes(`${sundance.name} ${sundance.minutes.lindon}`), true);
  assert.equal(lindon.includes(`${vivian.name} ${vivian.minutes.lindon}`), true);

  assert.match(together, /River \+ Ranch canyon compound/);
  assert.match(together, /Provo River doorstep/);
  assert.match(together, /Lindon foothills/);
  assert.equal(together.includes(houseProfile('river').setting), true);
  assert.equal(together.includes(houseProfile('ranch').setting), true);
  assert.equal(together.includes(houseProfile('lindon').setting), false);
  assert.equal(together.includes(`${sundance.name} ${sundance.minutes.river}`), true);
  assert.equal(together.includes(`${sundance.name} ${sundance.minutes.ranch}`), true);
  assert.equal(together.includes('Aquatics Center'), false);
});

test('a selected outing does not leak another outing into the plan', () => {
  const markers: Record<PassActivity, string> = {
    provo_fishing: FISHING_OPTIONS,
    sundance_ski: 'Ikon or Mountain Collective',
    alpine_loop: 'Timpooneke',
    deer_creek_boating: 'does not reserve a boat',
    timpanogos_cave: 'strenuous paved uphill',
    state_parks: 'Jordanelle State Park',
    national_parks: 'several hours each way',
  };
  for (const activity of ACTIVITIES) {
    const blob = JSON.stringify(guide({ house: 'river', activities: [activity], kidsUnder12: true }));
    for (const other of ACTIVITIES) {
      if (other === activity) assert.equal(blob.includes(markers[other]), true, other);
      else assert.equal(blob.includes(markers[other]), false, `${activity} leaked ${other}`);
    }
  }
});

test('the group sheet round-trips and marks finished checks', () => {
  const built = guide({
    house: 'together',
    activities: ['provo_fishing', 'timpanogos_cave'],
    residency: 'utah_resident',
    kidsUnder12: true,
  });
  assert.equal(built.sheet, formatGroupPassSheet(built));
  assert.equal(built.sheet.startsWith(PASSES_SHEET_HEADING), true);
  assert.equal(built.sheet.endsWith(PASSES_SHEET_CLOSE), true);
  assert.match(built.sheet, /Kids under 12 joining: yes/);
  assert.match(built.sheet, /Utah resident/);
  assert.match(built.sheet, /\[ \] Open the official page before the drive/);
  const marked = formatGroupPassSheet(built, ['confirm-official', 'cave-reservation', 'not-a-check']);
  assert.match(marked, /\[x\] Open the official page before the drive/);
  assert.match(marked, /\[x\] Timed Timpanogos Cave tour on Recreation\.gov/);
  assert.match(marked, /\[ \] Utah DWR fishing license/);
  assert.equal(marked.includes('$'), false);
  const empty = guide({ house: 'ranch' });
  assert.equal(empty.sheet.includes(PASSES_EMPTY_PLAN), true);
  assert.equal(empty.passes.length, 0);
});

test('every house, residency, age flag, and outing mix stays public', () => {
  assert.equal(everyGuide().length, 4 * 2 * 2 * 9);
  for (const built of everyGuide()) {
    const hits = utahPassesViolations(built);
    assert.deepEqual(
      hits,
      [],
      `${built.house} ${built.residency} kids=${built.kidsUnder12} ${built.activities.join('+') || 'none'} ${hits.join(',')}`,
    );
    assert.equal(SECRET.test(JSON.stringify(built)), false);
    assert.equal(SECRET.test(formatGroupPassSheet(built, PASS_CHECK_IDS)), false);
  }
});

test('the card renders the pass desk, the checklist, and the copy sheet', () => {
  const river = renderToStaticMarkup(createElement(UtahPassesGuide, { house: 'river' }));
  const ranch = renderToStaticMarkup(createElement(UtahPassesGuide, { house: 'ranch' }));
  const lindon = renderToStaticMarkup(createElement(UtahPassesGuide, { house: 'lindon' }));
  const together = renderToStaticMarkup(createElement(UtahPassesGuide, { house: 'together' }));
  const chooser = renderToStaticMarkup(createElement(UtahPassesGuide, {}));

  for (const html of [river, ranch, lindon, together, chooser]) {
    assert.match(html, /data-bot="utah-passes-guide"/);
    assert.match(html, /data-themes="alpine-pine fresh-snow"/);
    assert.match(html, /Permits, licenses, and timed passes/);
    assert.match(html, /quotes no fees/);
    assert.match(html, /focus-visible/);
    assert.match(html, /prefers-reduced-motion/);
    assert.match(html, /--uml-ink/);
    assert.match(html, /--uml-gold/);
    assert.match(html, /--uml-muted/);
    assert.match(html, /--uml-line/);
    assert.match(html, /--font-display/);
    assert.match(html, /font-display/);
    assert.match(html, /role="checkbox"/);
    assert.match(html, /utah-passes-copy/);
    assert.match(html, /utah-passes-reset/);
    assert.match(html, /utah-passes-sheet/);
    assert.match(html, /utah-passes-progress/);
    assert.match(html, /0 of 1 ready/);
    assert.match(html, /data-empty="yes"/);
    assert.match(html, /data-kids="no"/);
    assert.match(html, /utah-passes-activity-provo_fishing/);
    assert.match(html, /utah-passes-activity-sundance_ski/);
    assert.match(html, /utah-passes-activity-alpine_loop/);
    assert.match(html, /utah-passes-activity-deer_creek_boating/);
    assert.match(html, /utah-passes-activity-timpanogos_cave/);
    assert.match(html, /utah-passes-activity-state_parks/);
    assert.match(html, /utah-passes-activity-national_parks/);
    assert.match(html, /utah-passes-residency-visiting_out_of_state" data-pressed="yes"/);
    assert.match(html, /utah-passes-residency-utah_resident" data-pressed="no"/);
    assert.match(html, /utah-passes-kids" data-pressed="no"/);
    assert.match(html, /utah-passes-check-confirm-official/);
    assert.match(html, /Group Pass &amp; Reservation Prep Sheet|Group Pass & Reservation Prep Sheet/);
    assert.doesNotMatch(html, /\$/);
    assert.doesNotMatch(html, /801-|435-/);
    assert.doesNotMatch(html, /Book now|Instantly book|pay now/i);
    assert.doesNotMatch(html, /wi-?fi|password|door code/i);
    assert.doesNotMatch(html, /guaranteed|star rating|\d(?:\.\d)?-star/i);
    assert.doesNotMatch(html, /1-day, 3-day/);
    assert.doesNotMatch(html, /utah-passes-topic-/);
  }

  assert.match(river, /data-house="river"/);
  assert.match(river, /Provo River doorstep/);
  assert.doesNotMatch(river, /utah-passes-house-ranch/);

  assert.match(ranch, /data-house="ranch"/);
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /minutes from Sundance and Deer Creek/);
  assert.doesNotMatch(ranch, /Provo River doorstep/);

  assert.match(lindon, /data-house="lindon"/);
  assert.match(lindon, /Utah Valley/);
  assert.match(lindon, /American Fork Canyon/);
  assert.match(lindon, /SR-92/);
  assert.match(lindon, /Aquatics Center/);

  assert.match(together, /data-house="together"/);
  assert.match(together, /River \+ Ranch canyon compound|River \+ Ranch/);
  assert.match(together, /canyon compound/);
  assert.match(together, /Provo River doorstep/);
  assert.match(together, /Lindon foothills/);
  assert.doesNotMatch(together, /Aquatics Center/);
  assert.doesNotMatch(together, /utah-passes-house-lindon/);

  assert.match(chooser, /utah-passes-house-river/);
  assert.match(chooser, /utah-passes-house-ranch/);
  assert.match(chooser, /utah-passes-house-lindon/);
  assert.match(chooser, /utah-passes-house-together/);
  assert.match(chooser, /data-house="river"/);
});

test('the planner module stays free of the DOM and the card keeps the clipboard fallback', () => {
  const lib = readFileSync(new URL('./utah-passes.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/UtahPassesGuide.tsx', import.meta.url), 'utf8');
  assert.equal(lib.includes('uml-utah-passes-v1'), true);
  assert.doesNotMatch(lib, /\b(?:document|window|navigator|localStorage|sessionStorage)\b/);
  assert.match(ui, /window\.localStorage/);
  assert.match(ui, /loadPassChecklist/);
  assert.match(ui, /savePassChecklist/);
  assert.match(ui, /resetPassChecklist/);
  assert.match(ui, /readyHouse === active/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /data-bot="utah-passes-guide"/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /focus-visible/);
  assert.match(ui, /--font-display/);
  assert.doesNotMatch(ui, /\$\s?\d/);
  assert.doesNotMatch(ui, /801-|435-/);
  assert.doesNotMatch(ui, /Book now|Instantly book|pay now/i);
});
