import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { propertyBySlug, propertyShareUrl } from '../content/properties.ts';
import { addDays } from './market/dates.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import { cutoverReady } from './platform/guest-ops.ts';
import {
  ALUMNI_TIERS,
  ANNIVERSARY_LINK_NOTE,
  ANNIVERSARY_YEARS,
  CLUB_LABELS,
  HONESTY_LINE,
  PASS_FOOTNOTE,
  REFERRAL_CHANNELS,
  VIP_HOUSES,
  anniversaryWindow,
  canonicalGalleryUrl,
  chosenDateNote,
  cleanGuestName,
  composeReferralMessage,
  directBookingHref,
  displayGuestName,
  galleryHostNote,
  galleryOrigin,
  galleryShareUrl,
  houseDisplayName,
  recognizeAlumni,
  seasonalWindows,
  shareHouseLead,
  shareNoteState,
  sleepsLine,
  suggestNextAnniversaryWindow,
  togetherLine,
  turnaroundLine,
  unsafeShareText,
} from './vip-loyalty.ts';

const FORBIDDEN = /book now|instantly book|confirm booking|pay now|we will charge/i;
const SECRET = /door\s*code|wi-?fi|password/i;
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const CODE = /\b[A-Z]{3,}\d{2,}\b/;
const OFFER = /%\s*off|\d+\s*%|\bcoupon\b|\bpromo code\b|\d+\s+points\b|\d+\s*-?\s*stars?\b/i;

function problems(text: string): string[] {
  const found: string[] = [];
  if (text.includes('$')) found.push('dollar');
  if (text.includes('%')) found.push('percent');
  if (FORBIDDEN.test(text)) found.push('booking');
  if (SECRET.test(text)) found.push('secret');
  if (PHONE.test(text)) found.push('phone');
  if (CODE.test(text)) found.push('code');
  if (OFFER.test(text)) found.push('offer');
  if (/\bguests?\s+(love|rave|say)\b/i.test(text)) found.push('review');
  if (unsafeShareText(text)) found.push('unsafe');
  return found;
}

function assertClean(text: string) {
  assert.deepEqual(problems(text), [], text);
}

function firstSentence(house: HouseId): string {
  const description = propertyBySlug(house)?.description ?? '';
  return description.split(/(?<=[.!?])\s/)[0]?.trim() ?? '';
}

function hrefField(href: string, key: string): string {
  const query = href.slice(href.indexOf('?') + 1).replace(/^&/, '');
  return new URLSearchParams(query).get(key) ?? '';
}

test('alumni tiers move from a first direct stay to the founding circle', () => {
  assert.deepEqual(
    ALUMNI_TIERS.map((tier) => tier.name),
    ['First-Time Direct Guest', 'Canyon Regular (2+ Stays)', 'Founding Estate Circle (4+ Stays)'],
  );
  assert.deepEqual(
    ALUMNI_TIERS.map((tier) => tier.minStays),
    [0, 2, 4],
  );
  assert.equal(recognizeAlumni(undefined).known, false);
  assert.equal(recognizeAlumni(undefined).line, 'Enter direct stays to place the pass.');
  assert.equal(recognizeAlumni(Number.NaN).known, false);
  assert.equal(recognizeAlumni(-1).known, false);
  assert.equal(recognizeAlumni(1.5).known, false);
  assert.equal(recognizeAlumni(0).tier?.id, 'first-direct');
  assert.equal(recognizeAlumni(1).tier?.id, 'first-direct');
  assert.equal(recognizeAlumni(2).tier?.name, 'Canyon Regular (2+ Stays)');
  assert.equal(recognizeAlumni(3).tier?.id, 'canyon-regular');
  assert.equal(recognizeAlumni(4).tier?.name, 'Founding Estate Circle (4+ Stays)');
  assert.equal(recognizeAlumni(12).tier?.id, 'founding-circle');
  assert.equal(
    recognizeAlumni(0).line,
    'First-Time Direct Guest. Direct stays entered: 0. 2 more direct stays reach Canyon Regular (2+ Stays).',
  );
  assert.equal(
    recognizeAlumni(1).line,
    'First-Time Direct Guest. Direct stays entered: 1. 1 more direct stay reaches Canyon Regular (2+ Stays).',
  );
  assert.equal(
    recognizeAlumni(3).line,
    'Canyon Regular (2+ Stays). Direct stays entered: 3. 1 more direct stay reaches Founding Estate Circle (4+ Stays).',
  );
  assert.equal(
    recognizeAlumni(4).line,
    'Founding Estate Circle (4+ Stays). Direct stays entered: 4. The rate stays the direct stay on the house page.',
  );
});

test('privileges are the real hospitality list, with no offer attached', () => {
  const first = recognizeAlumni(1);
  const canyon = recognizeAlumni(2);
  const founding = recognizeAlumni(4);
  const unknown = recognizeAlumni();
  assert.deepEqual(
    first.privileges.map((item) => [item.id, item.status]),
    [
      ['direct-savings', 'yours'],
      ['seasonal-lookahead', 'later'],
      ['nora-memory', 'yours'],
      ['turnaround-flex', 'later'],
      ['family-share', 'yours'],
    ],
  );
  assert.ok(canyon.privileges.every((item) => item.status === 'yours'));
  assert.ok(founding.privileges.every((item) => item.status === 'yours'));
  assert.ok(unknown.privileges.every((item) => item.status === 'published'));
  const direct = founding.privileges.find((item) => item.id === 'direct-savings');
  assert.match(direct?.detail ?? '', /Airbnb and VRBO guest service fee/);
  assert.match(direct?.detail ?? '', /30 minutes/);
  assert.match(founding.privileges.find((item) => item.id === 'seasonal-lookahead')?.detail ?? '', /Sundance ski weeks/);
  assert.match(founding.privileges.find((item) => item.id === 'seasonal-lookahead')?.detail ?? '', /BYU football weekends/);
  assert.match(founding.privileges.find((item) => item.id === 'seasonal-lookahead')?.detail ?? '', /summer reunion windows/);
  assert.match(founding.privileges.find((item) => item.id === 'nora-memory')?.detail ?? '', /room setups/);
  assert.match(founding.privileges.find((item) => item.id === 'nora-memory')?.detail ?? '', /grocery favorites/);
  assert.match(founding.privileges.find((item) => item.id === 'nora-memory')?.detail ?? '', /celebration notes/);
  assert.match(canyon.privileges.find((item) => item.id === 'turnaround-flex')?.detail ?? '', /turnaround calendar/);
  assert.ok(turnaroundLine().includes(houseStay('river').checkIn));
  assert.ok(turnaroundLine().includes(houseStay('river').checkOut));
  for (const house of VIP_HOUSES) {
    assert.equal(houseStay(house).checkIn, houseStay('river').checkIn);
    assert.equal(houseStay(house).checkOut, houseStay('river').checkOut);
  }
  const seasons = seasonalWindows();
  assert.deepEqual(
    seasons.map((item) => item.title),
    ['Sundance ski weeks', 'BYU football weekends', 'Summer reunion windows'],
  );
  assert.ok(seasons[2]?.detail.includes(String(SLEEPS_TOGETHER)));
  for (const tier of ALUMNI_TIERS) assertClean(tier.summary);
  for (const recognition of [first, canyon, founding, unknown]) {
    assertClean(recognition.line);
    for (const item of recognition.privileges) {
      assertClean(item.title);
      assertClean(item.detail);
      assertClean(item.statusLabel);
    }
  }
  for (const season of seasons) {
    assertClean(season.title);
    assertClean(season.detail);
  }
  assertClean(HONESTY_LINE);
  assertClean(PASS_FOOTNOTE);
  assertClean(ANNIVERSARY_LINK_NOTE);
  for (const label of Object.values(CLUB_LABELS)) assertClean(label);
  assert.doesNotMatch(JSON.stringify(ALUMNI_TIERS), /coupon|%\s*off|points/i);
});

test('sleep counts on the pass and in the share come from SLEEPS', () => {
  assert.deepEqual(VIP_HOUSES, ['river', 'ranch', 'lindon']);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
  for (const house of VIP_HOUSES) {
    assert.equal(houseStay(house).sleeps, SLEEPS[house]);
    assert.equal(sleepsLine(house), `Sleeps ${SLEEPS[house]}`);
    assert.equal(shareHouseLead(house), `${houseDisplayName(house)} sleeps ${SLEEPS[house]}.`);
    assert.equal(houseDisplayName(house), propertyBySlug(house)?.name);
  }
  assert.equal(
    togetherLine(),
    `${houseDisplayName('ranch')} and ${houseDisplayName('river')} together sleep ${SLEEPS_TOGETHER}.`,
  );
});

test('the next anniversary keeps the calendar dates and tells the truth about leap day', () => {
  const ski = suggestNextAnniversaryWindow('2026-12-26', '2027-01-02');
  assert.equal(ski.ok, true);
  if (ski.ok) {
    assert.equal(ski.checkIn, '2027-12-26');
    assert.equal(ski.checkOut, '2028-01-02');
    assert.equal(ski.lastNights, 7);
    assert.equal(ski.nights, 7);
    assert.equal(ski.leapDayAdjusted, false);
    assert.equal(ski.yearsAhead, 1);
    assert.match(ski.note, /Next year keeps the same dates, 7 nights/);
    assert.equal(directBookingHref('river', ski.checkIn, ski.checkOut), '/houses/river/?in=2027-12-26&out=2028-01-02');
    assertClean(ski.note);
  }
  assert.deepEqual(ski, anniversaryWindow('2026-12-26', '2027-01-02', 1));

  const leapArrival = suggestNextAnniversaryWindow('2024-02-29', '2024-03-02');
  assert.equal(leapArrival.ok, true);
  if (leapArrival.ok) {
    assert.equal(leapArrival.checkIn, '2025-02-28');
    assert.equal(leapArrival.checkOut, '2025-03-02');
    assert.equal(leapArrival.lastNights, 2);
    assert.equal(leapArrival.nights, 2);
    assert.equal(leapArrival.leapDayAdjusted, true);
    assert.match(leapArrival.note, /February 28/);
    assertClean(leapArrival.note);
  }

  const leapSpan = suggestNextAnniversaryWindow('2024-02-28', '2024-03-02');
  assert.equal(leapSpan.ok, true);
  if (leapSpan.ok) {
    assert.equal(leapSpan.lastNights, 3);
    assert.equal(leapSpan.nights, 2);
    assert.equal(leapSpan.checkIn, '2025-02-28');
    assert.equal(leapSpan.checkOut, '2025-03-02');
    assert.equal(leapSpan.leapDayAdjusted, true);
    assert.match(leapSpan.note, /February 29/);
    assertClean(leapSpan.note);
  }

  const backToLeap = anniversaryWindow('2024-02-29', '2024-03-02', 4);
  assert.equal(backToLeap.ok, true);
  if (backToLeap.ok) {
    assert.equal(backToLeap.checkIn, '2028-02-29');
    assert.equal(backToLeap.checkOut, '2028-03-02');
    assert.equal(backToLeap.leapDayAdjusted, false);
    assert.equal(backToLeap.nights, 2);
  }

  const intoLeap = anniversaryWindow('2025-02-28', '2025-03-02', 3);
  assert.equal(intoLeap.ok, true);
  if (intoLeap.ok) {
    assert.equal(intoLeap.checkIn, '2028-02-28');
    assert.equal(intoLeap.checkOut, '2028-03-02');
    assert.equal(intoLeap.lastNights, 2);
    assert.equal(intoLeap.nights, 3);
    assert.equal(intoLeap.leapDayAdjusted, true);
    assertClean(intoLeap.note);
  }

  const weekend = suggestNextAnniversaryWindow('2026-10-02', '2026-10-04');
  assert.equal(weekend.ok, true);
  if (weekend.ok) {
    assert.equal(directBookingHref('lindon', weekend.checkIn, weekend.checkOut), '/houses/lindon/?in=2027-10-02&out=2027-10-04');
  }

  for (const failed of [
    suggestNextAnniversaryWindow('', ''),
    suggestNextAnniversaryWindow('2026-02-31', '2026-03-02'),
    suggestNextAnniversaryWindow('2026-08-08', '2026-08-01'),
    suggestNextAnniversaryWindow('2026-08-01', '2026-08-01'),
    anniversaryWindow('2026-08-01', '2026-08-08', 0),
    anniversaryWindow('2026-08-01', '2026-08-08', 6),
    anniversaryWindow('2026-08-01', '2026-08-08', 1.5),
  ]) {
    assert.equal(failed.ok, false);
    if (!failed.ok) assertClean(failed.reason);
  }
  assert.match(suggestNextAnniversaryWindow('2026-08-08', '2026-08-01').ok ? '' : 'morning', /morning/);
  const backwards = suggestNextAnniversaryWindow('2026-08-08', '2026-08-01');
  assert.equal(backwards.ok, false);
  if (!backwards.ok) assert.match(backwards.reason, /morning after/);

  const start = '2026-06-01';
  assert.equal(directBookingHref('ranch', start, addDays(start, 90)), `/houses/ranch/?in=${start}&out=${addDays(start, 90)}`);
  assert.equal(directBookingHref('ranch', start, addDays(start, 91)), null);
  const tooLong = suggestNextAnniversaryWindow(start, addDays(start, 91));
  assert.equal(tooLong.ok, false);
  if (!tooLong.ok) assert.match(tooLong.reason, /90 nights/);
  assert.deepEqual(ANNIVERSARY_YEARS, [1, 2, 3, 4, 5]);
});

test('anniversary links open the house page and do not start a checkout', () => {
  assert.equal(directBookingHref('river', '2026-08-01', '2026-08-08'), '/houses/river/?in=2026-08-01&out=2026-08-08');
  assert.equal(directBookingHref('ranch', '2026-10-02', '2026-10-04'), '/houses/ranch/?in=2026-10-02&out=2026-10-04');
  assert.equal(directBookingHref('lindon', '2027-01-02', '2027-01-06'), '/houses/lindon/?in=2027-01-02&out=2027-01-06');
  assert.equal(directBookingHref('river', '2026-08-08', '2026-08-01'), null);
  assert.equal(directBookingHref('river', '', ''), null);
  assert.equal(directBookingHref('river-house' as HouseId, '2026-08-01', '2026-08-08'), null);
  const href = directBookingHref('river', '2026-08-01', '2026-08-08');
  assert.ok(href);
  assert.equal(href!.includes('/book'), false);
  assert.equal(href!.includes('guests'), false);
  assert.match(chosenDateNote('2026-08-01', '2026-08-08'), /7 nights/);
  assertClean(chosenDateNote('2026-08-01', '2026-08-08'));
  assertClean(ANNIVERSARY_LINK_NOTE);
});

test('gallery links are the live property URLs, and the brand host waits for cutover', () => {
  assert.equal(galleryOrigin(false), 'https://wilhite-portfolio.pages.dev');
  assert.equal(galleryOrigin(true), 'https://utahmountainluxury.com');
  assert.equal(galleryShareUrl('river', false), 'https://wilhite-portfolio.pages.dev/properties/river/');
  assert.equal(galleryShareUrl('ranch', false), 'https://wilhite-portfolio.pages.dev/properties/ranch/');
  assert.equal(galleryShareUrl('lindon', false), 'https://wilhite-portfolio.pages.dev/properties/lindon/');
  assert.equal(galleryShareUrl('river', false), propertyShareUrl('river'));
  assert.equal(galleryShareUrl('ranch', false), propertyShareUrl('ranch'));
  assert.equal(galleryShareUrl('lindon', false), propertyShareUrl('lindon'));
  assert.equal(canonicalGalleryUrl('river'), 'https://utahmountainluxury.com/properties/river/');
  assert.equal(canonicalGalleryUrl('ranch'), 'https://utahmountainluxury.com/properties/ranch/');
  assert.equal(canonicalGalleryUrl('lindon'), 'https://utahmountainluxury.com/properties/lindon/');
  assert.equal(galleryShareUrl('river', true), canonicalGalleryUrl('river'));
  assert.equal(galleryShareUrl('ranch-house' as HouseId), null);
  assert.equal(galleryShareUrl('river-house' as HouseId), null);
  assert.equal(canonicalGalleryUrl('river-house' as HouseId), null);
  const ready = cutoverReady();
  assert.equal(galleryShareUrl('river'), galleryShareUrl('river', ready));
  const note = galleryHostNote(false);
  assert.match(note, /wilhite-portfolio\.pages\.dev/);
  assert.match(note, /utahmountainluxury\.com/);
  assert.doesNotMatch(note, /\/properties\//);
  assert.match(galleryHostNote(true), /utahmountainluxury\.com/);
  assertClean(galleryHostNote(false));
  assertClean(galleryHostNote(true));
});

test('referral messages are personal, channel-specific, and free of offers or secrets', () => {
  assert.deepEqual(
    REFERRAL_CHANNELS.map((channel) => channel.id),
    ['imessage', 'email', 'whatsapp'],
  );
  const portfolio = composeReferralMessage({ channel: 'email', guestName: 'Mary-Jane O’Neil' });
  assert.deepEqual(portfolio.houses, ['river', 'ranch', 'lindon']);
  assert.equal(portfolio.subject, VIP_HOUSES.map((house) => houseDisplayName(house)).join(', '));
  assert.match(portfolio.body, /^Mary-Jane O’Neil here\./);
  for (const house of VIP_HOUSES) {
    assert.ok(portfolio.body.includes(shareHouseLead(house)!));
    assert.ok(portfolio.body.includes(firstSentence(house)));
    assert.ok(portfolio.body.includes(`sleeps ${SLEEPS[house]}`));
  }
  assert.ok(portfolio.body.includes(togetherLine()!));
  assert.match(portfolio.body, /Airbnb and VRBO guest service fee/);
  assert.equal(portfolio.urls.length, 3);
  assert.deepEqual(portfolio.urls, [
    'https://wilhite-portfolio.pages.dev/properties/river/',
    'https://wilhite-portfolio.pages.dev/properties/ranch/',
    'https://wilhite-portfolio.pages.dev/properties/lindon/',
  ].map((url) => (cutoverReady() ? url.replace('wilhite-portfolio.pages.dev', 'utahmountainluxury.com') : url)));
  assert.equal(portfolio.body.includes('/properties/river-house/'), false);
  assert.equal(portfolio.body.includes(cutoverReady() ? 'wilhite-portfolio.pages.dev' : 'utahmountainluxury.com'), false);
  assertClean(portfolio.body);
  assertClean(portfolio.subject ?? '');
  assert.equal(hrefField(portfolio.href, 'body'), portfolio.body);
  assert.equal(hrefField(portfolio.href, 'subject'), portfolio.subject);

  const ranch = composeReferralMessage({ channel: 'imessage', house: 'ranch', guestName: 'Jordan', note: 'The bunk room worked for the cousins.' });
  assert.deepEqual(ranch.houses, ['ranch', 'river', 'lindon']);
  assert.equal(ranch.subject, null);
  assert.match(ranch.body, /^Jordan here\./);
  assert.match(ranch.body, /The bunk room worked for the cousins\./);
  assert.ok(ranch.body.indexOf('/properties/ranch/') < ranch.body.indexOf('/properties/river/'));
  assert.match(ranch.href, /^sms:\?body=/);
  assert.equal(hrefField(ranch.href, 'body'), ranch.body);
  assert.doesNotMatch(ranch.href.slice(0, ranch.href.indexOf('?')), /\d/);
  assertClean(ranch.body);

  const whatsapp = composeReferralMessage({ channel: 'whatsapp', note: 'Cousins & the bunk room.' });
  assert.match(whatsapp.href, /^https:\/\/wa\.me\/\?text=/);
  assert.doesNotMatch(whatsapp.href, /wa\.me\/\d/);
  assert.equal(whatsapp.subject, null);
  assert.equal(hrefField(whatsapp.href, 'text'), whatsapp.body);
  assert.match(whatsapp.body, /Cousins & the bunk room\./);
  assertClean(whatsapp.body);

  const branded = composeReferralMessage({ channel: 'email', cutoverIsReady: true });
  assert.ok(branded.body.includes('https://utahmountainluxury.com/properties/lindon/'));
  assert.equal(branded.body.includes('wilhite-portfolio.pages.dev'), false);
  assertClean(branded.body);
  const pages = composeReferralMessage({ channel: 'email', cutoverIsReady: false });
  assert.ok(pages.body.includes('https://wilhite-portfolio.pages.dev/properties/river/'));
  assert.equal(pages.body.includes('utahmountainluxury.com'), false);

  assert.equal(cleanGuestName('801-787-4722'), '');
  assert.equal(displayGuestName('801-787-4722'), 'Direct guest');
  assert.match(composeReferralMessage({ channel: 'email', guestName: '801-787-4722' }).body, /^A note for friends and family\./);
  assert.equal(composeReferralMessage({ channel: 'carrier-pigeon' }).channel, 'imessage');
  assert.deepEqual(composeReferralMessage({ channel: 'email', house: 'ranch-house' }).houses, ['river', 'ranch', 'lindon']);

  const plain = composeReferralMessage({ channel: 'imessage' });
  for (const note of [
    'Book now with SAVE20',
    'door code 48291',
    'the wifi password is hidden',
    'call 801-787-4722',
    'save 10%',
    'only $40',
    'https://example.com/deal',
    'use coupon SAVE10',
  ]) {
    assert.equal(shareNoteState(note), 'omitted');
    assert.equal(composeReferralMessage({ channel: 'imessage', note }).body, plain.body);
  }
  assert.equal(shareNoteState(''), 'empty');
  assert.equal(shareNoteState('The bunk room worked for the cousins.'), 'kept');
  assert.equal(unsafeShareText('Book now'), true);
  assert.equal(unsafeShareText('SAVE20'), true);
  assert.equal(unsafeShareText(HONESTY_LINE), false);
  assert.doesNotMatch(plain.body, /loved|testimonial|five-star|coupon|points/i);
});

test('the club source stays honest, themed, and free of a second sleep count', () => {
  const lib = readFileSync(new URL('./vip-loyalty.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/ReturningGuestClub.tsx', import.meta.url), 'utf8');
  for (const source of [lib, ui]) {
    assert.doesNotMatch(source, FORBIDDEN);
    assert.doesNotMatch(source, SECRET);
    assert.doesNotMatch(source, PHONE);
    assert.doesNotMatch(source, /\$\d/);
    assert.doesNotMatch(source, /%\s*off/i);
    assert.doesNotMatch(source, /\bsleeps?\s+\d+/i);
    assert.doesNotMatch(source, /together sleep \d/);
    assert.doesNotMatch(source, /\/book\//);
    assert.doesNotMatch(source, /river-house/);
  }
  assert.match(lib, /SLEEPS_TOGETHER/);
  assert.match(lib, /SLEEPS\[house\]/);
  assert.match(lib, /suggestNextAnniversaryWindow/);
  assert.match(lib, /\/houses\/\$\{house\}\/\?in=\$\{checkIn\}&out=\$\{checkOut\}/);
  assert.match(ui, /from '\.\.\/lib\/vip-loyalty'/);
  assert.match(ui, /suggestNextAnniversaryWindow/);
  assert.match(ui, /directBookingHref/);
  assert.match(ui, /Alpine Pine/);
  assert.match(ui, /Fresh Snow/);
  assert.match(ui, /html\[data-theme="snow"\]/);
  assert.match(ui, /data-themes="alpine-pine fresh-snow"/);
  assert.match(ui, /#07110f/);
  assert.match(ui, /#d4b56a/);
  assert.match(ui, /#f6f3ec/);
  assert.match(ui, /@media \(prefers-reduced-motion: no-preference\)/);
  assert.match(ui, /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation:\s*none/);
  assert.match(ui, /vip-copy-gallery-\$\{id\}/);
  assert.match(ui, /vip-channel-\$\{item\.id\}/);
  for (const bot of [
    'returning-guest-club',
    'vip-pass',
    'vip-honesty',
    'vip-anniversary-open',
    'vip-copy-referral',
    'vip-last-in',
    'vip-return-in',
    'vip-gallery-host',
    'vip-referral-preview',
    'vip-house-sleeps',
  ]) {
    assert.match(ui, new RegExp(`data-bot="${bot}"`));
  }
});
