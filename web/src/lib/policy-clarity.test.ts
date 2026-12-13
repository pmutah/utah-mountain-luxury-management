import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { houseFacts, houseProfile } from './house-catalog.ts';
import { eventHoldLine, houseRules, petRule, quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import {
  POLICY_TOPIC_IDS,
  familyOrganizerSummary,
  isPolicyScope,
  policyClarity,
  policySafetyIssues,
  publishedBedroomCount,
  publishedSleepCap,
} from './policy-clarity.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';

const HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];
const SCOPES = ['river', 'ranch', 'lindon', 'together'] as const;
const SOURCE = readFileSync(new URL('./policy-clarity.ts', import.meta.url), 'utf8');
const CARD = readFileSync(new URL('../components/StayPolicyClarityCard.tsx', import.meta.url), 'utf8');

const BOOKING = /book now|instantly book|we will charge/i;
const SECRET = /door\s*codes?|wi-?fi|password/i;
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;

function summary(scope: (typeof SCOPES)[number]): string {
  return familyOrganizerSummary(scope);
}

function topicAnswer(scope: (typeof SCOPES)[number], id: (typeof POLICY_TOPIC_IDS)[number]): string {
  const found = policyClarity(scope).topics.find((item) => item.id === id);
  assert.ok(found, `${scope} ${id}`);
  return found.answer;
}

test('six organizer questions are the public set', () => {
  assert.deepEqual([...POLICY_TOPIC_IDS], ['hold', 'sleep', 'windows', 'events', 'amenities', 'savings']);
  assert.equal(isPolicyScope('together'), true);
  assert.equal(isPolicyScope('river'), true);
  assert.equal(isPolicyScope('cabin'), false);
  for (const scope of SCOPES) {
    const brief = policyClarity(scope);
    assert.deepEqual(
      brief.topics.map((item) => item.id),
      [...POLICY_TOPIC_IDS],
    );
    assert.match(brief.familySummary, /Group Organizer House-Rules Summary/);
    assert.equal(brief.familySummary, summary(scope));
  }
});

test('sleep caps are derived from SLEEPS and SLEEPS_TOGETHER', () => {
  assert.match(SOURCE, /SLEEPS_TOGETHER/);
  assert.match(SOURCE, /from '\.\/house-stay'/);
  assert.doesNotMatch(SOURCE, /sleeps \d+/i);
  assert.doesNotMatch(SOURCE, /together sleep \d/i);
  assert.equal(publishedSleepCap('river'), SLEEPS.river);
  assert.equal(publishedSleepCap('ranch'), SLEEPS.ranch);
  assert.equal(publishedSleepCap('lindon'), SLEEPS.lindon);
  assert.equal(publishedSleepCap('together'), SLEEPS_TOGETHER);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);

  for (const house of HOUSES) {
    assert.match(topicAnswer(house, 'sleep'), new RegExp(`sleeps ${SLEEPS[house]}`));
  }
  assert.match(summary('river'), new RegExp(`The River House sleeps ${SLEEPS.river}`));
  assert.doesNotMatch(summary('river'), /Ranch House|Lindon House/);
  assert.match(summary('ranch'), new RegExp(`The Ranch House sleeps ${SLEEPS.ranch}`));
  assert.doesNotMatch(summary('ranch'), /River House|Lindon House/);
  assert.match(summary('lindon'), new RegExp(`The Lindon House sleeps ${SLEEPS.lindon}`));
  assert.doesNotMatch(summary('lindon'), /River House|Ranch House/);

  const together = summary('together');
  assert.match(together, new RegExp(`The River House sleeps ${SLEEPS.river}`));
  assert.match(together, new RegExp(`The Ranch House sleeps ${SLEEPS.ranch}`));
  assert.match(together, new RegExp(`Together they sleep ${SLEEPS_TOGETHER}`));
  assert.match(together, new RegExp(`The Lindon House sleeps ${SLEEPS.lindon}`));
  assert.match(together, /not part of that together count/);
  assert.doesNotMatch(together, new RegExp(`Together they sleep ${SLEEPS.lindon}\\b`));
});

test('river bedrooms and wings are read from RIVER_UNIT_DETAIL', () => {
  assert.match(SOURCE, /RIVER_UNIT_DETAIL/);
  const bedrooms = RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.bedrooms, 0);
  const wingSleeps = RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.sleeps, 0);
  assert.equal(publishedBedroomCount('river'), bedrooms);
  assert.equal(wingSleeps, SLEEPS.river);
  assert.equal(publishedBedroomCount('river'), Number(houseFacts('river').find((fact) => fact.label === 'Bedrooms')?.value));

  const sleep = topicAnswer('river', 'sleep');
  assert.match(sleep, new RegExp(`across ${bedrooms} bedrooms`));
  assert.match(sleep, new RegExp(`The wings together sleep ${wingSleeps}`));
  for (const unit of RIVER_UNIT_DETAIL) {
    assert.match(sleep, new RegExp(`${unit.name} sleeps ${unit.sleeps}`));
    assert.match(sleep, new RegExp(`${unit.bedrooms} bedroom`));
    assert.match(sleep, new RegExp(`${unit.beds} bed`));
    assert.match(sleep, new RegExp(`${unit.baths} bath`));
  }
  assert.doesNotMatch(summary('ranch'), /Garage Suite|Recreation Wing|Main Lodge/);
  assert.doesNotMatch(summary('lindon'), /Garage Suite|Recreation Wing|Main Lodge/);
  assert.match(summary('together'), /Garage Suite/);
  assert.match(summary('together'), new RegExp(`across ${publishedBedroomCount('river')} bedrooms`));
  assert.match(summary('together'), new RegExp(`across ${publishedBedroomCount('ranch')} bedrooms`));
});

test('ranch and lindon bedroom counts follow the published catalog', () => {
  for (const house of ['ranch', 'lindon'] as const) {
    const listed = Number(houseFacts(house).find((fact) => fact.label === 'Bedrooms')?.value);
    assert.equal(publishedBedroomCount(house), listed);
    assert.match(topicAnswer(house, 'sleep'), new RegExp(`across ${listed} bedrooms`));
    const prose = houseStay(house).bedrooms;
    assert.ok(prose);
    assert.ok(summary(house).includes(prose));
    const rooms = houseProfile(house).rooms.filter((room) => !/^baths$/i.test(room.name) && !/living room/i.test(room.name));
    for (const room of rooms) assert.ok(summary(house).includes(room.name), `${house} ${room.name}`);
  }
  assert.equal(publishedBedroomCount('together'), publishedBedroomCount('river') + publishedBedroomCount('ranch'));
  const together = summary('together');
  assert.match(together, new RegExp(`across ${publishedBedroomCount('river')} bedrooms`));
  assert.match(together, new RegExp(`across ${publishedBedroomCount('ranch')} bedrooms`));
});

test('clocks and quiet hours are the published stay guide', () => {
  assert.match(SOURCE, /quietHoursSentence/);
  assert.match(SOURCE, /houseStay/);
  assert.doesNotMatch(SOURCE, /4:00 PM/);
  assert.doesNotMatch(SOURCE, /11:00 AM/);
  assert.doesNotMatch(SOURCE, /10 PM/);
  for (const house of HOUSES) {
    const stay = houseStay(house);
    const quiet = quietHoursSentence(house);
    const windows = topicAnswer(house, 'windows');
    assert.ok(quiet.length > 0, house);
    assert.ok(windows.includes(`Published check-in is ${stay.checkIn}`), house);
    assert.ok(windows.includes(`check-out is ${stay.checkOut}`), house);
    assert.ok(windows.includes(quiet), house);
    assert.match(windows, /does not confirm either change/);
  }
  const river = houseStay('river');
  const ranch = houseStay('ranch');
  const together = topicAnswer('together', 'windows');
  if (river.checkIn === ranch.checkIn && river.checkOut === ranch.checkOut) {
    assert.ok(
      together.includes(
        `Published check-in is ${river.checkIn} and check-out is ${river.checkOut} at The River House and The Ranch House`,
      ),
    );
  }
  assert.ok(together.includes(quietHoursSentence('river')));
  assert.doesNotMatch(together, /Lindon House/);
});

test('the hold is a 30-minute host review with no card upfront', () => {
  for (const scope of SCOPES) {
    const hold = topicAnswer(scope, 'hold');
    assert.match(hold, /30-minute hold/);
    assert.match(hold, /no card upfront/i);
    assert.match(hold, /host reviews/i);
    assert.match(hold, /replies/i);
    assert.match(hold, /does not confirm the stay/i);
    assert.match(hold, /does not quote a price/i);
    assert.doesNotMatch(hold, BOOKING);
  }
});

test('events stay lodging-only and quote the published house rules', () => {
  for (const house of HOUSES) {
    const events = topicAnswer(house, 'events');
    const quiet = quietHoursSentence(house);
    assert.match(events, /Lodging only/);
    assert.match(events, /wedding/i);
    assert.match(events, /not approval for one/i);
    assert.ok(events.includes(eventHoldLine(house)), house);
    assert.ok(events.includes(quiet), house);
    const pets = petRule(house);
    assert.ok(pets);
    assert.ok(events.includes(pets), house);
    assert.doesNotMatch(events, /reception is approved|wedding is confirmed|host the reception/i);
  }
  const ranchParking = houseStay('ranch').parking;
  assert.match(ranchParking, /neighbor/i);
  assert.ok(summary('ranch').includes(ranchParking));
  assert.equal(summary('lindon').includes(ranchParking), false);
  const riverParking = houseStay('river').parking;
  assert.match(riverParking, /canyon road|plow/i);
  assert.ok(summary('river').includes(riverParking));
  assert.equal(summary('lindon').includes(riverParking), false);
  const together = topicAnswer('together', 'events');
  assert.ok(together.includes(eventHoldLine('river')));
  assert.ok(together.includes(eventHoldLine('ranch')));
  assert.doesNotMatch(together, /Lindon House/);
});

test('amenity lines stay on the house that publishes them', () => {
  const riverPool = [
    ...houseProfile('river').amenityGroups.flatMap((group) => group.items),
    ...houseStay('river').notes.map((note) => `${note.title}. ${note.body}`),
    ...houseRules('river').map((rule) => rule.text),
  ].join('\n');
  const ranchPool = houseProfile('ranch').amenityGroups.flatMap((group) => group.items).join('\n');
  const lindonPool = houseProfile('lindon').amenityGroups.flatMap((group) => group.items).join('\n');
  assert.match(riverPool, /barrel sauna/i);
  assert.match(riverPool, /EV charger/i);
  assert.match(riverPool, /septic/i);
  assert.match(ranchPool, /pergola/i);
  assert.match(ranchPool, /gas fire pit/i);
  assert.match(lindonPool, /stone fireplace/i);
  assert.match(lindonPool, /fenced yard/i);

  const river = topicAnswer('river', 'amenities');
  const ranch = topicAnswer('ranch', 'amenities');
  const lindon = topicAnswer('lindon', 'amenities');
  assert.match(river, /barrel sauna/i);
  assert.match(river, /Three EV chargers/);
  assert.match(river, /septic/i);
  assert.match(river, /\bhot tub\b/i);
  const septic = houseRules('river').find((rule) => rule.id === 'septic');
  assert.ok(septic);
  assert.ok(river.includes(septic.text));
  assert.doesNotMatch(river, /pergola|gas fire pit|stone fireplace|fenced yard/i);

  assert.match(ranch, /pergola/i);
  assert.match(ranch, /gas fire pit/i);
  assert.match(ranch, /\bhot tub\b/i);
  assert.doesNotMatch(ranch, /barrel sauna|EV charger|septic|stone fireplace|fenced yard/i);

  assert.match(lindon, /stone fireplace/i);
  assert.match(lindon, /fenced yard/i);
  assert.doesNotMatch(lindon, /hot tub|pergola|barrel sauna|gas fire pit|EV charger|septic/i);

  const points = policyClarity('together').topics.find((item) => item.id === 'amenities')?.points ?? [];
  assert.ok(points.length > 0);
  for (const point of points) {
    if (/barrel sauna|EV charger|septic|life jacket/i.test(point)) assert.match(point, /^The River House:/);
    if (/pergola|gas fire pit/i.test(point)) assert.match(point, /^The Ranch House:/);
    assert.doesNotMatch(point, /Lindon|stone fireplace|fenced yard/i);
  }
});

test('direct savings names the skipped guest service fee and no rate', () => {
  for (const scope of SCOPES) {
    const savings = topicAnswer(scope, 'savings');
    assert.match(savings, /Airbnb and VRBO guest service fee/);
    assert.match(savings, /does not name a rate/);
    assert.doesNotMatch(savings, /\d+\s*%/);
    assert.doesNotMatch(savings, /refund/i);
    assert.doesNotMatch(savings, BOOKING);
  }
});

test('family summaries carry no price, secret, phone, or booking claim', () => {
  for (const scope of SCOPES) {
    const text = summary(scope);
    assert.deepEqual(policySafetyIssues(text), [], scope);
    assert.equal(text.includes('$'), false, scope);
    assert.equal(text.includes('%'), false, scope);
    assert.doesNotMatch(text, SECRET, scope);
    assert.doesNotMatch(text, PHONE, scope);
    assert.doesNotMatch(text, BOOKING, scope);
    assert.doesNotMatch(text, /refund/i, scope);
    assert.doesNotMatch(text, /\b149\b/, scope);
  }
  assert.ok(policySafetyIssues('The stay is $200').includes('price'));
  assert.ok(policySafetyIssues('Save 15% today').includes('percent'));
  assert.ok(policySafetyIssues('The door code is ready').includes('secret'));
  assert.ok(policySafetyIssues('Wi-Fi password is on the card').includes('secret'));
  assert.ok(policySafetyIssues('Call 801-555-0199 tonight').includes('phone'));
  assert.ok(policySafetyIssues('Book now.').includes('booking-claim'));
  assert.ok(policySafetyIssues('Instantly book.').includes('booking-claim'));
  assert.ok(policySafetyIssues('We will charge the card.').includes('booking-claim'));
});

test('source does not hardcode sleep totals, refund rates, or booking phrases', () => {
  assert.match(SOURCE, /from '\.\/house-rules'/);
  assert.match(SOURCE, /from '\.\/house-catalog'/);
  assert.match(SOURCE, /from '\.\/river-units'/);
  assert.doesNotMatch(SOURCE, BOOKING);
  assert.doesNotMatch(SOURCE, /refund/i);
  assert.doesNotMatch(SOURCE, /\d+\s*%/);
  assert.doesNotMatch(SOURCE, /\$\d/);
  assert.doesNotMatch(SOURCE, /\b149\b/);
  assert.doesNotMatch(SOURCE, /sleeps 2[245]\b/i);
  assert.doesNotMatch(CARD, BOOKING);
  assert.doesNotMatch(CARD, /\$\d/);
});

test('the card exposes the bot hook, topic pills, copy control, and alpine tokens', () => {
  assert.match(CARD, /data-bot="stay-policy-clarity-card"/);
  assert.match(CARD, /house: HouseId \| 'together'/);
  assert.match(CARD, /Copy Family Summary/);
  assert.match(CARD, /stay-policy-pill-/);
  assert.match(CARD, /stay-policy-copy-summary/);
  assert.match(CARD, /var\(--uml-ink\)/);
  assert.match(CARD, /var\(--uml-gold\)/);
  assert.match(CARD, /var\(--uml-card\)/);
  assert.match(CARD, /var\(--uml-muted\)/);
  assert.match(CARD, /var\(--uml-line\)/);
  assert.match(CARD, /data-theme="snow"/);
});
