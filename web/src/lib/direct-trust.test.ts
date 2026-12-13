import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { AIRBNB_FEE_BPS, AIRBNB_KEEP_BPS, VRBO_FEE_BPS, VRBO_KEEP_BPS } from './direct-attribution.ts';
import { houseFacts } from './house-catalog.ts';
import { houseRules, petRule, quietHoursSentence } from './house-rules.ts';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import { RIVER_UNIT_DETAIL } from './river-units.ts';
import {
  DIRECT_TRUST_CTA,
  MAX_ILLUSTRATIVE_QUOTE_CENTS,
  TRUST_PILLAR_IDS,
  directTrustComparison,
  directTrustHref,
  directTrustIssues,
  directTrustPlainText,
  illustrativePlatformFees,
  isTrustScope,
  trustSafetyIssues,
} from './direct-trust.ts';
import { ALUMNI_TIERS, HONESTY_LINE, houseDisplayName, recognizeAlumni, togetherLine } from './vip-loyalty.ts';

const HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];
const SCOPES = ['river', 'ranch', 'lindon', 'together'] as const;
const SOURCE = readFileSync(new URL('./direct-trust.ts', import.meta.url), 'utf8');
const CARD = readFileSync(new URL('../components/DirectSavingsTrustCard.tsx', import.meta.url), 'utf8');

const BOOKING = /book now|instantly book|we will charge/i;
const SECRET = /door\s*codes?|wi-?fi|password/i;
const PHONE = /\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/;
const RATING = /★|⭐|\bstars?\b|aggregate rating|guest reviews?|rated\s+\d|out of\s+5/i;

function pillar(scope: (typeof SCOPES)[number], id: (typeof TRUST_PILLAR_IDS)[number], quote?: number | null) {
  const found = directTrustComparison(scope, quote).pillars.find((item) => item.id === id);
  assert.ok(found, `${scope} ${id}`);
  return found;
}

function countNoun(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

test('six guest-first pillars are the public set', () => {
  assert.deepEqual([...TRUST_PILLAR_IDS], [
    'guest-fee',
    'hold',
    'host-team',
    'flexibility',
    'returning-club',
    'stewardship',
  ]);
  assert.equal(isTrustScope('river'), true);
  assert.equal(isTrustScope('together'), true);
  assert.equal(isTrustScope('cabin'), false);
  assert.equal(directTrustComparison().scope, 'river');
  assert.equal(directTrustComparison('cabin').scope, 'river');

  for (const scope of SCOPES) {
    const view = directTrustComparison(scope);
    assert.equal(view.scope, scope);
    assert.deepEqual(
      view.pillars.map((item) => item.id),
      [...TRUST_PILLAR_IDS],
    );
    assert.equal(view.directLabel, 'Direct on Utah Mountain Luxury');
    assert.equal(view.otaLabel, 'Airbnb / VRBO');
    assert.equal(view.kicker, 'Direct vs Airbnb and VRBO');
    for (const item of view.pillars) {
      assert.ok(item.direct.length > 40, item.id);
      assert.ok(item.ota.length > 40, item.id);
    }
    assert.deepEqual(directTrustIssues(view), []);
  }
});

test('house links use the direct hold path', () => {
  assert.equal(DIRECT_TRUST_CTA, 'Check open dates · Hold with no card');
  for (const house of HOUSES) {
    const view = directTrustComparison(house);
    assert.equal(view.href, `/houses/${house}/`);
    assert.equal(directTrustHref(house), `/houses/${house}/`);
    assert.equal(view.companionHref, null);
    assert.equal(view.companionLabel, null);
    assert.equal(view.cta, DIRECT_TRUST_CTA);
    assert.match(view.ctaNote, /no card is taken on the form/i);
  }
  const together = directTrustComparison('together');
  assert.equal(together.href, '/houses/river/');
  assert.equal(directTrustHref('together'), '/houses/river/');
  assert.equal(directTrustHref('nope'), '/houses/river/');
  assert.equal(together.companionHref, '/houses/ranch/');
  const ranch = houseDisplayName('ranch');
  const river = houseDisplayName('river');
  assert.ok(ranch && river);
  assert.equal(together.companionLabel, `Open dates at ${ranch}`);
  assert.match(together.ctaNote, new RegExp(river));
  assert.match(together.ctaNote, new RegExp(ranch));
  assert.match(together.ctaNote, /no card is taken on the form/i);
  assert.doesNotMatch(together.cta, BOOKING);
});

test('missing and unusable quotes invent no dollar amount', () => {
  const omitted = directTrustComparison('river');
  assert.equal(omitted.fee, null);
  assert.equal(illustrativePlatformFees(), null);
  assert.equal(illustrativePlatformFees(null), null);
  assert.equal(illustrativePlatformFees(undefined), null);
  assert.match(omitted.feeWithheld, /does not estimate/);
  assert.ok(omitted.feeWithheld.startsWith(HONESTY_LINE));
  assert.equal(directTrustPlainText(omitted).includes('$'), false);
  assert.equal(directTrustPlainText(directTrustComparison('ranch', null)).includes('$'), false);
  assert.equal(directTrustPlainText(directTrustComparison('together', undefined)).includes('$'), false);

  const unusable = [0, -5, -0, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, MAX_ILLUSTRATIVE_QUOTE_CENTS + 1];
  for (const quote of unusable) {
    assert.equal(illustrativePlatformFees(quote), null, String(quote));
    const view = directTrustComparison('lindon', quote);
    assert.equal(view.fee, null, String(quote));
    assert.equal(directTrustPlainText(view).includes('$'), false, String(quote));
    assert.deepEqual(directTrustIssues(view), [], String(quote));
  }
  assert.equal(illustrativePlatformFees('2500' as never), null);

  for (const scope of SCOPES) {
    const text = directTrustPlainText(directTrustComparison(scope));
    assert.equal(text.includes('$'), false, scope);
    assert.doesNotMatch(text, /\$\s?\d/);
    assert.equal(text.includes('149'), false, scope);
  }
});

test('a live quote illustrates published platform fees', () => {
  assert.equal(AIRBNB_FEE_BPS, 1550);
  assert.equal(AIRBNB_KEEP_BPS, 8450);
  assert.equal(VRBO_FEE_BPS, 800);
  assert.equal(VRBO_KEEP_BPS, 9200);

  const quote = 100_000;
  const view = directTrustComparison('river', quote);
  const fee = view.fee;
  assert.ok(fee);
  assert.equal(fee.kind, 'illustrative-platform-fee');
  assert.equal(fee.directQuoteCents, quote);
  assert.equal(fee.airbnbFeeBps, AIRBNB_FEE_BPS);
  assert.equal(fee.vrboFeeBps, VRBO_FEE_BPS);
  assert.equal(fee.airbnbKeepBps, AIRBNB_KEEP_BPS);
  assert.equal(fee.vrboKeepBps, VRBO_KEEP_BPS);
  assert.equal(fee.airbnbPlatformFeeCents, Math.round((quote * AIRBNB_FEE_BPS) / 10_000));
  assert.equal(fee.vrboPlatformFeeCents, Math.round((quote * VRBO_FEE_BPS) / 10_000));
  assert.equal(fee.airbnbPlatformFeeCents, 15_500);
  assert.equal(fee.vrboPlatformFeeCents, 8_000);
  assert.notEqual(fee.airbnbPlatformFeeCents, Math.round((quote * AIRBNB_FEE_BPS) / AIRBNB_KEEP_BPS));
  assert.equal(fee.directQuoteLabel, '$1,000.00');
  assert.equal(fee.airbnbFeeLabel, '$155.00');
  assert.equal(fee.vrboFeeLabel, '$80.00');
  assert.match(fee.airbnbCaption, /illustrative/i);
  assert.match(fee.vrboCaption, /illustrative/i);
  assert.match(fee.headline, /Illustrative platform-fee estimate only, not a quoted discount/);
  assert.ok(fee.headline.includes(`${AIRBNB_KEEP_BPS} basis points`));
  assert.ok(fee.headline.includes(`${AIRBNB_FEE_BPS} basis points`));
  assert.ok(fee.headline.includes(`${VRBO_KEEP_BPS} basis points`));
  assert.ok(fee.headline.includes(`${VRBO_FEE_BPS} basis points`));
  assert.ok(fee.headline.includes(fee.directQuoteLabel));
  assert.ok(fee.headline.includes(fee.airbnbFeeLabel));
  assert.ok(fee.headline.includes(fee.vrboFeeLabel));
  assert.match(fee.headline, /no platform fee/i);
  assert.match(fee.headline, /not subtracted from the direct quote/i);
  assert.doesNotMatch(fee.headline, /guest service fee|you save|%\s*off|percent off/i);
  assert.equal(view.feeWithheld, HONESTY_LINE);
  assert.deepEqual(directTrustIssues(view), []);

  const ceiling = illustrativePlatformFees(MAX_ILLUSTRATIVE_QUOTE_CENTS);
  assert.ok(ceiling);
  assert.equal(
    ceiling.airbnbPlatformFeeCents,
    Math.round((MAX_ILLUSTRATIVE_QUOTE_CENTS * AIRBNB_FEE_BPS) / 10_000),
  );
});

test('half-up rounding stays labeled and is not a guest discount', () => {
  const quote = 84_500;
  assert.equal(Math.round((quote * 1550) / 10_000), 13_098);
  assert.equal(Math.round((quote * 800) / 10_000), 6_760);
  const fee = illustrativePlatformFees(quote);
  assert.ok(fee);
  assert.equal(fee.airbnbPlatformFeeCents, 13_098);
  assert.equal(fee.vrboPlatformFeeCents, 6_760);
  assert.equal(fee.directQuoteLabel, '$845.00');
  assert.equal(fee.airbnbFeeLabel, '$130.98');
  assert.equal(fee.vrboFeeLabel, '$67.60');
  assert.match(fee.headline, /\$845\.00/);
  assert.match(fee.headline, /\$130\.98/);
  assert.match(fee.headline, /\$67\.60/);
  assert.match(fee.headline, /illustrative/i);
  assert.doesNotMatch(fee.headline, /guest service fee/i);

  const penny = illustrativePlatformFees(1);
  assert.ok(penny);
  assert.equal(penny.airbnbPlatformFeeCents, 0);
  assert.equal(penny.vrboPlatformFeeCents, 0);
  assert.equal(penny.airbnbFeeLabel, '$0.00');
  assert.match(penny.headline, /illustrative/i);
  assert.match(directTrustPlainText(directTrustComparison('river', 1)), /\$0\.00/);
});

test('pillars stay free of prices beside a live quote', () => {
  for (const scope of SCOPES) {
    const view = directTrustComparison(scope, 250_000);
    assert.ok(view.fee);
    const pillars = view.pillars.map((item) => `${item.title}\n${item.direct}\n${item.ota}`).join('\n');
    assert.equal(pillars.includes('$'), false, scope);
    assert.match(pillar(scope, 'guest-fee', 250_000).direct, /not a guest discount/i);
    assert.doesNotMatch(pillar(scope, 'guest-fee', 250_000).direct, /\$/);
    assert.doesNotMatch(pillar(scope, 'guest-fee', 250_000).ota, /\$/);
    assert.deepEqual(directTrustIssues(view), []);
  }
  const dry = pillar('river', 'guest-fee');
  assert.match(dry.direct, /does not estimate/);
  assert.ok(dry.direct.includes(HONESTY_LINE));
  assert.match(dry.ota, /guest service fee/i);
  assert.equal(`${dry.direct}\n${dry.ota}`.includes('$'), false);
});

test('river wings and the two-house count are derived', () => {
  assert.match(SOURCE, /from '\.\/river-units'/);
  assert.match(SOURCE, /RIVER_UNIT_DETAIL/);
  assert.match(SOURCE, /from '\.\/house-stay'/);
  assert.match(SOURCE, /SLEEPS_TOGETHER/);
  assert.match(SOURCE, /togetherLine/);
  assert.doesNotMatch(SOURCE, /sleeps \d+/i);
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);

  const wingSleeps = RIVER_UNIT_DETAIL.reduce((sum, unit) => sum + unit.sleeps, 0);
  assert.equal(wingSleeps, SLEEPS.river);
  const publishedTogether = togetherLine();
  assert.ok(publishedTogether);
  assert.match(publishedTogether, new RegExp(String(SLEEPS_TOGETHER)));

  for (const scope of SCOPES) {
    const text = pillar(scope, 'flexibility').direct;
    assert.match(text, new RegExp(`The wings together sleep ${wingSleeps}`));
    assert.ok(text.includes(publishedTogether), scope);
    assert.match(text, new RegExp(`${houseDisplayName('lindon')} sleeps ${SLEEPS.lindon}`));
    assert.match(text, /not part of that together count/);
    assert.match(text, /Vivian Park, in Provo Canyon/);
    for (const unit of RIVER_UNIT_DETAIL) {
      const line = `${unit.name} sleeps ${unit.sleeps} in ${countNoun(unit.bedrooms, 'bedroom')} with ${countNoun(unit.beds, 'bed')} and ${countNoun(unit.baths, 'bath')}.`;
      assert.ok(text.includes(line), `${scope} ${line}`);
      assert.equal(text.includes(unit.airbnbListingId), false);
      assert.equal(SOURCE.includes(unit.airbnbListingId), false);
    }
  }

  assert.match(pillar('river', 'flexibility').direct, /whole or by wing/);
  assert.match(pillar('together', 'flexibility').direct, /together/);
  assert.match(pillar('flexibility' as never, 'flexibility').direct, /The River House/);
});

test('clocks, quiet hours, and house rules stay published', () => {
  assert.match(SOURCE, /houseFacts/);
  assert.match(SOURCE, /houseRules/);
  assert.match(SOURCE, /quietHoursSentence/);
  assert.match(SOURCE, /petRule/);
  assert.match(SOURCE, /houseStay/);
  assert.match(SOURCE, /houseProfile/);
  assert.doesNotMatch(SOURCE, /4:00 PM/);
  assert.doesNotMatch(SOURCE, /11:00 AM/);
  assert.doesNotMatch(SOURCE, /10 PM to 6 AM/);

  for (const house of HOUSES) {
    const stay = houseStay(house);
    const facts = houseFacts(house);
    assert.equal(facts.find((fact) => fact.label === 'Check-in')?.value, stay.checkIn);
    assert.equal(facts.find((fact) => fact.label === 'Check-out')?.value, stay.checkOut);
    const text = pillar(house, 'stewardship').direct;
    const name = houseDisplayName(house);
    assert.ok(name);
    assert.ok(text.includes(`Published check-in is ${stay.checkIn} and check-out is ${stay.checkOut} at ${name}.`), house);
    assert.ok(text.includes(quietHoursSentence(house)), house);
    const pets = petRule(house);
    assert.ok(pets);
    assert.ok(text.includes(pets), house);
    for (const rule of houseRules(house)) assert.ok(text.includes(rule.text), `${house} ${rule.id}`);
    assert.match(text, /Start the dishwasher/);
    assert.doesNotMatch(text, /\$/);
  }

  const river = pillar('river', 'stewardship').direct;
  const ranch = pillar('ranch', 'stewardship').direct;
  const lindon = pillar('lindon', 'stewardship').direct;
  const together = pillar('together', 'stewardship').direct;
  assert.match(river, /septic/i);
  assert.match(river, /Provo River/);
  assert.doesNotMatch(ranch, /septic/i);
  assert.match(ranch, /hot tub cover/i);
  assert.doesNotMatch(lindon, /septic|hot tub cover/i);
  assert.match(together, /septic/i);
  assert.match(together, /hot tub cover/i);
  assert.match(together, /The River House and The Ranch House/);
  assert.doesNotMatch(together, /Lindon House/);
  assert.match(pillar('river', 'stewardship').ota, /same published/i);
  assert.match(pillar('ranch', 'stewardship').ota, /does not loosen/i);
});

test('hold, Nora, and the skipped guest fee use published words', () => {
  assert.match(SOURCE, /HONESTY_LINE/);
  assert.match(SOURCE, /recognizeAlumni/);
  assert.doesNotMatch(SOURCE, /Direct-booking savings are the Airbnb/);
  assert.doesNotMatch(SOURCE, /A request holds dates for 30 minutes/);
  assert.doesNotMatch(SOURCE, /Our local Utah team confirms the stay/);

  const detail = recognizeAlumni().privileges.find((item) => item.id === 'direct-savings')?.detail ?? '';
  const nora = recognizeAlumni().privileges.find((item) => item.id === 'nora-memory')?.detail ?? '';
  assert.match(detail, /A request holds dates for 30 minutes, and no card is taken on the form/);
  assert.match(detail, /Our local Utah team confirms the stay/);
  assert.ok(nora.length > 0);

  for (const scope of SCOPES) {
    const fee = pillar(scope, 'guest-fee');
    const hold = pillar(scope, 'hold');
    const host = pillar(scope, 'host-team');
    assert.ok(fee.direct.includes(HONESTY_LINE), scope);
    assert.match(fee.direct, /guest service fee/i);
    assert.match(fee.ota, /guest service fee/i);
    assert.match(hold.direct, /A request holds dates for 30 minutes, and no card is taken on the form/);
    assert.match(hold.direct, /reviews your group and your dates/i);
    assert.match(hold.direct, /does not confirm the stay/i);
    assert.match(hold.ota, /takes no card on the form/i);
    assert.doesNotMatch(`${hold.direct}\n${hold.ota}`, BOOKING);
    assert.ok(host.direct.includes(nora), scope);
    assert.match(host.direct, /Our local Utah team confirms the stay/);
    assert.match(host.direct, /call-center ticketing/);
    assert.match(host.ota, /not Nora/);
  }

  assert.match(pillar('river', 'host-team').direct, /local Provo Canyon host team/);
  assert.doesNotMatch(pillar('ranch', 'host-team').direct, /Provo Canyon/);
  assert.match(pillar('ranch', 'host-team').direct, /local Lindon host team/);
  assert.match(pillar('lindon', 'host-team').direct, /local Lindon host team/);
  assert.doesNotMatch(pillar('lindon', 'host-team').direct, /Provo Canyon/);
  const togetherHost = pillar('together', 'host-team').direct;
  assert.match(togetherHost, /Provo Canyon/);
  assert.match(togetherHost, /Lindon/);
});

test('returning-guest privileges stay turnaround-honest', () => {
  assert.match(SOURCE, /ALUMNI_TIERS/);
  const first = ALUMNI_TIERS.find((tier) => tier.id === 'first-direct');
  const flex = recognizeAlumni().privileges.find((item) => item.id === 'turnaround-flex');
  const seasonal = recognizeAlumni().privileges.find((item) => item.id === 'seasonal-lookahead');
  assert.ok(first && flex && seasonal);
  for (const scope of SCOPES) {
    const club = pillar(scope, 'returning-club');
    assert.match(club.direct, /Returning Guest Club/);
    assert.match(club.direct, /counted from direct stays/);
    assert.ok(club.direct.includes(first.summary), scope);
    assert.ok(club.direct.includes(flex.detail), scope);
    assert.ok(club.direct.includes(seasonal.detail), scope);
    assert.match(club.direct, /second direct stay/);
    assert.match(club.direct, /turnaround calendar has room/);
    assert.match(club.direct, /Each one is a request/);
    assert.match(club.direct, /Sundance ski weeks/);
    assert.match(club.direct, /The rate stays the direct stay on the house page/);
    assert.match(club.ota, /not entered as a direct stay/);
    assert.match(club.ota, /not counted from it/);
    assert.doesNotMatch(`${club.direct}\n${club.ota}`, /\$|%\s*off|coupon|point balance/i);
  }
});

test('ratings, booking claims, secrets, phones, and listing ids stay out', () => {
  assert.doesNotMatch(SOURCE, BOOKING);
  assert.doesNotMatch(SOURCE, /\$\d/);
  assert.doesNotMatch(SOURCE, /guest review/i);
  assert.doesNotMatch(SOURCE, /aggregate rating/i);
  assert.doesNotMatch(SOURCE, /door code/i);
  assert.doesNotMatch(SOURCE, /password/i);
  assert.doesNotMatch(SOURCE, /wi-fi|wifi/i);
  const cardProse = CARD.replace(/\$\{[\s\S]*?\}/g, '');
  assert.doesNotMatch(CARD, BOOKING);
  assert.doesNotMatch(CARD, /\$\d/);
  assert.doesNotMatch(cardProse, SECRET);
  assert.doesNotMatch(cardProse, PHONE);
  assert.doesNotMatch(cardProse, RATING);
  assert.equal(cardProse.includes('$'), false);
  assert.deepEqual(trustSafetyIssues(cardProse), []);

  for (const scope of SCOPES) {
    for (const quote of [null, 100_000] as const) {
      const view = directTrustComparison(scope, quote);
      const text = directTrustPlainText(view);
      assert.doesNotMatch(text, BOOKING, scope);
      assert.doesNotMatch(text, SECRET, scope);
      assert.doesNotMatch(text, PHONE, scope);
      assert.doesNotMatch(text, RATING, scope);
      assert.doesNotMatch(text, /testimonial|out of 5|guest favorite/i, scope);
      assert.deepEqual(directTrustIssues(view), [], `${scope} ${quote}`);
      for (const unit of RIVER_UNIT_DETAIL) {
        assert.equal(text.includes(unit.airbnbListingId), false);
      }
    }
  }
});

test('the card is an obsidian and gold comparison strip', () => {
  assert.match(CARD, /data-bot="direct-savings-trust-card"/);
  assert.match(CARD, /data-bot="direct-savings-trust-cta"/);
  assert.match(CARD, /data-bot="direct-savings-illustrative-fee"/);
  assert.match(CARD, /data-bot="direct-savings-fee-withheld"/);
  assert.match(CARD, /Check open dates · Hold with no card/);
  assert.match(CARD, /directTrustComparison/);
  assert.match(CARD, /href=\{comparison\.href\}/);
  assert.match(CARD, /comparison\.companionHref/);
  assert.match(CARD, /fee\.directQuoteLabel/);
  assert.match(CARD, /fee\.airbnbFeeLabel/);
  assert.match(CARD, /fee\.vrboFeeLabel/);
  assert.match(CARD, /fee\.headline/);
  assert.match(CARD, /data-house=\{comparison\.scope\}/);
  assert.match(CARD, /data-fee=\{fee \? 'illustrative' : 'withheld'\}/);
  assert.match(CARD, /data-pillar=\{pillar\.id\}/);
  assert.doesNotMatch(CARD, /HouseSite|HouseListing|from '\.\.\/App'/);
  for (const token of [
    '--uml-ink',
    '--uml-muted',
    '--uml-gold',
    '--uml-gold-ink',
    '--uml-line',
    '--uml-card',
    '--uml-bg',
    '--uml-bg-glow',
    '--uml-surface-2',
    '--uml-glacier',
    '--uml-shadow',
  ]) {
    assert.ok(CARD.includes(`var(${token})`), token);
  }
});
