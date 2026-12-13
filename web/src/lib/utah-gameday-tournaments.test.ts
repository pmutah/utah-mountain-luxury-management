import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtahGamedayTournamentsGuide } from '../components/UtahGamedayTournamentsGuide.tsx';
import { quietHoursSentence } from './house-rules.ts';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay.ts';
import {
  GAMEDAY_COOLER_PARTY,
  GAMEDAY_DEFAULT_GROUP,
  GAMEDAY_HOUSES,
  GAMEDAY_JUG_PARTY,
  GAMEDAY_NOTE_LIMIT,
  GAMEDAY_SEASON_FALLBACK,
  GAMEDAY_SEASON_GUIDE,
  GAMEDAY_SHEET_TITLE,
  GAMEDAY_STORAGE_LIMIT,
  GAMEDAY_STORAGE_PREFIX,
  GAMEDAY_TRAFFIC_BODY,
  GAMEDAY_TRAFFIC_TITLE,
  GAMEDAY_VENUES,
  buildGamedayKit,
  clampGroupSize,
  createGamedayDraft,
  formatGamedaySheet,
  gamedayAmenityLeaks,
  gamedayCopyIssues,
  gamedayHouseIds,
  gamedayMapSearchUrl,
  gamedayPublishedText,
  gamedaySleepCap,
  gamedayStagingText,
  gamedayStayLine,
  gamedayStorageKey,
  loadGamedayPlan,
  monthToGamedaySeason,
  resetGamedayPlan,
  saveGamedayPlan,
  scrubGamedayNote,
  toggleGamedayVenue,
  venuesForPlan,
  type GamedayHouseScope,
  type GamedaySeason,
  type GamedayStorage,
} from './utah-gameday-tournaments.ts';

const dir = dirname(fileURLToPath(import.meta.url));
const libSource = readFileSync(join(dir, 'utah-gameday-tournaments.ts'), 'utf8');
const uiSource = readFileSync(join(dir, '../components/UtahGamedayTournamentsGuide.tsx'), 'utf8');

const SEASON_MONTHS: Record<GamedaySeason, readonly number[]> = {
  winter_basketball_and_ice_rinks: [12, 1, 2],
  spring_soccer_track_and_graduations: [3, 4, 5],
  summer_allstar_tournaments_and_camps: [6, 7, 8],
  autumn_football_and_fall_tournaments: [9, 10, 11],
};

function memoryStorage(): GamedayStorage & { dump(): Map<string, string> } {
  const bag = new Map<string, string>();
  return {
    dump() {
      return bag;
    },
    getItem(key) {
      return bag.has(key) ? (bag.get(key) ?? null) : null;
    },
    setItem(key, value) {
      bag.set(key, value);
    },
    removeItem(key) {
      bag.delete(key);
    },
  };
}

function render(house?: GamedayHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahGamedayTournamentsGuide, { house, month }));
}

function venueById(id: string) {
  const found = GAMEDAY_VENUES.find((item) => item.id === id);
  assert.ok(found, id);
  return found;
}

test('monthToGamedaySeason maps autumn, winter, spring, summer, and falls back', () => {
  for (const [season, months] of Object.entries(SEASON_MONTHS) as [GamedaySeason, readonly number[]][]) {
    for (const month of months) {
      assert.equal(monthToGamedaySeason(month), season, String(month));
      assert.equal(createGamedayDraft({ month }).season, season, String(month));
    }
    assert.match(GAMEDAY_SEASON_GUIDE[season].summary, /\S/);
  }
  assert.match(GAMEDAY_SEASON_GUIDE.autumn_football_and_fall_tournaments.summary, /football/i);
  assert.match(GAMEDAY_SEASON_GUIDE.autumn_football_and_fall_tournaments.summary, /soccer|lacrosse/i);
  assert.match(GAMEDAY_SEASON_GUIDE.winter_basketball_and_ice_rinks.summary, /basketball|hoops/i);
  assert.match(GAMEDAY_SEASON_GUIDE.winter_basketball_and_ice_rinks.summary, /hockey|ice|figure-skating/i);
  assert.match(GAMEDAY_SEASON_GUIDE.spring_soccer_track_and_graduations.summary, /soccer/i);
  assert.match(GAMEDAY_SEASON_GUIDE.spring_soccer_track_and_graduations.summary, /graduation/i);
  assert.match(GAMEDAY_SEASON_GUIDE.summer_allstar_tournaments_and_camps.summary, /all-star/i);
  assert.match(GAMEDAY_SEASON_GUIDE.summer_allstar_tournaments_and_camps.summary, /camp/i);
  for (const month of [undefined, null, 0, 13, -1, 6.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(monthToGamedaySeason(month), GAMEDAY_SEASON_FALLBACK, String(month));
  }
  assert.equal(GAMEDAY_SEASON_FALLBACK, 'autumn_football_and_fall_tournaments');
  assert.equal(createGamedayDraft({}).season, GAMEDAY_SEASON_FALLBACK);
  assert.equal(
    createGamedayDraft({ month: 7, season: 'winter_basketball_and_ice_rinks' }).season,
    'winter_basketball_and_ice_rinks',
  );
});

test('group size clamps to SLEEPS and SLEEPS_TOGETHER, and together leaves Lindon out', () => {
  assert.match(libSource, /from '\.\/house-stay'/);
  assert.match(libSource, /SLEEPS_TOGETHER/);
  assert.match(libSource, /houseStay\(/);
  assert.match(libSource, /from '\.\/house-rules'/);
  assert.match(libSource, /quietHoursSentence\(/);
  assert.doesNotMatch(libSource, /sleeps?\s*[:=]\s*\d+/i);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.equal(gamedaySleepCap('together'), SLEEPS_TOGETHER);
  assert.notEqual(gamedaySleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.deepEqual(gamedayHouseIds('together'), ['river', 'ranch']);
  assert.equal(gamedayHouseIds('together').includes('lindon'), false);
  assert.deepEqual(gamedayHouseIds('river'), ['river']);
  assert.deepEqual(gamedayHouseIds('ranch'), ['ranch']);
  assert.deepEqual(gamedayHouseIds('lindon'), ['lindon']);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    assert.equal(gamedaySleepCap(house), SLEEPS[house], house);
    assert.equal(houseStay(house).sleeps, SLEEPS[house], house);
    const kit = buildGamedayKit(house, SLEEPS[house] + 9);
    assert.equal(kit.groupSize, SLEEPS[house], house);
    assert.equal(kit.sleepCap, SLEEPS[house], house);
    assert.ok(kit.items.includes(`${SLEEPS[house]} folding chairs`), house);
  }

  const together = buildGamedayKit('together', SLEEPS_TOGETHER + SLEEPS.lindon);
  assert.equal(together.groupSize, SLEEPS_TOGETHER);
  assert.equal(together.sleepCap, SLEEPS_TOGETHER);
  assert.equal(gamedaySleepCap('nope'), SLEEPS_TOGETHER);
  assert.equal(clampGroupSize('ranch', Number.NaN), 1);
  assert.equal(clampGroupSize('ranch', 0), 1);
  assert.equal(clampGroupSize('ranch', -4), 1);
  assert.equal(clampGroupSize('lindon', 1.9), 1);
  assert.equal(createGamedayDraft({ house: 'ranch' }).groupSize, GAMEDAY_DEFAULT_GROUP);
  assert.equal(createGamedayDraft({ house: 'ranch', groupSize: null }).groupSize, GAMEDAY_DEFAULT_GROUP);
  assert.equal(buildGamedayKit('lindon', 99).groupSize, SLEEPS.lindon);
});

test('staging and packing stay on the house that actually has them', () => {
  const river = gamedayStagingText('river');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /heated game garage/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /published canyon quiet hours/i);
  assert.match(river, /folding chairs/i);
  assert.match(river, /damp turf gear/i);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|game room|pergola|casita|covered porch|stone fireplace|coffee station|Lindon House/i);
  assert.deepEqual(gamedayAmenityLeaks('river', river), []);

  const ranch = gamedayStagingText('ranch');
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /Lakeside Sports Park/);
  assert.match(ranch, /Utah Valley University/);
  assert.match(ranch, /BYU/);
  assert.match(ranch, /fenced yard/i);
  assert.match(ranch, /game room/i);
  assert.match(ranch, /pool table/i);
  assert.match(ranch, /arcade/i);
  assert.match(ranch, /pergola hot tub/i);
  assert.match(ranch, /detached casita/i);
  assert.match(ranch, /brick fireplace/i);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|\bbarrel\b|riverbank|riverfront|heated game garage|covered porch|stone fireplace|coffee station|Lindon House/i);
  assert.deepEqual(gamedayAmenityLeaks('ranch', ranch), []);

  const lindon = gamedayStagingText('lindon');
  assert.match(lindon, /Art Dye Park/);
  assert.match(lindon, /Lakeside Sports Park/);
  assert.match(lindon, /kitchen and coffee station/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /stone fireplace/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|swimwear|swimsuit|game room|pool table|arcade|pergola|casita|heated game garage|brick fireplace|riverbank/i);
  assert.deepEqual(gamedayAmenityLeaks('lindon', lindon), []);

  const together = gamedayStagingText('together');
  assert.match(together, /River House/);
  assert.match(together, /Ranch House/);
  assert.match(together, /leaves the Lindon House out/);
  assert.match(together, /heated game garage/i);
  assert.match(together, /barrel sauna/i);
  assert.match(together, /fenced yard/i);
  assert.match(together, /pool table/i);
  assert.match(together, /arcade/i);
  assert.match(together, /pergola hot tub/i);
  assert.match(together, /detached casita/i);
  assert.match(together, /brick fireplace/i);
  assert.doesNotMatch(together, /covered porch|stone fireplace|coffee station/i);
  assert.deepEqual(gamedayAmenityLeaks('together', together), []);

  const riverKit = buildGamedayKit('river', 4).items.join('\n');
  assert.match(riverKit, /swimwear/i);
  assert.match(riverKit, /hot tub/i);
  assert.match(riverKit, /barrel sauna/i);
  assert.equal(buildGamedayKit('river', 4).includesSwimwear, true);
  assert.equal(buildGamedayKit('river', 4).includesSauna, true);
  assert.equal(buildGamedayKit('river', 4).includesFencedYard, false);
  assert.doesNotMatch(riverKit, /fenced yard|pool table|arcade|game room/i);

  const ranchKit = buildGamedayKit('ranch', 4);
  assert.equal(ranchKit.includesGameRoom, true);
  assert.equal(ranchKit.includesHotTub, true);
  assert.equal(ranchKit.includesSauna, false);
  assert.match(ranchKit.items.join('\n'), /swimwear/i);
  assert.match(ranchKit.items.join('\n'), /pergola hot tub/i);
  assert.doesNotMatch(ranchKit.items.join('\n'), /\bsauna\b|riverbank|riverfront/i);

  const lindonKit = buildGamedayKit('lindon', 6, { earlyMorning: true, indoorOnly: true });
  assert.equal(lindonKit.includesSwimwear, false);
  assert.equal(lindonKit.includesHotTub, false);
  assert.equal(lindonKit.includesSauna, false);
  assert.equal(lindonKit.includesGameRoom, false);
  const lindonItems = lindonKit.items.join('\n');
  assert.doesNotMatch(lindonItems, /hot tub|sauna|swimwear|swimsuit|bathing suit|game room|pool table|arcade/i);
  assert.match(lindonItems, /coffee station/i);
  assert.match(gamedayStagingText('lindon'), /covered porch/i);
  assert.match(gamedayStagingText('lindon'), /stone fireplace/i);

  const riverHtml = render('river', 10);
  assert.match(riverHtml, /heated game garage/i);
  assert.match(riverHtml, /barrel sauna/i);
  assert.match(riverHtml, /data-bot="utah-gameday-tournaments-guide"/);
  assert.doesNotMatch(riverHtml, /fenced yard|pool table|arcade|game room|covered porch|pergola|\bcasita\b/i);

  const ranchHtml = render('ranch', 10);
  assert.match(ranchHtml, /fenced yard/i);
  assert.match(ranchHtml, /game room/i);
  assert.match(ranchHtml, /pool table/i);
  assert.match(ranchHtml, /arcade/i);
  assert.match(ranchHtml, /pergola hot tub/i);
  assert.match(ranchHtml, /detached casita/i);
  assert.match(ranchHtml, /brick fireplace/i);
  assert.doesNotMatch(ranchHtml, /\bsauna\b|riverbank|riverfront|heated game garage|covered porch/i);

  const lindonHtml = render('lindon', 10);
  assert.match(lindonHtml, /covered porch/i);
  assert.match(lindonHtml, /stone fireplace/i);
  assert.match(lindonHtml, /coffee station/i);
  assert.match(lindonHtml, /fenced yard/i);
  assert.doesNotMatch(lindonHtml, /hot tub|sauna|swimwear|swimsuit|game room|pool table|arcade|heated game garage|pergola|\bcasita\b/i);

  const togetherHtml = render('together', 10);
  assert.match(togetherHtml, /leaves the Lindon House out/);
  assert.match(togetherHtml, /barrel sauna/i);
  assert.match(togetherHtml, /pergola hot tub/i);
  assert.match(togetherHtml, /detached casita/i);
  assert.doesNotMatch(togetherHtml, /covered porch|stone fireplace|coffee station/i);

  for (const house of GAMEDAY_HOUSES) {
    const sheet = formatGamedaySheet({ house, month: 10, groupSize: 4, earlyMorning: true, indoorOnly: true });
    assert.deepEqual(gamedayAmenityLeaks(house, sheet), [], house);
    if (house === 'lindon') assert.doesNotMatch(sheet, /hot tub|sauna|swimwear|game room/i);
    if (house === 'river') assert.doesNotMatch(sheet, /fenced yard|pool table|arcade/i);
    if (house === 'ranch') assert.doesNotMatch(sheet, /\bsauna\b|riverbank|riverfront/i);
    if (house === 'together') {
      assert.match(sheet, /leaves the Lindon House out/);
      assert.doesNotMatch(sheet, /covered porch|stone fireplace|coffee station/i);
    }
  }
});

test('folding chairs, water jugs, and coolers scale with the group and carry no prices', () => {
  assert.equal(GAMEDAY_JUG_PARTY, 4);
  assert.equal(GAMEDAY_COOLER_PARTY, 8);
  assert.ok(GAMEDAY_JUG_PARTY > 1);
  assert.ok(GAMEDAY_COOLER_PARTY > 1);

  const one = buildGamedayKit('ranch', 1);
  assert.ok(one.items.includes('1 folding chair'));
  assert.ok(one.items.includes('1 water jug'));
  assert.ok(one.items.includes('1 cooler'));

  const eight = buildGamedayKit('river', 8);
  assert.ok(eight.items.includes('8 folding chairs'));
  assert.ok(eight.items.includes('2 water jugs'));
  assert.ok(eight.items.includes('1 cooler'));

  const nine = buildGamedayKit('lindon', 9);
  assert.ok(nine.items.includes('9 folding chairs'));
  assert.ok(nine.items.includes(`${Math.ceil(9 / GAMEDAY_JUG_PARTY)} water jugs`));
  assert.ok(nine.items.includes(`${Math.ceil(9 / GAMEDAY_COOLER_PARTY)} coolers`));
  assert.doesNotMatch(nine.items.join('\n'), /\$|dollar|\bfee\b/i);

  for (const house of ['river', 'ranch', 'lindon', 'together'] as const) {
    const cap = gamedaySleepCap(house);
    const kit = buildGamedayKit(house, cap + 3);
    const jugs = Math.ceil(cap / GAMEDAY_JUG_PARTY);
    const coolers = Math.ceil(cap / GAMEDAY_COOLER_PARTY);
    assert.ok(kit.items.includes(`${cap} folding chairs`), house);
    assert.ok(kit.items.includes(`${jugs} water ${jugs === 1 ? 'jug' : 'jugs'}`), house);
    assert.ok(kit.items.includes(`${coolers} ${coolers === 1 ? 'cooler' : 'coolers'}`), house);
    assert.doesNotMatch(kit.items.join('\n'), /\$\d|\bdollars?\b|\bfees?\b/i, house);
  }
});

test('game-day traffic, clear-bag, and venue-rules notice is in every render and every sheet', () => {
  assert.match(GAMEDAY_TRAFFIC_TITLE, /Game-Day Traffic, Parking & Venue Policies/);
  assert.match(GAMEDAY_TRAFFIC_BODY, /I-15/);
  assert.match(GAMEDAY_TRAFFIC_BODY, /University Parkway/);
  assert.match(GAMEDAY_TRAFFIC_BODY, /Provo Canyon/);
  assert.match(GAMEDAY_TRAFFIC_BODY, /clear-bag/);
  assert.match(GAMEDAY_TRAFFIC_BODY, /prohibited items/);
  assert.match(GAMEDAY_TRAFFIC_BODY, /parking permits/);
  assert.match(GAMEDAY_TRAFFIC_BODY, /UTA/);
  assert.match(GAMEDAY_TRAFFIC_BODY, /kickoff times/);
  assert.match(GAMEDAY_TRAFFIC_BODY, /live bracket/);
  assert.doesNotMatch(GAMEDAY_TRAFFIC_BODY, /\$|\b\d{1,2}:\d{2}\b|801-|book now/i);

  for (const house of GAMEDAY_HOUSES) {
    for (const month of [undefined, 1, 4, 7, 11]) {
      const html = render(house, month);
      assert.ok(html.includes(GAMEDAY_TRAFFIC_BODY), `${house} ${String(month)} body`);
      assert.match(html, /Game-Day Traffic, Parking (?:&|&amp;) Venue Policies/, `${house} ${String(month)}`);
      assert.match(html, /data-bot="gameday-traffic-notice"/);
      assert.match(html, /clear-bag/);
      assert.match(html, /I-15/);
      assert.match(html, /University Parkway/);
      assert.match(html, /parking permits/);
      assert.match(html, /UTA/);
    }
    const sheet = formatGamedaySheet({ house, month: 2, groupSize: 3 });
    assert.ok(sheet.startsWith(GAMEDAY_SHEET_TITLE), house);
    assert.ok(sheet.includes(GAMEDAY_TRAFFIC_TITLE), house);
    assert.ok(sheet.includes(GAMEDAY_TRAFFIC_BODY), house);
    assert.match(sheet, /clear-bag/);
    assert.match(sheet, /kickoff times/);
    assert.match(sheet, /Game-Day & Tournament Logistics Sheet/);
  }
});

test('venues are Google Maps searches without invented prices, phones, addresses, or ratings', () => {
  assert.equal(GAMEDAY_VENUES.length, 6);
  assert.equal(new Set(GAMEDAY_VENUES.map((item) => item.id)).size, GAMEDAY_VENUES.length);

  const lavell = venueById('lavell-edwards-stadium');
  assert.equal(lavell.kind, 'college_stadium_arena');
  assert.equal(lavell.indoor, false);
  assert.equal(lavell.earlyStart, false);
  assert.match(lavell.summary, /football/i);
  assert.equal(lavell.area, 'Provo');

  const marriott = venueById('marriott-center');
  assert.equal(marriott.indoor, true);
  assert.match(marriott.summary, /basketball/i);
  assert.match(marriott.summary, /commencement/i);

  const uccu = venueById('uccu-center');
  assert.equal(uccu.area, 'Orem');
  assert.equal(uccu.indoor, true);
  assert.match(uccu.summary, /Utah Valley University/i);
  assert.match(uccu.summary, /concert/i);

  const lakeside = venueById('lakeside-sports-park');
  assert.equal(lakeside.kind, 'outdoor_tournament_fields');
  assert.equal(lakeside.earlyStart, true);
  assert.match(lakeside.summary, /soccer/i);
  assert.match(lakeside.summary, /lacrosse/i);
  assert.match(lakeside.summary, /Utah Lake/i);

  const art = venueById('art-dye-park');
  assert.equal(art.area, 'American Fork');
  assert.match(art.summary, /baseball/i);
  assert.match(art.summary, /softball/i);
  assert.match(art.summary, /soccer/i);

  const peaks = venueById('peaks-ice-arena');
  assert.equal(peaks.kind, 'indoor_ice_rink');
  assert.equal(peaks.indoor, true);
  assert.equal(peaks.earlyStart, true);
  assert.match(peaks.summary, /hockey/i);
  assert.match(peaks.summary, /figure-skating/i);
  assert.match(peaks.note, /warm rink layers/i);

  for (const item of GAMEDAY_VENUES) {
    assert.equal(item.mapUrl, gamedayMapSearchUrl(item.query));
    assert.equal(item.mapUrl.startsWith('https://www.google.com/maps/search/?api=1&query='), true, item.id);
    assert.deepEqual(gamedayCopyIssues(item.mapUrl), [], item.id);
    assert.deepEqual(gamedayCopyIssues(decodeURIComponent(item.mapUrl)), [], item.id);
    assert.doesNotMatch(item.query, /\d/);
    assert.doesNotMatch(item.name, /\$|\b\d{3}[-.\s]\d{3}|\b\d+\s+[A-Za-z]+\s+(?:Street|St|Avenue|Ave|Road|Rd)\b/);
    assert.doesNotMatch(`${item.summary}\n${item.note}`, /\$|\b\d{1,2}:\d{2}\b|801-|book now|\bstars?\b/i);
    assert.doesNotMatch(item.mapUrl, /\/maps\/dir|query_place_id|destination=/);
    for (const house of GAMEDAY_HOUSES) {
      assert.deepEqual(gamedayAmenityLeaks(house, `${item.summary}\n${item.note}`), [], `${house} ${item.id}`);
    }
  }

  const html = render('river', 10);
  assert.match(html, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /LaVell Edwards Stadium/);
  assert.match(html, /Marriott Center/);
  assert.match(html, /UCCU Center/);
  assert.doesNotMatch(html, /Peaks Ice Arena/);
  assert.doesNotMatch(html, /Lakeside Sports Park/);
  assert.doesNotMatch(html, /Art Dye Park/);

  const sheet = formatGamedaySheet({
    house: 'river',
    month: 10,
    venueIds: GAMEDAY_VENUES.map((item) => item.id),
  });
  const urls = sheet.match(/https?:\/\/\S+/g) ?? [];
  assert.equal(urls.length, GAMEDAY_VENUES.length);
  for (const url of urls) {
    assert.equal(url.startsWith('https://www.google.com/maps/search/?api=1&query='), true, url);
  }
  assert.doesNotMatch(sheet, /801-|\$\d|book now|instantly book|pay now|we will charge/i);
  assert.doesNotMatch(gamedayPublishedText(), /https?:\/\/(?!www\.google\.com\/maps\/search\/\?api=1&query=)\S+/);
});

test('published copy, sheets, and UI source invent no prices, phones, hours, ratings, or booking push', () => {
  assert.ok(gamedayCopyIssues('Call 801-555-0100').includes('phone'));
  assert.ok(gamedayCopyIssues('Email guest@example.com').includes('email'));
  assert.ok(gamedayCopyIssues('Tickets are $12').includes('price'));
  assert.ok(gamedayCopyIssues('That is 15 dollars').includes('price'));
  assert.ok(gamedayCopyIssues('The parking fee is posted at the gate').includes('price'));
  assert.ok(gamedayCopyIssues('Ticket price is listed online').includes('price'));
  assert.ok(gamedayCopyIssues('Book now').includes('booking'));
  assert.ok(gamedayCopyIssues('Instantly book').includes('booking'));
  assert.ok(gamedayCopyIssues('Pay now').includes('booking'));
  assert.ok(gamedayCopyIssues('We will charge the card').includes('booking'));
  assert.ok(gamedayCopyIssues('Door code 4488').includes('secret'));
  assert.ok(gamedayCopyIssues('The wifi password is alpine').includes('secret'));
  assert.ok(gamedayCopyIssues('Open daily at 5:00 AM').includes('hours'));
  assert.ok(gamedayCopyIssues('Kickoff is 7:00 PM').includes('hours'));
  assert.ok(gamedayCopyIssues('4 stars').includes('rating'));
  assert.ok(gamedayCopyIssues('270 East Center Street').includes('address'));
  assert.ok(gamedayCopyIssues('The game is April 12.').includes('date'));

  assert.deepEqual(gamedayCopyIssues(gamedayPublishedText()), []);
  assert.deepEqual(gamedayCopyIssues(uiSource), []);
  assert.doesNotMatch(uiSource, /book now|instantly book|pay now|we will charge|\$\d|801-/i);
  assert.doesNotMatch(uiSource, /HouseSite|HouseListing|StayApp/);

  const venueIds = GAMEDAY_VENUES.map((item) => item.id);
  for (const house of GAMEDAY_HOUSES) {
    const sheet = formatGamedaySheet({
      house,
      month: 1,
      groupSize: 8,
      venueType: 'college_stadium_arena',
      earlyMorning: true,
      indoorOnly: true,
      venueIds,
    });
    assert.deepEqual(gamedayCopyIssues(sheet), [], house);
    assert.deepEqual(gamedayCopyIssues(render(house, 1)), [], `${house} render`);
    assert.doesNotMatch(sheet, /book now|instantly book|pay now|we will charge/i);
    assert.doesNotMatch(render(house, 11), /\$\d|\b\d(?:\.\d)?\s*stars?\b|book now|instantly book|pay now|we will charge/i);
  }
});

test('scrubGamedayNote removes codes, wifi, 801 phones, emails, prices, booking words, and wrong-house amenities', () => {
  const samples = [
    'Call 801-555-0148 tonight.',
    'Text (801) 555-0199.',
    'Email guest@example.com tonight.',
    'Tickets are $12.',
    'That is 15 dollars.',
    'The parking fee is 20 dollars.',
    'Ticket price is listed online.',
    'Door code is 4488.',
    'The Wi-Fi password is alpine.',
    'Book now.',
    'Instantly book a seat.',
    'Pay now for the day.',
    'We will charge the card.',
    'Rated 5 stars.',
    'Kickoff is 7:00 PM.',
    'The game is April 12.',
    'Meet at 100 North Center Street.',
  ];
  for (const sample of samples) {
    const clean = scrubGamedayNote(`Keep the cooler by the door. ${sample}`, 'river');
    assert.match(clean, /Keep the cooler by the door/, sample);
    assert.deepEqual(gamedayCopyIssues(clean), [], sample);
  }

  const river = scrubGamedayNote(
    'Recover in the hot tub. The pool table and arcade are downstairs. Toss a ball in the fenced yard. Refuel at the coffee station.',
    'river',
  );
  assert.match(river, /hot tub/i);
  assert.doesNotMatch(river, /pool table|arcade|fenced yard|coffee station/i);

  const ranch = scrubGamedayNote(
    'Toss a ball in the fenced yard. Use the barrel sauna. Meet at the riverbank. Stage gear in the heated game garage.',
    'ranch',
  );
  assert.match(ranch, /fenced yard/i);
  assert.doesNotMatch(ranch, /sauna|barrel|riverbank|heated game garage/i);

  const lindon = scrubGamedayNote(
    'Air out cleats by the covered porch. Pack swimwear. The hot tub and barrel sauna are on. The game room is open.',
    'lindon',
  );
  assert.match(lindon, /covered porch/i);
  assert.doesNotMatch(lindon, /swimwear|hot tub|sauna|game room/i);

  const together = scrubGamedayNote(
    'Stage gear in the heated game garage. Kick cleats off on the covered porch by the stone fireplace. This stay leaves the Lindon House out.',
    'together',
  );
  assert.match(together, /heated game garage/i);
  assert.match(together, /leaves the Lindon House out/);
  assert.doesNotMatch(together, /covered porch|stone fireplace/i);

  assert.equal(scrubGamedayNote('Refuel at the coffee station.', 'together'), '');
  assert.equal(scrubGamedayNote('Book now.', 'river'), '');
  assert.equal(scrubGamedayNote(null, 'river'), '');
  assert.equal(scrubGamedayNote(12, 'lindon'), '');
  assert.equal(scrubGamedayNote('A'.repeat(900), 'ranch').length, GAMEDAY_NOTE_LIMIT);
  assert.match(scrubGamedayNote('Pack an extra water jug for the sideline.', 'ranch'), /water jug/);
});

test('saved plans stay on one house, survive corrupt JSON, and reset one house only', () => {
  const storage = memoryStorage();
  assert.equal(GAMEDAY_STORAGE_PREFIX, 'uml-utah-gameday-tournaments-v1');
  assert.equal(gamedayStorageKey('river'), 'uml-utah-gameday-tournaments-v1:river');
  assert.equal(gamedayStorageKey('ranch'), 'uml-utah-gameday-tournaments-v1:ranch');
  assert.equal(gamedayStorageKey('lindon'), 'uml-utah-gameday-tournaments-v1:lindon');
  assert.equal(gamedayStorageKey('together'), 'uml-utah-gameday-tournaments-v1:together');
  assert.equal(gamedayStorageKey('nope'), 'uml-utah-gameday-tournaments-v1:together');
  assert.notEqual(gamedayStorageKey('river'), gamedayStorageKey('ranch'));

  saveGamedayPlan(
    storage,
    createGamedayDraft({
      house: 'lindon',
      groupSize: 99,
      season: 'winter_basketball_and_ice_rinks',
      venueType: 'indoor_ice_rink',
      earlyMorning: true,
      indoorOnly: true,
      venueIds: ['peaks-ice-arena', 'fake-venue'],
      note: 'Air out the cleats. Call 801-555-0199.',
    }),
  );
  const lindonKey = gamedayStorageKey('lindon');
  const rawLindon = storage.dump().get(lindonKey) ?? '';
  assert.match(rawLindon, /Air out the cleats/);
  assert.doesNotMatch(rawLindon, /801-/);
  assert.equal(storage.dump().has(gamedayStorageKey('ranch')), false);
  const loadedLindon = loadGamedayPlan(storage, 'lindon', 8);
  assert.equal(loadedLindon.saved, true);
  assert.equal(loadedLindon.draft.house, 'lindon');
  assert.equal(loadedLindon.draft.groupSize, SLEEPS.lindon);
  assert.equal(loadedLindon.draft.season, 'winter_basketball_and_ice_rinks');
  assert.equal(loadedLindon.draft.earlyMorning, true);
  assert.equal(loadedLindon.draft.indoorOnly, true);
  assert.deepEqual(loadedLindon.draft.venueIds, ['peaks-ice-arena']);
  assert.equal(loadedLindon.draft.note, 'Air out the cleats.');

  saveGamedayPlan(storage, createGamedayDraft({ house: 'river', note: 'Canyon crew.', groupSize: 3 }));
  saveGamedayPlan(storage, createGamedayDraft({ house: 'ranch', note: 'Foothill crew.', venueType: 'outdoor_tournament_fields' }));
  assert.match(storage.dump().get(gamedayStorageKey('river')) ?? '', /Canyon crew/);
  assert.match(storage.dump().get(gamedayStorageKey('ranch')) ?? '', /Foothill crew/);
  assert.doesNotMatch(storage.dump().get(gamedayStorageKey('river')) ?? '', /Foothill crew/);
  assert.equal(loadGamedayPlan(storage, 'together', 6).saved, false);

  storage.dump().set(lindonKey, '{');
  assert.equal(loadGamedayPlan(storage, 'lindon', 6).saved, false);
  assert.equal(loadGamedayPlan(storage, 'lindon', 6).draft.season, 'summer_allstar_tournaments_and_camps');
  storage.dump().set(lindonKey, '[]');
  assert.equal(loadGamedayPlan(storage, 'lindon', 1).saved, false);
  storage.dump().set(lindonKey, 'null');
  assert.equal(loadGamedayPlan(storage, 'lindon', 4).saved, false);
  storage.dump().set(lindonKey, JSON.stringify({ v: 2, house: 'lindon', season: 'winter_basketball_and_ice_rinks' }));
  assert.equal(loadGamedayPlan(storage, 'lindon', 4).saved, false);
  storage.dump().set(lindonKey, JSON.stringify({ v: 1, house: 'river', note: 'Wrong house.' }));
  assert.equal(loadGamedayPlan(storage, 'lindon', 4).saved, false);
  assert.doesNotMatch(loadGamedayPlan(storage, 'lindon', 4).draft.note, /Wrong house/);
  storage.dump().set(lindonKey, '   ');
  assert.equal(loadGamedayPlan(storage, 'lindon', 4).saved, false);
  storage.dump().set(lindonKey, 'x'.repeat(GAMEDAY_STORAGE_LIMIT + 1));
  assert.equal(loadGamedayPlan(storage, 'lindon', 4).saved, false);

  storage.dump().set(
    gamedayStorageKey('ranch'),
    JSON.stringify({
      v: 1,
      house: 'ranch',
      earlyMorning: 'true',
      indoorOnly: 1,
      groupSize: '9',
      venueType: 'outdoor_tournament_fields',
      season: 'summer_allstar_tournaments_and_camps',
      note: 'Foothill crew. Call 801-555-0100.',
    }),
  );
  const loose = loadGamedayPlan(storage, 'ranch', 1);
  assert.equal(loose.saved, true);
  assert.equal(loose.draft.earlyMorning, false);
  assert.equal(loose.draft.indoorOnly, false);
  assert.equal(loose.draft.groupSize, 1);
  assert.equal(loose.draft.venueType, 'outdoor_tournament_fields');
  assert.equal(loose.draft.season, 'summer_allstar_tournaments_and_camps');
  assert.equal(loose.draft.note, 'Foothill crew.');

  const broken: GamedayStorage = {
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
  assert.equal(loadGamedayPlan(broken, 'river', 1).saved, false);
  assert.doesNotThrow(() => saveGamedayPlan(broken, createGamedayDraft({ house: 'river' })));
  assert.equal(resetGamedayPlan(broken, 'river', 6).season, 'summer_allstar_tournaments_and_camps');

  saveGamedayPlan(storage, createGamedayDraft({ house: 'river', note: 'Canyon crew stays.' }));
  saveGamedayPlan(storage, createGamedayDraft({ house: 'ranch', note: 'Foothill crew stays.' }));
  resetGamedayPlan(storage, 'river', 10);
  assert.equal(storage.dump().has(gamedayStorageKey('river')), false);
  assert.match(storage.dump().get(gamedayStorageKey('ranch')) ?? '', /Foothill crew stays/);
  assert.equal(loadGamedayPlan(null, 'ranch', 9).saved, false);
});

test('SSR renders all four scopes with the root hook, season, and sleep cap', () => {
  assert.match(uiSource, /data-bot="utah-gameday-tournaments-guide"/);
  assert.match(uiSource, /export type UtahGamedayTournamentsGuideProps/);
  assert.match(uiSource, /house = 'together'/);
  assert.match(uiSource, /export function UtahGamedayTournamentsGuide/);

  const seasons: Record<number, GamedaySeason> = {
    1: 'winter_basketball_and_ice_rinks',
    4: 'spring_soccer_track_and_graduations',
    8: 'summer_allstar_tournaments_and_camps',
    10: 'autumn_football_and_fall_tournaments',
  };
  for (const house of GAMEDAY_HOUSES) {
    const cap = house === 'together' ? SLEEPS_TOGETHER : SLEEPS[house];
    for (const [month, season] of Object.entries(seasons)) {
      const html = render(house, Number(month));
      assert.match(html, /data-bot="utah-gameday-tournaments-guide"/, house);
      assert.match(html, new RegExp(`data-house="${house}"`), house);
      assert.match(html, new RegExp(`data-season="${season}"`), `${house} ${month}`);
      assert.match(html, new RegExp(`data-sleep-cap="${cap}"`), house);
      assert.match(html, /data-group="4"/);
      assert.match(html, /data-bot="gameday-staging"/);
      assert.match(html, /data-bot="gameday-checklist"/);
      assert.match(html, /data-bot="gameday-sheet"/);
      assert.match(html, /data-bot="gameday-traffic-notice"/);
      assert.ok(html.includes(GAMEDAY_TRAFFIC_BODY), house);
    }
    const fallback = render(house);
    assert.match(fallback, /data-season="autumn_football_and_fall_tournaments"/, house);
    assert.match(fallback, new RegExp(`data-sleep-cap="${cap}"`), house);
  }

  assert.match(render('river', 1), /data-venue-type="college_stadium_arena"/);
  assert.match(render('river', 1), /data-early="false"/);
  assert.match(render('river', 1), /data-indoor="false"/);
  assert.match(render('together'), /River House and Ranch House/);
  assert.doesNotMatch(render('together'), /Lindon House, Lindon/);
});

test('venue type, early-morning, and indoor-only filters shape the shortlist', () => {
  assert.deepEqual(
    venuesForPlan('college_stadium_arena', false, false).map((item) => item.id),
    ['lavell-edwards-stadium', 'marriott-center', 'uccu-center'],
  );
  assert.deepEqual(
    venuesForPlan('college_stadium_arena', false, true).map((item) => item.id),
    ['marriott-center', 'uccu-center'],
  );
  assert.deepEqual(venuesForPlan('college_stadium_arena', true, false).map((item) => item.id), []);
  assert.deepEqual(
    venuesForPlan('outdoor_tournament_fields', true, false).map((item) => item.id),
    ['lakeside-sports-park', 'art-dye-park'],
  );
  assert.deepEqual(venuesForPlan('outdoor_tournament_fields', false, true).map((item) => item.id), []);
  assert.deepEqual(venuesForPlan('indoor_ice_rink', true, true).map((item) => item.id), ['peaks-ice-arena']);
  assert.equal(createGamedayDraft({ venueType: 'nope' }).venueType, 'college_stadium_arena');
  assert.equal(createGamedayDraft({ venueType: 'indoor_ice_rink' }).venueType, 'indoor_ice_rink');
  assert.equal(createGamedayDraft({ earlyMorning: 'yes' }).earlyMorning, false);
  assert.equal(createGamedayDraft({ earlyMorning: true, indoorOnly: true }).indoorOnly, true);

  const base = createGamedayDraft({ house: 'ranch', venueType: 'outdoor_tournament_fields', earlyMorning: true });
  assert.equal(toggleGamedayVenue(base, 'nope'), base);
  let draft = toggleGamedayVenue(base, 'art-dye-park');
  draft = toggleGamedayVenue(draft, 'lakeside-sports-park');
  draft = toggleGamedayVenue(draft, 'not-a-venue');
  assert.deepEqual(draft.venueIds, ['lakeside-sports-park', 'art-dye-park']);
  draft = toggleGamedayVenue(draft, 'lakeside-sports-park');
  assert.deepEqual(draft.venueIds, ['art-dye-park']);
  assert.deepEqual(createGamedayDraft({ venueIds: ['peaks-ice-arena', 'nope', 'peaks-ice-arena'] }).venueIds, ['peaks-ice-arena']);

  const earlyKit = buildGamedayKit('river', 4, { earlyMorning: true });
  assert.match(earlyKit.items.join('\n'), /Early-morning team logistics are on/);
  assert.match(earlyKit.items.join('\n'), /heated game garage/i);
  assert.doesNotMatch(buildGamedayKit('river', 4).items.join('\n'), /Early-morning team logistics are on/);
  const indoorKit = buildGamedayKit('ranch', 4, { indoorOnly: true });
  assert.match(indoorKit.items.join('\n'), /Indoor-only is on/);
  assert.match(indoorKit.items.join('\n'), /clear-bag/);

  const sheet = formatGamedaySheet({
    house: 'together',
    month: 1,
    venueType: 'indoor_ice_rink',
    earlyMorning: true,
    indoorOnly: true,
    venueIds: ['peaks-ice-arena', 'lavell-edwards-stadium'],
  });
  assert.match(sheet, /Peaks Ice Arena/);
  assert.match(sheet, /LaVell Edwards Stadium/);
  assert.match(sheet, /Indoor only: on/);
  assert.match(sheet, /Early-morning team logistics: on/);
  assert.match(sheet, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  assert.match(formatGamedaySheet({ house: 'lindon' }), /No venues saved on the shortlist yet/);

  assert.match(uiSource, /data-bot="gameday-early-morning"/);
  assert.match(uiSource, /data-bot="gameday-indoor-only"/);
  assert.match(uiSource, /venuesForPlan/);
  assert.match(uiSource, /toggleGamedayVenue/);
  for (const kind of ['college_stadium_arena', 'outdoor_tournament_fields', 'indoor_ice_rink']) {
    assert.match(uiSource, new RegExp(`gameday-venue-\\$\\{kind\\}|gameday-venue-`));
  }
});

test('stay clocks are the published check-in, check-out, and quiet hours', () => {
  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const line = gamedayStayLine(house);
    const stay = houseStay(house);
    assert.ok(line.includes(stay.checkIn), house);
    assert.ok(line.includes(stay.checkOut), house);
    assert.ok(line.includes(quietHoursSentence(house)), house);
    assert.match(line, /published quiet hours/i);
    assert.equal(line.includes('leaves the Lindon House out'), false);
  }
  const together = gamedayStayLine('together');
  assert.ok(together.includes(houseStay('river').checkIn));
  assert.ok(together.includes(houseStay('river').checkOut));
  assert.ok(together.includes(houseStay('ranch').checkIn));
  assert.ok(together.includes(quietHoursSentence('river')));
  assert.ok(together.includes(quietHoursSentence('ranch')));
  assert.match(together, /leaves the Lindon House out/);
  assert.equal(together.includes(houseStay('lindon').checkIn), true);
  assert.doesNotMatch(gamedayStayLine('river'), /Lindon House/);
  assert.doesNotMatch(gamedayStayLine('ranch'), /Lindon House/);

  for (const house of GAMEDAY_HOUSES) {
    const sheet = formatGamedaySheet({ house, month: 9 });
    const anchor = house === 'together' ? 'river' : house;
    assert.ok(sheet.includes(houseStay(anchor).checkIn), house);
    assert.ok(sheet.includes(quietHoursSentence(anchor)), house);
    assert.ok(sheet.includes(GAMEDAY_TRAFFIC_BODY), house);
    assert.deepEqual(gamedayCopyIssues(sheet), [], house);
    assert.deepEqual(gamedayAmenityLeaks(house, gamedayStayLine(house)), [], house);
  }
});
