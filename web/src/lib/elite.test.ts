import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { hospitableRedirect } from './elite-cutover.ts';
import { checkoutCents, checkoutEligible, paymentMatchesQuote, stripeKeyMode, STRIPE_SESSION_MINUTES } from './elite-checkout.ts';
import { isGuestFrontDoor } from './elite-front.ts';
import { firstPaintInner } from './elite-paint.ts';
import { matchTrip } from './elite-match.ts';
import { OCCASIONS, occasionSleepLine } from './elite-occasions.ts';
import { memberLine, quoteMail, referralCreditCents, referralLine, watchLine } from './elite-watch.ts';
import { publicReview, reviewDraft } from './elite-reviews.ts';
import { boardShares, claimRoom } from './elite-board.ts';
import { experienceById, experienceMenu } from './elite-experiences.ts';
import { runPublicTool } from './elite-public-tools.ts';
import { GOOGLE_VR_ELIGIBILITY, vacationFeed } from './elite-feed.ts';
import { autoMessageDecision, parseHostText, samePhone, seamStatus, walletPass } from './elite-autopilot.ts';
import { canyonNow } from './elite-hero.ts';
import { cutoverReady } from './platform/guest-ops.ts';
import { APPROVED_REVIEWS } from './guest-content.ts';
import { houseVideos } from './house-photos.ts';
import { SLEEPS_TOGETHER } from './house-stay.ts';

const empty = { asOf: '2026-11-12', calendar: 'unread' as const, taken: {}, closed: {}, snow48: null, riverCfs: null, advisory: '' };

test('the front door is only the bare slash', () => {
  assert.equal(isGuestFrontDoor('/', ''), true);
  assert.equal(isGuestFrontDoor('/', '#/overview'), false);
  assert.equal(isGuestFrontDoor('/houses/', ''), false);
  const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
  const routed = app.slice(app.indexOf('export default function App'));
  assert.match(routed, /useAddress\(\)/, 'the guest page never re-reads a hash, so Host desk stays on the houses');
  assert.equal(cutoverReady(), false);
  assert.equal(hospitableRedirect('wilhite-portfolio.pages.dev', '/property/provo-riverhouse-6-king-beds-sleeps-24'), null);
  assert.equal(hospitableRedirect('utahmountainluxury.com', '/property/provo-riverhouse-6-king-beds-sleeps-24'), '/houses/river/');
});

test('public copy does not invent a price, a review, a video, or a deposit', () => {
  assert.deepEqual(APPROVED_REVIEWS, []);
  assert.deepEqual(houseVideos('river'), []);
  assert.equal(firstPaintInner('/').includes('$'), false);
  assert.equal(quoteMail({ house: 'river', href: '/houses/river/' }).body.includes('$'), false);
  assert.match(memberLine(), /No member rate is published/);
  assert.equal(referralCreditCents(undefined), null);
  assert.match(referralLine(null), /No credit amount is published/);
  assert.match(watchLine(null), /could not be read/);
  assert.match(watchLine(false), /Nothing was sent/);
  for (const page of OCCASIONS) {
    assert.equal(page.summary.includes('$'), false, page.slug);
    assert.doesNotMatch(page.summary, /graduation/i);
  }
  assert.match(occasionSleepLine(['river', 'ranch']), new RegExp(String(SLEEPS_TOGETHER)));
  assert.match(GOOGLE_VR_ELIGIBILITY, /Not submitted/);
  assert.equal(vacationFeed('https://wilhite-portfolio.pages.dev').googleSubmission, 'not-submitted');
  assert.equal(vacationFeed('https://wilhite-portfolio.pages.dev').listings[0]?.priceInFeed, false);
});

test('Nora does not say a house is open when the calendar was not read', () => {
  const match = matchTrip({
    question: '30 of us, hot tub, first week of March',
    asOf: '2026-11-12',
    calendar: 'unread',
  });
  const text = JSON.stringify(match);
  assert.equal(text.includes('$'), false);
  assert.match(match.answer, /could not be read/);
  assert.equal(/is open/.test(text), false);
  const tooBig = matchTrip({ question: '80 of us', asOf: '2026-11-12', calendar: 'unread' });
  assert.equal(tooBig.person, true);
  assert.match(tooBig.answer, new RegExp(String(SLEEPS_TOGETHER)));
});

test('a review is pending, and a code does not publish', () => {
  const draft = reviewDraft({ house: 'ranch', who: 'Ada L', stayMonth: '2026-08', text: 'We had a wonderful week with the whole family here.' });
  assert.equal(draft.ok && draft.review.status, 'pending');
  const coded = reviewDraft({ house: 'ranch', who: 'Ada L', stayMonth: '2026-08', text: 'The door code was 1234 and we loved the house.' });
  assert.equal(coded.ok, false);
  assert.equal(publicReview({ house: 'ranch', who: 'Ada L', stayMonth: '2026-08', text: 'Lovely stay with the family.', source: 'Direct', status: 'pending' }), null);
});

test('checkout charges the stored quote and refuses a live key', () => {
  assert.equal(stripeKeyMode('sk_live_x'), 'refused-live');
  assert.equal(stripeKeyMode('sk_test_x'), 'test');
  assert.equal(STRIPE_SESSION_MINUTES, 30);
  assert.equal(checkoutCents(1960), 196000);
  assert.equal(checkoutEligible({ propertyId: 'river', alsoPropertyId: 'ranch' }).ok, false);
  assert.equal(checkoutEligible({ propertyId: 'river', units: ['main'] }).ok, false);
  assert.equal(checkoutEligible({ propertyId: 'river', guests: 8, quotedTotal: 1960 }).ok, true);
  assert.equal(paymentMatchesQuote({ paymentStatus: 'paid', amountTotal: 100, requestId: 'a', expectedRequestId: 'a', expectedCents: 200 }).ok, false);
});

test('a board share adds up, and an add-on without a price stays a request', () => {
  const shares = boardShares(100, ['Ada', 'Bea', 'Cy']);
  assert.ok(shares);
  assert.equal(Math.round(shares.reduce((sum, share) => sum + Math.round(share.amount * 100), 0)), 10000);
  assert.equal(boardShares(null, ['Ada']), null);
  const claim = claimRoom([], 'Master bedroom', 'Ada');
  assert.equal(claim.ok, true);
  const menu = experienceMenu('river');
  assert.equal(experienceById('river', 'groceries')?.price, 40);
  assert.equal(experienceById('river', 'chef')?.price, null);
  assert.equal(menu.some((item) => /door code/i.test(item.detail)), false);
});

test('public tools quote nothing when the calendar is unread', () => {
  const quote = runPublicTool('quote_stay', { house: 'river', checkIn: '2026-12-10', checkOut: '2026-12-12' }, empty);
  assert.equal(quote.ok, true);
  if (quote.ok) assert.equal(quote.result.price, null);
  const canyon = runPublicTool('canyon_conditions', {}, empty);
  assert.equal(canyon.ok, true);
  if (canyon.ok) assert.equal(canyon.result.roadOpen, false);
  const hidden = runPublicTool('pricing_run', {}, empty);
  assert.equal(hidden.ok, false);
});

test('autopilot does not open a lock or sign a pass', () => {
  assert.equal(parseHostText('YES abcdef').action, 'accept');
  assert.equal(parseHostText('hello').action, 'unknown');
  assert.equal(samePhone('+1 (801) 555-1212', '8015551212'), true);
  assert.equal(samePhone('8015550000', '8015551212'), false);
  assert.equal(seamStatus(true).unlocks, false);
  assert.equal(walletPass({ house: 'River', checkIn: '2026-12-01', checkOut: '2026-12-04' }).signed, false);
  assert.equal(walletPass({ house: 'River', checkIn: '2026-12-01', checkOut: '2026-12-04' }).payload.doorCode, null);
  assert.equal(autoMessageDecision({ trusted: false, due: true }).send, false);
  const now = canyonNow({ house: 'river', date: '2026-12-01', snowInches: null, riverCfs: null, alert: null, reducedMotion: true });
  assert.equal(now.motion, 'still');
  assert.match(now.line, /Alpenglow/);
  assert.equal(now.line.includes('cfs'), false);
  assert.equal(now.line.includes('inches'), false);
  const unread = canyonNow({ house: 'river', date: 'not-a-date', snowInches: null, riverCfs: null, alert: null, reducedMotion: false });
  assert.match(unread.line, /could not be read/);
  assert.equal(unread.motion, 'drift');
});
