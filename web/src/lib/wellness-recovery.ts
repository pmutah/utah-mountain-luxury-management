/**
 * Mountain altitude, ski-leg, and thermal recovery plans for guests.
 *
 * Heat, water, and hearth lines are read from the published house catalog, the guest
 * stay guide, and the house rules. The Ranch House never grows a sauna. The Lindon
 * House never grows a hot tub or a sauna. The River House barrel sauna and hot tub
 * stay shared grounds for a recreation-wing or garage-suite stay.
 *
 * Copy is general travel comfort. It is not medical advice. Prices, entry codes,
 * network passwords, phone numbers, ratings, and booking promises stay off the plan.
 */

import { houseProfile } from './house-catalog';
import { houseRules, quietHoursSentence } from './house-rules';
import { houseCheckout, houseStay } from './house-stay';
import type { HouseId } from './market/types';

export const WELLNESS_GOALS = [
  {
    id: 'altitude_arrival',
    label: 'Altitude arrival',
    detail: 'First-day pacing, water, and a light evening.',
  },
  {
    id: 'ski_legs',
    label: 'Ski legs',
    detail: 'After Sundance: warm up, ease the legs, and wind down by firelight.',
  },
  {
    id: 'trail_river_reset',
    label: 'Trail and river',
    detail: 'After a hike or a cold-water hour on the Provo River.',
  },
  {
    id: 'quiet_retreat',
    label: 'Quiet retreat',
    detail: 'A slow morning with reading and the comfort this stay actually has.',
  },
] as const;

export type WellnessGoal = (typeof WELLNESS_GOALS)[number]['id'];

export const WELLNESS_INTENSITIES = [
  { id: 'gentle', label: 'Gentle', detail: 'Shorter holds and a lighter evening.' },
  { id: 'classic', label: 'Classic', detail: 'A fuller warm-up and a longer main session.' },
] as const;

export type WellnessIntensity = (typeof WELLNESS_INTENSITIES)[number]['id'];

export const WELLNESS_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;
export type WellnessHouse = (typeof WELLNESS_HOUSES)[number];

export const WELLNESS_STEPS = ['warm_up', 'main', 'cool_down'] as const;
export type WellnessStepId = (typeof WELLNESS_STEPS)[number];

export const WELLNESS_STEP_TITLES: Record<WellnessStepId, string> = {
  warm_up: 'Warm-Up',
  main: 'Main Session',
  cool_down: 'Cool-Down & Hydrate',
};

export const WELLNESS_DISCLAIMER = 'General travel comfort only — not medical advice.';

export const WELLNESS_MAPS_QUERY = 'Sundance Spa, Utah Valley wellness';
export const WELLNESS_MAPS_NOTE =
  'Map search for Sundance Spa and Utah Valley wellness corridors. Nothing is held and no rate is quoted.';
export const WELLNESS_MAPS_LINK_LABEL = 'Search Sundance Spa and Utah Valley wellness';

export const WELLNESS_BANNED: readonly { id: string; pattern: RegExp }[] = [
  { id: 'price', pattern: /\$/ },
  { id: 'door-code', pattern: /door\s*code/i },
  { id: 'wifi', pattern: /wi-?fi|\bwifi\b/i },
  { id: 'password', pattern: /password/i },
  { id: 'phone-801', pattern: /\b801[-.\s]/ },
  { id: 'phone-435', pattern: /\b435[-.\s]/ },
  { id: 'phone', pattern: /\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/ },
  { id: 'instant-book', pattern: /\b(?:book now|instant book|instantly book|reserve now|pay now)\b/i },
  {
    id: 'medical-claim',
    pattern:
      /\b(?:cures?|heals?|healing|treat(?:ment|s)?|diagnos(?:e|is)|prescription|detox|clinical(?:ly)?|therap(?:y|eutic)|altitude sickness|pain relief)\b/i,
  },
  { id: 'dosage', pattern: /\b\d+\s*(?:mg|ml|mcg)\b/i },
  { id: 'rating', pattern: /\b\d(?:\.\d)?\s*stars?\b|\brated\s+\d/i },
];

export type WellnessStep = {
  id: WellnessStepId;
  title: string;
  minutes: number;
  setting: 'indoor' | 'outdoor' | 'mixed';
  guidance: string;
};

export type WellnessHouseProfile = {
  house: HouseId;
  name: string;
  quietHours: string;
  checkIn: string;
  checkOut: string;
  hasSauna: boolean;
  hasHotTub: boolean;
  hasPergola: boolean;
  hasFireplace: boolean;
  hasFirePit: boolean;
  hasRiver: boolean;
  hasPorch: boolean;
  hasBalcony: boolean;
  hasFencedYard: boolean;
  hasCoffee: boolean;
  saunaLabel: string | null;
  hotTubLabel: string | null;
  pergolaLabel: string | null;
  fireplaceLabel: string | null;
  fireplaceSentence: string | null;
  firePitLabel: string | null;
  riverLabel: string | null;
  porchLabel: string | null;
  balconyLabel: string | null;
  yardLabel: string | null;
  coffeeLabel: string | null;
  soakHighlight: string | null;
  riverCaution: string | null;
  tubCare: string | null;
  coverCheckout: string | null;
  fireplaceCheckout: string | null;
  sharedGrounds: string | null;
  sundanceLine: string;
  fishingLine: string | null;
};

export type WellnessSession = {
  house: WellnessHouse;
  placeLabel: string;
  goal: WellnessGoal;
  goalLabel: string;
  goalDetail: string;
  intensity: WellnessIntensity;
  intensityLabel: string;
  disclaimer: string;
  thermalTruth: string;
  quietHours: string;
  checkIn: string;
  checkOut: string;
  saunaHouses: readonly HouseId[];
  hotTubHouses: readonly HouseId[];
  sharedGrounds: string | null;
  houseCare: readonly string[];
  steps: readonly WellnessStep[];
  mapsQuery: string;
  mapsUrl: string;
  mapsNote: string;
  mapsLinkLabel: string;
  planText: string;
};

export type WellnessSessionInput = {
  house?: string | null;
  goal?: string | null;
  intensity?: string | null;
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const HYDRATION = 'Drink water when you arrive, again before any heat, and again after you step out.';

const RIVER_SHARED_GROUNDS =
  'If your stay is the recreation wing or the garage suite, the barrel sauna and the hot tub are shared grounds on the River House, not private to that wing.';

const RIVER_LID_LINE =
  'At the River House: when the session ends, put the hot tub lid back on and turn the barrel sauna off.';

type SessionKit = {
  house: WellnessHouse;
  goal: WellnessGoal;
  intensity: WellnessIntensity;
  river: WellnessHouseProfile | null;
  ranch: WellnessHouseProfile | null;
  lindon: WellnessHouseProfile | null;
  quietHours: string;
  checkIn: string;
  checkOut: string;
};

export function normalizeWellnessHouse(value: string | null | undefined): WellnessHouse {
  if (value === 'river' || value === 'ranch' || value === 'lindon' || value === 'together') return value;
  return 'together';
}

export function normalizeWellnessGoal(value: string | null | undefined): WellnessGoal {
  const found = WELLNESS_GOALS.find((item) => item.id === value);
  return found ? found.id : 'altitude_arrival';
}

export function normalizeWellnessIntensity(value: string | null | undefined): WellnessIntensity {
  const found = WELLNESS_INTENSITIES.find((item) => item.id === value);
  return found ? found.id : 'gentle';
}

export function wellnessStepMinutes(goal: WellnessGoal, intensity: WellnessIntensity, step: WellnessStepId): number {
  if (goal === 'altitude_arrival') {
    if (step === 'warm_up') return intensity === 'gentle' ? 8 : 10;
    if (step === 'main') return intensity === 'gentle' ? 8 : 12;
    return 10;
  }
  if (intensity === 'gentle') {
    if (step === 'warm_up') return 8;
    if (step === 'main') return 12;
    return 10;
  }
  if (step === 'warm_up') return 12;
  if (step === 'main') return 20;
  return 12;
}

export function wellnessMapsSearchUrl(query: string = WELLNESS_MAPS_QUERY): string {
  const params = new URLSearchParams({ api: '1', query });
  return `https://www.google.com/maps/search/?${params.toString()}`;
}

export function publishedWellnessProfile(house: HouseId): WellnessHouseProfile {
  const stay = houseStay(house);
  const blob = catalogBlob(house);
  const quietHours = quietHoursSentence(house).trim();
  const checkIn = stay.checkIn.trim();
  const checkOut = stay.checkOut.trim();
  if (!quietHours || !checkIn || !checkOut) {
    throw new Error(`Published stay clock is missing for ${house}.`);
  }

  const hasSauna = /\bsauna\b/i.test(blob);
  const hasHotTub = /\bhot tub\b/i.test(blob);
  const saunaLabel = amenityItem(house, /\bsauna\b/i);
  const hotTubLabel = amenityItem(house, /\bhot tub\b/i);
  const riverNote = stay.notes.find((note) => note.title === 'The river' || /cold and fast/i.test(note.body));
  const tubRule = houseRules(house).find((rule) => rule.id === 'tub');
  const sundance = stay.nearby.find((place) => place.name === 'Sundance Mountain Resort');
  const fishing = stay.nearby.find((place) => /fly fishing/i.test(place.name));

  return {
    house,
    name: HOUSE_NAME[house],
    quietHours,
    checkIn,
    checkOut,
    hasSauna,
    hasHotTub,
    hasPergola: /\bpergola\b/i.test(blob),
    hasFireplace: /\bfireplace\b/i.test(blob),
    hasFirePit: /\bfire pit\b/i.test(blob),
    hasRiver: /\briver frontage\b|\bprovo river\b/i.test(blob),
    hasPorch: /\bporch\b/i.test(blob),
    hasBalcony: /\bbalcony\b/i.test(blob),
    hasFencedYard: /\bfenced yard\b/i.test(blob),
    hasCoffee: /\bcoffee\b/i.test(blob),
    saunaLabel,
    hotTubLabel,
    pergolaLabel: amenityItem(house, /\bpergola\b/i),
    fireplaceLabel: amenityItem(house, /\bfireplace\b/i),
    fireplaceSentence: storySentence(house, /\bfireplace\b/i),
    firePitLabel: amenityItem(house, /\bfire pit\b/i),
    riverLabel: amenityItem(house, /\briver frontage\b|\bprovo river\b/i),
    porchLabel: amenityItem(house, /\bporch\b/i),
    balconyLabel: amenityItem(house, /\bbalcony\b/i),
    yardLabel: amenityItem(house, /\bfenced yard\b/i),
    coffeeLabel: amenityItem(house, /\bcoffee\b/i),
    soakHighlight: highlightLine(house, /\bsauna\b|\bhot tub\b|\bpergola\b/i),
    riverCaution: riverNote && isPublicLine(riverNote.body) ? riverNote.body.trim() : null,
    tubCare: tubRule && isPublicLine(tubRule.text) ? tubRule.text.trim() : null,
    coverCheckout: checkoutLine(house, /hot tub cover/i),
    fireplaceCheckout: checkoutLine(house, /fireplace/i),
    sharedGrounds: house === 'river' && hasSauna && hasHotTub ? RIVER_SHARED_GROUNDS : null,
    sundanceLine: sundance ? `${sundance.name}. ${sundance.area ? `${sundance.area}. ` : ''}${sundance.note}` : '',
    fishingLine: fishing ? `${fishing.name}. ${fishing.note}` : null,
  };
}

export function formatWellnessPlan(session: WellnessSession): string {
  const lines: string[] = [
    'Mountain Altitude, Ski-Leg & Thermal Wellness Recovery',
    session.placeLabel,
    `Goal: ${session.goalLabel}`,
    `Pace: ${session.intensityLabel}`,
    session.disclaimer,
    '',
    session.thermalTruth,
    '',
    'HOUSE CARE',
    ...session.houseCare,
    '',
  ];
  for (const step of session.steps) {
    lines.push(`${step.title.toUpperCase()} · ${step.minutes} min`);
    lines.push(step.guidance);
    lines.push('');
  }
  lines.push(session.mapsNote);
  lines.push(session.mapsUrl);
  return lines.join('\n').trim();
}

export function buildWellnessSession(input: WellnessSessionInput = {}): WellnessSession {
  const house = normalizeWellnessHouse(input.house);
  const goal = normalizeWellnessGoal(input.goal);
  const intensity = normalizeWellnessIntensity(input.intensity);
  const profiles = house === 'together'
    ? [publishedWellnessProfile('river'), publishedWellnessProfile('ranch')]
    : [publishedWellnessProfile(house)];
  const river = profiles.find((profile) => profile.house === 'river') ?? null;
  const ranch = profiles.find((profile) => profile.house === 'ranch') ?? null;
  const lindon = profiles.find((profile) => profile.house === 'lindon') ?? null;
  const clocks = sharedClocks(profiles);
  const goalMeta = WELLNESS_GOALS.find((item) => item.id === goal) ?? WELLNESS_GOALS[0];
  const paceMeta = WELLNESS_INTENSITIES.find((item) => item.id === intensity) ?? WELLNESS_INTENSITIES[0];
  const kit: SessionKit = {
    house,
    goal,
    intensity,
    river,
    ranch,
    lindon,
    quietHours: clocks.quietHours,
    checkIn: clocks.checkIn,
    checkOut: clocks.checkOut,
  };
  const steps = WELLNESS_STEPS.map((id) => ({
    id,
    title: WELLNESS_STEP_TITLES[id],
    minutes: wellnessStepMinutes(goal, intensity, id),
    setting: stepSetting(house, goal, id),
    guidance: guidanceFor(kit, id),
  }));
  const draft: WellnessSession = {
    house,
    placeLabel: house === 'together' ? 'The River House and the Ranch House' : HOUSE_NAME[house],
    goal,
    goalLabel: goalMeta.label,
    goalDetail: goalMeta.detail,
    intensity,
    intensityLabel: paceMeta.label,
    disclaimer: WELLNESS_DISCLAIMER,
    thermalTruth: thermalTruth(house, river, ranch, lindon),
    quietHours: clocks.quietHours,
    checkIn: clocks.checkIn,
    checkOut: clocks.checkOut,
    saunaHouses: profiles.filter((profile) => profile.hasSauna).map((profile) => profile.house),
    hotTubHouses: profiles.filter((profile) => profile.hasHotTub).map((profile) => profile.house),
    sharedGrounds: river?.sharedGrounds ?? null,
    houseCare: houseCare(kit),
    steps,
    mapsQuery: WELLNESS_MAPS_QUERY,
    mapsUrl: wellnessMapsSearchUrl(),
    mapsNote: WELLNESS_MAPS_NOTE,
    mapsLinkLabel: WELLNESS_MAPS_LINK_LABEL,
    planText: '',
  };
  const planText = formatWellnessPlan(draft);
  const session = { ...draft, planText };
  const issues = wellnessSessionViolations(session);
  if (issues.length > 0) {
    throw new Error(`Wellness plan failed the public copy check: ${issues.join(', ')}`);
  }
  return session;
}

/** Secrets, invented heat, and house-truth misses. An empty list means the plan can be shown. */
export function wellnessSessionViolations(session: WellnessSession): string[] {
  const issues: string[] = [];
  const text = session.planText;
  for (const rule of WELLNESS_BANNED) {
    if (rule.pattern.test(text)) issues.push(rule.id);
  }
  if (!text.includes(WELLNESS_DISCLAIMER)) issues.push('disclaimer');
  if (text.replaceAll(WELLNESS_DISCLAIMER, '').match(/\bmedical\b/i)) issues.push('medical-extra');
  if (session.steps.length !== 3) issues.push('steps');
  if (session.steps.some((step, index) => step.title !== WELLNESS_STEP_TITLES[WELLNESS_STEPS[index]!] || !step.guidance.trim())) {
    issues.push('titles');
  }
  if (session.planText !== formatWellnessPlan({ ...session, planText: '' })) issues.push('format');

  if (session.house === 'ranch' && /\bsauna\b/i.test(text)) issues.push('ranch-sauna');
  if (session.house === 'lindon' && /\b(?:sauna|hot tub|pergola)\b/i.test(text)) issues.push('lindon-heat');
  if (session.house === 'river' && /\bpergola\b/i.test(text)) issues.push('river-pergola');
  if ((session.house === 'river' || session.house === 'together') && !/\bbarrel sauna\b/i.test(text)) issues.push('missing-sauna');
  if ((session.house === 'river' || session.house === 'ranch' || session.house === 'together') && !/\bhot tub\b/i.test(text)) {
    issues.push('missing-tub');
  }
  if ((session.house === 'ranch' || session.house === 'together') && !/\bpergola\b/i.test(text)) issues.push('missing-pergola');
  if (session.house === 'lindon' && !/stone fireplace/i.test(text)) issues.push('missing-fireplace');
  if (session.house === 'lindon' && !/fenced yard/i.test(text)) issues.push('missing-yard');
  if (session.house === 'lindon' && !/covered front porch/i.test(text)) issues.push('missing-porch');
  if (session.house === 'together') {
    if (!/The barrel sauna is at the River House/.test(text)) issues.push('pair-sauna');
    if (!/The hot tub under the pergola is at the Ranch House/.test(text)) issues.push('pair-tub');
    if (/sauna[^.]*Ranch House/i.test(text) || /Ranch House[^.]*sauna/i.test(text)) issues.push('pair-mix');
  }
  if ((session.house === 'river' || session.house === 'together') && !/shared grounds/i.test(text)) issues.push('shared-grounds');
  if ((session.house === 'river' || session.house === 'together') && !/recreation wing/i.test(text)) issues.push('wing');
  if (session.house === 'ranch' && /shared grounds/i.test(text)) issues.push('ranch-shared');
  if (session.house === 'lindon' && /shared grounds/i.test(text)) issues.push('lindon-shared');

  const cover = 'Put the hot tub cover back on.';
  if ((session.house === 'ranch' || session.house === 'together') && !text.includes(cover)) issues.push('cover');
  if ((session.house === 'river' || session.house === 'lindon') && text.includes(cover)) issues.push('cover-leak');
  if ((session.house === 'river' || session.house === 'together') && !/hot tub lid/i.test(text)) issues.push('lid');
  if (!text.includes(session.quietHours)) issues.push('quiet');
  if (!text.includes(session.checkIn) || !text.includes(session.checkOut)) issues.push('clock');
  if (!text.includes('Turn off lights and the fireplace, close windows.')) issues.push('fireplace-off');

  if (session.goal === 'altitude_arrival') {
    if (!/light first evening/i.test(text)) issues.push('altitude-light');
    if (!/mountain air is dry/i.test(text)) issues.push('altitude-dry');
    if (!/The sun is strong/.test(text)) issues.push('altitude-sun');
    if (!/before any heat/i.test(text)) issues.push('altitude-water');
  }
  if (session.goal === 'ski_legs') {
    if (!/Sundance Mountain Resort/.test(text)) issues.push('sundance');
    if (!/stretch/i.test(text)) issues.push('stretch');
  }
  if (session.goal === 'trail_river_reset' && (session.house === 'river' || session.house === 'together')) {
    if (!/cold and fast/i.test(text)) issues.push('river-caution');
    if (!/Fly fishing the Provo River/.test(text)) issues.push('fishing');
  }
  if (session.goal === 'trail_river_reset' && session.house === 'ranch' && /cold and fast/i.test(text)) issues.push('ranch-river');
  if (session.goal === 'quiet_retreat' && !/slow morning/i.test(text)) issues.push('slow-morning');
  if (session.intensity === 'gentle' && !/Gentle pace/.test(text)) issues.push('gentle');
  if (session.intensity === 'classic' && !/Classic pace/.test(text)) issues.push('classic');
  if (session.intensity === 'gentle' && /Classic pace/.test(text)) issues.push('pace-mix');
  if (session.intensity === 'classic' && /Gentle pace/.test(text)) issues.push('pace-mix');

  if (!session.mapsUrl.startsWith('https://www.google.com/maps/search/?')) issues.push('maps');
  let mapsQuery = '';
  try {
    mapsQuery = new URL(session.mapsUrl).searchParams.get('query') ?? '';
  } catch {
    issues.push('maps-url');
  }
  if (!/Sundance Spa/.test(mapsQuery) || !/Utah Valley/.test(mapsQuery)) issues.push('maps-query');
  if (session.saunaHouses.includes('ranch') || session.saunaHouses.includes('lindon')) issues.push('sauna-house');
  if (session.hotTubHouses.includes('lindon')) issues.push('tub-house');
  return issues;
}

function guidanceFor(kit: SessionKit, step: WellnessStepId): string {
  if (step === 'warm_up') return warmUp(kit);
  if (step === 'main') return mainSession(kit);
  return coolDown(kit);
}

function warmUp(kit: SessionKit): string {
  const pace = paceLine(kit.intensity);
  if (kit.goal === 'altitude_arrival') {
    return join([
      pace,
      `Check-in is ${kit.checkIn}.`,
      HYDRATION,
      'The sun is strong and the mountain air is dry, so a hat, lip balm, and shade are ordinary travel comfort on this first day.',
      'Keep this a light first evening.',
    ]);
  }
  if (kit.goal === 'ski_legs') {
    return join([pace, skiArrival(kit), 'Drink water before any heat and change into dry layers.']);
  }
  if (kit.goal === 'trail_river_reset') return join([pace, trailArrival(kit)]);
  return join([pace, morningFence(kit), coffeeLine(kit)]);
}

function mainSession(kit: SessionKit): string {
  const full = kit.intensity === 'classic';
  if (kit.goal === 'altitude_arrival') return altitudeMain(kit, full);
  if (kit.goal === 'ski_legs') return skiMain(kit, full);
  if (kit.goal === 'trail_river_reset') return trailMain(kit, full);
  return quietMain(kit, full);
}

function coolDown(kit: SessionKit): string {
  const fence = kit.goal === 'quiet_retreat' ? morningFence(kit) : eveningFence(kit);
  const stretch = kit.goal === 'ski_legs' ? 'A few easy stretches for legs and hips, only as far as comfortable.' : '';
  const fire = kit.goal === 'quiet_retreat' ? '' : firelight(kit);
  const pit = kit.goal === 'quiet_retreat' ? '' : firePitCare(kit);
  const depart = kit.goal === 'quiet_retreat' ? `Leave the house ready before checkout at ${kit.checkOut}.` : '';
  return join([stretch, fire, pit, HYDRATION, fence, depart, WELLNESS_DISCLAIMER]);
}

function altitudeMain(kit: SessionKit, full: boolean): string {
  if (kit.house === 'lindon' && kit.lindon) return lindonAltitude(kit.lindon, full);
  if (kit.house === 'ranch' && kit.ranch) return ranchSoak(kit.ranch, full ? 'short' : 'skip');
  if (kit.house === 'river' && kit.river) return riverAltitude(kit.river, full);
  if (kit.river && kit.ranch) {
    return join([
      `At the River House: ${riverAltitude(kit.river, full)}`,
      `At the Ranch House: ${ranchSoak(kit.ranch, full ? 'short' : 'skip')}`,
    ]);
  }
  return 'Keep this a light first evening.';
}

function skiMain(kit: SessionKit, full: boolean): string {
  if (kit.house === 'lindon' && kit.lindon) return lindonSki(kit.lindon, full);
  if (kit.house === 'ranch' && kit.ranch) return ranchSoak(kit.ranch, full ? 'full' : 'short');
  if (kit.house === 'river' && kit.river) return riverSki(kit.river, full);
  if (kit.river && kit.ranch) {
    return join([
      `At the River House: ${riverSki(kit.river, full)}`,
      `At the Ranch House: ${ranchSoak(kit.ranch, full ? 'full' : 'short')}`,
    ]);
  }
  return 'Ease into the evening.';
}

function trailMain(kit: SessionKit, full: boolean): string {
  if (kit.house === 'lindon' && kit.lindon) return lindonTrail(kit.lindon);
  if (kit.house === 'ranch' && kit.ranch) return ranchSoak(kit.ranch, full ? 'full' : 'short');
  if (kit.house === 'river' && kit.river) return riverSki(kit.river, full);
  if (kit.river && kit.ranch) {
    return join([
      `At the River House: ${riverSki(kit.river, full)}`,
      `At the Ranch House: ${ranchSoak(kit.ranch, full ? 'full' : 'short')}`,
    ]);
  }
  return 'Warm up only with the heat this stay publishes.';
}

function quietMain(kit: SessionKit, full: boolean): string {
  if (kit.house === 'lindon' && kit.lindon) return lindonMorning(kit.lindon, full);
  if (kit.house === 'ranch' && kit.ranch) return quietRanch(kit.ranch, full);
  if (kit.house === 'river' && kit.river) return riverQuiet(kit.river, full);
  if (kit.river && kit.ranch) {
    return join([
      `At the River House: ${riverQuiet(kit.river, full)}`,
      `At the Ranch House: ${quietRanch(kit.ranch, full)}`,
    ]);
  }
  return 'Keep the morning slow.';
}

function riverAltitude(profile: WellnessHouseProfile, full: boolean): string {
  if (!profile.hasSauna || !profile.hasHotTub || !profile.saunaLabel || !profile.hotTubLabel) {
    return 'Skip a long heat session and sit by the fireplace if you want warmth.';
  }
  const tub = lowerFirst(profile.hotTubLabel);
  const sauna = lowerFirst(profile.saunaLabel);
  const fire = profile.fireplaceLabel ? ` The ${lowerFirst(profile.fireplaceLabel)} is enough if you would rather stay in.` : '';
  if (!full) {
    return `Skip a long heat session. A few minutes in the ${tub} is enough if you want warmth, then out. Leave a long ${sauna} for another day.${fire}`;
  }
  return `A short warm soak in the ${tub} is enough. If you use the ${sauna}, keep it brief, sit on a towel, and keep the door closed while it warms. Step out while you still feel well. No second round tonight.${fire}`;
}

function riverSki(profile: WellnessHouseProfile, full: boolean): string {
  if (!profile.hasSauna || !profile.saunaLabel || !profile.hotTubLabel) {
    return 'Use only the heat the River House listing publishes.';
  }
  const sauna = lowerFirst(profile.saunaLabel);
  const tub = lowerFirst(profile.hotTubLabel);
  const past = profile.soakHighlight && /river running past/i.test(profile.soakHighlight) ? ' with the river running past' : '';
  if (!full) {
    return `A short sit in the ${sauna} on a towel, door closed while it warms, then a brief soak in the ${tub}${past}. Step out early.`;
  }
  return `Let the ${sauna} warm, door closed while it warms. Sit on a towel, then soak in the ${tub}${past}. Step out while you still feel well.`;
}

function riverQuiet(profile: WellnessHouseProfile, full: boolean): string {
  const fire = profile.fireplaceLabel ? `Read by the ${lowerFirst(profile.fireplaceLabel)}.` : 'Read in the great room.';
  if (!full || !profile.hasSauna || !profile.saunaLabel || !profile.hotTubLabel) {
    const tub = profile.hotTubLabel ? ` Skip a long contrast, or take only a few minutes in the ${lowerFirst(profile.hotTubLabel)}.` : '';
    const sauna = profile.saunaLabel ? ` Leave the ${lowerFirst(profile.saunaLabel)} for a day you want it.` : '';
    return `${fire}${tub}${sauna}`;
  }
  const past = profile.soakHighlight && /river running past/i.test(profile.soakHighlight) ? ' with the river running past' : '';
  return `Thermal contrast here: warm the ${lowerFirst(profile.saunaLabel)} with the door closed, sit on a towel, then soak in the ${lowerFirst(profile.hotTubLabel)}${past}. Keep it unhurried. ${fire}`;
}

function ranchSoak(profile: WellnessHouseProfile, kind: 'skip' | 'short' | 'full'): string {
  if (!profile.hasHotTub || !profile.hotTubLabel || /sauna/i.test(profile.hotTubLabel)) {
    return 'Stay with the brick fireplace and a quiet room.';
  }
  const tub = lowerFirst(profile.hotTubLabel);
  if (kind === 'skip') return `Skip a long heat session. A few minutes in the ${tub} is enough, then out.`;
  if (kind === 'short') return `A short soak in the ${tub}, then out. No second round tonight.`;
  return `Soak in the ${tub}. Step out while you still feel well.`;
}

function quietRanch(profile: WellnessHouseProfile, full: boolean): string {
  return `${ranchSoak(profile, full ? 'full' : 'short')} Then the brick fireplace with a book.`;
}

function lindonAltitude(profile: WellnessHouseProfile, full: boolean): string {
  const fire = lowerFirst(profile.fireplaceLabel ?? 'stone fireplace');
  if (!full) return `Skip a long heat session. The ${fire} and a quiet room are the whole plan tonight.`;
  const porch = lowerFirst(profile.porchLabel ?? 'covered front porch');
  return `Take a few extra minutes by the ${fire}, then leave the evening light. The ${porch} is fine for a breath of air before quiet hours.`;
}

function lindonSki(profile: WellnessHouseProfile, full: boolean): string {
  const fire = lowerFirst(profile.fireplaceLabel ?? 'stone fireplace');
  if (!full) {
    const yard = profile.yardLabel ? ` A slow walk in the ${lowerFirst(profile.yardLabel)} is enough if you want air.` : '';
    return `Rest with your legs up by the ${fire}.${yard}`;
  }
  const porch = lowerFirst(profile.porchLabel ?? 'covered front porch');
  const balcony = lowerFirst(profile.balconyLabel ?? 'private balcony');
  return `A longer rest by the ${fire}, then easy time on the ${porch} or the ${balcony}.`;
}

function lindonTrail(profile: WellnessHouseProfile): string {
  const fire = lowerFirst(profile.fireplaceLabel ?? 'stone fireplace');
  const porch = lowerFirst(profile.porchLabel ?? 'covered front porch');
  const balcony = lowerFirst(profile.balconyLabel ?? 'private balcony');
  const yard = lowerFirst(profile.yardLabel ?? 'fenced yard');
  return `Warm by the ${fire} after the canyon. The ${porch}, the ${balcony}, and the ${yard} are the outdoor rooms if you want air.`;
}

function lindonMorning(profile: WellnessHouseProfile, full: boolean): string {
  const fire = lowerFirst(profile.fireplaceLabel ?? 'stone fireplace');
  const porch = lowerFirst(profile.porchLabel ?? 'covered front porch');
  const balcony = lowerFirst(profile.balconyLabel ?? 'private balcony');
  const yard = lowerFirst(profile.yardLabel ?? 'fenced yard');
  if (!full) return `Read by the ${fire}. Step onto the ${porch} if you want morning air.`;
  return `Morning on the ${porch} or the ${balcony}, then the ${fire} with a book. The ${yard} is there if you want a few slow steps.`;
}

function skiArrival(kit: SessionKit): string {
  if (kit.house === 'together' && kit.river && kit.ranch) {
    return `From the River House: ${kit.river.sundanceLine} From the Ranch House: ${kit.ranch.sundanceLine}`;
  }
  const profile = kit.river ?? kit.ranch ?? kit.lindon;
  return profile?.sundanceLine || 'Sundance Mountain Resort.';
}

function trailArrival(kit: SessionKit): string {
  if (kit.house === 'ranch') {
    return 'After a hike, dry off and drink water. The Provo River is a canyon outing, not the yard at the Ranch House. Warm up beside the pergola.';
  }
  if (kit.house === 'lindon') {
    return 'After a canyon hike, drink water and dry off. The reset starts by the stone fireplace.';
  }
  const fishing = kit.river?.fishingLine ?? '';
  const caution = kit.river?.riverCaution ?? '';
  const riverBit = join([
    fishing,
    caution,
    'After you are off the water, dry off, put on warm layers, and drink water. Do not go back in the river to cool off.',
  ]);
  if (kit.house === 'together') {
    return `${riverBit} At the Ranch House, the recovery soak is the hot tub under the pergola, not a river bank.`;
  }
  return riverBit;
}

function coffeeLine(kit: SessionKit): string {
  if (kit.house === 'together' && kit.ranch) {
    const listed = kit.ranch.coffeeLabel ? `Listed: ${kit.ranch.coffeeLabel}.` : '';
    return join([listed, 'Start there, with something to read.', 'At the River House, take the slow morning in the kitchen.']);
  }
  if (kit.house === 'ranch' && kit.ranch?.coffeeLabel) {
    return `Listed: ${kit.ranch.coffeeLabel}. Start there, with something to read.`;
  }
  if (kit.house === 'lindon' && kit.lindon?.coffeeLabel) {
    return `Listed: ${kit.lindon.coffeeLabel}. Start there, with something to read.`;
  }
  return 'Take the slow morning in the kitchen, then something to read.';
}

function firelight(kit: SessionKit): string {
  if (kit.house === 'lindon' && kit.lindon?.fireplaceLabel) {
    return `Firelight is the ${lowerFirst(kit.lindon.fireplaceLabel)}.`;
  }
  if (kit.house === 'ranch') return 'Firelight is the brick fireplace.';
  if (kit.house === 'river' && kit.river?.fireplaceLabel) {
    return `Firelight is the ${lowerFirst(kit.river.fireplaceLabel)}.`;
  }
  if (kit.house === 'together') {
    const riverBit = kit.river?.fireplaceLabel ? `At the River House, firelight is the ${lowerFirst(kit.river.fireplaceLabel)}.` : '';
    return join([riverBit, 'At the Ranch House, firelight is the brick fireplace.']);
  }
  return 'Settle indoors.';
}

function firePitCare(kit: SessionKit): string {
  if (kit.house === 'lindon' || kit.house === 'river') {
    if (kit.house === 'river' && kit.river?.firePitLabel) return `Listed: ${kit.river.firePitLabel}. Finish it before quiet hours.`;
    return '';
  }
  const label = kit.ranch?.firePitLabel;
  if (!label || /sauna/i.test(label)) return '';
  const where = kit.house === 'together' ? 'At the Ranch House, listed: ' : 'Listed: ';
  return `${where}${label}. If you light it, stay with the flame and shut it off when you leave the chairs, before quiet hours.`;
}

function eveningFence(kit: SessionKit): string {
  const quiet = kit.quietHours;
  if (kit.house === 'lindon') {
    return `${quiet} If you are outside on the covered front porch after dark, come inside when those hours begin.`;
  }
  if (kit.house === 'ranch') {
    return `${quiet} Finish the hot tub and the gas fire pit before those hours begin.`;
  }
  if (kit.house === 'river') {
    return `${quiet} Finish the barrel sauna, the hot tub, and the fire pit before those hours begin.`;
  }
  return `${quiet} At the River House, finish the barrel sauna, the hot tub, and the fire pit before those hours begin. At the Ranch House, finish the hot tub and the gas fire pit before those hours begin.`;
}

function morningFence(kit: SessionKit): string {
  return `This is a slow morning. Begin after quiet hours end. ${kit.quietHours} Be ready for checkout at ${kit.checkOut}.`;
}

function paceLine(intensity: WellnessIntensity): string {
  if (intensity === 'gentle') return 'Gentle pace: keep each hold short and step out early.';
  return 'Classic pace: take the fuller warm-up, then the longer main session.';
}

function thermalTruth(
  house: WellnessHouse,
  river: WellnessHouseProfile | null,
  ranch: WellnessHouseProfile | null,
  lindon: WellnessHouseProfile | null,
): string {
  if (house === 'together' && river && ranch) {
    const riverBits = [river.saunaLabel, river.hotTubLabel, river.soakHighlight].filter(isPresent);
    const ranchBits = [ranch.hotTubLabel, ranch.soakHighlight, ranch.fireplaceSentence, ranch.firePitLabel].filter(isRanchSafe);
    return join([
      'The barrel sauna is at the River House.',
      riverBits.join('. '),
      'The hot tub under the pergola is at the Ranch House.',
      ranchBits.join('. '),
    ]);
  }
  if (house === 'river' && river) {
    const bits = [river.saunaLabel, river.hotTubLabel, river.soakHighlight, river.fireplaceLabel, river.riverLabel].filter(isPresent);
    return `Published at the River House: ${bits.join('. ')}.`;
  }
  if (house === 'ranch' && ranch) {
    const bits = [ranch.hotTubLabel, ranch.soakHighlight, ranch.fireplaceSentence, ranch.firePitLabel].filter(isRanchSafe);
    return `Published at the Ranch House: ${bits.join('. ')}.`;
  }
  if (house === 'lindon' && lindon) {
    const bits = [lindon.fireplaceLabel, lindon.porchLabel, lindon.balconyLabel, lindon.yardLabel].filter(isPresent);
    return `Published at the Lindon House: ${bits.join('. ')}.`;
  }
  return '';
}

function houseCare(kit: SessionKit): string[] {
  const lines = [
    kit.quietHours,
    `Check-in is ${kit.checkIn}. Checkout is ${kit.checkOut}.`,
    kit.river?.fireplaceCheckout ?? kit.ranch?.fireplaceCheckout ?? kit.lindon?.fireplaceCheckout ?? '',
  ];
  if (kit.house === 'ranch' && kit.ranch?.coverCheckout) lines.push(kit.ranch.coverCheckout);
  if (kit.house === 'together' && kit.ranch?.coverCheckout) lines.push(`At the Ranch House: ${kit.ranch.coverCheckout}`);
  if ((kit.house === 'ranch' || kit.house === 'together') && kit.ranch?.tubCare) lines.push(kit.ranch.tubCare);
  if ((kit.house === 'river' || kit.house === 'together') && kit.river?.sharedGrounds) lines.push(kit.river.sharedGrounds);
  if ((kit.house === 'river' || kit.house === 'together') && kit.river?.hasSauna && kit.river.hasHotTub) lines.push(RIVER_LID_LINE);
  if ((kit.house === 'river' || kit.house === 'together') && kit.river?.riverCaution) {
    lines.push(`At the River House: ${kit.river.riverCaution}`);
  }
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const line of lines) {
    const clean = line.replace(/\s+/g, ' ').trim();
    if (!clean || seen.has(clean) || !isPublicLine(clean)) continue;
    seen.add(clean);
    unique.push(clean);
  }
  return unique;
}

function stepSetting(house: WellnessHouse, goal: WellnessGoal, step: WellnessStepId): WellnessStep['setting'] {
  if (step === 'warm_up') return goal === 'quiet_retreat' ? 'indoor' : 'mixed';
  if (step === 'cool_down') return 'indoor';
  if (house === 'lindon') return goal === 'quiet_retreat' ? 'mixed' : 'indoor';
  if (goal === 'altitude_arrival') return 'mixed';
  return 'outdoor';
}

function sharedClocks(profiles: readonly WellnessHouseProfile[]): { quietHours: string; checkIn: string; checkOut: string } {
  const first = profiles[0];
  if (!first) throw new Error('A wellness plan needs a house.');
  const sameQuiet = profiles.every((profile) => profile.quietHours === first.quietHours);
  const sameIn = profiles.every((profile) => profile.checkIn === first.checkIn);
  const sameOut = profiles.every((profile) => profile.checkOut === first.checkOut);
  return {
    quietHours: sameQuiet ? first.quietHours : profiles.map((profile) => `${profile.name}: ${profile.quietHours}`).join(' '),
    checkIn: sameIn ? first.checkIn : profiles.map((profile) => `${profile.name} ${profile.checkIn}`).join(', '),
    checkOut: sameOut ? first.checkOut : profiles.map((profile) => `${profile.name} ${profile.checkOut}`).join(', '),
  };
}

function catalogBlob(house: HouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => group.items),
  ].join('\n');
}

function amenityItem(house: HouseId, pattern: RegExp): string | null {
  for (const group of houseProfile(house).amenityGroups) {
    for (const item of group.items) {
      if (pattern.test(item) && isPublicLine(item)) return item.trim();
    }
  }
  return null;
}

function highlightLine(house: HouseId, pattern: RegExp): string | null {
  const found = houseProfile(house).highlights.find((item) => pattern.test(`${item.title} ${item.detail}`));
  if (!found) return null;
  const line = `${found.title}. ${found.detail}`.trim();
  return isPublicLine(line) ? line : null;
}

function storySentence(house: HouseId, pattern: RegExp): string | null {
  for (const paragraph of houseProfile(house).story) {
    for (const sentence of paragraph.split(/(?<=\.)\s+/)) {
      const line = sentence.trim();
      if (pattern.test(line) && isPublicLine(line)) return line;
    }
  }
  return null;
}

function checkoutLine(house: HouseId, pattern: RegExp): string | null {
  const line = houseCheckout(house).find((step) => pattern.test(step))?.trim() ?? '';
  return line && isPublicLine(line) ? line : null;
}

function isPublicLine(text: string): boolean {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line) return false;
  return !WELLNESS_BANNED.some((rule) => rule.pattern.test(line));
}

function isPresent(line: string | null | undefined): line is string {
  return Boolean(line && line.trim());
}

function isRanchSafe(line: string | null | undefined): line is string {
  return Boolean(line && line.trim() && !/sauna/i.test(line));
}

function lowerFirst(label: string): string {
  return label.charAt(0).toLowerCase() + label.slice(1);
}

function join(parts: readonly string[]): string {
  return parts
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter((part) => part.length > 0)
    .join(' ')
    .replace(/\s+\./g, '.')
    .trim();
}
