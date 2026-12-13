/**
 * Evening itineraries for the River House, the Ranch House, and the Lindon House.
 *
 * Amenities come from the published house catalog. Activity cautions come from the guest guide
 * in `house-stay`. Quiet hours come from the published house rules. A house keeps a sauna, a hot
 * tub, a fire pit, or a game room only when that listing already says so.
 *
 * River wings share the outdoor grounds. The indoor block is the room that belongs to the selected
 * part: the great room in the main lodge, the recreation wing's own rooms, or the heated game garage.
 * The card is for a group chat. It carries no rates and no entry details.
 */

import { houseProfile } from './house-catalog';
import { houseRules, quietHoursSentence } from './house-rules';
import { houseStay } from './house-stay';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

export const EVENING_SEASONS = [
  { id: 'winter', label: 'Winter' },
  { id: 'spring', label: 'Spring' },
  { id: 'summer', label: 'Summer' },
  { id: 'fall', label: 'Fall' },
] as const;

export type EveningSeason = (typeof EVENING_SEASONS)[number]['id'];

export const EVENING_MOODS = [
  { id: 'cozy-hearth', label: 'Cozy hearth', detail: 'Fire and a quiet room after the outdoor hour.' },
  { id: 'spa-recovery', label: 'Spa recovery', detail: 'A recovery hour using only the heat this house publishes.' },
  { id: 'family-game-night', label: 'Family game night', detail: 'Play indoors after quiet hours begin.' },
  { id: 'apres-ski', label: 'Après-ski', detail: 'House recovery after a mountain day.' },
] as const;

export type EveningMood = (typeof EVENING_MOODS)[number]['id'];

export const RIVER_EVENING_WINGS = [
  { id: 'whole', label: 'Whole house' },
  { id: 'main-lodge', label: 'Main lodge' },
  { id: 'recreation-wing', label: 'Recreation wing' },
  { id: 'garage-suite', label: 'Garage suite' },
] as const;

export type RiverEveningWing = (typeof RIVER_EVENING_WINGS)[number]['id'];

export type EveningPlace = 'outdoor' | 'indoor';

export type EveningAmenityFlags = {
  sauna: boolean;
  hotTub: boolean;
  firePit: boolean;
  fireplace: boolean;
  gameGarage: boolean;
  gameRoom: boolean;
  balcony: boolean;
  grill: boolean;
  pergola: boolean;
  riverFrontage: boolean;
  recreationRoom: boolean;
  smartTv: boolean;
  kitchen: boolean;
};

export type EveningBlock = {
  id: string;
  title: string;
  detail: string;
  place: EveningPlace;
  startMinutes: number;
  endMinutes: number;
  startLabel: string;
  endLabel: string;
  beforeQuietHours: boolean;
  source: string;
  lead: boolean;
};

export type EveningPlan = {
  house: HouseId;
  houseName: string;
  wing: RiverEveningWing | null;
  wingName: string | null;
  wingWhere: string | null;
  season: EveningSeason;
  seasonLabel: string;
  mood: EveningMood;
  moodLabel: string;
  seasonNote: string;
  moodNote: string;
  quietHours: string;
  quietStartMinutes: number;
  quietEndMinutes: number;
  blocks: readonly EveningBlock[];
  leadId: string;
  card: string;
};

export type EveningPlanInput = {
  house: HouseId;
  season?: EveningSeason | string | null;
  mood?: EveningMood | string | null;
  wing?: RiverEveningWing | string | null;
};

export type QuietHoursWindow = {
  sentence: string;
  startMinutes: number;
  endMinutes: number;
};

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const OUTDOOR_START: Record<EveningSeason, number> = {
  winter: 17 * 60,
  spring: 17 * 60 + 30,
  summer: 18 * 60,
  fall: 17 * 60 + 15,
};

const BANNED: readonly { id: string; pattern: RegExp }[] = [
  { id: 'price', pattern: /\$/ },
  { id: 'door-code', pattern: /door\s*code/i },
  { id: 'wifi', pattern: /wi-?fi|\bwifi\b/i },
  { id: 'password', pattern: /password/i },
  { id: 'phone', pattern: /\b\d{3}[-.)\s]\d{3}[-.\s]\d{4}\b/ },
  { id: 'booking', pattern: /\bbook\s+now\b|\binstantly\s+book\b|\binstant\s+book\b|\breserve\s+now\b|\bpay\s+now\b/i },
];

type Draft = {
  id: string;
  title: string;
  detail: string;
  place: EveningPlace;
  source: string;
};

export function defaultEveningSeason(month = new Date().getMonth()): EveningSeason {
  if (month <= 1 || month === 11) return 'winter';
  if (month <= 4) return 'spring';
  if (month <= 7) return 'summer';
  return 'fall';
}

export function normalizeEveningSeason(value: string | null | undefined): EveningSeason {
  const found = EVENING_SEASONS.find((item) => item.id === value);
  return found ? found.id : defaultEveningSeason();
}

export function normalizeEveningMood(value: string | null | undefined): EveningMood {
  const found = EVENING_MOODS.find((item) => item.id === value);
  return found ? found.id : 'cozy-hearth';
}

/** River wings apply only at the River House. Anywhere else the evening is the whole house. */
export function resolveEveningWing(house: HouseId, wing: string | null | undefined): RiverEveningWing | null {
  if (house !== 'river') return null;
  const found = RIVER_EVENING_WINGS.find((item) => item.id === wing);
  return found ? found.id : 'whole';
}

export function formatEveningClock(minutes: number): string {
  const day = 24 * 60;
  const wrapped = ((minutes % day) + day) % day;
  const hour24 = Math.floor(wrapped / 60);
  const mins = wrapped % 60;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${String(mins).padStart(2, '0')} ${suffix}`;
}

/** Quiet hours as published. The first clock is when outdoor time must be finished. */
export function quietHoursWindow(house: HouseId): QuietHoursWindow {
  const sentence = quietHoursSentence(assertHouse(house));
  const clocks = [...sentence.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/gi)];
  const start = clocks[0];
  const end = clocks[1];
  if (!sentence || !start || !end) {
    throw new Error('Quiet hours are not published for this house.');
  }
  return {
    sentence,
    startMinutes: clockToMinutes(start[1] ?? '', start[2], start[3] ?? ''),
    endMinutes: clockToMinutes(end[1] ?? '', end[2], end[3] ?? ''),
  };
}

export function publishedEveningFlags(house: HouseId): EveningAmenityFlags {
  const text = catalogLines(assertHouse(house)).filter(isPublicLine).join('\n');
  return {
    sauna: /\bsauna\b/i.test(text),
    hotTub: /\bhot tub\b/i.test(text),
    firePit: /\bfire pit\b/i.test(text),
    fireplace: /\bfireplace\b/i.test(text),
    gameGarage: /\bgame garage\b/i.test(text),
    gameRoom: /\bgame room\b|\bpool table\b/i.test(text),
    balcony: /\bbalcony\b/i.test(text),
    grill: /\bbarbecue grill\b/i.test(text),
    pergola: /\bpergola\b/i.test(text),
    riverFrontage: /\briver frontage\b/i.test(text),
    recreationRoom: /\brecreation room\b/i.test(text),
    smartTv: /\bsmart tvs\b/i.test(text),
    kitchen: /\bkitchen\b/i.test(text),
  };
}

export function formatEveningPlanCard(plan: Omit<EveningPlan, 'card'>): string {
  const place = plan.wingName ? `${plan.houseName} — ${plan.wingName}` : plan.houseName;
  const lines: string[] = ['Evening Plan', place];
  if (plan.wingWhere) lines.push(`This part: ${plan.wingWhere}.`);
  lines.push(`${plan.seasonLabel} · ${plan.moodLabel}`, plan.quietHours, '', plan.seasonNote, plan.moodNote, '');

  const outdoor = plan.blocks.filter((block) => block.place === 'outdoor');
  const indoor = plan.blocks.filter((block) => block.place === 'indoor');
  lines.push('BEFORE QUIET HOURS');
  for (const block of outdoor) lines.push(...blockLines(block));
  lines.push('', 'AFTER QUIET HOURS');
  for (const block of indoor) lines.push(...blockLines(block));
  lines.push('', 'Copy this into the group chat. The plan stays at the house.');
  return lines.join('\n');
}

export function buildEveningPlan(input: EveningPlanInput): EveningPlan {
  const house = assertHouse(input.house);
  const season = normalizeEveningSeason(input.season);
  const mood = normalizeEveningMood(input.mood);
  const wing = resolveEveningWing(house, input.wing);
  const quiet = quietHoursWindow(house);
  const flags = publishedEveningFlags(house);
  const outdoorStart = OUTDOOR_START[season];
  if (outdoorStart >= quiet.startMinutes) {
    throw new Error('Quiet hours start before the evening outdoor hour.');
  }

  const riverCaution = house === 'river' ? guideCaution('river', /\briver\b/i) : null;
  const tubCaution = house === 'ranch' ? guideCaution('ranch', /hot tub/i) : null;
  const drafts =
    house === 'river'
      ? riverDrafts(wing ?? 'whole', season, mood, riverCaution)
      : house === 'ranch'
        ? ranchDrafts(season, mood, tubCaution)
        : lindonDrafts(season, mood);
  const present = drafts.filter((draft) => draftAllowed(draft, flags, wing));
  if (present.length === 0) throw new Error('This house has no published evening blocks.');

  const leadId = pickLead(
    present.map((draft) => draft.id),
    leadOrder(house, mood, season),
  );
  const outdoor = present.filter((draft) => draft.place === 'outdoor');
  const indoor = present.filter((draft) => draft.place === 'indoor');
  const outdoorTimed = scheduleOutdoor(
    outdoor,
    outdoorStart,
    quiet.startMinutes,
    outdoor.map((draft) => outdoorWeight(draft.id, season, draft.id === leadId)),
  );
  const indoorTimed = scheduleIndoor(
    indoor,
    quiet.startMinutes,
    indoor.map((draft) => indoorLength(draft.id, mood, draft.id === leadId)),
  );
  const blocks = [...outdoorTimed, ...indoorTimed].map((timed) => toBlock(timed, quiet.startMinutes, leadId));
  const lead = blocks.find((block) => block.lead) ?? blocks[0];
  if (!lead) throw new Error('This house has no published evening blocks.');

  const seasonMeta = EVENING_SEASONS.find((item) => item.id === season);
  const moodMeta = EVENING_MOODS.find((item) => item.id === mood);
  const wingFacts = house === 'river' ? riverWingFacts(wing ?? 'whole') : { name: null, where: null };
  let moodNote = moodSentence(mood, lead.title);
  if (house === 'river' && mood === 'apres-ski') {
    const hop = storySentence('river', /Sundance is a short drive/i);
    if (hop) moodNote = `${moodNote} ${hop}`;
  }

  const draftPlan: Omit<EveningPlan, 'card'> = {
    house,
    houseName: HOUSE_NAME[house],
    wing,
    wingName: wingFacts.name,
    wingWhere: wingFacts.where,
    season,
    seasonLabel: seasonMeta?.label ?? 'Winter',
    mood,
    moodLabel: moodMeta?.label ?? 'Cozy hearth',
    seasonNote: seasonSentence(house, season, riverCaution),
    moodNote,
    quietHours: quiet.sentence,
    quietStartMinutes: quiet.startMinutes,
    quietEndMinutes: quiet.endMinutes,
    blocks,
    leadId: lead.id,
  };
  const card = formatEveningPlanCard(draftPlan);
  if (!isPublicLine(card)) throw new Error('Evening plan card failed the public copy check.');
  return { ...draftPlan, card };
}

/** Secrets, invented amenities, and outdoor time after quiet hours. */
export function eveningPlanViolations(plan: EveningPlan): string[] {
  const issues: string[] = [];
  const blob = planText(plan);
  for (const rule of BANNED) {
    if (rule.pattern.test(blob)) issues.push(rule.id);
  }

  const flags = publishedEveningFlags(plan.house);
  if (!flags.sauna && /\bsauna\b/i.test(blob)) issues.push('sauna');
  if (!flags.hotTub && /\bhot tub\b/i.test(blob)) issues.push('hot-tub');
  if (!flags.firePit && /\bfire pit\b/i.test(blob)) issues.push('fire-pit');
  if (!flags.gameGarage && /\bgame garage\b/i.test(blob)) issues.push('game-garage');
  if (plan.wing === 'main-lodge' || plan.wing === 'recreation-wing') {
    if (/\bgame garage\b/i.test(blob)) issues.push('wing-game-garage');
  }
  if (plan.wing === 'garage-suite' || plan.wing === 'recreation-wing') {
    if (/\bgreat room\b/i.test(blob)) issues.push('wing-great-room');
  }
  if (plan.wing === 'main-lodge' || plan.wing === 'garage-suite') {
    if (/\brecreation room\b/i.test(blob)) issues.push('wing-recreation-room');
    if (/\bsecond kitchen\b/i.test(blob)) issues.push('wing-second-kitchen');
  }

  for (const block of plan.blocks) {
    if (block.place === 'outdoor' && (block.endMinutes > plan.quietStartMinutes || block.startMinutes >= plan.quietStartMinutes)) {
      issues.push(`outdoor:${block.id}`);
    }
    if (block.place === 'indoor' && block.startMinutes < plan.quietStartMinutes) {
      issues.push(`indoor:${block.id}`);
    }
  }

  for (let index = 1; index < plan.blocks.length; index += 1) {
    const previous = plan.blocks[index - 1];
    const next = plan.blocks[index];
    if (!previous || !next) continue;
    if (next.startMinutes < previous.endMinutes) issues.push('overlap');
    if (previous.place === 'indoor' && next.place === 'outdoor') issues.push('outdoor-after-indoor');
  }

  return issues;
}

function planText(plan: EveningPlan): string {
  return [
    plan.card,
    plan.seasonNote,
    plan.moodNote,
    plan.quietHours,
    plan.houseName,
    plan.wingName ?? '',
    plan.wingWhere ?? '',
    ...plan.blocks.flatMap((block) => [block.title, block.detail, block.source]),
  ].join('\n');
}

function clockToMinutes(hourText: string, minuteText: string | undefined, meridiem: string): number {
  let hour = Number(hourText);
  const minute = minuteText ? Number(minuteText) : 0;
  const pm = meridiem.toLowerCase() === 'pm';
  if (hour === 12) hour = pm ? 12 : 0;
  else if (pm) hour += 12;
  return hour * 60 + minute;
}

function assertHouse(house: HouseId): HouseId {
  if (house !== 'river' && house !== 'ranch' && house !== 'lindon') {
    throw new Error('That house is not in the portfolio.');
  }
  return house;
}

function isPublicLine(text: string): boolean {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line) return false;
  return !BANNED.some((rule) => rule.pattern.test(line));
}

function splitSentences(paragraph: string): string[] {
  return paragraph
    .split(/(?<=\.)\s+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function catalogLines(house: HouseId): string[] {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    ...profile.story.flatMap(splitSentences),
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => group.items),
  ];
}

function amenityItem(house: HouseId, pattern: RegExp): string | null {
  for (const group of houseProfile(house).amenityGroups) {
    for (const item of group.items) {
      if (pattern.test(item) && isPublicLine(item)) return item.trim();
    }
  }
  return null;
}

function highlightDetail(house: HouseId, pattern: RegExp): string | null {
  for (const item of houseProfile(house).highlights) {
    if (pattern.test(`${item.title} ${item.detail}`) && isPublicLine(item.detail)) return item.detail.trim();
  }
  return null;
}

function storySentence(house: HouseId, pattern: RegExp): string | null {
  for (const paragraph of houseProfile(house).story) {
    for (const sentence of splitSentences(paragraph)) {
      if (pattern.test(sentence) && isPublicLine(sentence)) return sentence;
    }
  }
  return null;
}

function guideCaution(house: HouseId, pattern: RegExp): string | null {
  const note = houseStay(house).notes.find((item) => pattern.test(`${item.title} ${item.body}`));
  if (note && isPublicLine(note.body)) return note.body.trim();
  const rule = houseRules(house).find((item) => pattern.test(item.text));
  if (!rule || !isPublicLine(rule.text)) return null;
  const sentence = splitSentences(rule.text).find((part) => pattern.test(part) && isPublicLine(part));
  return sentence ?? rule.text.trim();
}

function joinParts(parts: readonly (string | null | undefined)[]): string {
  return parts
    .map((part) => part?.replace(/\s+/g, ' ').trim() ?? '')
    .filter((part) => part.length > 0)
    .join(' ');
}

function riverWingFacts(wing: RiverEveningWing): { name: string | null; where: string | null } {
  if (wing === 'whole') return { name: 'Whole house', where: null };
  const unit = RIVER_UNIT_DETAIL.find((item) => item.id === wing);
  if (!unit) return { name: 'Whole house', where: null };
  const short = unit.name.replace(/^River\s+/, '');
  const room = houseProfile('river').rooms.find((item) => item.name === short);
  const where = room?.where && isPublicLine(room.where) ? room.where : null;
  return { name: unit.name, where };
}

function draftAllowed(draft: Draft, flags: EveningAmenityFlags, wing: RiverEveningWing | null): boolean {
  if (draft.id === 'sauna-cycle') return flags.sauna;
  if (draft.id === 'hot-tub') return flags.hotTub;
  if (draft.id === 'fire-pit') return flags.firePit;
  if (draft.id === 'riverside') return flags.riverFrontage;
  if (draft.id === 'stargaze') return flags.pergola;
  if (draft.id === 'balcony') return flags.balcony;
  if (draft.id === 'barbecue') return flags.grill;
  if (draft.id === 'movie-night') return flags.smartTv;
  if (draft.id === 'game-room') return flags.gameRoom;
  if (draft.id === 'kitchen-dessert') return flags.kitchen;
  if (draft.id === 'game-garage') {
    return flags.gameGarage && wing !== 'main-lodge' && wing !== 'recreation-wing';
  }
  if (draft.id === 'recreation-room') return wing === 'recreation-wing' && flags.recreationRoom;
  if (draft.id === 'second-kitchen') return wing === 'recreation-wing';
  if (draft.id === 'fireplace') {
    if (!flags.fireplace) return false;
    return wing !== 'garage-suite' && wing !== 'recreation-wing';
  }
  return false;
}

function leadOrder(house: HouseId, mood: EveningMood, season: EveningSeason): readonly string[] {
  if (house === 'river') {
    if (mood === 'spa-recovery') return ['sauna-cycle', 'hot-tub', 'fire-pit'];
    if (mood === 'apres-ski') {
      return season === 'winter' ? ['sauna-cycle', 'hot-tub', 'fireplace'] : ['hot-tub', 'sauna-cycle', 'fireplace'];
    }
    if (mood === 'family-game-night') return ['game-garage', 'recreation-room', 'fireplace', 'fire-pit'];
    return ['fireplace', 'fire-pit', 'sauna-cycle'];
  }
  if (house === 'ranch') {
    if (mood === 'spa-recovery' || mood === 'apres-ski') return ['hot-tub', 'fire-pit', 'game-room'];
    if (mood === 'family-game-night') return ['game-room', 'kitchen-dessert', 'fire-pit'];
    return ['fireplace', 'fire-pit', 'hot-tub'];
  }
  if (mood === 'family-game-night') return ['movie-night', 'fireplace', 'barbecue'];
  if (mood === 'spa-recovery' && (season === 'summer' || season === 'spring')) return ['balcony', 'fireplace'];
  return ['fireplace', 'balcony', 'movie-night'];
}

function outdoorSequence(house: HouseId, mood: EveningMood, season: EveningSeason): readonly string[] {
  if (house === 'river') {
    if (mood === 'cozy-hearth') return ['fire-pit', 'riverside', 'hot-tub', 'sauna-cycle'];
    if (mood === 'family-game-night') return ['riverside', 'fire-pit', 'hot-tub', 'sauna-cycle'];
    if (mood === 'apres-ski' && season !== 'winter') return ['hot-tub', 'sauna-cycle', 'fire-pit', 'riverside'];
    if (mood === 'apres-ski') return ['sauna-cycle', 'hot-tub', 'fire-pit', 'riverside'];
    return ['sauna-cycle', 'hot-tub', 'riverside', 'fire-pit'];
  }
  if (house === 'ranch') {
    if (mood === 'cozy-hearth') return ['fire-pit', 'stargaze', 'hot-tub'];
    if (mood === 'family-game-night') return ['stargaze', 'fire-pit', 'hot-tub'];
    if (mood === 'apres-ski') return ['hot-tub', 'fire-pit', 'stargaze'];
    return ['hot-tub', 'stargaze', 'fire-pit'];
  }
  if (mood === 'family-game-night' || season === 'summer') return ['barbecue', 'balcony'];
  return ['balcony', 'barbecue'];
}

function indoorSequence(house: HouseId, mood: EveningMood, wing: RiverEveningWing | null): readonly string[] {
  if (house === 'river') {
    if (wing === 'garage-suite') return ['game-garage'];
    if (wing === 'recreation-wing') {
      return mood === 'family-game-night' ? ['recreation-room', 'second-kitchen'] : ['second-kitchen', 'recreation-room'];
    }
    if (wing === 'main-lodge') return ['fireplace'];
    if (mood === 'family-game-night') return ['game-garage', 'fireplace'];
    return ['fireplace', 'game-garage'];
  }
  if (house === 'ranch') {
    if (mood === 'family-game-night') return ['game-room', 'kitchen-dessert', 'fireplace'];
    if (mood === 'cozy-hearth') return ['fireplace', 'kitchen-dessert', 'game-room'];
    if (mood === 'spa-recovery') return ['kitchen-dessert', 'game-room', 'fireplace'];
    return ['game-room', 'fireplace', 'kitchen-dessert'];
  }
  if (mood === 'family-game-night') return ['movie-night', 'fireplace'];
  return ['fireplace', 'movie-night'];
}

function byOrder(drafts: readonly Draft[], order: readonly string[]): Draft[] {
  return [...drafts].sort((left, right) => {
    const leftAt = order.indexOf(left.id);
    const rightAt = order.indexOf(right.id);
    return (leftAt === -1 ? 99 : leftAt) - (rightAt === -1 ? 99 : rightAt);
  });
}

function pickLead(ids: readonly string[], order: readonly string[]): string {
  for (const id of order) {
    if (ids.includes(id)) return id;
  }
  return ids[0] ?? '';
}

function riverDrafts(wing: RiverEveningWing, season: EveningSeason, mood: EveningMood, caution: string | null): Draft[] {
  const outdoor = [saunaDraft(season), riverTubDraft(), riversideDraft(caution), firePitDraft('river', season)].filter(isDraft);
  const indoor = [riverFireplace(), gameGarageDraft(mood), recreationDraft(mood), secondKitchenDraft()].filter(isDraft);
  return [...byOrder(outdoor, outdoorSequence('river', mood, season)), ...byOrder(indoor, indoorSequence('river', mood, wing))];
}

function ranchDrafts(season: EveningSeason, mood: EveningMood, caution: string | null): Draft[] {
  const outdoor = [ranchTubDraft(caution), stargazeDraft(season), firePitDraft('ranch', season)].filter(isDraft);
  const indoor = [ranchFireplace(), gameRoomDraft(mood), kitchenDraft()].filter(isDraft);
  return [...byOrder(outdoor, outdoorSequence('ranch', mood, season)), ...byOrder(indoor, indoorSequence('ranch', mood, null))];
}

function lindonDrafts(season: EveningSeason, mood: EveningMood): Draft[] {
  const outdoor = [balconyDraft(season), barbecueDraft(season)].filter(isDraft);
  const indoor = [lindonFireplace(), movieDraft(mood)].filter(isDraft);
  return [...byOrder(outdoor, outdoorSequence('lindon', mood, season)), ...byOrder(indoor, indoorSequence('lindon', mood, null))];
}

function isDraft(draft: Draft | null): draft is Draft {
  return draft !== null;
}

function saunaDraft(season: EveningSeason): Draft | null {
  const source = amenityItem('river', /^Barrel sauna$/i);
  if (!source) return null;
  const outside = highlightDetail('river', /\bsauna\b/i);
  const cooling =
    season === 'winter'
      ? 'Take a heat round, step into the canyon air to cool down, then a short second round.'
      : season === 'summer'
        ? 'Keep the rounds short. The canyon air is the cool-down between them.'
        : season === 'fall'
          ? 'Fall air makes the canyon cool-down quick between rounds.'
          : 'Step outside between rounds and stay on the bank for the cool-down.';
  return {
    id: 'sauna-cycle',
    title: 'Barrel sauna and canyon cool-down',
    detail: joinParts([`${source}.`, outside, cooling, 'Finish the cycle before quiet hours.']),
    place: 'outdoor',
    source,
  };
}

function riverTubDraft(): Draft | null {
  const source = amenityItem('river', /^Hot tub$/i);
  if (!source) return null;
  const outside = highlightDetail('river', /hot tub/i);
  return {
    id: 'hot-tub',
    title: 'Hot tub under canyon stars',
    detail: joinParts([`${source}.`, outside, 'Soak, then head in before quiet hours.']),
    place: 'outdoor',
    source,
  };
}

function riversideDraft(caution: string | null): Draft | null {
  const source = amenityItem('river', /Provo River frontage/i);
  if (!source) return null;
  return {
    id: 'riverside',
    title: 'Riverside evening wind-down',
    detail: joinParts([`${source}.`, caution, 'The wind-down ends before quiet hours.']),
    place: 'outdoor',
    source,
  };
}

function firePitDraft(house: 'river' | 'ranch', season: EveningSeason): Draft | null {
  const source = amenityItem(house, /fire pit/i);
  if (!source) return null;
  const cold = season === 'winter' || season === 'fall' ? 'Dress for the evening air.' : 'Keep the gathering easy.';
  return {
    id: 'fire-pit',
    title: house === 'ranch' ? 'Gas fire pit' : 'Outdoor fire pit',
    detail: joinParts([`${source}.`, cold, 'Be finished here when quiet hours begin.']),
    place: 'outdoor',
    source,
  };
}

function ranchTubDraft(caution: string | null): Draft | null {
  const source = amenityItem('ranch', /hot tub/i);
  if (!source) return null;
  const lights = highlightDetail('ranch', /pergola/i);
  return {
    id: 'hot-tub',
    title: 'Pergola hot tub',
    detail: joinParts([`${source}.`, lights, caution, 'The soak ends before quiet hours.']),
    place: 'outdoor',
    source,
  };
}

function stargazeDraft(season: EveningSeason): Draft | null {
  const source = highlightDetail('ranch', /pergola/i) ?? storySentence('ranch', /pergola/i);
  if (!source) return null;
  const length =
    season === 'winter'
      ? 'Keep the sky watch short.'
      : season === 'summer'
        ? 'The sky watch can run longer while the night is warm.'
        : 'Give the sky a few quiet minutes.';
  return {
    id: 'stargaze',
    title: 'Stargazing by the pergola',
    detail: joinParts([source, length, 'Stay outside only until quiet hours begin.']),
    place: 'outdoor',
    source,
  };
}

function ranchFireplace(): Draft | null {
  const source = storySentence('ranch', /brick fireplace/i);
  if (!source) return null;
  return {
    id: 'fireplace',
    title: 'Brick fireplace',
    detail: joinParts([source, 'After quiet hours begin, the living room is the indoor hearth.']),
    place: 'indoor',
    source,
  };
}

function gameRoomDraft(mood: EveningMood): Draft | null {
  const source = highlightDetail('ranch', /pool table|game room|arcade/i);
  if (!source) return null;
  const tone = mood === 'family-game-night' ? 'Run the tournament in this room.' : 'A round here keeps the group inside.';
  return {
    id: 'game-room',
    title: 'Game room tournament',
    detail: joinParts([source, tone, 'Quiet hours have started, so the game stays in the game room.']),
    place: 'indoor',
    source,
  };
}

function kitchenDraft(): Draft | null {
  const source = amenityItem('ranch', /full kitchen/i);
  if (!source) return null;
  return {
    id: 'kitchen-dessert',
    title: 'Family kitchen dessert',
    detail: joinParts([`${source}.`, 'Serve dessert in the kitchen after quiet hours begin.']),
    place: 'indoor',
    source,
  };
}

function balconyDraft(season: EveningSeason): Draft | null {
  const source = amenityItem('lindon', /balcony/i);
  if (!source) return null;
  const light =
    season === 'summer'
      ? 'Summer light lingers, so this sitting runs longer.'
      : season === 'winter'
        ? 'Winter dusk is early, so keep this sitting short.'
        : 'Sit for the evening light.';
  return {
    id: 'balcony',
    title: 'Sunset balcony',
    detail: joinParts([`${source}.`, light, 'Come inside when quiet hours begin.']),
    place: 'outdoor',
    source,
  };
}

function barbecueDraft(season: EveningSeason): Draft | null {
  const grill = amenityItem('lindon', /barbecue grill/i);
  if (!grill) return null;
  const yard = amenityItem('lindon', /fenced yard/i);
  const porch = amenityItem('lindon', /covered front porch/i);
  const pace =
    season === 'winter'
      ? 'Keep the grill time short.'
      : season === 'summer'
        ? 'Summer meals can linger on the grill.'
        : 'Cook while the evening is still open.';
  return {
    id: 'barbecue',
    title: 'Backyard barbecue',
    detail: joinParts([`${grill}.`, yard ? `${yard}.` : null, porch ? `${porch}.` : null, pace, 'Clear the yard before quiet hours begin.']),
    place: 'outdoor',
    source: grill,
  };
}

function lindonFireplace(): Draft | null {
  const source = amenityItem('lindon', /stone fireplace/i);
  const story = storySentence('lindon', /stone fireplace/i);
  if (!source && !story) return null;
  return {
    id: 'fireplace',
    title: 'Stone fireplace lounge',
    detail: joinParts([story ?? source, 'The living room carries the evening after quiet hours begin.']),
    place: 'indoor',
    source: source ?? story ?? 'Stone fireplace',
  };
}

function movieDraft(mood: EveningMood): Draft | null {
  const source = amenityItem('lindon', /smart tvs/i);
  if (!source) return null;
  const brought = mood === 'family-game-night' ? 'A board game you brought can share the same room.' : null;
  return {
    id: 'movie-night',
    title: 'Cozy movie night',
    detail: joinParts([`${source}.`, brought, 'Stay in the living room after quiet hours begin.']),
    place: 'indoor',
    source,
  };
}

function riverFireplace(): Draft | null {
  const source = amenityItem('river', /great room with a fireplace/i);
  const story = storySentence('river', /great room with a fireplace/i);
  if (!source && !story) return null;
  return {
    id: 'fireplace',
    title: 'Great room fireplace',
    detail: joinParts([story ?? source, 'After quiet hours begin, the great room is the indoor hearth.']),
    place: 'indoor',
    source: source ?? story ?? 'Great room with a fireplace',
  };
}

function gameGarageDraft(mood: EveningMood): Draft | null {
  const source = amenityItem('river', /heated game garage/i);
  if (!source) return null;
  const gear = highlightDetail('river', /game garage/i);
  const tone = mood === 'family-game-night' ? 'Run the tournament here.' : 'A quiet round fits if the group still wants one.';
  return {
    id: 'game-garage',
    title: 'Heated game garage tournament',
    detail: joinParts([`${source}.`, gear, tone, 'Quiet hours have started, so the game stays in the heated game garage.']),
    place: 'indoor',
    source,
  };
}

function recreationDraft(mood: EveningMood): Draft | null {
  const source = amenityItem('river', /recreation room/i);
  if (!source) return null;
  const tone =
    mood === 'family-game-night'
      ? 'This is the tournament room for this wing.'
      : 'Settle in this room after quiet hours begin.';
  return {
    id: 'recreation-room',
    title: mood === 'family-game-night' ? 'Recreation room tournament' : 'Recreation room wind-down',
    detail: joinParts([`${source}.`, tone]),
    place: 'indoor',
    source,
  };
}

function secondKitchenDraft(): Draft | null {
  const source = storySentence('river', /second kitchen in the recreation wing/i);
  if (!source) return null;
  return {
    id: 'second-kitchen',
    title: 'Recreation wing kitchen',
    detail: joinParts([source, 'Keep the late snack in this kitchen after quiet hours begin.']),
    place: 'indoor',
    source,
  };
}

function outdoorWeight(id: string, season: EveningSeason, lead: boolean): number {
  let weight = 48;
  if (id === 'sauna-cycle') weight = season === 'winter' ? 70 : season === 'summer' ? 34 : 50;
  else if (id === 'hot-tub') weight = season === 'summer' ? 58 : season === 'winter' ? 42 : 50;
  else if (id === 'fire-pit' || id === 'barbecue') weight = season === 'fall' || season === 'winter' ? 76 : season === 'summer' ? 42 : 54;
  else if (id === 'balcony') weight = season === 'summer' ? 64 : season === 'winter' ? 26 : 40;
  else if (id === 'stargaze') weight = season === 'summer' ? 46 : season === 'winter' ? 22 : 32;
  else if (id === 'riverside') weight = season === 'spring' ? 52 : 30;
  if (lead) weight += 18;
  return weight;
}

function indoorLength(id: string, mood: EveningMood, lead: boolean): number {
  let minutes = 40;
  if (id === 'game-garage' || id === 'game-room' || id === 'recreation-room' || id === 'movie-night') {
    minutes = mood === 'family-game-night' ? 75 : 45;
  } else if (id === 'fireplace') {
    minutes = mood === 'cozy-hearth' || mood === 'apres-ski' ? 60 : 40;
  } else if (id === 'kitchen-dessert' || id === 'second-kitchen') {
    minutes = 35;
  }
  if (lead) minutes += 15;
  return minutes;
}

function distribute(span: number, weights: readonly number[]): number[] {
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  if (span < weights.length || total <= 0) {
    throw new Error('The outdoor hour is too short for these blocks.');
  }
  const raw = weights.map((weight) => (span * weight) / total);
  const minutes = raw.map((value) => Math.floor(value));
  let short = span - minutes.reduce((sum, value) => sum + value, 0);
  const rank = raw
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((left, right) => right.fraction - left.fraction || left.index - right.index);
  let cursor = 0;
  while (short > 0) {
    const next = rank[cursor % rank.length];
    if (!next) break;
    minutes[next.index] = (minutes[next.index] ?? 0) + 1;
    short -= 1;
    cursor += 1;
  }
  return minutes;
}

type TimedDraft = { draft: Draft; startMinutes: number; endMinutes: number };

function scheduleOutdoor(drafts: readonly Draft[], start: number, end: number, weights: readonly number[]): TimedDraft[] {
  if (drafts.length === 0) return [];
  const parts = distribute(end - start, weights);
  const ends: number[] = [];
  let cursor = start;
  for (let index = 0; index < parts.length; index += 1) {
    cursor += parts[index] ?? 0;
    ends.push(index === parts.length - 1 ? end : Math.round(cursor / 5) * 5);
  }
  for (let index = 0; index < ends.length; index += 1) {
    const previous = index === 0 ? start : (ends[index - 1] ?? start);
    const remaining = ends.length - 1 - index;
    const min = previous + 5;
    const max = end - remaining * 5;
    if (min > max) throw new Error('The outdoor hour cannot fit these blocks.');
    ends[index] = index === ends.length - 1 ? end : Math.min(max, Math.max(min, ends[index] ?? min));
  }
  return drafts.map((draft, index) => ({
    draft,
    startMinutes: index === 0 ? start : (ends[index - 1] ?? start),
    endMinutes: ends[index] ?? end,
  }));
}

function scheduleIndoor(drafts: readonly Draft[], start: number, lengths: readonly number[]): TimedDraft[] {
  let cursor = start;
  return drafts.map((draft, index) => {
    const length = lengths[index] ?? 40;
    const startMinutes = cursor;
    const endMinutes = cursor + length;
    cursor = endMinutes;
    return { draft, startMinutes, endMinutes };
  });
}

function toBlock(timed: TimedDraft, quietStart: number, leadId: string): EveningBlock {
  const outdoor = timed.draft.place === 'outdoor';
  return {
    id: timed.draft.id,
    title: timed.draft.title,
    detail: timed.draft.detail,
    place: timed.draft.place,
    startMinutes: timed.startMinutes,
    endMinutes: timed.endMinutes,
    startLabel: formatEveningClock(timed.startMinutes),
    endLabel: formatEveningClock(timed.endMinutes),
    beforeQuietHours: outdoor && timed.endMinutes <= quietStart && timed.startMinutes < quietStart,
    source: timed.draft.source,
    lead: timed.draft.id === leadId,
  };
}

function seasonSentence(house: HouseId, season: EveningSeason, riverCaution: string | null): string {
  if (season === 'winter') {
    return 'Winter evening. Outdoor time starts earlier, while the light drops, and it ends when quiet hours begin.';
  }
  if (season === 'spring' && house === 'river' && riverCaution) {
    return `Spring evening. ${riverCaution} The wind-down stays on the bank, and outdoor time ends when quiet hours begin.`;
  }
  if (season === 'spring') {
    return 'Spring evening. Outdoor time ends when quiet hours begin, and the rest of the night is indoors.';
  }
  if (season === 'summer') {
    return 'Summer evening. Outdoor time starts later while the light lasts, and it still ends when quiet hours begin.';
  }
  return 'Fall evening. The outdoor gathering carries more of the hour, and it still ends when quiet hours begin.';
}

function moodSentence(mood: EveningMood, leadTitle: string): string {
  if (mood === 'cozy-hearth') return `Tonight leads with ${leadTitle}. The hearth sets the pace.`;
  if (mood === 'spa-recovery') return `Tonight leads with ${leadTitle}. The hour is for recovery.`;
  if (mood === 'family-game-night') return `Tonight leads with ${leadTitle}. The group plays after the outdoor hour.`;
  return `Tonight leads with ${leadTitle}. This is the house recovery after a mountain day.`;
}

function blockLines(block: EveningBlock): string[] {
  const where = block.place === 'outdoor' ? 'Outdoors' : 'Indoors';
  const lead = block.lead ? ' This block leads the evening.' : '';
  return [
    `${block.startLabel} to ${block.endLabel} · ${block.title}`,
    `${where}. ${block.detail}${lead}`,
    `From the listing: ${block.source}`,
  ];
}
