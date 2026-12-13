import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { SLEEPS, SLEEPS_TOGETHER } from './house-stay.ts';
import {
  EXPLORE_CTA,
  GUEST_JOURNEY_STAGES,
  HOLD_CTA,
  HOLD_REASSURANCE,
  defaultBookingFormSelector,
  editorialSectionOrder,
  formatQuickSummaryBar,
  journeyStageHref,
  prefersReducedMotion,
  resolveNextBestAction,
  type GuestPage,
  type JourneyStageId,
} from './luxury-ux-flow.ts';
import type { HouseId } from './market/types.ts';

const here = dirname(fileURLToPath(import.meta.url));
const flowSource = readFileSync(join(here, 'luxury-ux-flow.ts'), 'utf8');
const cssSource = readFileSync(join(here, '../styles/luxury-cinema.css'), 'utf8');
const revealSource = readFileSync(join(here, '../components/CinematicSectionReveal.tsx'), 'utf8');
const dockSource = readFileSync(join(here, '../components/LuxuryFloatingBar.tsx'), 'utf8');
const railSource = readFileSync(join(here, '../components/GuestJourneyRail.tsx'), 'utf8');

const FORBIDDEN = [/book now/i, /instantly book/i, /confirm booking/i, /pay now/i, /we will charge/i];

const ownedSources = [flowSource, cssSource, revealSource, dockSource, railSource];

test('the guest journey is five stages in order, with a rising progress', () => {
  assert.deepEqual(
    GUEST_JOURNEY_STAGES.map((stage) => stage.id),
    ['discover', 'compare', 'hold_dates', 'prepare_stay', 'arrive_relax'],
  );
  assert.deepEqual(
    GUEST_JOURNEY_STAGES.map((stage) => stage.label),
    ['Discover', 'Match House', '30-Min Hold', 'Prepare Stay', 'Canyon Arrival'],
  );
  assert.deepEqual(
    GUEST_JOURNEY_STAGES.map((stage) => stage.progress),
    [20, 40, 60, 80, 100],
  );
  const hold = GUEST_JOURNEY_STAGES.find((stage) => stage.id === 'hold_dates');
  assert.equal(hold?.cta, HOLD_CTA);
  assert.equal(hold?.reassurance, HOLD_REASSURANCE);
  assert.equal(HOLD_CTA, 'Hold your dates · No card upfront');
  assert.equal(HOLD_REASSURANCE, 'Request a 30-minute hold · No card upfront');
  assert.equal(GUEST_JOURNEY_STAGES[0]?.cta, EXPLORE_CTA);
});

test('discover copy uses the published sleep counts', () => {
  const discover = GUEST_JOURNEY_STAGES[0]?.reassurance ?? '';
  assert.match(discover, new RegExp(`River sleeps ${SLEEPS.river}`));
  assert.match(discover, new RegExp(`Ranch sleeps ${SLEEPS.ranch}`));
  assert.match(discover, new RegExp(`Lindon sleeps ${SLEEPS.lindon}`));
  assert.match(discover, new RegExp(`together sleep ${SLEEPS_TOGETHER}`));
  assert.equal(SLEEPS_TOGETHER, SLEEPS.river + SLEEPS.ranch);
});

test('the next step is one action, and a hold waits for a house plus a party', () => {
  const explore = resolveNextBestAction({ page: 'index', datesChosen: false, guestsChosen: false });
  assert.equal(explore.stageId, 'discover');
  assert.equal(explore.label, 'Explore houses');
  assert.equal(explore.href, '/houses/#houses-grid');
  assert.equal(explore.progress, 20);

  const party = resolveNextBestAction({ page: 'index', datesChosen: true, guestsChosen: false });
  assert.equal(party.label, 'Add your party');
  assert.equal(party.href, '/houses/#check-dates');

  const match = resolveNextBestAction({ page: 'index', datesChosen: true, guestsChosen: true });
  assert.equal(match.stageId, 'compare');
  assert.equal(match.label, 'Match a house');
  assert.equal(match.href, '/houses/#compare-houses');

  const holdFromCollection = resolveNextBestAction({
    page: 'index',
    houseId: 'river',
    datesChosen: true,
    guestsChosen: true,
  });
  assert.equal(holdFromCollection.label, HOLD_CTA);
  assert.equal(holdFromCollection.reassurance, HOLD_REASSURANCE);
  assert.equal(holdFromCollection.href, '/houses/river/#reserve');
  assert.equal(holdFromCollection.progress, 60);

  const chooseDates = resolveNextBestAction({ page: 'house', houseId: 'ranch', datesChosen: false, guestsChosen: false });
  assert.equal(chooseDates.label, 'Choose your dates');
  assert.equal(chooseDates.href, '#dates');
  assert.equal(chooseDates.stageId, 'compare');

  const holdOnHouse = resolveNextBestAction({ page: 'house', houseId: 'ranch', datesChosen: true, guestsChosen: true });
  assert.equal(holdOnHouse.href, '#reserve');
  assert.equal(holdOnHouse.reassurance, HOLD_REASSURANCE);

  const property = resolveNextBestAction({ page: 'property', houseId: 'lindon', datesChosen: true, guestsChosen: true });
  assert.equal(property.href, '#book');
  assert.equal(property.label, HOLD_CTA);

  const prepare = resolveNextBestAction({ page: 'stay', preferencesReady: false, stayHref: '/stay/example' });
  assert.equal(prepare.stageId, 'prepare_stay');
  assert.equal(prepare.href, '/stay/example');
  assert.equal(prepare.progress, 80);

  const arrive = resolveNextBestAction({ page: 'stay', preferencesReady: true, datesChosen: true, guestsChosen: true });
  assert.equal(arrive.stageId, 'arrive_relax');
  assert.equal(arrive.label, 'Open your stay');
  assert.equal(arrive.href, '#stay-home');
  assert.equal(arrive.progress, 100);
});

test('every page, date, party, and house combination stays on an honest step', () => {
  const pages: GuestPage[] = ['index', 'house', 'property', 'stay'];
  const houses: Array<HouseId | null> = [null, 'river', 'ranch', 'lindon'];
  for (const page of pages) {
    for (const datesChosen of [false, true]) {
      for (const guestsChosen of [false, true]) {
        for (const houseId of houses) {
          for (const preferencesReady of [false, true]) {
            const action = resolveNextBestAction({ page, datesChosen, guestsChosen, houseId, preferencesReady });
            const stage = GUEST_JOURNEY_STAGES.find((row) => row.id === action.stageId);
            assert.ok(stage, action.stageId);
            assert.equal(action.progress, stage?.progress);
            assert.ok(action.href.length > 0);
            const spoken = `${action.label}\n${action.reassurance}\n${action.href}`;
            for (const phrase of FORBIDDEN) assert.equal(phrase.test(spoken), false, spoken);
            if (page === 'stay') {
              assert.equal(action.stageId, preferencesReady ? 'arrive_relax' : 'prepare_stay');
            }
            if (action.stageId === 'hold_dates') {
              assert.equal(action.label, HOLD_CTA);
              assert.equal(action.reassurance, HOLD_REASSURANCE);
              assert.equal(page === 'stay', false);
            }
          }
        }
      }
    }
  }
});

test('ribbon jumps land on the page the guest is standing on', () => {
  const onHouse = { page: 'house' as const, houseId: 'ranch' as const };
  assert.equal(journeyStageHref('discover', onHouse), '/houses/#houses-grid');
  assert.equal(journeyStageHref('compare', onHouse), '#photos');
  assert.equal(journeyStageHref('hold_dates', onHouse), '#reserve');
  assert.equal(journeyStageHref('prepare_stay', { page: 'index' }), '/houses/#ask-guide');
  assert.equal(journeyStageHref('arrive_relax', { page: 'index' }), '/houses/#live-canyon');
  assert.equal(journeyStageHref('hold_dates', { page: 'property' }), '#book');
  assert.equal(journeyStageHref('prepare_stay', { page: 'stay', stayHref: '/stay/abc' }), '/stay/abc');
  assert.deepEqual(
    (['discover', 'compare', 'hold_dates', 'prepare_stay', 'arrive_relax'] as JourneyStageId[]).map((id) => id),
    GUEST_JOURNEY_STAGES.map((stage) => stage.id),
  );
});

test('editorial cadence keeps photographs ahead of the date tools', () => {
  assert.deepEqual(
    editorialSectionOrder('index').map((beat) => beat.id),
    ['hero', 'houses-grid', 'check-dates', 'compare-houses', 'live-canyon', 'houses-group', 'ask-guide'],
  );
  assert.deepEqual(
    editorialSectionOrder('house').map((beat) => beat.id),
    ['photos', 'story', 'facts', 'dates', 'rooms', 'amenities', 'canyon', 'rules'],
  );
  const index = editorialSectionOrder('index');
  assert.ok(index.findIndex((beat) => beat.id === 'houses-grid') < index.findIndex((beat) => beat.id === 'check-dates'));
  assert.equal(index.at(-1)?.id, 'ask-guide');
  const house = editorialSectionOrder('house');
  assert.ok(house.findIndex((beat) => beat.id === 'photos') < house.findIndex((beat) => beat.id === 'story'));
  assert.ok(house.findIndex((beat) => beat.id === 'story') < house.findIndex((beat) => beat.id === 'dates'));
});

test('the dock summary is one line and reads sleep counts from SLEEPS', () => {
  assert.equal(
    formatQuickSummaryBar('river', '2026-08-01', '2026-08-05', 8),
    `River House · sleeps ${SLEEPS.river} · Aug 1\u20135 · 8 guests`,
  );
  assert.equal(
    formatQuickSummaryBar('ranch', '2026-08-30', '2026-09-02', '4'),
    `Ranch House · sleeps ${SLEEPS.ranch} · Aug 30\u2013Sep 2 · 4 guests`,
  );
  assert.equal(
    formatQuickSummaryBar(null, '', '', null),
    `Three houses · sleeps ${SLEEPS.river}, ${SLEEPS.ranch}, and ${SLEEPS.lindon}`,
  );
  assert.equal(formatQuickSummaryBar('lindon', '', '', 1), `Lindon House · sleeps ${SLEEPS.lindon} · 1 guest`);
  assert.equal(formatQuickSummaryBar('lindon', 'nope', 'also', 'many'), `Lindon House · sleeps ${SLEEPS.lindon}`);
  const summary = formatQuickSummaryBar('river', '2026-12-30', '2027-01-02', 2);
  assert.equal(summary.includes('\n'), false);
  assert.match(summary, new RegExp(`sleeps ${SLEEPS.river}`));
  assert.match(summary, /2 guests/);
  for (const phrase of FORBIDDEN) assert.equal(phrase.test(summary), false);
});

test('owned modules never use a second sleep literal or a forbidden booking phrase', () => {
  for (const source of ownedSources) {
    assert.doesNotMatch(source, /\bsleeps \d+/i);
    assert.doesNotMatch(source, /\bSleeps \d+/);
    assert.doesNotMatch(source, /together sleep \d/);
    for (const phrase of FORBIDDEN) assert.equal(phrase.test(source), false, phrase.source);
  }
  assert.match(flowSource, /SLEEPS_TOGETHER/);
  assert.match(flowSource, /prefers-reduced-motion: reduce/);
});

test('the cinema sheet keeps both themes, the type scale, and a reduced-motion stop', () => {
  assert.match(cssSource, /--uml-display-hero/);
  assert.match(cssSource, /--uml-display-section/);
  assert.match(cssSource, /--uml-editorial-measure/);
  assert.match(cssSource, /\.uml-reveal\b/);
  assert.match(cssSource, /\.uml-reveal-visible\b/);
  assert.match(cssSource, /#07110f/);
  assert.match(cssSource, /#d4b56a/);
  assert.match(cssSource, /#3d8f8a/);
  assert.match(cssSource, /#f6f3ec/);
  assert.match(cssSource, /html\[data-theme="snow"\]/);
  assert.match(cssSource, /@view-transition\s*\{[^}]*navigation:\s*auto;/s);
  const reduceAt = cssSource.indexOf('@media (prefers-reduced-motion: reduce)');
  assert.ok(reduceAt > 0);
  const reduce = cssSource.slice(reduceAt);
  assert.match(reduce, /\.uml-reveal/);
  assert.match(reduce, /\.uml-parallax-photo/);
  assert.match(reduce, /animation:\s*none/);
  assert.match(reduce, /transform:\s*none/);
  assert.match(revealSource, /IntersectionObserver/);
  assert.match(revealSource, /fade-up/);
  assert.match(revealSource, /curtain/);
  assert.match(revealSource, /parallax-frame/);
  assert.match(revealSource, /editorial-stagger/);
  assert.match(revealSource, /prefersReducedMotion/);
  assert.match(dockSource, /Ask Nora/);
  assert.match(dockSource, /uml:open-concierge/);
  assert.match(dockSource, /data-hidden/);
  assert.match(dockSource, /GuestThemeToggle/);
  assert.match(railSource, /GUEST_JOURNEY_STAGES/);
  assert.match(railSource, /guest-journey-rail/);
  assert.equal(defaultBookingFormSelector('house'), '[data-bot="reserve-card"]');
  assert.equal(defaultBookingFormSelector('stay'), '');
  if (typeof window === 'undefined') assert.equal(prefersReducedMotion(), true);
});
