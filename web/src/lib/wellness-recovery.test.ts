import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { WellnessRecoveryGuide } from '../components/WellnessRecoveryGuide.tsx';
import { houseProfile } from './house-catalog.ts';
import { houseRules, quietHoursSentence } from './house-rules.ts';
import { houseCheckout, houseStay } from './house-stay.ts';
import type { HouseId } from './market/types.ts';
import {
  WELLNESS_DISCLAIMER,
  WELLNESS_GOALS,
  WELLNESS_HOUSES,
  WELLNESS_INTENSITIES,
  WELLNESS_STEPS,
  buildWellnessSession,
  formatWellnessPlan,
  normalizeWellnessGoal,
  normalizeWellnessHouse,
  normalizeWellnessIntensity,
  publishedWellnessProfile,
  wellnessMapsSearchUrl,
  wellnessSessionViolations,
  wellnessStepMinutes,
  type WellnessGoal,
  type WellnessHouse,
  type WellnessIntensity,
} from './wellness-recovery.ts';

const PLACES = WELLNESS_HOUSES;
const GOALS = WELLNESS_GOALS.map((item) => item.id);
const PACES = WELLNESS_INTENSITIES.map((item) => item.id);
const SINGLE: readonly HouseId[] = ['river', 'ranch', 'lindon'];

function catalogBlob(house: HouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => group.items),
  ].join('\n');
}

test('published heat matches each house listing', () => {
  const riverText = catalogBlob('river');
  const ranchText = catalogBlob('ranch');
  const lindonText = catalogBlob('lindon');
  assert.match(riverText, /Barrel sauna/);
  assert.match(riverText, /\bHot tub\b/);
  assert.match(riverText, /Provo River/);
  assert.doesNotMatch(ranchText, /sauna/i);
  assert.match(ranchText, /hot tub/i);
  assert.match(ranchText, /pergola/i);
  assert.match(ranchText, /brick fireplace/i);
  assert.doesNotMatch(lindonText, /sauna|hot tub|pergola/i);
  assert.match(lindonText, /Stone fireplace/);
  assert.match(lindonText, /Fenced yard/);
  assert.match(lindonText, /Covered front porch/);
  assert.match(lindonText, /Private balcony with bistro seating/);

  const river = publishedWellnessProfile('river');
  const ranch = publishedWellnessProfile('ranch');
  const lindon = publishedWellnessProfile('lindon');
  assert.equal(river.hasSauna, true);
  assert.equal(river.hasHotTub, true);
  assert.equal(river.hasPergola, false);
  assert.equal(river.hasRiver, true);
  assert.equal(river.hasCoffee, false);
  assert.equal(river.sharedGrounds?.includes('recreation wing'), true);
  assert.equal(river.sharedGrounds?.includes('garage suite'), true);
  assert.equal(river.coverCheckout, null);
  assert.equal(ranch.hasSauna, false);
  assert.equal(ranch.hasHotTub, true);
  assert.equal(ranch.hasPergola, true);
  assert.equal(ranch.sharedGrounds, null);
  assert.equal(ranch.coverCheckout, 'Put the hot tub cover back on.');
  assert.equal(ranch.tubCare, houseRules('ranch').find((rule) => rule.id === 'tub')?.text);
  assert.equal(lindon.hasSauna, false);
  assert.equal(lindon.hasHotTub, false);
  assert.equal(lindon.hasPergola, false);
  assert.equal(lindon.hasFireplace, true);
  assert.equal(lindon.hasPorch, true);
  assert.equal(lindon.hasBalcony, true);
  assert.equal(lindon.hasFencedYard, true);
  assert.equal(lindon.hasCoffee, true);
  assert.equal(lindon.coverCheckout, null);
  assert.equal(lindon.sharedGrounds, null);
  const ranchCopy = [
    ranch.hotTubLabel,
    ranch.pergolaLabel,
    ranch.soakHighlight,
    ranch.fireplaceSentence,
    ranch.firePitLabel,
    ranch.tubCare,
    ranch.coverCheckout,
    ranch.sharedGrounds,
    ranch.sundanceLine,
  ].join('\n');
  const lindonCopy = [
    lindon.fireplaceLabel,
    lindon.porchLabel,
    lindon.balconyLabel,
    lindon.yardLabel,
    lindon.coffeeLabel,
    lindon.soakHighlight,
    lindon.sharedGrounds,
    lindon.sundanceLine,
  ].join('\n');
  assert.equal(ranch.saunaLabel, null);
  assert.doesNotMatch(ranchCopy, /sauna/i);
  assert.equal(lindon.saunaLabel, null);
  assert.equal(lindon.hotTubLabel, null);
  assert.doesNotMatch(lindonCopy, /sauna|hot tub|pergola/i);
});

test('unknown house, goal, and pace fall back without throwing', () => {
  assert.equal(normalizeWellnessHouse('river'), 'river');
  assert.equal(normalizeWellnessHouse('ranch'), 'ranch');
  assert.equal(normalizeWellnessHouse('lindon'), 'lindon');
  assert.equal(normalizeWellnessHouse('together'), 'together');
  assert.equal(normalizeWellnessHouse('nope'), 'together');
  assert.equal(normalizeWellnessHouse(null), 'together');
  assert.equal(normalizeWellnessGoal('ski_legs'), 'ski_legs');
  assert.equal(normalizeWellnessGoal('trail_river_reset'), 'trail_river_reset');
  assert.equal(normalizeWellnessGoal('quiet_retreat'), 'quiet_retreat');
  assert.equal(normalizeWellnessGoal('nope'), 'altitude_arrival');
  assert.equal(normalizeWellnessIntensity('classic'), 'classic');
  assert.equal(normalizeWellnessIntensity('gentle'), 'gentle');
  assert.equal(normalizeWellnessIntensity(undefined), 'gentle');
  const fallback = buildWellnessSession({ house: 'cabin', goal: 'spa', intensity: 'hard' });
  assert.equal(fallback.house, 'together');
  assert.equal(fallback.goal, 'altitude_arrival');
  assert.equal(fallback.intensity, 'gentle');
  assert.deepEqual(wellnessSessionViolations(fallback), []);
});

test('bodywork map is a search, not a held appointment', () => {
  const url = new URL(wellnessMapsSearchUrl());
  assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/search/');
  assert.equal(url.searchParams.get('api'), '1');
  assert.match(url.searchParams.get('query') ?? '', /Sundance Spa/);
  assert.match(url.searchParams.get('query') ?? '', /Utah Valley/);
  assert.doesNotMatch(url.toString(), /\$/);
  const session = buildWellnessSession({ house: 'river', goal: 'ski_legs', intensity: 'classic' });
  assert.equal(session.mapsUrl, wellnessMapsSearchUrl());
  assert.match(session.mapsNote, /Nothing is held/);
  assert.match(session.mapsNote, /no rate is quoted/);
  assert.doesNotMatch(session.planText, /book now|instant book|reserve now|pay now/i);
});

test('gentle holds are shorter than classic, and arrival stays lighter', () => {
  assert.equal(wellnessStepMinutes('altitude_arrival', 'gentle', 'main'), 8);
  assert.equal(wellnessStepMinutes('altitude_arrival', 'classic', 'main'), 12);
  assert.equal(wellnessStepMinutes('ski_legs', 'gentle', 'main'), 12);
  assert.equal(wellnessStepMinutes('ski_legs', 'classic', 'main'), 20);
  assert.equal(wellnessStepMinutes('quiet_retreat', 'classic', 'cool_down'), 12);
  assert.ok(wellnessStepMinutes('altitude_arrival', 'gentle', 'main') < wellnessStepMinutes('ski_legs', 'gentle', 'main'));
  assert.ok(wellnessStepMinutes('ski_legs', 'gentle', 'main') < wellnessStepMinutes('ski_legs', 'classic', 'main'));
  assert.deepEqual(WELLNESS_STEPS, ['warm_up', 'main', 'cool_down']);
  assert.deepEqual(GOALS, ['altitude_arrival', 'ski_legs', 'trail_river_reset', 'quiet_retreat']);
  assert.deepEqual(PACES, ['gentle', 'classic']);
});

test('every house, goal, and pace stays public and house-true', () => {
  const cover = houseCheckout('ranch').find((line) => /hot tub cover/i.test(line));
  const fireplaceOff = houseCheckout('river').find((line) => /fireplace/i.test(line));
  const tubCare = houseRules('ranch').find((rule) => rule.id === 'tub')?.text ?? '';
  const caution = houseStay('river').notes.find((note) => note.title === 'The river')?.body ?? '';
  const fishing = houseStay('river').nearby.find((place) => /Fly fishing/i.test(place.name));
  assert.ok(cover);
  assert.ok(fireplaceOff);
  assert.ok(tubCare);
  assert.ok(caution);
  assert.ok(fishing);

  for (const house of PLACES) {
    for (const goal of GOALS) {
      for (const intensity of PACES) {
        const label = `${house} ${goal} ${intensity}`;
        const session = buildWellnessSession({ house, goal, intensity });
        assert.equal(session.house, house, label);
        assert.equal(session.goal, goal, label);
        assert.equal(session.intensity, intensity, label);
        assert.equal(session.steps.length, 3, label);
        assert.deepEqual(
          session.steps.map((step) => step.title),
          ['Warm-Up', 'Main Session', 'Cool-Down & Hydrate'],
          label,
        );
        for (const step of session.steps) {
          assert.equal(step.minutes, wellnessStepMinutes(goal, intensity, step.id), `${label} ${step.id}`);
        }
        assert.equal(session.planText, formatWellnessPlan(session), label);
        assert.equal(session.disclaimer, WELLNESS_DISCLAIMER, label);
        assert.deepEqual(wellnessSessionViolations(session), [], label);
        assert.equal(session.planText.includes(fireplaceOff), true, label);
        assert.equal(session.saunaHouses.includes('ranch'), false, label);
        assert.equal(session.saunaHouses.includes('lindon'), false, label);
        assert.equal(session.hotTubHouses.includes('lindon'), false, label);

        const homes = house === 'together' ? (['river', 'ranch'] as const) : ([house] as const);
        for (const home of homes) {
          assert.equal(session.planText.includes(quietHoursSentence(home)), true, label);
          assert.equal(session.planText.includes(houseStay(home).checkIn), true, label);
          assert.equal(session.planText.includes(houseStay(home).checkOut), true, label);
        }

        if (house === 'ranch' || house === 'together') {
          assert.equal(session.planText.includes(cover), true, label);
          assert.equal(session.planText.includes(tubCare), true, label);
        }
        if (house === 'river' || house === 'lindon') {
          assert.equal(session.planText.includes(cover), false, label);
        }
        if (house === 'river' || house === 'together') {
          assert.match(session.planText, /barrel sauna/i, label);
          assert.match(session.planText, /hot tub lid/i, label);
          assert.match(session.planText, /shared grounds/i, label);
          assert.match(session.planText, /not private to that wing/i, label);
          assert.equal(session.planText.includes(caution), true, label);
        }
        if (house === 'ranch') {
          assert.doesNotMatch(session.planText, /sauna/i, label);
          assert.doesNotMatch(session.planText, /shared grounds/i, label);
        }
        if (house === 'lindon') {
          assert.doesNotMatch(session.planText, /sauna|hot tub|pergola/i, label);
          assert.match(session.planText, /stone fireplace/i, label);
          assert.match(session.planText, /fenced yard/i, label);
          assert.match(session.planText, /covered front porch/i, label);
        }
        if (house === 'river') assert.doesNotMatch(session.planText, /pergola/i, label);
        if (house === 'together') {
          assert.match(session.planText, /The barrel sauna is at the River House/);
          assert.match(session.planText, /The hot tub under the pergola is at the Ranch House/);
          assert.doesNotMatch(session.planText, /sauna[^.]*Ranch House/i, label);
          assert.doesNotMatch(session.planText, /Ranch House[^.]*sauna/i, label);
        }
        if (goal === 'altitude_arrival') {
          assert.match(session.planText, /light first evening/i, label);
          assert.match(session.planText, /mountain air is dry/i, label);
          assert.match(session.planText, /The sun is strong/, label);
        }
        if (goal === 'ski_legs') {
          assert.match(session.planText, /Sundance Mountain Resort/, label);
          assert.match(session.planText, /stretch/i, label);
        }
        if (goal === 'trail_river_reset' && (house === 'river' || house === 'together')) {
          assert.match(session.planText, /cold and fast/i, label);
          assert.equal(session.planText.includes(fishing.name), true, label);
          assert.equal(session.planText.includes(fishing.note), true, label);
        }
        if (goal === 'trail_river_reset' && house === 'ranch') {
          assert.match(session.planText, /not the yard/i, label);
          assert.doesNotMatch(session.planText, /cold and fast/i, label);
        }
        if (goal === 'quiet_retreat') assert.match(session.planText, /slow morning/i, label);
        if (goal === 'quiet_retreat' && (house === 'ranch' || house === 'together')) {
          assert.equal(session.planText.includes('Coffee maker'), true, label);
        }
        if (goal === 'quiet_retreat' && house === 'lindon') {
          assert.equal(session.planText.includes('Coffee and tea station'), true, label);
        }
        if (goal === 'quiet_retreat' && house === 'river') {
          assert.doesNotMatch(session.planText, /Coffee maker|Coffee and tea station/, label);
          assert.match(session.planText, /kitchen/i, label);
        }
        if (intensity === 'gentle') {
          assert.match(session.planText, /Gentle pace/, label);
          assert.doesNotMatch(session.planText, /Classic pace/, label);
        }
        if (intensity === 'classic') {
          assert.match(session.planText, /Classic pace/, label);
          assert.doesNotMatch(session.planText, /Gentle pace/, label);
        }
      }
    }
  }
});

test('ski notes stay with the house that publishes them', () => {
  const river = buildWellnessSession({ house: 'river', goal: 'ski_legs', intensity: 'classic' });
  const ranch = buildWellnessSession({ house: 'ranch', goal: 'ski_legs', intensity: 'gentle' });
  const pair = buildWellnessSession({ house: 'together', goal: 'ski_legs', intensity: 'classic' });
  assert.match(river.planText, /Your home mountain/);
  assert.match(ranch.planText, /closest ski hill/);
  assert.match(pair.planText, /Your home mountain/);
  assert.match(pair.planText, /closest ski hill/);
  assert.match(river.planText, /door closed while it warms/i);
  assert.match(ranch.planText, /hot tub under a pergola/i);
  assert.doesNotMatch(ranch.planText, /barrel/i);
});

test('the guide renders the three-step plan for each stay', () => {
  const houses: WellnessHouse[] = ['together', 'river', 'ranch', 'lindon'];
  for (const house of houses) {
    const html = renderToStaticMarkup(createElement(WellnessRecoveryGuide, { house }));
    assert.match(html, /data-bot="wellness-recovery-guide"/);
    assert.match(html, new RegExp(`data-house="${house}"`));
    assert.match(html, /data-goal="altitude_arrival"/);
    assert.match(html, /data-intensity="gentle"/);
    assert.match(html, /data-themes="alpine-pine fresh-snow"/);
    assert.match(html, /Warm-Up/);
    assert.match(html, /Main Session/);
    assert.match(html, /Cool-Down &amp; Hydrate/);
    assert.match(html, /data-bot="wellness-step-warm_up"/);
    assert.match(html, /data-bot="wellness-step-main"/);
    assert.match(html, /data-bot="wellness-step-cool_down"/);
    assert.match(html, /Copy Wellness &amp; Recovery Plan/);
    assert.match(html, /data-bot="wellness-recovery-plan"/);
    assert.match(html, /data-bot="wellness-maps-link"/);
    assert.match(html, /https:\/\/www\.google\.com\/maps\/search\/\?api=1/);
    assert.match(html, /Sundance\+Spa/);
    assert.match(html, /Utah\+Valley/);
    assert.match(html, /General travel comfort only/);
    assert.match(html, /prefers-reduced-motion/);
    assert.match(html, /focus-visible/);
    assert.match(html, /--uml-gold/);
    assert.match(html, /font-display/);
    assert.doesNotMatch(html, /\$/);
    assert.doesNotMatch(html, /801-|435-/);
    assert.doesNotMatch(html, /book now|instant book|reserve now/i);
    const goalButton = html.match(/<button[^>]*data-bot="wellness-goal-altitude_arrival"[^>]*>/)?.[0] ?? '';
    assert.match(goalButton, /aria-pressed="true"/);
  }

  const ranch = renderToStaticMarkup(createElement(WellnessRecoveryGuide, { house: 'ranch' }));
  const lindon = renderToStaticMarkup(createElement(WellnessRecoveryGuide, { house: 'lindon' }));
  const river = renderToStaticMarkup(createElement(WellnessRecoveryGuide, { house: 'river' }));
  const pair = renderToStaticMarkup(createElement(WellnessRecoveryGuide, {}));
  assert.doesNotMatch(ranch, /sauna/i);
  assert.match(ranch, /data-heat="tub"/);
  assert.match(ranch, /pergola/i);
  assert.doesNotMatch(lindon, /sauna|hot tub|pergola/i);
  assert.match(lindon, /data-heat="hearth"/);
  assert.match(lindon, /Stone fireplace/);
  assert.match(river, /barrel sauna/i);
  assert.doesNotMatch(river, /pergola/i);
  assert.match(river, /data-heat="barrel"/);
  assert.match(pair, /data-house="together"/);
  assert.match(pair, /The barrel sauna is at the River House/);
  assert.match(pair, /The hot tub under the pergola is at the Ranch House/);
  assert.match(pair, /data-heat="barrel"/);
});

test('pure helpers stay off the DOM and the copy button can fall back to select', () => {
  const lib = readFileSync(new URL('./wellness-recovery.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/WellnessRecoveryGuide.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(lib, /\b(?:document|window|navigator|localStorage)\b/);
  assert.doesNotMatch(lib, /801-|435-/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /navigator\.clipboard/);
  assert.match(ui, /data-bot="wellness-recovery-guide"/);
  assert.match(ui, /Copy Wellness & Recovery Plan/);
  assert.equal(SINGLE.length, 3);
});
