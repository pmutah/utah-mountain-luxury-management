import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { propertyShareUrl } from '../content/properties.ts';
import { CANYON_PINS } from './canyon-map.ts';
import { houseProfile } from './house-catalog.ts';
import { eventHoldLine, quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  GUEST_REPLY_SCENARIOS,
  composeGuestReply,
  directHousePath,
  galleryShareLink,
  publishedEvChargers,
  publishedTogetherSleeps,
  replySafetyIssues,
  visibleReplyHouses,
} from './guest-replies.ts';

const HOUSES = ['river', 'ranch', 'lindon'] as const;
const SOURCE = readFileSync(new URL('./guest-replies.ts', import.meta.url), 'utf8');

function blobOf(reply: ReturnType<typeof composeGuestReply>): string {
  return [reply.body, reply.galleryUrl, reply.housePageUrl, ...reply.galleryUrls, ...reply.housePageUrls].join('\n');
}

test('eight inquiry scenarios are the public set', () => {
  assert.deepEqual(
    [...GUEST_REPLY_SCENARIOS],
    [
      'reunion-compound',
      'river-wings',
      'sundance-ski',
      'wedding-lodging',
      'direct-savings',
      'ev-and-parking',
      'accessibility-main-floor',
      'early-late-request',
    ],
  );
});

test('together sleep count is derived from the published house figures', () => {
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  assert.equal(publishedTogetherSleeps(), SLEEPS_TOGETHER);
  assert.match(SOURCE, /SLEEPS_TOGETHER/);
  assert.doesNotMatch(SOURCE, /Together they sleep \d+/);
  const reply = composeGuestReply({ house: 'ranch', scenario: 'reunion-compound', tone: 'concise' });
  assert.match(reply.body, new RegExp(`The River House sleeps ${SLEEPS.river}`));
  assert.match(reply.body, new RegExp(`The Ranch House sleeps ${SLEEPS.ranch}`));
  assert.match(reply.body, new RegExp(`Together they sleep ${SLEEPS_TOGETHER}`));
  assert.doesNotMatch(reply.body, new RegExp(`Together they sleep ${SLEEPS.lindon}\\b`));
});

test('river wings are read from RIVER_UNIT_DETAIL', () => {
  assert.match(SOURCE, /RIVER_UNIT_DETAIL/);
  const reply = composeGuestReply({ house: 'river', scenario: 'river-wings', tone: 'warm' });
  let sum = 0;
  for (const unit of RIVER_UNIT_DETAIL) {
    sum += unit.sleeps;
    assert.match(reply.body, new RegExp(`${unit.name} sleeps ${unit.sleeps}`));
    assert.match(reply.body, new RegExp(String(unit.bedrooms)));
    assert.match(reply.body, new RegExp(String(unit.beds)));
    assert.match(reply.body, new RegExp(String(unit.baths)));
  }
  assert.equal(sum, SLEEPS.river);
  assert.match(reply.body, new RegExp(`The wings together sleep ${sum}`));
  const garage = RIVER_UNIT_DETAIL.find((unit) => unit.id === 'garage-suite');
  assert.ok(garage);
  const overflow = composeGuestReply({
    house: 'river',
    scenario: 'river-wings',
    partySize: garage.sleeps + 1,
  });
  assert.match(overflow.body, new RegExp(`larger than ${garage.name}`));
  const ranch = composeGuestReply({ house: 'ranch', scenario: 'river-wings', tone: 'concise' });
  assert.match(ranch.body, /The Ranch House is one house/);
  assert.match(ranch.body, /River Garage Suite/);
});

test('EV chargers stay on the River House catalog line', () => {
  const listed = publishedEvChargers('river');
  const fromCatalog = houseProfile('river')
    .amenityGroups.flatMap((group) => group.items)
    .filter((item) => /EV charger/i.test(item));
  assert.deepEqual(listed, fromCatalog);
  assert.ok(listed.includes('Three EV chargers'));
  const river = composeGuestReply({ house: 'river', scenario: 'ev-and-parking' });
  for (const item of listed) assert.ok(river.body.includes(item));
  assert.match(river.body, /lists Three EV chargers/);
  assert.doesNotMatch(river.body, /does not list an EV charger/);
  for (const house of ['ranch', 'lindon'] as const) {
    assert.deepEqual(publishedEvChargers(house), []);
    const reply = composeGuestReply({ house, scenario: 'ev-and-parking', tone: 'concise' });
    assert.match(reply.body, /catalog does not list an EV charger/);
    assert.match(reply.body, /does not add one/);
    assert.doesNotMatch(reply.body, /Three EV chargers/);
    assert.doesNotMatch(reply.body, /lists .+EV charger/i);
    assert.match(reply.body, /Published parking:/);
  }
});

test('wedding replies stay lodging-only and quote the published quiet hours', () => {
  for (const house of HOUSES) {
    const reply = composeGuestReply({ house, scenario: 'wedding-lodging', tone: 'warm' });
    const quiet = quietHoursSentence(house);
    assert.ok(quiet.length > 0, house);
    assert.ok(reply.body.includes(quiet), house);
    assert.ok(reply.body.includes(eventHoldLine(house)), house);
    assert.match(reply.body, /Lodging only/);
    assert.match(reply.body, /reception/i);
    assert.match(reply.body, /not approval/i);
    assert.doesNotMatch(reply.body, /reception is approved|host the reception|wedding is confirmed/i);
  }
});

test('gallery links are the live Pages gallery URLs', () => {
  assert.equal(galleryShareLink('river'), 'https://wilhite-portfolio.pages.dev/properties/river/');
  assert.equal(galleryShareLink('ranch'), 'https://wilhite-portfolio.pages.dev/properties/ranch/');
  assert.equal(galleryShareLink('lindon'), 'https://wilhite-portfolio.pages.dev/properties/lindon/');
  for (const house of HOUSES) {
    assert.equal(galleryShareLink(house), propertyShareUrl(house));
    const reply = composeGuestReply({ house, scenario: 'direct-savings', tone: 'concise' });
    assert.equal(reply.galleryUrl, `https://wilhite-portfolio.pages.dev/properties/${house}/`);
    assert.ok(reply.body.includes(`https://wilhite-portfolio.pages.dev/properties/${house}/`));
    assert.equal(reply.housePageUrl, `/houses/${house}/`);
    assert.equal(directHousePath(house), `/houses/${house}/`);
    assert.ok(reply.body.includes(`/houses/${house}/`));
  }
});

test('direct savings names the skipped guest service fee and no rate', () => {
  const reply = composeGuestReply({
    house: 'river',
    scenario: 'direct-savings',
    guestFirstName: 'Maya',
    checkIn: '2026-08-01',
    checkOut: '2026-08-05',
    tone: 'warm',
  });
  assert.match(reply.body, /Airbnb and VRBO guest service fee/);
  assert.match(reply.body, /does not name a rate/);
  assert.ok(reply.body.includes('/houses/river/'));
  assert.ok(reply.body.includes('2026-08-01 to 2026-08-05'));
  assert.match(reply.body, /does not hold them/);
  assert.doesNotMatch(reply.body, /book instantly|we will charge|instantly book|pay now/i);
});

test('hideLindon removes every Lindon option', () => {
  assert.deepEqual(visibleReplyHouses(true), ['river', 'ranch']);
  assert.deepEqual(visibleReplyHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleReplyHouses(undefined), ['river', 'ranch', 'lindon']);
  for (const house of HOUSES) {
    for (const scenario of GUEST_REPLY_SCENARIOS) {
      const reply = composeGuestReply({
        house,
        scenario,
        hideLindon: true,
        guestFirstName: 'Lindon',
        tone: 'warm',
        partySize: 8,
        checkIn: '2026-09-04',
        checkOut: '2026-09-07',
      });
      assert.doesNotMatch(blobOf(reply), /lindon/i, `${house} ${scenario}`);
      assert.notEqual(reply.house, 'lindon');
      assert.equal(reply.hideLindon, true);
    }
  }
  const open = composeGuestReply({ house: 'river', scenario: 'reunion-compound', hideLindon: false });
  assert.match(open.body, new RegExp(`The Lindon House sleeps ${SLEEPS.lindon}`));
  assert.match(open.body, /not part of that together count/);
  assert.ok(open.galleryUrls.includes('https://wilhite-portfolio.pages.dev/properties/lindon/'));
  assert.ok(open.housePageUrls.includes('/houses/lindon/'));
  const closed = composeGuestReply({ house: 'lindon', scenario: 'reunion-compound', hideLindon: true });
  assert.match(closed.body, new RegExp(`Together they sleep ${SLEEPS_TOGETHER}`));
  assert.equal(closed.galleryUrls.includes('https://wilhite-portfolio.pages.dev/properties/lindon/'), false);
});

test('replies carry no prices, secrets, phone numbers, or booking claims', () => {
  for (const house of HOUSES) {
    for (const scenario of GUEST_REPLY_SCENARIOS) {
      for (const tone of ['warm', 'concise'] as const) {
        const reply = composeGuestReply({
          house,
          scenario,
          tone,
          guestFirstName: 'Maya',
          checkIn: '2026-12-18',
          checkOut: '2026-12-21',
          partySize: 6,
        });
        assert.deepEqual(replySafetyIssues(reply.body), [], `${house} ${scenario} ${tone}`);
        assert.deepEqual(replySafetyIssues(reply.galleryUrl), []);
        assert.doesNotMatch(reply.body, /\$/);
        assert.doesNotMatch(reply.body, /door\s*code|wi-?fi|password|passcode/i);
        assert.doesNotMatch(reply.body, /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/);
        assert.doesNotMatch(reply.body, /book instantly|we will charge|instantly book|book now|pay now/i);
      }
    }
  }
});

test('a poisoned guest name is left out of the reply', () => {
  const reply = composeGuestReply({
    house: 'river',
    scenario: 'direct-savings',
    guestFirstName: 'Pay $400 call 801-555-0199',
    tone: 'warm',
  });
  assert.deepEqual(replySafetyIssues(reply.body), []);
  assert.doesNotMatch(reply.body, /801|\$400|Pay/);
  assert.match(reply.body, /^Hello,/);
});

test('Sundance minutes come from the canyon map', () => {
  const pin = CANYON_PINS.find((item) => item.id === 'sundance');
  assert.ok(pin);
  for (const house of HOUSES) {
    const reply = composeGuestReply({ house, scenario: 'sundance-ski', tone: 'concise' });
    assert.match(reply.body, new RegExp(`${pin.minutes[house]} minutes`));
    assert.match(reply.body, /Sundance Mountain Resort/);
    assert.match(reply.body, /not live traffic/);
    assert.doesNotMatch(reply.body, /\$/);
  }
  const river = composeGuestReply({ house: 'river', scenario: 'sundance-ski' });
  const winter = houseStay('river').nearby.find((place) => place.name === 'Winter driving');
  assert.ok(winter);
  assert.ok(river.body.includes(winter.note));
  const ranch = composeGuestReply({ house: 'ranch', scenario: 'sundance-ski', tone: 'concise' });
  assert.equal(ranch.body.includes('Three EV chargers'), false);
});

test('main-floor notes stay inside the published room list', () => {
  const ranch = composeGuestReply({ house: 'ranch', scenario: 'accessibility-main-floor' });
  assert.match(ranch.body, /Master bedroom/);
  assert.match(ranch.body, /1 king/);
  assert.match(ranch.body, /main floor/i);
  assert.match(ranch.body, /Exact step counts and doorway widths are not published/);
  assert.doesNotMatch(ranch.body, /wheelchair|\belevator\b|\bADA\b|step-free|\bramp\b/i);
  const river = composeGuestReply({ house: 'river', scenario: 'accessibility-main-floor', tone: 'concise' });
  assert.match(river.body, /does not itemize a bedroom on the main floor/);
  assert.match(river.body, /main floor is one open room/i);
  assert.doesNotMatch(river.body, /wheelchair|\belevator\b|\bADA\b|step-free|\bramp\b/i);
  const lindon = composeGuestReply({ house: 'lindon', scenario: 'accessibility-main-floor', tone: 'concise' });
  assert.match(lindon.body, /Bedroom 1/);
  assert.match(lindon.body, /1 king/);
  assert.match(lindon.body, /Living room/);
});

test('early and late requests stay tied to the turnaround calendar', () => {
  for (const house of HOUSES) {
    const stay = houseStay(house);
    const reply = composeGuestReply({
      house,
      scenario: 'early-late-request',
      checkIn: '2026-08-01',
      checkOut: '2026-08-04',
      tone: 'concise',
    });
    assert.ok(reply.body.includes(stay.checkIn), house);
    assert.ok(reply.body.includes(stay.checkOut), house);
    assert.match(reply.body, /turnaround calendar/i);
    assert.match(reply.body, /does not confirm either change/);
    assert.match(reply.body, /2026-08-01 to 2026-08-04/);
    assert.doesNotMatch(reply.body, /door\s*code|confirmed for 1:00|nothing is charged/i);
  }
  const backwards = composeGuestReply({
    house: 'ranch',
    scenario: 'early-late-request',
    checkIn: '2026-08-10',
    checkOut: '2026-08-10',
  });
  assert.equal(backwards.body.includes('2026-08-10'), false);
});

test('party size uses the together count for a reunion and ignores junk', () => {
  const over = composeGuestReply({
    house: 'river',
    scenario: 'reunion-compound',
    partySize: SLEEPS_TOGETHER + 1,
    tone: 'concise',
  });
  assert.match(over.body, new RegExp(`A party of ${SLEEPS_TOGETHER + 1}`));
  assert.match(over.body, /larger than the published count/);
  assert.match(over.body, /does not add beds/);
  const fit = composeGuestReply({
    house: 'ranch',
    scenario: 'reunion-compound',
    partySize: SLEEPS_TOGETHER,
    tone: 'concise',
  });
  assert.match(fit.body, new RegExp(`fits the published count for The River House and The Ranch House together, which sleeps ${SLEEPS_TOGETHER}`));
  const junk = composeGuestReply({
    house: 'river',
    scenario: 'direct-savings',
    partySize: 0,
    tone: 'concise',
  });
  assert.equal(junk.body.includes('A party of'), false);
});

test('warm and concise tones keep the same facts with a different greeting', () => {
  const warm = composeGuestReply({
    house: 'river',
    scenario: 'direct-savings',
    guestFirstName: 'Maya',
    tone: 'warm',
  });
  const concise = composeGuestReply({
    house: 'river',
    scenario: 'direct-savings',
    guestFirstName: 'Maya',
    tone: 'concise',
  });
  assert.match(warm.body, /^Hello Maya,/);
  assert.match(concise.body, /^Maya,/);
  assert.doesNotMatch(concise.body, /^Hello/);
  assert.match(warm.body, /Happy to answer another question/);
  assert.equal(concise.body.includes('Happy to answer'), false);
  assert.ok(warm.body.length > concise.body.length);
  assert.ok(warm.body.includes('/houses/river/'));
  assert.ok(concise.body.includes('/houses/river/'));
});

test('the generator reads published modules and does not invent a rate table', () => {
  assert.match(SOURCE, /house-catalog/);
  assert.match(SOURCE, /house-rules/);
  assert.match(SOURCE, /house-stay/);
  assert.match(SOURCE, /canyon-map/);
  assert.match(SOURCE, /propertyShareUrl/);
  assert.doesNotMatch(SOURCE, /\$\d/);
  assert.doesNotMatch(SOURCE, /801[-.\s]\d{3}/);
  assert.equal(replySafetyIssues('Call 801-555-0199 about a $200 night. Book instantly. We will charge.').length > 0, true);
});
