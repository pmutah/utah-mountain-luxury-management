import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { CANYON_PINS, HOUSE_DESTINATION_QUERY, TRAVEL_ORIGINS } from './canyon-map.ts';
import { DINING_SPOTS } from './canyon-dining.ts';
import { houseProfile } from './house-catalog.ts';
import type { HouseId } from './market/types.ts';
import {
  CULTURE_HONESTY,
  CULTURE_HOUSES,
  CULTURE_HOUSE_LABEL,
  CULTURE_SEASONS,
  CULTURE_VIBES,
  SUNDANCE_OFFICIAL_URL,
  buildCultureItinerary,
  cultureHighlights,
  culturePublicCopy,
  cultureViolations,
  formatCultureItinerary,
  housesClosestToSundance,
  suggestedCultureSeason,
  sundanceCultureDrive,
  sundanceDirectionsUrl,
  sundanceMinutes,
  type CultureHouse,
  type CultureSeason,
  type CultureVibe,
} from './sundance-culture.ts';

const houses: HouseId[] = ['river', 'ranch', 'lindon'];

function pin(id: string) {
  const row = CANYON_PINS.find((item) => item.id === id);
  assert.ok(row, `missing canyon pin ${id}`);
  return row;
}

function titles(season: CultureSeason): string {
  return cultureHighlights(season)
    .map((row) => `${row.title} ${row.detail}`)
    .join('\n');
}

function planText(house: CultureHouse, season: CultureSeason, vibe: CultureVibe): string {
  return formatCultureItinerary(buildCultureItinerary({ house, season, vibe }));
}

test('winter highlights cover ski days, Owl Bar, Foundry Grill, and the Park City film drive', () => {
  const rows = cultureHighlights('winter');
  assert.deepEqual(
    rows.map((row) => row.id),
    ['ski-days', 'owl-foundry', 'film-drive'],
  );
  const text = titles('winter');
  assert.match(text, /Ski days/);
  assert.match(text, /Owl Bar & Foundry Grill evenings/);
  assert.match(text, /Foundry Grill/);
  assert.match(text, /Park City Film Festival drive/);
  const park = TRAVEL_ORIGINS.find((row) => row.id === 'parkcity');
  assert.ok(park);
  const film = rows.find((row) => row.id === 'film-drive');
  assert.ok(film);
  assert.match(film.detail, new RegExp(`${park.minutesTo.river} minutes`));
  assert.match(film.detail, new RegExp(`${park.minutesTo.ranch} minutes`));
  assert.match(film.detail, new RegExp(`${park.minutesTo.lindon} minutes`));
  assert.match(film.detail, /festival calendar/i);
  assert.ok(film.detail.includes(park.winterNote));
  const ski = rows.find((row) => row.id === 'ski-days');
  const mountain = TRAVEL_ORIGINS.find((row) => row.id === 'sundance-origin');
  assert.ok(ski && mountain);
  assert.ok(ski.detail.includes(mountain.winterNote));
});

test('spring highlights keep the thaw and the zip and Art Studio openings on the official schedule', () => {
  const text = titles('spring');
  assert.match(text, /Quiet canyon thaw/);
  assert.match(text, /Zip line and Art Studio openings/);
  assert.match(text, /Art Studio/);
  assert.match(text, /official Sundance Resort schedule/);
  const alpine = cultureHighlights('spring').find((row) => row.id === 'canyon-thaw');
  assert.ok(alpine);
  assert.match(alpine.detail, /upper Alpine Loop/i);
  assert.equal(alpine.part, 'evening');
});

test('summer highlights name the theatre, Bluebird Cafe, scenic lift, and Art Studio crafts', () => {
  const rows = cultureHighlights('summer');
  assert.deepEqual(
    rows.map((row) => row.id),
    ['summer-theatre', 'bluebird-cafe', 'scenic-lift', 'art-studio'],
  );
  const text = titles('summer');
  assert.match(text, /Sundance Summer Theatre/);
  assert.match(text, /outdoor musicals/);
  assert.match(text, /Bluebird Cafe concert series/);
  assert.match(text, /Scenic lift rides/);
  assert.match(text, /summer lift rides/);
  assert.match(text, /Art Studio pottery and glassblowing/);
  assert.match(text, /pottery/);
  assert.match(text, /glassblowing/);
});

test('fall highlights cover the Alpine Loop, Provo Canyon foliage, and Harvest Market', () => {
  const text = titles('fall');
  assert.match(text, /Alpine Loop foliage drive/);
  assert.match(text, /Provo Canyon foliage drive/);
  assert.match(text, /foliage/);
  assert.match(text, /Harvest Market/);
  assert.match(text, /US-189/);
  const loop = cultureHighlights('fall').find((row) => row.id === 'alpine-loop');
  assert.ok(loop);
  assert.match(loop.detail, /when UDOT has the upper loop open/);
});

test('the River House is the closest stay to Sundance, in canyon-map order', () => {
  const sundance = pin('sundance');
  assert.deepEqual(housesClosestToSundance(), ['river', 'ranch', 'lindon']);
  for (const house of houses) {
    assert.equal(sundanceMinutes(house), sundance.minutes[house], house);
  }
  assert.ok(sundanceMinutes('river') < sundanceMinutes('ranch'));
  assert.ok(sundanceMinutes('ranch') < sundanceMinutes('lindon'));
  const together = sundanceCultureDrive('together');
  assert.equal(together.closest, 'river');
  assert.deepEqual(
    together.rows.map((row) => row.house),
    ['river', 'ranch', 'lindon'],
  );
  assert.deepEqual(
    together.rows.map((row) => row.minutes),
    [sundance.minutes.river, sundance.minutes.ranch, sundance.minutes.lindon],
  );
  assert.match(together.line, /closest/);
  assert.match(together.note, /Owl Bar/);
  assert.match(together.note, /Foundry Grill/);
  assert.match(together.corridor, /SR-92/);
});

test('drive copy uses each house profile from the catalog', () => {
  for (const house of houses) {
    const drive = sundanceCultureDrive(house);
    const profile = houseProfile(house);
    assert.equal(drive.rows.length, 1);
    assert.equal(drive.rows[0]?.house, house);
    assert.equal(drive.rows[0]?.minutes, sundanceMinutes(house));
    assert.match(drive.settingLine, new RegExp(profile.tagline.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(drive.line, new RegExp(`${sundanceMinutes(house)}-minute`));
    assert.match(drive.returnLine, housePinNote(house));
  }
  const together = sundanceCultureDrive('together');
  assert.match(together.settingLine, /Vivian Park/);
  assert.match(together.settingLine, /game room/);
  assert.match(together.settingLine, /Aquatics/);
});

test('the itinerary builder tailors the evening and the weekend by vibe', () => {
  const art = buildCultureItinerary({ house: 'river', season: 'summer', vibe: 'art-lovers' });
  const artTitles = art.beats.map((beat) => beat.title).join('\n');
  assert.match(artTitles, /Sundance Summer Theatre/);
  assert.match(artTitles, /Bluebird Cafe concert series/);
  assert.match(artTitles, /Art Studio pottery and glassblowing/);
  assert.match(artTitles, /Scenic lift rides/);
  assert.match(art.approach, /pottery and glassblowing/);

  const skiers = buildCultureItinerary({ house: 'river', season: 'winter', vibe: 'skiers' });
  const skiTitles = skiers.beats.map((beat) => beat.title).join('\n');
  assert.match(skiTitles, /Ski days/);
  assert.match(skiTitles, /Owl Bar & Foundry Grill evenings/);
  assert.equal(skiers.beats.some((beat) => beat.part === 'evening'), true);
  assert.equal(skiers.beats.some((beat) => beat.part === 'weekend'), true);

  const couples = planText('ranch', 'summer', 'couples');
  const multigen = planText('ranch', 'summer', 'multigen');
  const artPlan = planText('ranch', 'summer', 'art-lovers');
  assert.notEqual(couples, multigen);
  assert.notEqual(couples, artPlan);
  assert.match(couples, /Couples/);
  assert.match(multigen, /Multi-generation/);
  assert.match(artPlan, /Art lovers/);
  assert.match(couples, /Sundance Summer Theatre/);
  assert.equal(couples.includes('Bluebird Cafe'), false);
  assert.match(artPlan, /Bluebird Cafe/);
});

test('every house, season, and vibe plan names the stay and the official schedule', () => {
  const seen = new Set<string>();
  for (const house of CULTURE_HOUSES) {
    for (const season of CULTURE_SEASONS) {
      for (const vibe of CULTURE_VIBES) {
        const plan = buildCultureItinerary({ house, season, vibe });
        const text = formatCultureItinerary(plan);
        seen.add(text);
        assert.equal(plan.house, house);
        assert.equal(plan.season, season);
        assert.equal(plan.vibe, vibe);
        assert.match(text, new RegExp(`House: ${CULTURE_HOUSE_LABEL[house]}`));
        assert.match(text, /^Sundance culture plan/m);
        assert.match(text, /\nEvening\n/);
        assert.match(text, /\nWeekend\n/);
        assert.match(text, new RegExp(SUNDANCE_OFFICIAL_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        assert.match(text, new RegExp(CULTURE_HONESTY.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        assert.equal(plan.beats.some((beat) => beat.part === 'evening'), true);
        assert.equal(plan.beats.some((beat) => beat.part === 'weekend'), true);
        for (const beat of plan.beats) {
          assert.ok(beat.title.length > 0);
          assert.ok(beat.detail.length > 0);
        }
      }
    }
  }
  assert.equal(seen.size, CULTURE_HOUSES.length * CULTURE_SEASONS.length * CULTURE_VIBES.length);
});

test('River, Ranch, and Lindon plans use their own Sundance minutes', () => {
  const sundance = pin('sundance');
  const river = planText('river', 'fall', 'couples');
  const ranch = planText('ranch', 'fall', 'couples');
  const lindon = planText('lindon', 'fall', 'couples');
  const together = planText('together', 'fall', 'art-lovers');
  assert.match(river, new RegExp(`${sundance.minutes.river}-minute`));
  assert.match(river, /Vivian Park/);
  assert.match(ranch, new RegExp(`${sundance.minutes.ranch}-minute`));
  assert.match(ranch, /game room/);
  assert.match(lindon, new RegExp(`${sundance.minutes.lindon}-minute`));
  assert.match(lindon, /Aquatics/);
  const riverAt = together.indexOf(`${sundance.minutes.river} minutes`);
  const ranchAt = together.indexOf(`${sundance.minutes.ranch} minutes`);
  const lindonAt = together.indexOf(`${sundance.minutes.lindon} minutes`);
  assert.ok(riverAt >= 0 && ranchAt > riverAt && lindonAt > ranchAt);
  assert.match(together, /The River House is the closest/);
});

test('guest copy and the guide sources carry no prices, dates, secrets, phones, or instant booking', () => {
  const copy = culturePublicCopy();
  assert.deepEqual(cultureViolations(copy), []);
  assert.match(copy, /official Sundance Resort schedule/i);
  assert.equal(copy.includes('book now'), false);
  assert.equal(copy.includes('instant'), false);

  const lib = readFileSync(new URL('./sundance-culture.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/SundanceCultureGuide.tsx', import.meta.url), 'utf8');
  assert.deepEqual(cultureViolations(lib), []);
  assert.deepEqual(cultureViolations(ui), []);
  assert.equal(lib.includes('book now'), false);
  assert.equal(ui.includes('book now'), false);

  const ids = CULTURE_SEASONS.flatMap((season) => cultureHighlights(season).map((row) => row.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const season of CULTURE_SEASONS) {
    for (const row of cultureHighlights(season)) {
      assert.ok(row.links.length > 0, row.id);
      for (const link of row.links) {
        const host = new URL(link.href).hostname;
        assert.match(host, /sundanceresort\.com|udot\.utah\.gov|udottraffic\.utah\.gov/, link.href);
      }
    }
  }
});

test('the violation scanner catches a constructed price, clock, date, secret, phone, and instant booking', () => {
  const bad = [
    String.fromCharCode(36),
    '40',
    ' at ',
    ['7', '30'].join(':'),
    ' on ',
    ['January', '21'].join(' '),
    ' ',
    ['door', 'code'].join(' '),
    ' ',
    ['wi', 'fi'].join(''),
    ' ',
    ['801', '555', '0199'].join(''),
    ' ',
    ['book', 'now'].join(' '),
    ' ',
    ['instant', 'booking'].join(' '),
  ].join('');
  const found = cultureViolations(bad);
  for (const code of ['price', 'phone', 'secret', 'instant-booking', 'clock', 'date']) {
    assert.ok(found.includes(code), found.join(','));
  }
  assert.deepEqual(cultureViolations('Confirm the official Sundance Resort schedule before you drive.'), []);
});

test('suggested seasons follow the calendar month without printing a date', () => {
  assert.equal(suggestedCultureSeason(11), 'winter');
  assert.equal(suggestedCultureSeason(0), 'winter');
  assert.equal(suggestedCultureSeason(1), 'winter');
  assert.equal(suggestedCultureSeason(2), 'spring');
  assert.equal(suggestedCultureSeason(4), 'spring');
  assert.equal(suggestedCultureSeason(5), 'summer');
  assert.equal(suggestedCultureSeason(7), 'summer');
  assert.equal(suggestedCultureSeason(8), 'fall');
  assert.equal(suggestedCultureSeason(10), 'fall');
  assert.equal(suggestedCultureSeason(Number.NaN), 'winter');
  assert.equal(suggestedCultureSeason(-1), 'winter');
});

test('directions start at the published house address and end at the Sundance pin', () => {
  const sundance = pin('sundance');
  for (const house of houses) {
    const url = new URL(sundanceDirectionsUrl(house));
    assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/dir/');
    assert.equal(url.searchParams.get('origin'), HOUSE_DESTINATION_QUERY[house]);
    assert.equal(url.searchParams.get('destination'), sundance.mapsQuery);
    assert.equal(url.searchParams.get('travelmode'), 'driving');
  }
});

test('Owl Bar and Foundry Grill links match the published dining pages', () => {
  const evening = cultureHighlights('winter').find((row) => row.id === 'owl-foundry');
  assert.ok(evening);
  const owl = DINING_SPOTS.find((row) => row.id === 'owl-bar');
  const foundry = DINING_SPOTS.find((row) => row.id === 'foundry-grill');
  assert.ok(owl?.website && foundry?.website);
  assert.equal(evening.links.find((link) => link.label === 'Owl Bar')?.href, owl.website);
  assert.equal(evening.links.find((link) => link.label === 'Foundry Grill')?.href, foundry.website);
});

test('the showcase component is a tokened guide with season, vibe, and copy controls', () => {
  const ui = readFileSync(new URL('../components/SundanceCultureGuide.tsx', import.meta.url), 'utf8');
  assert.match(ui, /data-bot="sundance-culture-guide"/);
  assert.match(ui, /initialSeason\?: 'winter' \| 'spring' \| 'summer' \| 'fall'/);
  assert.match(ui, /house\?: HouseId/);
  assert.match(ui, /--uml-gold/);
  assert.match(ui, /--uml-ink/);
  assert.match(ui, /--uml-card/);
  assert.match(ui, /--uml-muted/);
  assert.match(ui, /--uml-line/);
  assert.match(ui, /font-display/);
  assert.match(ui, /data-bot="sundance-culture-season"/);
  assert.match(ui, /data-bot="sundance-culture-vibe"/);
  assert.match(ui, /data-bot="sundance-culture-house"/);
  assert.match(ui, /data-bot="sundance-culture-copy"/);
  assert.match(ui, /data-bot="sundance-culture-plan"/);
  assert.match(ui, /sundanceMinutes/);
  assert.equal(ui.includes('App.tsx'), false);
  assert.equal(ui.includes('StayApp'), false);
});

function housePinNote(house: HouseId): RegExp {
  const id = house === 'river' ? 'vivian' : house;
  const note = pin(id).note;
  return new RegExp(note.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
}
