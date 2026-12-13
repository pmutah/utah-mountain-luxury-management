/**
 * Wasatch ski-week planner for River, Ranch, and Lindon.
 *
 * Drive minutes are the published canyon-map planning figures and the guest-guide phrases.
 * Après-ski lines are copied from the house profile, so a house cannot grow a sauna it does not list.
 * Nothing here is live traffic, a road status, or a rate.
 */

import { CANYON_LIVE_PORTALS, CANYON_PINS, TRAVEL_ORIGINS } from './canyon-map';
import { houseProfile } from './house-catalog';
import { houseStay } from './house-stay';
import type { HouseId } from './market/types';

export const SKI_HOUSES = ['river', 'ranch', 'lindon'] as const satisfies readonly HouseId[];

export const SKIER_PROFILES = [
  {
    id: 'families_beginners',
    label: 'Families & beginners',
    detail: 'Sundance leads, where the guest guide mentions families, first-timers, or lessons at the base.',
  },
  {
    id: 'powder_experts',
    label: 'Powder experts',
    detail: 'Cottonwood days lead. Leave extra time on powder mornings. Not live traffic.',
  },
  {
    id: 'mixed_group',
    label: 'Mixed group',
    detail: 'A Sundance day for the whole crew, then a bigger resort and a Cottonwood day.',
  },
  {
    id: 'nordic_snowshoe',
    label: 'Nordic & snowshoe',
    detail: 'Sundance Nordic trails are the nordic note these guides publish. No separate snowshoe center is added.',
  },
] as const;

export type SkierProfile = (typeof SKIER_PROFILES)[number]['id'];

export const SKI_DAYS_MIN = 1;
export const SKI_DAYS_MAX = 7;
export const SKI_DAYS_DEFAULT = 4;

export const DRIVE_HONESTY =
  'Drive minutes are typical planning times from the published canyon map and guest guide. They are not live traffic. This schedule does not give a live road status.';

export type ResortId = 'sundance' | 'park-city-deer-valley' | 'snowbird-alta' | 'brighton-solitude';

export type DrivePrecision = 'map' | 'guide-phrase' | 'unpublished';

export type DriveQuote = {
  minutes: number | null;
  sortMinutes: number;
  precision: DrivePrecision;
  miles: number | null;
  route: string | null;
  routeNote: string | null;
  headline: string;
  label: string;
  alsoPublished: string[];
};

export type ApresAmenity = {
  id: string;
  label: string;
  source: string;
};

export type ApresRoutine = {
  house: HouseId;
  title: string;
  intro: string;
  amenities: ApresAmenity[];
  steps: string[];
};

export type ResortComparison = {
  id: ResortId;
  name: string;
  order: number;
  rank: number;
  corridor: string;
  guide: string;
  fit: string;
  drive: DriveQuote;
  selected: boolean;
};

export type SkiDay = {
  day: number;
  resortId: ResortId;
  resortName: string;
  why: string;
  morning: string;
  driveLabel: string;
  alsoPublished: string[];
  afternoon: string;
};

export type SkiWeekInput = {
  house: HouseId;
  profile: SkierProfile | string;
  days?: number;
};

export type SkiWeekDraft = {
  house: HouseId;
  houseName: string;
  profile: SkierProfile;
  profileLabel: string;
  profileDetail: string;
  days: number;
  honesty: string;
  closestResortId: ResortId;
  resorts: ResortComparison[];
  apres: ApresRoutine;
  daysOnSnow: SkiDay[];
  seasonNotes: string[];
};

export type SkiWeekPlan = SkiWeekDraft & {
  briefing: string;
  violations: string[];
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const RESORT_ORDER = ['sundance', 'park-city-deer-valley', 'snowbird-alta', 'brighton-solitude'] as const satisfies readonly ResortId[];

const RESORT_MATCH: Record<ResortId, RegExp> = {
  sundance: /sundance/i,
  'park-city-deer-valley': /park city|deer valley/i,
  'snowbird-alta': /snowbird|\balta\b/i,
  'brighton-solitude': /brighton|solitude/i,
};

const ROTATION: Record<SkierProfile, Record<'river' | 'valley', readonly ResortId[]>> = {
  families_beginners: {
    river: ['sundance', 'sundance', 'park-city-deer-valley'],
    valley: ['sundance', 'brighton-solitude', 'sundance', 'park-city-deer-valley'],
  },
  powder_experts: {
    river: ['snowbird-alta', 'brighton-solitude', 'park-city-deer-valley', 'sundance'],
    valley: ['snowbird-alta', 'brighton-solitude', 'park-city-deer-valley', 'sundance'],
  },
  mixed_group: {
    river: ['sundance', 'park-city-deer-valley', 'snowbird-alta', 'brighton-solitude'],
    valley: ['sundance', 'park-city-deer-valley', 'snowbird-alta', 'brighton-solitude'],
  },
  nordic_snowshoe: {
    river: ['sundance'],
    valley: ['sundance'],
  },
};

const AMENITY_RULES: readonly { id: string; label: string; pattern: RegExp }[] = [
  { id: 'barrel-sauna', label: 'Barrel sauna', pattern: /barrel sauna|\bsauna\b/i },
  { id: 'hot-tub', label: 'Hot tub', pattern: /\bhot tub\b/i },
  { id: 'fireplace', label: 'Fireplace', pattern: /\bfireplace\b/i },
  { id: 'fire-pit', label: 'Fire pit', pattern: /\bfire pit\b/i },
  { id: 'game-room', label: 'Game room', pattern: /\bgame room\b/i },
  { id: 'game-garage', label: 'Heated game garage', pattern: /\bgame garage\b/i },
  { id: 'coffee', label: 'Coffee and tea', pattern: /\bcoffee and tea\b/i },
  { id: 'mountain-view', label: 'Mountain view', pattern: /\bmountain views?\b/i },
];

const APRES_ORDER: Record<HouseId, readonly string[]> = {
  river: ['barrel-sauna', 'hot-tub', 'fireplace', 'fire-pit', 'game-garage'],
  ranch: ['hot-tub', 'game-room', 'fireplace', 'fire-pit'],
  lindon: ['fireplace', 'coffee', 'mountain-view'],
};

const SECRET = new RegExp(
  ['door', '\\s*', 'codes?'].join('') + '|' + ['pass', 'words?'].join('') + '|' + ['wi-?', 'fi'].join(''),
  'i',
);

const COPY_RULES: readonly { id: string; pattern: RegExp }[] = [
  { id: 'price', pattern: new RegExp(`\\${String.fromCharCode(36)}\\s?\\d`) },
  { id: 'discount', pattern: new RegExp(['disc', 'ounts?'].join('') + '|coupons?|%\\s*off|promo\\s*code|half\\s*off|free\\s+lift', 'i') },
  { id: 'secret', pattern: SECRET },
  { id: 'phone', pattern: /\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/ },
  {
    id: 'booking',
    pattern: /\bbook\s+now\b|\binstantly\s+book\b|\binstant\s+book\b|\breserve\s+now\b|\bpay\s+now\b|\bconfirm\s+booking\b/i,
  },
  {
    id: 'road-open',
    pattern: new RegExp(
      [
        ['road', ' is ', 'open'].join(''),
        ['canyon', ' is ', 'open'].join(''),
        'roads? are ' + 'open',
        'currently ' + 'open',
        'open ' + 'today',
        'live eta',
        'traffic is (?:light|clear|heavy|moving)',
        '\\bopen\\b[^.\n]{0,40}\\broad\\b',
        '\\broad\\b[^.\n]{0,40}\\bopen\\b',
      ].join('|'),
      'i',
    ),
  },
];

type CorpusLine = { text: string; weight: number };

export function clampSkiDays(days: number): number {
  if (!Number.isFinite(days)) return SKI_DAYS_DEFAULT;
  return Math.min(SKI_DAYS_MAX, Math.max(SKI_DAYS_MIN, Math.trunc(days)));
}

export function normalizeSkierProfile(value: string): SkierProfile {
  const found = SKIER_PROFILES.find((item) => item.id === value);
  return found ? found.id : 'mixed_group';
}

export function driveQuote(resortId: ResortId, house: HouseId): DriveQuote {
  const place = skiPlace(house, resortId);
  if (resortId === 'sundance') return mapDrive(house, 'sundance-origin', place);
  if (resortId === 'park-city-deer-valley') return mapDrive(house, 'parkcity', place);
  return cottonwoodDrive(resortId, house, place);
}

export function resortsByDrive(house: HouseId, profile: SkierProfile | string = 'mixed_group'): ResortComparison[] {
  const crew = normalizeSkierProfile(profile);
  const sorted = RESORT_ORDER.map((id, order) => comparison(house, crew, id, order)).sort((a, b) => {
    if (a.drive.sortMinutes !== b.drive.sortMinutes) return a.drive.sortMinutes - b.drive.sortMinutes;
    return a.order - b.order;
  });
  return sorted.map((row, index) => ({ ...row, rank: index + 1 }));
}

export function closestResort(house: HouseId): ResortComparison {
  const row = resortsByDrive(house)[0];
  if (!row) throw new Error('No ski resorts are published for this house.');
  return row;
}

export function publishedApres(house: HouseId): ApresAmenity[] {
  const found: ApresAmenity[] = [];
  for (const rule of AMENITY_RULES) {
    const source = pickSource(house, rule.pattern);
    if (!source) continue;
    found.push({ id: rule.id, label: rule.label, source });
  }
  const order = APRES_ORDER[house];
  return found.sort((a, b) => rankOf(order, a.id) - rankOf(order, b.id) || a.label.localeCompare(b.label));
}

export function apresRoutine(house: HouseId): ApresRoutine {
  const amenities = publishedApres(house);
  const ids = new Set(amenities.map((item) => item.id));
  const title = apresTitle(house, ids, amenities);
  const steps = amenities.map(amenityStep);
  const care = ids.has('hot-tub') ? hotTubNote(house) : null;
  if (care) steps.push(`Guest guide: “${care}”.`);
  return {
    house,
    title,
    intro: `${title} at ${HOUSE_NAME[house]}. Each line is a published phrase for this house.`,
    amenities,
    steps,
  };
}

export function planSkiWeek(input: SkiWeekInput): SkiWeekPlan {
  const house = input.house;
  const profile = normalizeSkierProfile(input.profile);
  const meta = SKIER_PROFILES.find((item) => item.id === profile) ?? SKIER_PROFILES[2];
  const days = clampSkiDays(input.days ?? SKI_DAYS_DEFAULT);
  const apres = apresRoutine(house);
  const side = house === 'river' ? 'river' : 'valley';
  const rotation = ROTATION[profile][side];
  const daysOnSnow: SkiDay[] = [];
  for (let index = 0; index < days; index += 1) {
    const resortId = rotation[index % rotation.length] ?? 'sundance';
    const drive = driveQuote(resortId, house);
    const place = skiPlace(house, resortId);
    const morning = morningLine(house, resortId, place);
    daysOnSnow.push({
      day: index + 1,
      resortId,
      resortName: resortName(resortId),
      why: dayWhy(profile, resortId, morning, index + 1),
      morning,
      driveLabel: drive.label,
      alsoPublished: drive.alsoPublished,
      afternoon: `Après-ski: ${apres.title}.`,
    });
  }
  const selected = new Set(daysOnSnow.map((day) => day.resortId));
  const resorts = resortsByDrive(house, profile).map((row) => ({ ...row, selected: selected.has(row.id) }));
  const closest = resorts[0];
  const draft: SkiWeekDraft = {
    house,
    houseName: HOUSE_NAME[house],
    profile,
    profileLabel: meta.label,
    profileDetail: meta.detail,
    days,
    honesty: DRIVE_HONESTY,
    closestResortId: closest?.id ?? 'sundance',
    resorts,
    apres,
    daysOnSnow,
    seasonNotes: seasonNotes(house),
  };
  const briefing = formatCrewBriefing(draft);
  return { ...draft, briefing, violations: skiCopyViolations(briefing) };
}

export function formatCrewBriefing(plan: SkiWeekDraft): string {
  const lines: string[] = [
    'WASATCH SKI CREW BRIEFING',
    '',
    `House: ${plan.houseName}`,
    `Crew: ${plan.profileLabel}`,
    `Days on snow: ${plan.days}`,
    '',
    plan.honesty,
    plan.profileDetail,
    '',
  ];

  for (const day of plan.daysOnSnow) {
    lines.push(`Day ${day.day} of ${plan.days} — ${day.resortName}`);
    lines.push(`Why: ${day.why}`);
    lines.push(`Morning: ${day.morning}`);
    lines.push(`Drive: ${day.driveLabel}`);
    for (const extra of day.alsoPublished) lines.push(`Also published: ${extra}`);
    lines.push(`Afternoon: ${day.afternoon}`);
    lines.push('');
  }

  lines.push('Drive comparison');
  lines.push(`Closest planning drive: ${resortName(plan.closestResortId)}.`);
  lines.push('');
  for (const row of plan.resorts) {
    lines.push(`${row.rank}. ${row.name} — ${row.drive.headline}`);
    lines.push(`Corridor: ${row.corridor}`);
    lines.push(row.drive.label);
    for (const extra of row.drive.alsoPublished) lines.push(`Also published: ${extra}`);
    if (row.drive.routeNote) lines.push(`Published route note: ${row.drive.routeNote}`);
    lines.push(`Guest guide: ${row.guide}`);
    lines.push(`Fit: ${row.fit}`);
    lines.push(row.selected ? 'On this crew week: yes' : 'On this crew week: no');
    lines.push('');
  }

  lines.push('Après-ski');
  lines.push(plan.apres.intro);
  for (const step of plan.apres.steps) lines.push(step);
  lines.push('');

  for (const note of plan.seasonNotes) lines.push(note);
  lines.push('');
  lines.push('Crew schedule only. It does not hold a night, and this page does not take payment.');
  return lines.join('\n');
}

export function skiCopyViolations(text: string): string[] {
  const hits: string[] = [];
  for (const rule of COPY_RULES) {
    if (rule.pattern.test(text)) hits.push(rule.id);
  }
  const stripped = text.replace(/not live traffic/gi, '');
  if (/live traffic/i.test(stripped)) hits.push('live-traffic');
  return hits;
}

function sundancePin() {
  const pin = CANYON_PINS.find((item) => item.id === 'sundance');
  if (!pin) throw new Error('Sundance Mountain Resort is missing from the canyon map.');
  return pin;
}

function travelOrigin(id: string) {
  const row = TRAVEL_ORIGINS.find((item) => item.id === id);
  if (!row) throw new Error(`Missing travel origin ${id}.`);
  return row;
}

function resortName(id: ResortId): string {
  if (id === 'sundance') return sundancePin().name;
  if (id === 'park-city-deer-valley') return 'Park City / Deer Valley';
  if (id === 'snowbird-alta') return 'Snowbird / Alta';
  return 'Brighton / Solitude';
}

function skiPlace(house: HouseId, resortId: ResortId) {
  const hits = houseStay(house).nearby.filter((place) => place.kind === 'ski' && RESORT_MATCH[resortId].test(place.name));
  hits.sort((a, b) => a.name.length - b.name.length || a.name.localeCompare(b.name));
  return hits[0];
}

function guideLine(place: { name: string; area?: string; note: string } | undefined): string {
  if (!place) return 'The guest guide does not name this resort from this house.';
  const area = place.area ? `${place.area}. ` : '';
  return `${place.name}. ${area}${place.note}`;
}

function morningLine(house: HouseId, resortId: ResortId, place: ReturnType<typeof skiPlace>): string {
  const guide = guideLine(place);
  if (house === 'river' && (resortId === 'snowbird-alta' || resortId === 'brighton-solitude')) {
    return `${resortName(resortId)} is named inside the River House guest-guide group. ${guide}`;
  }
  return guide;
}

function guardLine(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line || SECRET.test(line) || line.includes(String.fromCharCode(36))) return '';
  return line;
}

function unique(lines: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of lines) {
    const clean = line.replace(/\s+/g, ' ').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

function corpusLines(house: HouseId): CorpusLine[] {
  const profile = houseProfile(house);
  const lines: CorpusLine[] = [];
  const push = (text: string, weight: number) => {
    const clean = guardLine(text);
    if (clean) lines.push({ text: clean, weight });
  };
  for (const group of profile.amenityGroups) {
    for (const item of group.items) push(item, 0);
  }
  for (const highlight of profile.highlights) {
    push(highlight.title, 1);
    push(highlight.detail, 2);
  }
  for (const paragraph of profile.story) {
    for (const sentence of paragraph.split(/(?<=\.)\s+/)) push(sentence, 3);
  }
  push(profile.tagline, 4);
  push(profile.setting, 4);
  return lines;
}

function pickSource(house: HouseId, pattern: RegExp): string | null {
  const hits = corpusLines(house).filter((line) => pattern.test(line.text));
  if (hits.length === 0) return null;
  hits.sort((a, b) => a.weight - b.weight || a.text.length - b.text.length);
  return hits[0]?.text ?? null;
}

function catalogTimeLines(house: HouseId, resortId: ResortId): string[] {
  return corpusLines(house)
    .filter((line) => RESORT_MATCH[resortId].test(line.text) && /minute|hour/i.test(line.text))
    .map((line) => `The house profile says “${line.text}”.`);
}

function areaClause(place: { area?: string } | undefined): string | null {
  if (!place?.area || !/minute|hour/i.test(place.area)) return null;
  return `The guest guide says “${place.area}”.`;
}

function mapDrive(house: HouseId, originId: 'sundance-origin' | 'parkcity', place: ReturnType<typeof skiPlace>): DriveQuote {
  const from = travelOrigin(originId);
  const pinMinutes = originId === 'sundance-origin' ? sundancePin().minutes[house] : null;
  const minutes = pinMinutes ?? from.minutesTo[house];
  const miles = from.milesTo[house];
  const route = from.routeTo[house];
  const mismatch = pinMinutes != null && pinMinutes !== from.minutesTo[house] ? ` The travel table lists ${from.minutesTo[house]} minutes.` : '';
  const label = `Typical planning time: ${minutes} minutes and ${miles} miles from ${HOUSE_NAME[house]}.${mismatch} Route: ${route}. Not live traffic.`;
  const extras = originId === 'sundance-origin' || originId === 'parkcity' ? [areaClause(place)] : [];
  return {
    minutes,
    sortMinutes: minutes,
    precision: 'map',
    miles,
    route,
    routeNote: from.winterNote,
    headline: `${minutes} min`,
    label,
    alsoPublished: unique([...extras.filter((line): line is string => Boolean(line)), ...catalogTimeLines(house, originId === 'sundance-origin' ? 'sundance' : 'park-city-deer-valley')]),
  };
}

function cottonwoodDrive(resortId: ResortId, house: HouseId, place: ReturnType<typeof skiPlace>): DriveQuote {
  const phrase = place?.area && /about an hour/i.test(place.area) ? place.area : null;
  const where = place?.area && !/minute|hour/i.test(place.area) ? place.area : 'this resort';
  if (phrase) {
    return {
      minutes: null,
      sortMinutes: 60,
      precision: 'guide-phrase',
      miles: null,
      route: null,
      routeNote: null,
      headline: phrase,
      label: `Typical planning time: the guest guide says “${phrase}”. That phrase is not a minute-by-minute canyon-map figure. Not live traffic.`,
      alsoPublished: unique(catalogTimeLines(house, resortId)),
    };
  }
  return {
    minutes: null,
    sortMinutes: 100000 + RESORT_ORDER.indexOf(resortId),
    precision: 'unpublished',
    miles: null,
    route: null,
    routeNote: null,
    headline: 'Minute not published',
    label: `No published minute figure from ${HOUSE_NAME[house]} to ${resortName(resortId)} (${where}). Typical planning note only. Not live traffic.`,
    alsoPublished: unique(catalogTimeLines(house, resortId)),
  };
}

function corridorFor(resortId: ResortId, house: HouseId, place: ReturnType<typeof skiPlace>): string {
  if (resortId === 'sundance') return sundancePin().corridor;
  if (resortId === 'park-city-deer-valley') return travelOrigin('parkcity').routeTo[house];
  if (place?.area && !/minute|hour/i.test(place.area)) return place.area;
  if (place && /cottonwood/i.test(`${place.name} ${place.note}`)) return 'Cottonwood canyons';
  return 'Wasatch';
}

function fitLine(profile: SkierProfile, resortId: ResortId, guide: string): string {
  if (profile === 'nordic_snowshoe') {
    return resortId === 'sundance'
      ? 'Nordic trails are published at Sundance.'
      : 'No nordic center is published for this resort in these guides.';
  }
  if (profile === 'families_beginners') {
    if (resortId === 'sundance' && /famil|first-timer|lesson/i.test(guide)) {
      return 'Published match for families, first-timers, or base lessons.';
    }
    if (resortId === 'brighton-solitude' && /relaxed/i.test(guide)) {
      return 'The guest guide calls this a relaxed resort day.';
    }
    return 'On the comparison so the crew can see the drive. Not the beginner lead.';
  }
  if (profile === 'powder_experts') {
    if (/powder|big-mountain|big mountain|great snow/i.test(guide)) {
      return 'Published powder, big-mountain, or snow note for this crew.';
    }
    if (resortId === 'sundance') return 'Short planning drive home. Not the powder lead.';
    return 'On the comparison for drive context.';
  }
  return 'Mixed week: one day here when the rotation reaches it.';
}

function comparison(house: HouseId, profile: SkierProfile, id: ResortId, order: number): ResortComparison {
  const place = skiPlace(house, id);
  const guide = guideLine(place);
  return {
    id,
    name: resortName(id),
    order,
    rank: 0,
    corridor: corridorFor(id, house, place),
    guide,
    fit: fitLine(profile, id, guide),
    drive: driveQuote(id, house),
    selected: false,
  };
}

function dayWhy(profile: SkierProfile, resortId: ResortId, guide: string, day: number): string {
  if (profile === 'nordic_snowshoe') return day === 1 ? nordicSentence() : 'Another day on the published Sundance Nordic trails.';
  if (profile === 'families_beginners' && resortId === 'sundance' && /famil|first-timer|lesson/i.test(guide)) {
    return 'This is the published family and beginner mountain for the stay.';
  }
  if (profile === 'families_beginners' && resortId === 'brighton-solitude' && /relaxed/i.test(guide)) {
    return 'The guest guide calls Brighton and Solitude a relaxed resort day.';
  }
  if (profile === 'powder_experts' && /powder|big-mountain|big mountain|great snow/i.test(guide)) {
    return 'Published powder or big-mountain note. Leave extra time. Not live traffic.';
  }
  if (profile === 'mixed_group' && resortId === 'sundance') {
    return 'Mixed crew starts on Sundance so the group has the published home mountain.';
  }
  return 'Published guest-guide note for this resort. Typical planning only.';
}

function nordicSentence(): string {
  const note = sundancePin().note;
  if (!/nordic trails/i.test(note)) {
    return 'Sundance is the published home mountain. These guides do not name a separate snowshoe center.';
  }
  return `Sundance canyon map: “${note}” This ski week uses the Nordic trails in that note. It does not add a snowshoe center, and it does not turn the summer lift rides into a winter promise.`;
}

function rankOf(order: readonly string[], id: string): number {
  const index = order.indexOf(id);
  return index === -1 ? order.length + 1 : index;
}

function apresTitle(house: HouseId, ids: Set<string>, amenities: ApresAmenity[]): string {
  if (house === 'lindon' && !ids.has('hot-tub') && !ids.has('barrel-sauna')) return 'Family cozy night';
  if (ids.has('barrel-sauna') && ids.has('hot-tub') && ids.has('fireplace')) return 'Barrel sauna, hot tub, and fireplace';
  if (ids.has('hot-tub') && ids.has('game-room')) return 'Hot tub and game room';
  if (amenities.length === 0) return 'Quiet evening at the house';
  return amenities.map((item) => item.label).join(', ');
}

function amenityStep(amenity: ApresAmenity): string {
  if (amenity.label.toLowerCase() === amenity.source.toLowerCase()) return `Published: “${amenity.source}”.`;
  return `${amenity.label}. Published: “${amenity.source}”.`;
}

function hotTubNote(house: HouseId): string | null {
  const note = houseStay(house).notes.find((item) => /\bhot tub\b/i.test(`${item.title} ${item.body}`));
  if (!note) return null;
  return guardLine(`${note.title}: ${note.body}`) || null;
}

function riverWinterLine(): string | null {
  const place = houseStay('river').nearby.find((item) => item.name === 'Winter driving');
  if (!place?.note) return null;
  return `River House guest guide: ${place.name}. ${place.note}`;
}

function udotLine(): string {
  const portal = CANYON_LIVE_PORTALS.find((item) => item.id === 'udot-canyon');
  const href = portal?.href ?? '';
  const where = href ? `Check UDOT before you drive: ${href}.` : 'Check UDOT before you drive.';
  return `${where} These minutes stay typical planning times. Not live traffic. Not a live road status.`;
}

function seasonNotes(house: HouseId): string[] {
  const notes = [
    `Published route note: ${travelOrigin('sundance-origin').winterNote}`,
    `Published route note: ${travelOrigin('parkcity').winterNote}`,
  ];
  if (house === 'river') {
    const winter = riverWinterLine();
    if (winter) notes.push(winter);
  }
  notes.push(udotLine());
  return notes;
}
