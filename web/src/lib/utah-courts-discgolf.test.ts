import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { UtahCourtsDiscgolfGuide } from '../components/UtahCourtsDiscgolfGuide.tsx';
import { quietHoursSentence } from './house-rules.ts';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay.ts';
import {
  COURT_HOUSES,
  COURT_SEASON_GUIDE,
  COURT_VENUES,
  COURTS_DEFAULT_PLAYERS,
  COURTS_DOUBLES_SIDE,
  COURTS_ETIQUETTE_NOTICE,
  COURTS_NOTE_LIMIT,
  COURTS_SHEET_TITLE,
  COURTS_STORAGE_LIMIT,
  COURTS_STORAGE_PREFIX,
  buildCourtKit,
  clampPlayers,
  courtClosed,
  courtsAmenityLeaks,
  courtsCopyIssues,
  courtsLaunchText,
  courtsMapSearchUrl,
  courtsPublishedText,
  courtsSleepCap,
  courtsStayLine,
  courtsStorageKey,
  createCourtsDraft,
  defaultSportForSeason,
  doublesPlan,
  formatCourtsSheet,
  loadCourtsPlan,
  monthToCourtSeason,
  resetCourtsPlan,
  saveCourtsPlan,
  scrubCourtNote,
  toggleCourtVenue,
  venueSeasonNote,
  venuesForSport,
  type CourtsHouseScope,
  type CourtsStorage,
} from './utah-courts-discgolf.ts';

const dir = dirname(fileURLToPath(import.meta.url));
const uiSource = readFileSync(join(dir, '../components/UtahCourtsDiscgolfGuide.tsx'), 'utf8');
const libSource = readFileSync(join(dir, './utah-courts-discgolf.ts'), 'utf8');

function memoryStorage(): CourtsStorage & { dump(): Map<string, string> } {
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

function render(house?: CourtsHouseScope, month?: number): string {
  return renderToStaticMarkup(createElement(UtahCourtsDiscgolfGuide, { house, month }));
}

function venueById(id: string) {
  const found = COURT_VENUES.find((item) => item.id === id);
  assert.ok(found, id);
  return found;
}

test('monthToCourtSeason maps the year and keeps winter alpine disc golf closed', () => {
  for (const month of [11, 12, 1, 2, 3]) {
    assert.equal(monthToCourtSeason(month), 'winter_indoor_pickleball_priority', String(month));
  }
  for (const month of [4, 5]) assert.equal(monthToCourtSeason(month), 'spring_valley_courts_and_foothills', String(month));
  for (const month of [6, 7, 8]) {
    assert.equal(monthToCourtSeason(month), 'summer_early_morning_and_alpine_disc', String(month));
  }
  for (const month of [9, 10]) {
    assert.equal(monthToCourtSeason(month), 'autumn_crisp_courts_and_canyon_disc', String(month));
  }
  for (const month of [undefined, null, 0, 13, -1, 6.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(monthToCourtSeason(month), 'summer_early_morning_and_alpine_disc', String(month));
  }

  assert.equal(createCourtsDraft({ month: 1 }).season, 'winter_indoor_pickleball_priority');
  assert.equal(createCourtsDraft({ month: 1 }).sport, 'pickleball_indoor');
  assert.equal(createCourtsDraft({ month: 4 }).season, 'spring_valley_courts_and_foothills');
  assert.equal(createCourtsDraft({ month: 4 }).sport, 'pickleball_outdoor');
  assert.equal(createCourtsDraft({ month: 8 }).season, 'summer_early_morning_and_alpine_disc');
  assert.equal(createCourtsDraft({ month: 8 }).sport, 'disc_golf');
  assert.equal(createCourtsDraft({ month: 10 }).season, 'autumn_crisp_courts_and_canyon_disc');
  assert.equal(createCourtsDraft({ month: 10 }).sport, 'pickleball_outdoor');
  assert.equal(createCourtsDraft({ month: 7, season: 'winter_indoor_pickleball_priority' }).season, 'winter_indoor_pickleball_priority');
  assert.equal(createCourtsDraft({ month: 1, sport: 'disc_golf' }).sport, 'disc_golf');
  assert.equal(defaultSportForSeason('winter_indoor_pickleball_priority'), 'pickleball_indoor');
  assert.equal(defaultSportForSeason('summer_early_morning_and_alpine_disc'), 'disc_golf');

  const winter = COURT_SEASON_GUIDE.winter_indoor_pickleball_priority.summary;
  assert.match(winter, /Indoor pickleball in Orem is the winter priority/);
  assert.match(winter, /Sundance and Solitude alpine disc golf is closed under winter snowpack/);
  assert.match(winter, /foothill and canyon disc golf is closed/);
  assert.match(COURT_SEASON_GUIDE.spring_valley_courts_and_foothills.summary, /Valley courts and foothill parks/);
  assert.match(COURT_SEASON_GUIDE.spring_valley_courts_and_foothills.summary, /stays closed outside the summer snowmelt window/);
  assert.match(COURT_SEASON_GUIDE.summer_early_morning_and_alpine_disc.summary, /seasonal snowmelt window/);
  assert.match(COURT_SEASON_GUIDE.summer_early_morning_and_alpine_disc.summary, /Confirm resort open dates/);
  assert.match(COURT_SEASON_GUIDE.summer_early_morning_and_alpine_disc.summary, /not guaranteed/);
  assert.doesNotMatch(COURT_SEASON_GUIDE.summer_early_morning_and_alpine_disc.summary, /is closed under winter snowpack/);
  assert.match(COURT_SEASON_GUIDE.autumn_crisp_courts_and_canyon_disc.summary, /Crisp valley courts/);
  assert.match(COURT_SEASON_GUIDE.autumn_crisp_courts_and_canyon_disc.summary, /Treat Sundance and Solitude as closed/);

  const alpine = venueById('sundance-solitude-alpine');
  assert.equal(alpine.summerOnly, true);
  assert.equal(courtClosed(alpine, 'winter_indoor_pickleball_priority'), true);
  assert.equal(courtClosed(alpine, 'spring_valley_courts_and_foothills'), true);
  assert.equal(courtClosed(alpine, 'autumn_crisp_courts_and_canyon_disc'), true);
  assert.equal(courtClosed(alpine, 'summer_early_morning_and_alpine_disc'), false);
  const alpineWinter = venueSeasonNote(alpine, 'winter_indoor_pickleball_priority');
  assert.match(alpineWinter, /Closed under winter snowpack/);
  assert.match(alpineWinter, /summer only/i);
  assert.match(alpineWinter, /Do not plan this round in winter/);
  assert.match(venueSeasonNote(alpine, 'spring_valley_courts_and_foothills'), /Closed outside the summer snowmelt window/);
  assert.match(venueSeasonNote(alpine, 'summer_early_morning_and_alpine_disc'), /snowmelt/i);
  assert.match(venueSeasonNote(alpine, 'summer_early_morning_and_alpine_disc'), /not guaranteed/i);
  assert.doesNotMatch(venueSeasonNote(alpine, 'summer_early_morning_and_alpine_disc'), /\bClosed\b/);
  assert.match(venueSeasonNote(venueById('slate-canyon-disc'), 'winter_indoor_pickleball_priority'), /Closed under winter snowpack/);
  assert.match(venueSeasonNote(venueById('jolleys-ranch-disc'), 'winter_indoor_pickleball_priority'), /Closed under winter snowpack/);
  assert.match(venueSeasonNote(venueById('club-pickleball-orem'), 'winter_indoor_pickleball_priority'), /winter priority/i);
  assert.match(venueSeasonNote(venueById('club-pickleball-orem'), 'winter_indoor_pickleball_priority'), /cold snap/i);
  assert.equal(courtClosed(venueById('club-pickleball-orem'), 'winter_indoor_pickleball_priority'), false);
});

test('player counts clamp to SLEEPS and SLEEPS_TOGETHER, and doubles rotations stay fee-free', () => {
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.equal(courtsSleepCap('together'), SLEEPS_TOGETHER);
  assert.notEqual(courtsSleepCap('together'), SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon);
  assert.equal(courtsSleepCap('river'), SLEEPS.river);
  assert.equal(courtsSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(courtsSleepCap('lindon'), SLEEPS.lindon);
  assert.equal(courtsSleepCap('nope'), SLEEPS_TOGETHER);
  assert.match(libSource, /SLEEPS_TOGETHER/);
  assert.match(libSource, /from '\.\/house-stay'/);
  assert.doesNotMatch(libSource, /return\s+22|return\s+20|return\s+12|sleeps:\s*22/);

  for (const house of ['river', 'ranch', 'lindon'] as const) {
    const cap = SLEEPS[house];
    const kit = buildCourtKit(house, cap + 9, 'pickleball_outdoor');
    assert.equal(kit.players, cap, house);
    assert.equal(kit.sleepCap, cap, house);
    assert.match(kit.items.join('\n'), new RegExp(`${cap} water bottles`), house);
    assert.match(kit.items.join('\n'), new RegExp(`${cap} pairs of sunglasses`), house);
  }

  const together = buildCourtKit('together', SLEEPS_TOGETHER + SLEEPS.lindon, 'tennis_courts');
  assert.equal(together.players, SLEEPS_TOGETHER);
  assert.equal(together.sleepCap, SLEEPS_TOGETHER);
  assert.match(together.items.join('\n'), new RegExp(`${SLEEPS_TOGETHER} water bottles`));
  assert.match(together.items.join('\n'), /leaves the Lindon House out/);

  assert.equal(clampPlayers('ranch', 0), 1);
  assert.equal(clampPlayers('river', -8), 1);
  assert.equal(clampPlayers('lindon', Number.NaN), 1);
  assert.equal(clampPlayers('river', 1.9), 1);
  assert.equal(clampPlayers('river', SLEEPS.river + 0.9), SLEEPS.river);
  assert.equal(buildCourtKit('lindon', 99, 'pickleball_outdoor').players, SLEEPS.lindon);
  assert.equal(buildCourtKit('lindon', Number.NaN, 'pickleball_outdoor').players, 1);
  assert.equal(createCourtsDraft({ house: 'together' }).players, COURTS_DEFAULT_PLAYERS);
  assert.equal(buildCourtKit('ranch', null, 'pickleball_outdoor').players, COURTS_DEFAULT_PLAYERS);

  const four = doublesPlan('ranch', 4, 'pickleball_outdoor');
  assert.equal(four.sideSize, COURTS_DOUBLES_SIDE);
  assert.equal(four.groups, 1);
  assert.equal(four.playing, 4);
  assert.equal(four.waiting, 0);
  assert.match(four.summary, /4 to a court/);
  assert.doesNotMatch(four.summary, /\bfee\b|\$/i);

  const five = doublesPlan('river', 5, 'tennis_courts');
  assert.equal(five.groups, 2);
  assert.equal(five.playing, 4);
  assert.equal(five.waiting, 1);

  const full = doublesPlan('river', SLEEPS.river + 4, 'pickleball_indoor');
  assert.equal(full.players, SLEEPS.river);
  assert.equal(full.groups, Math.ceil(SLEEPS.river / COURTS_DOUBLES_SIDE));
  assert.equal(full.waiting, SLEEPS.river - COURTS_DOUBLES_SIDE);

  const cards = doublesPlan('lindon', 9, 'disc_golf');
  assert.equal(cards.groups, 3);
  assert.equal(cards.waiting, 5);
  assert.match(cards.summary, /disc-golf cards/);
  assert.doesNotMatch(cards.summary, /\bfee\b|\$|book now/i);

  const togetherPlan = doublesPlan('together', SLEEPS_TOGETHER + SLEEPS.lindon, 'pickleball_outdoor');
  assert.equal(togetherPlan.players, SLEEPS_TOGETHER);
});

test('staging and recovery stay on the house that actually has them', () => {
  const river = courtsLaunchText('river');
  assert.match(river, /Provo Canyon/);
  assert.match(river, /heated game garage/i);
  assert.match(river, /paddle bags/i);
  assert.match(river, /disc-golf packs/i);
  assert.match(river, /hot tub/i);
  assert.match(river, /barrel sauna/i);
  assert.match(river, /published canyon quiet hours/i);
  assert.doesNotMatch(river, /fenced yard|pool table|arcade|casita|pergola|covered porch|stone fireplace|brick fireplace|coffee station|Lindon House/i);
  assert.deepEqual(courtsAmenityLeaks('river', river), []);

  const ranch = courtsLaunchText('ranch');
  assert.match(ranch, /Lindon foothills/);
  assert.match(ranch, /pickleball and tennis courts/i);
  assert.match(ranch, /game room/i);
  assert.match(ranch, /pool table/i);
  assert.match(ranch, /arcade/i);
  assert.match(ranch, /fenced yard/i);
  assert.match(ranch, /pergola hot tub/i);
  assert.match(ranch, /brick fireplace/i);
  assert.match(ranch, /detached casita/i);
  assert.doesNotMatch(ranch, /barrel sauna|\bsauna\b|riverbank|riverfront|heated game garage|covered porch|stone fireplace|Lindon House/i);
  assert.deepEqual(courtsAmenityLeaks('ranch', ranch), []);

  const lindon = courtsLaunchText('lindon');
  assert.match(lindon, /Lindon City Park/);
  assert.match(lindon, /Fryer Park/);
  assert.match(lindon, /kitchen and coffee station/i);
  assert.match(lindon, /covered porch/i);
  assert.match(lindon, /fenced yard/i);
  assert.match(lindon, /stone fireplace/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|swimwear|game room|pool table|arcade|riverbank|heated game garage|pergola|casita|brick fireplace/i);
  assert.deepEqual(courtsAmenityLeaks('lindon', lindon), []);

  const together = courtsLaunchText('together');
  assert.match(together, /River House/);
  assert.match(together, /Ranch House/);
  assert.match(together, /leaves the Lindon House out/);
  assert.match(together, /heated game garage/i);
  assert.match(together, /barrel sauna/i);
  assert.match(together, /game room/i);
  assert.match(together, /pool table/i);
  assert.match(together, /arcade/i);
  assert.match(together, /fenced yard/i);
  assert.match(together, /pergola hot tub/i);
  assert.match(together, /brick fireplace/i);
  assert.match(together, /detached casita/i);
  assert.doesNotMatch(together, /covered porch|stone fireplace|coffee station/i);
  assert.deepEqual(courtsAmenityLeaks('together', together), []);

  const riverKit = buildCourtKit('river', 3, 'disc_golf').items.join('\n');
  assert.match(riverKit, /heated game garage/i);
  assert.match(riverKit, /barrel sauna/i);
  assert.match(riverKit, /Swimwear for the hot tub/i);
  assert.doesNotMatch(riverKit, /fenced yard|pool table|arcade|covered porch|coffee station/i);
  assert.equal(buildCourtKit('river', 3, 'disc_golf').includesSauna, true);
  assert.equal(buildCourtKit('river', 3, 'disc_golf').includesHotTub, true);

  const ranchKit = buildCourtKit('ranch', 4, 'pickleball_outdoor');
  assert.equal(ranchKit.includesSauna, false);
  assert.equal(ranchKit.includesHotTub, true);
  assert.match(ranchKit.items.join('\n'), /pool table/i);
  assert.match(ranchKit.items.join('\n'), /arcade/i);
  assert.match(ranchKit.items.join('\n'), /pergola hot tub/i);
  assert.match(ranchKit.items.join('\n'), /detached casita/i);
  assert.match(ranchKit.items.join('\n'), /brick fireplace/i);
  assert.match(ranchKit.items.join('\n'), /fenced yard/i);
  assert.doesNotMatch(ranchKit.items.join('\n'), /\bsauna\b|heated game garage|riverfront/i);

  const lindonKit = buildCourtKit('lindon', 2, 'pickleball_indoor');
  assert.equal(lindonKit.includesSwimwear, false);
  assert.equal(lindonKit.includesHotTub, false);
  assert.equal(lindonKit.includesSauna, false);
  const lindonGear = lindonKit.items.join('\n');
  assert.match(lindonGear, /covered porch/i);
  assert.match(lindonGear, /stone fireplace/i);
  assert.match(lindonGear, /coffee station/i);
  assert.match(lindonGear, /fenced yard/i);
  assert.doesNotMatch(lindonGear, /swimwear|hot tub|sauna|game room|pool table|arcade/i);
  assert.doesNotMatch(buildCourtKit('lindon', 2, 'disc_golf').items.join('\n'), /swimwear|hot tub|sauna/i);
  assert.doesNotMatch(buildCourtKit('lindon', 2, 'tennis_courts').items.join('\n'), /swimwear|hot tub|sauna|game room/i);

  const riverHtml = render('river', 7);
  assert.match(riverHtml, /heated game garage/i);
  assert.match(riverHtml, /barrel sauna/i);
  assert.match(riverHtml, /data-bot="utah-courts-discgolf-guide"/);
  assert.doesNotMatch(riverHtml, /pool table|arcade|fenced yard|covered porch|pergola|\bcasita\b|brick fireplace|coffee station/i);

  const ranchHtml = render('ranch', 7);
  assert.match(ranchHtml, /fenced yard/i);
  assert.match(ranchHtml, /pergola hot tub/i);
  assert.match(ranchHtml, /detached casita/i);
  assert.match(ranchHtml, /pool table/i);
  assert.match(ranchHtml, /arcade/i);
  assert.match(ranchHtml, /brick fireplace/i);
  assert.doesNotMatch(ranchHtml, /\bsauna\b|riverbank|riverfront|heated game garage|covered porch|stone fireplace/i);

  const lindonHtml = render('lindon', 7);
  assert.match(lindonHtml, /covered porch/i);
  assert.match(lindonHtml, /stone fireplace/i);
  assert.match(lindonHtml, /coffee station/i);
  assert.match(lindonHtml, /Fryer Park/i);
  assert.doesNotMatch(lindonHtml, /hot tub|sauna|swimwear|game room|pool table|arcade|heated game garage|pergola|\bcasita\b/i);

  const togetherHtml = render('together', 7);
  assert.match(togetherHtml, /leaves the Lindon House out/);
  assert.match(togetherHtml, /barrel sauna/i);
  assert.match(togetherHtml, /pergola hot tub/i);
  assert.match(togetherHtml, /pool table/i);
  assert.doesNotMatch(togetherHtml, /covered porch|stone fireplace|coffee station/i);
});

test('court etiquette, altitude UV, and seasonal notice is in every render and every sheet', () => {
  assert.match(COURTS_ETIQUETTE_NOTICE, /paddle-rack rotation etiquette/i);
  assert.match(COURTS_ETIQUETTE_NOTICE, /city light curfews/i);
  assert.match(COURTS_ETIQUETTE_NOTICE, /dry mountain air/i);
  assert.match(COURTS_ETIQUETTE_NOTICE, /high-elevation UV/i);
  assert.match(COURTS_ETIQUETTE_NOTICE, /extra water/i);
  assert.match(COURTS_ETIQUETTE_NOTICE, /sunglasses/i);
  assert.match(COURTS_ETIQUETTE_NOTICE, /non-marking court shoes/i);
  assert.match(COURTS_ETIQUETTE_NOTICE, /winter snowpack/i);
  assert.match(COURTS_ETIQUETTE_NOTICE, /verify live course and indoor-club hours/i);
  assert.doesNotMatch(COURTS_ETIQUETTE_NOTICE, /['&<>]/);

  for (const house of COURT_HOUSES) {
    for (const month of [1, 4, 7, 10, 11]) {
      const html = render(house, month);
      assert.ok(html.includes(COURTS_ETIQUETTE_NOTICE), `${house} ${month} notice`);
      assert.match(html, /data-bot="courts-etiquette-notice"/);
    }
    const sheet = formatCourtsSheet({ house, month: 2, players: 3 });
    assert.ok(sheet.includes(COURTS_ETIQUETTE_NOTICE), house);
    assert.match(sheet, new RegExp(COURTS_SHEET_TITLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(sheet, /paddle-rack rotation etiquette/i);
    assert.match(sheet, /high-elevation UV/i);
    assert.match(sheet, /winter snowpack/i);
    assert.match(sheet, /city light curfews/i);
  }
});

test('venues are Google Maps searches without addresses, phones, or prices', () => {
  assert.equal(COURT_VENUES.length, 6);
  assert.equal(new Set(COURT_VENUES.map((item) => item.id)).size, COURT_VENUES.length);
  const names = COURT_VENUES.map((item) => item.name).join('\n');
  assert.match(names, /Lindon City Park & Fryer Park Pickleball \/ Tennis Courts/);
  assert.match(names, /Club Pickleball USA/);
  assert.match(names, /Indoor Weather Backup/);
  assert.match(names, /Rock Canyon Park & Bicentennial Park/);
  assert.match(names, /Slate Canyon Park Disc Golf Course/);
  assert.match(names, /Jolley's Ranch Disc Golf Course/);
  assert.match(names, /Hobble Creek Canyon/);
  assert.match(names, /Sundance \/ Solitude Mountain Alpine Disc Golf/);
  assert.match(names, /Summer Only/);

  const lindon = venueById('lindon-city-fryer');
  assert.deepEqual(lindon.sports, ['pickleball_outdoor', 'tennis_courts']);
  assert.equal(lindon.weatherProof, false);
  const club = venueById('club-pickleball-orem');
  assert.equal(club.weatherProof, true);
  assert.deepEqual(club.sports, ['pickleball_indoor']);
  assert.match(club.summary, /cold snap/i);
  assert.match(club.summary, /midday heat/i);
  assert.match(club.summary, /rainy afternoon/i);
  assert.match(club.note, /court booking and guest rules/i);
  const rock = venueById('rock-canyon-bicentennial');
  assert.match(rock.summary, /mouth of Provo Canyon/i);
  const slate = venueById('slate-canyon-disc');
  assert.match(slate.summary, /Utah Valley/i);
  assert.match(slate.note, /trail shoes/i);
  assert.equal(slate.snowpack, true);
  const jolley = venueById('jolleys-ranch-disc');
  assert.match(jolley.summary, /wooded/i);
  assert.match(jolley.note, /canyon snow/i);
  const alpine = venueById('sundance-solitude-alpine');
  assert.match(alpine.note, /snowmelt operation only/i);
  assert.match(alpine.note, /Confirm resort open dates/i);

  for (const item of COURT_VENUES) {
    assert.equal(item.mapUrl, courtsMapSearchUrl(item.query));
    assert.equal(item.mapUrl.startsWith('https://www.google.com/maps/search/?api=1&query='), true);
    assert.deepEqual(courtsCopyIssues(item.mapUrl), [], item.id);
    assert.deepEqual(courtsCopyIssues(decodeURIComponent(item.mapUrl)), [], item.id);
    assert.doesNotMatch(item.query, /\d/);
    assert.doesNotMatch(item.name, /\$|\b\d{3}[-.\s]\d{3}|\b\d+\s+[A-Za-z]+\s+(?:Street|St|Avenue|Ave|Road|Rd)\b/);
    assert.doesNotMatch(item.mapUrl, /\/maps\/dir|query_place_id|destination=/);
    assert.doesNotMatch(`${item.summary} ${item.note}`, /\bfee\b|\$\d|801-|book now|\bstars?\b/i);
  }

  const html = render('ranch', 4);
  assert.match(html, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&amp;query=/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /Fryer Park/);
  assert.match(html, /Bicentennial Park/);
  const sheet = formatCourtsSheet({
    house: 'river',
    month: 1,
    sport: 'disc_golf',
    venueIds: ['sundance-solitude-alpine', 'slate-canyon-disc'],
  });
  assert.match(sheet, /https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  assert.match(sheet, /Closed under winter snowpack/);
  assert.doesNotMatch(sheet, /801-|\$\d|book now/i);
});

test('published copy, sheets, and UI source invent no fees, phones, hours, ratings, or booking push', () => {
  assert.ok(courtsCopyIssues('Call 801-555-0100').includes('phone'));
  assert.ok(courtsCopyIssues('Text 801-').includes('phone'));
  assert.ok(courtsCopyIssues('Email guest@example.com').includes('email'));
  assert.ok(courtsCopyIssues('Day pass is $12').includes('price'));
  assert.ok(courtsCopyIssues('That is 15 dollars').includes('price'));
  assert.ok(courtsCopyIssues('Court fee is five').includes('fee'));
  assert.ok(courtsCopyIssues('Book now').includes('booking'));
  assert.ok(courtsCopyIssues('Instantly book').includes('booking'));
  assert.ok(courtsCopyIssues('Pay now').includes('booking'));
  assert.ok(courtsCopyIssues('We will charge the card').includes('booking'));
  assert.ok(courtsCopyIssues('Door code 4488').includes('secret'));
  assert.ok(courtsCopyIssues('The wifi password is alpine').includes('secret'));
  assert.ok(courtsCopyIssues('Open daily at 5:00 AM').includes('hours'));
  assert.ok(courtsCopyIssues('Lights shut off at 10:00').includes('hours'));
  assert.ok(courtsCopyIssues('4 stars').includes('rating'));
  assert.ok(courtsCopyIssues('270 East Center Street').includes('address'));

  assert.deepEqual(courtsCopyIssues(courtsPublishedText()), []);
  assert.deepEqual(courtsCopyIssues(uiSource), []);
  assert.doesNotMatch(uiSource, /book now|instantly book|pay now|we will charge|\$\d|801-/i);
  assert.doesNotMatch(libSource, /book now|instantly book|pay now|we will charge/i);

  const venueIds = COURT_VENUES.map((item) => item.id);
  for (const house of COURT_HOUSES) {
    const sheet = formatCourtsSheet({
      house,
      month: 1,
      players: 8,
      sport: 'pickleball_outdoor',
      weatherProof: false,
      venueIds,
    });
    assert.deepEqual(courtsCopyIssues(sheet), [], house);
    assert.deepEqual(courtsCopyIssues(render(house, 1)), [], `${house} render`);
    assert.doesNotMatch(sheet, /book now|instantly book|pay now|we will charge/i);
    assert.doesNotMatch(render(house, 11), /\$\d|\b\d(?:\.\d)?\s*stars?\b|book now|instantly book|pay now|we will charge|\bfee\b/i);
  }
});

test('scrubCourtNote removes codes, wifi, 801 phones, emails, prices, booking words, and wrong-house amenities', () => {
  const samples = [
    'Call 801-555-0148 tonight.',
    'Text (801) 555-0199.',
    'Reach me at 801- tomorrow.',
    'Email guest@example.com tonight.',
    'Day pass is $12.',
    'That is 15 dollars.',
    'The court fee is five.',
    'Door code is 4488.',
    'The Wi-Fi password is alpine.',
    'Book now.',
    'Instantly book a court.',
    'Pay now for the day.',
    'We will charge the card.',
    'Rated 5 stars.',
    'Lights shut off at 10:00.',
  ];
  for (const sample of samples) {
    const clean = scrubCourtNote(`Bring extra water. ${sample}`, 'river');
    assert.match(clean, /Bring extra water/, sample);
    assert.deepEqual(courtsCopyIssues(clean), [], sample);
  }

  const river = scrubCourtNote(
    'Soak in the hot tub. The pool table and arcade are downstairs. Stretch on the fenced yard. Refuel at the coffee station.',
    'river',
  );
  assert.match(river, /hot tub/i);
  assert.doesNotMatch(river, /pool table|arcade|fenced yard|coffee station/i);

  const ranch = scrubCourtNote(
    'Stretch on the fenced yard. Use the barrel sauna. Meet at the riverbank. Stage shoes in the heated game garage.',
    'ranch',
  );
  assert.match(ranch, /fenced yard/i);
  assert.doesNotMatch(ranch, /sauna|riverbank|heated game garage/i);

  const lindon = scrubCourtNote(
    'Cool down on the covered porch. The hot tub and barrel sauna are on. The game room is open. Pack swimwear. Meet at the riverbank.',
    'lindon',
  );
  assert.match(lindon, /covered porch/i);
  assert.doesNotMatch(lindon, /hot tub|sauna|game room|swimwear|riverbank/i);

  const together = scrubCourtNote(
    'Stage bags in the heated game garage. Kick them off on the covered porch by the stone fireplace. This stay leaves the Lindon House out.',
    'together',
  );
  assert.match(together, /heated game garage/i);
  assert.match(together, /leaves the Lindon House out/);
  assert.doesNotMatch(together, /covered porch|stone fireplace/i);

  assert.equal(scrubCourtNote('Book now.', 'river'), '');
  assert.equal(scrubCourtNote(null, 'river'), '');
  assert.equal(scrubCourtNote(12, 'lindon'), '');
  assert.equal(scrubCourtNote('A'.repeat(900), 'ranch').length, COURTS_NOTE_LIMIT);
  assert.match(scrubCourtNote('Carry extra water and sunglasses.', 'ranch'), /sunglasses/);
});

test('saved plans stay on one house, survive corrupt JSON, and reset one house only', () => {
  const storage = memoryStorage();
  assert.equal(courtsStorageKey('river'), `${COURTS_STORAGE_PREFIX}:river`);
  assert.equal(courtsStorageKey('together'), `${COURTS_STORAGE_PREFIX}:together`);
  assert.equal(courtsStorageKey('nope'), `${COURTS_STORAGE_PREFIX}:together`);
  assert.notEqual(courtsStorageKey('river'), courtsStorageKey('ranch'));
  assert.notEqual(courtsStorageKey('lindon'), courtsStorageKey('together'));

  saveCourtsPlan(
    storage,
    createCourtsDraft({
      house: 'lindon',
      players: 99,
      season: 'winter_indoor_pickleball_priority',
      sport: 'pickleball_indoor',
      weatherProof: true,
      venueIds: ['club-pickleball-orem', 'fake-venue'],
      note: 'Porch is clear. Call 801-555-0148.',
    }),
  );
  const lindon = loadCourtsPlan(storage, 'lindon', 7);
  assert.equal(lindon.saved, true);
  assert.equal(lindon.draft.house, 'lindon');
  assert.equal(lindon.draft.players, SLEEPS.lindon);
  assert.equal(lindon.draft.season, 'winter_indoor_pickleball_priority');
  assert.equal(lindon.draft.sport, 'pickleball_indoor');
  assert.equal(lindon.draft.weatherProof, true);
  assert.deepEqual(lindon.draft.venueIds, ['club-pickleball-orem']);
  assert.match(lindon.draft.note, /Porch is clear/);
  assert.doesNotMatch(lindon.draft.note, /801/);

  saveCourtsPlan(
    storage,
    createCourtsDraft({
      house: 'river',
      players: 2,
      season: 'summer_early_morning_and_alpine_disc',
      sport: 'disc_golf',
      venueIds: ['slate-canyon-disc'],
      note: 'Garage is clear.',
    }),
  );
  assert.deepEqual(loadCourtsPlan(storage, 'lindon', 7).draft.venueIds, ['club-pickleball-orem']);
  assert.deepEqual(loadCourtsPlan(storage, 'river', 3).draft.venueIds, ['slate-canyon-disc']);
  assert.equal(loadCourtsPlan(storage, 'river', 3).draft.season, 'summer_early_morning_and_alpine_disc');
  assert.match(loadCourtsPlan(storage, 'river', 3).draft.note, /Garage is clear/);

  storage.setItem(courtsStorageKey('ranch'), '{');
  const broken = loadCourtsPlan(storage, 'ranch', 8);
  assert.equal(broken.saved, false);
  assert.equal(broken.draft.season, 'summer_early_morning_and_alpine_disc');
  assert.equal(broken.draft.sport, 'disc_golf');
  assert.equal(broken.draft.players, COURTS_DEFAULT_PLAYERS);
  assert.equal(broken.draft.weatherProof, false);
  assert.deepEqual(broken.draft.venueIds, []);
  assert.deepEqual(loadCourtsPlan(storage, 'lindon', 1).draft.venueIds, ['club-pickleball-orem']);

  storage.setItem(courtsStorageKey('ranch'), '[]');
  assert.equal(loadCourtsPlan(storage, 'ranch', 4).saved, false);
  storage.setItem(courtsStorageKey('ranch'), 'null');
  assert.equal(loadCourtsPlan(storage, 'ranch', 4).saved, false);
  storage.setItem(courtsStorageKey('ranch'), '   ');
  assert.equal(loadCourtsPlan(storage, 'ranch', 4).saved, false);
  storage.setItem(courtsStorageKey('ranch'), 'x'.repeat(COURTS_STORAGE_LIMIT + 1));
  assert.equal(loadCourtsPlan(storage, 'ranch', 4).saved, false);
  storage.setItem(
    courtsStorageKey('river'),
    JSON.stringify({
      v: 1,
      house: 'lindon',
      venueIds: ['club-pickleball-orem'],
      players: 2,
      season: 'winter_indoor_pickleball_priority',
      sport: 'pickleball_indoor',
      weatherProof: false,
      note: '',
    }),
  );
  assert.equal(loadCourtsPlan(storage, 'river', 6).saved, false);
  assert.equal(loadCourtsPlan(storage, 'river', 6).draft.season, 'summer_early_morning_and_alpine_disc');
  assert.deepEqual(loadCourtsPlan(storage, 'lindon', 1).draft.venueIds, ['club-pickleball-orem']);

  storage.setItem(
    courtsStorageKey('ranch'),
    JSON.stringify({
      v: 2,
      house: 'ranch',
      players: 3,
      season: 'autumn_crisp_courts_and_canyon_disc',
      sport: 'tennis_courts',
      weatherProof: false,
      venueIds: [],
      note: 'stale',
    }),
  );
  assert.equal(loadCourtsPlan(storage, 'ranch', 9).saved, false);
  assert.equal(loadCourtsPlan(storage, 'ranch', 9).draft.season, 'autumn_crisp_courts_and_canyon_disc');

  const throwing: CourtsStorage = {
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
  assert.equal(loadCourtsPlan(throwing, 'ranch', 5).saved, false);
  assert.equal(loadCourtsPlan(throwing, 'ranch', 5).draft.season, 'spring_valley_courts_and_foothills');
  saveCourtsPlan(throwing, createCourtsDraft({ house: 'ranch', players: 3 }));
  assert.equal(resetCourtsPlan(throwing, 'ranch', 5).players, COURTS_DEFAULT_PLAYERS);
  assert.equal(loadCourtsPlan(null, 'lindon', 1).saved, false);

  const resetStorage = memoryStorage();
  saveCourtsPlan(
    resetStorage,
    createCourtsDraft({ house: 'river', note: 'Keep the river note.', venueIds: ['slate-canyon-disc'] }),
  );
  saveCourtsPlan(
    resetStorage,
    createCourtsDraft({ house: 'ranch', note: 'Keep the ranch note.', season: 'autumn_crisp_courts_and_canyon_disc' }),
  );
  const cleared = resetCourtsPlan(resetStorage, 'river', 7);
  assert.equal(cleared.note, '');
  assert.equal(cleared.season, 'summer_early_morning_and_alpine_disc');
  assert.equal(resetStorage.dump().has(courtsStorageKey('river')), false);
  assert.equal(loadCourtsPlan(resetStorage, 'ranch', 7).draft.season, 'autumn_crisp_courts_and_canyon_disc');
  assert.match(loadCourtsPlan(resetStorage, 'ranch', 7).draft.note, /ranch note/);
});

test('SSR renders all four scopes with the root hook, season, and sleep cap', () => {
  const months = [
    [1, 'winter_indoor_pickleball_priority', 'pickleball_indoor'],
    [4, 'spring_valley_courts_and_foothills', 'pickleball_outdoor'],
    [7, 'summer_early_morning_and_alpine_disc', 'disc_golf'],
    [10, 'autumn_crisp_courts_and_canyon_disc', 'pickleball_outdoor'],
  ] as const;
  for (const house of COURT_HOUSES) {
    for (const [month, season, sport] of months) {
      const html = render(house, month);
      assert.match(html, /data-bot="utah-courts-discgolf-guide"/, house);
      assert.match(html, new RegExp(`data-house="${house}"`), `${house} ${season}`);
      assert.match(html, new RegExp(`data-season="${season}"`), `${house} ${month}`);
      assert.match(html, new RegExp(`data-sport="${sport}"`), `${house} ${month}`);
      assert.match(html, /data-weather-proof="no"/);
      assert.match(html, /data-bot="courts-etiquette-notice"/);
      assert.match(html, /data-bot="courts-sheet"/);
      assert.match(html, /Disc Golf Sheet/);
      assert.ok(html.includes(COURTS_ETIQUETTE_NOTICE), house);
    }
  }
  assert.match(render('river'), new RegExp(`data-sleep-cap="${SLEEPS.river}"`));
  assert.match(render('ranch'), new RegExp(`data-sleep-cap="${SLEEPS.ranch}"`));
  assert.match(render('lindon'), new RegExp(`data-sleep-cap="${SLEEPS.lindon}"`));
  assert.match(render('together'), new RegExp(`data-sleep-cap="${SLEEPS_TOGETHER}"`));
  assert.doesNotMatch(render('together'), new RegExp(`data-sleep-cap="${SLEEPS.river + SLEEPS.ranch + SLEEPS.lindon}"`));
  assert.match(render(), /data-house="together"/);
  assert.match(render(), /data-season="summer_early_morning_and_alpine_disc"/);
  assert.match(render(), /data-sport="disc_golf"/);
  assert.match(render(), new RegExp(`data-players="${COURTS_DEFAULT_PLAYERS}"`));
  assert.match(uiSource, /data-bot="utah-courts-discgolf-guide"/);
});

test('sport filter, weather-proof toggle, and shortlist shape the sheet and the kit', () => {
  assert.equal(venuesForSport('pickleball_outdoor').length, 2);
  assert.equal(venuesForSport('pickleball_indoor').length, 1);
  assert.equal(venuesForSport('tennis_courts').length, 2);
  assert.equal(venuesForSport('disc_golf').length, 3);
  assert.equal(venuesForSport('pickleball_indoor', true).length, 1);
  assert.equal(venuesForSport('pickleball_outdoor', true).length, 0);
  assert.equal(venuesForSport('tennis_courts', true).length, 0);
  assert.equal(venuesForSport('disc_golf', true).length, 0);
  assert.equal(venuesForSport('nope').length, 2);
  assert.match(venuesForSport('pickleball_indoor')[0]?.name ?? '', /Club Pickleball USA/);
  assert.match(venuesForSport('disc_golf', true).map((item) => item.name).join('\n'), /^$/);
  const outdoorNames = venuesForSport('pickleball_outdoor')
    .map((item) => item.name)
    .join('\n');
  assert.match(outdoorNames, /Fryer Park/);
  assert.match(outdoorNames, /Bicentennial/);

  const lindonIndoor = buildCourtKit('lindon', 2, 'pickleball_indoor');
  assert.match(lindonIndoor.items.join('\n'), /pickleball paddles/i);
  assert.match(lindonIndoor.items.join('\n'), /Non-marking court shoes/i);
  assert.doesNotMatch(lindonIndoor.items.join('\n'), /swimwear|hot tub|sauna/i);
  const discs = buildCourtKit('ranch', 2, 'disc_golf');
  assert.match(discs.items.join('\n'), /disc-golf discs/i);
  assert.match(discs.items.join('\n'), /Sturdy trail shoes/i);
  assert.doesNotMatch(discs.items.join('\n'), /Non-marking court shoes/i);
  assert.doesNotMatch(discs.items.join('\n'), /\bsauna\b/i);

  const base = createCourtsDraft({ house: 'river', month: 7, sport: 'disc_golf' });
  const saved = toggleCourtVenue(toggleCourtVenue(base, 'jolleys-ranch-disc'), 'slate-canyon-disc');
  assert.deepEqual(saved.venueIds, ['slate-canyon-disc', 'jolleys-ranch-disc']);
  assert.deepEqual(toggleCourtVenue(saved, 'not-a-course').venueIds, saved.venueIds);
  assert.deepEqual(toggleCourtVenue(saved, 'slate-canyon-disc').venueIds, ['jolleys-ranch-disc']);

  const sheet = formatCourtsSheet({
    house: 'ranch',
    month: 5,
    sport: 'disc_golf',
    weatherProof: false,
    venueIds: ['jolleys-ranch-disc'],
    players: 3,
  });
  assert.match(sheet, /Disc golf/);
  assert.match(sheet, /Jolley's Ranch/);
  assert.match(sheet, /Spring/);
  assert.match(sheet, /3 players/);
  assert.equal(sheet.includes('No courts or courses saved yet.'), false);
  assert.match(formatCourtsSheet({ house: 'river', month: 7 }).trim(), /No courts or courses saved yet/);

  const winterIndoor = formatCourtsSheet({
    house: 'together',
    month: 1,
    weatherProof: true,
    venueIds: ['club-pickleball-orem'],
  });
  assert.match(winterIndoor, /Weather-proof only: yes/);
  assert.match(winterIndoor, /Club Pickleball USA/);
  assert.match(winterIndoor, /winter priority/i);
  assert.match(render('lindon', 1), /Club Pickleball USA/);
  assert.match(render('lindon', 1), /Indoor pickleball in Orem is the winter priority/);
  assert.match(render('river', 7), /seasonal snowmelt window/);
  assert.match(render('river', 7), /Sundance \/ Solitude|Sundance/);
});

test('stay clocks are the published check-in, check-out, and quiet hours', () => {
  assert.equal(quietHoursSentence('river'), quietHoursSentence('ranch'));
  assert.equal(quietHoursSentence('river'), quietHoursSentence('lindon'));
  assert.match(quietHoursSentence('river'), /Quiet hours/);
  assert.match(quietHoursSentence('river'), /\b10 PM\b/);
  assert.match(quietHoursSentence('river'), /\b6 AM\b/);
  assert.equal(houseStay('river').checkIn, houseStay('ranch').checkIn);
  assert.equal(houseStay('river').checkIn, houseStay('lindon').checkIn);
  assert.equal(houseStay('river').checkOut, houseStay('ranch').checkOut);
  assert.equal(houseStay('river').checkOut, houseStay('lindon').checkOut);

  for (const id of ['river', 'ranch', 'lindon'] as const) {
    const stay = houseStay(id);
    const line = courtsStayLine(id);
    assert.ok(line.includes(stay.checkIn), id);
    assert.ok(line.includes(stay.checkOut), id);
    assert.ok(line.includes(quietHoursSentence(id)), id);
    assert.match(line, /published quiet hours|published canyon quiet hours/);
    assert.match(line, /published check-out/);
    assert.deepEqual(courtsCopyIssues(line), [], id);
    assert.ok(render(id, 6).includes(stay.checkIn), id);
    assert.ok(render(id, 6).includes(quietHoursSentence(id)), id);
    assert.ok(formatCourtsSheet({ house: id, month: 6 }).includes(stay.checkOut), id);
  }

  const together = courtsStayLine('together');
  assert.ok(together.includes(houseStay('river').checkIn));
  assert.ok(together.includes(houseStay('ranch').checkOut));
  assert.ok(together.includes(quietHoursSentence('river')));
  assert.match(together, /River House/);
  assert.match(together, /Ranch House/);
  assert.doesNotMatch(together, /Lindon House/);
  assert.deepEqual(courtsCopyIssues(together), []);
  assert.ok(render('together', 8).includes(houseStay('river').checkIn));
  assert.ok(formatCourtsSheet({ house: 'together', month: 8 }).includes(quietHoursSentence('ranch')));
});

test('winter UI spotlights indoor Orem pickleball and does not treat alpine disc as open', () => {
  for (const house of COURT_HOUSES) {
    const winter = render(house, 1);
    assert.match(winter, /data-sport="pickleball_indoor"/, house);
    assert.match(winter, /Club Pickleball USA/, house);
    assert.match(winter, /Indoor pickleball in Orem is the winter priority/, house);
    assert.match(winter, /Sundance and Solitude alpine disc golf is closed under winter snowpack/, house);
    assert.match(winter, /data-bot="courts-etiquette-notice"/, house);
    const summer = render(house, 7);
    assert.match(summer, /data-sport="disc_golf"/, house);
    assert.match(summer, /Alpine disc golf is in its seasonal snowmelt window/, summer);
    assert.match(summer, /A clear course is not guaranteed/, house);
    assert.match(summer, /Confirm resort open dates/, house);
    assert.doesNotMatch(summer, /is closed under winter snowpack/, house);
    assert.match(summer, /data-closed="no"/, house);
  }

  const winterDisc = formatCourtsSheet({
    house: 'river',
    month: 12,
    sport: 'disc_golf',
    venueIds: ['sundance-solitude-alpine', 'jolleys-ranch-disc', 'slate-canyon-disc'],
  });
  assert.match(winterDisc, /Closed under winter snowpack/);
  assert.match(winterDisc, /summer only/i);
  assert.match(winterDisc, /Do not plan this round in winter/);
  assert.match(winterDisc, /Closed for this season until a live check says otherwise/);
  assert.doesNotMatch(winterDisc, /In season for a live check/);

  const summerDisc = formatCourtsSheet({
    house: 'ranch',
    month: 7,
    sport: 'disc_golf',
    venueIds: ['sundance-solitude-alpine'],
  });
  assert.match(summerDisc, /Seasonal snowmelt window/);
  assert.match(summerDisc, /not guaranteed/);
  assert.match(summerDisc, /In season for a live check/);
  assert.doesNotMatch(summerDisc, /Closed for this season/);
});
