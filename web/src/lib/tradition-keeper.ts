/**
 * Family reunion, group tradition, and photo-moment run-of-show.
 *
 * Sleep counts come from `SLEEPS` and `SLEEPS_TOGETHER`. Quiet hours come from
 * `quietHoursSentence`. Check-in and check-out come from `houseStay`. Signature
 * places are quoted from the published house profile, so a sauna, a pergola, a
 * riverbank, or a grill is named only when that listing already says so.
 *
 * Together is the River House and the Ranch House. The Lindon House is not part
 * of that canyon compound. The barrel sauna stays at the River House. The hot tub
 * under the pergola stays at the Ranch House.
 *
 * Pure functions never touch the DOM. Persistence goes through a Storage-shaped
 * adapter and swallows quota and privacy errors. Guest text is scrubbed of prices,
 * phone numbers, door codes, network passwords, ratings, and booking prompts.
 */

import { houseProfile } from './house-catalog';
import { houseRules, quietHoursSentence } from './house-rules';
import { SLEEPS, SLEEPS_TOGETHER, houseStay } from './house-stay';
import type { HouseId } from './market/types';

export const TRADITION_STORAGE_PREFIX = 'uml-tradition-keeper-v1';

export const TRADITION_HOUSES = ['river', 'ranch', 'lindon', 'together'] as const;

export type TraditionHouse = (typeof TRADITION_HOUSES)[number];

export const TRADITION_OCCASIONS = [
  'family_reunion',
  'wedding_weekend',
  'annual_ski_week',
  'milestone_birthday',
  'friends_retreat',
] as const;

export type TraditionOccasion = (typeof TRADITION_OCCASIONS)[number];

export const TRADITION_WINDOWS = ['morning', 'afternoon', 'golden_hour', 'evening'] as const;

export type TraditionWindow = (typeof TRADITION_WINDOWS)[number];

export const TRADITION_DAY_NUMBERS = [1, 2, 3, 4, 5, 6, 7] as const;

export const MIN_TRADITION_DAY = 1;
export const MAX_TRADITION_DAY = 7;

export const TITLE_LIMIT = 80;
export const CAPTAIN_LIMIT = 48;
export const NOTE_LIMIT = 240;
export const MAX_CUSTOM_TRADITIONS = 24;
export const MAX_TRADITION_STORAGE_CHARS = 20000;

export const TRADITION_OCCASION_LABEL: Record<TraditionOccasion, string> = {
  family_reunion: 'Family reunion',
  wedding_weekend: 'Wedding weekend',
  annual_ski_week: 'Annual ski week',
  milestone_birthday: 'Milestone birthday',
  friends_retreat: 'Friends retreat',
};

export const TRADITION_WINDOW_LABEL: Record<TraditionWindow, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  golden_hour: 'Golden hour',
  evening: 'Evening',
};

export const TRADITION_SIGNATURE_KEYS = [
  'river-portrait',
  'river-hearth',
  'river-garage',
  'river-thermal',
  'ranch-portrait',
  'ranch-games',
  'ranch-stars',
  'ranch-coffee',
  'lindon-hearth',
  'lindon-portrait',
  'lindon-yard',
] as const;

export type TraditionSignatureKey = (typeof TRADITION_SIGNATURE_KEYS)[number];

export const TRADITION_RUN_HEADING = 'Family Reunion and Group Tradition Run-of-Show';
export const TRADITION_COPY_LABEL = 'Copy Group Tradition Run-of-Show';
export const TRADITION_RETURN_LINE =
  "Groups can hold next year's open dates directly on UtahMountainLuxury.com, with no card upfront.";
export const TOGETHER_PAIRING =
  'Two-house canyon celebration. The barrel sauna stays at the River House. The hot tub under the pergola stays at the Ranch House.';

const STORAGE_VERSION = 1;
const DOLLAR = String.fromCharCode(36);

const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

const SIGNATURE_TITLE: Record<TraditionSignatureKey, string> = {
  'river-portrait': 'Provo Riverbank golden-hour family portrait',
  'river-hearth': 'Main Lodge hearth welcome toast',
  'river-garage': 'Heated Game Garage tournament night',
  'river-thermal': 'Thermal barrel-sauna and hot-tub recovery hour',
  'ranch-portrait': 'Wide lawn and pergola sunset portrait',
  'ranch-games': 'Game Room evening tournament',
  'ranch-stars': 'Pergola hot-tub stargazing unwind',
  'ranch-coffee': 'Quiet detached-casita morning coffee',
  'lindon-hearth': 'Stone fireplace welcome toast',
  'lindon-portrait': 'Covered front porch and balcony golden-hour portrait',
  'lindon-yard': 'Fenced backyard barbecue and lawn games',
};

const SIGNATURE_WINDOW: Record<TraditionSignatureKey, TraditionWindow> = {
  'river-portrait': 'golden_hour',
  'river-hearth': 'evening',
  'river-garage': 'evening',
  'river-thermal': 'evening',
  'ranch-portrait': 'golden_hour',
  'ranch-games': 'evening',
  'ranch-stars': 'evening',
  'ranch-coffee': 'morning',
  'lindon-hearth': 'evening',
  'lindon-portrait': 'golden_hour',
  'lindon-yard': 'afternoon',
};

const SIGNATURE_PLACE: Record<TraditionSignatureKey, HouseId> = {
  'river-portrait': 'river',
  'river-hearth': 'river',
  'river-garage': 'river',
  'river-thermal': 'river',
  'ranch-portrait': 'ranch',
  'ranch-games': 'ranch',
  'ranch-stars': 'ranch',
  'ranch-coffee': 'ranch',
  'lindon-hearth': 'lindon',
  'lindon-portrait': 'lindon',
  'lindon-yard': 'lindon',
};

const DAY_PLAN: Record<TraditionOccasion, Record<TraditionSignatureKey, number>> = {
  family_reunion: {
    'river-portrait': 1,
    'river-hearth': 1,
    'river-garage': 2,
    'river-thermal': 2,
    'ranch-portrait': 1,
    'ranch-games': 2,
    'ranch-stars': 2,
    'ranch-coffee': 2,
    'lindon-hearth': 1,
    'lindon-portrait': 1,
    'lindon-yard': 2,
  },
  wedding_weekend: {
    'river-portrait': 2,
    'river-hearth': 1,
    'river-garage': 3,
    'river-thermal': 2,
    'ranch-portrait': 2,
    'ranch-games': 3,
    'ranch-stars': 2,
    'ranch-coffee': 2,
    'lindon-hearth': 1,
    'lindon-portrait': 2,
    'lindon-yard': 3,
  },
  annual_ski_week: {
    'river-portrait': 3,
    'river-hearth': 1,
    'river-garage': 4,
    'river-thermal': 1,
    'ranch-portrait': 3,
    'ranch-games': 4,
    'ranch-stars': 1,
    'ranch-coffee': 2,
    'lindon-hearth': 1,
    'lindon-portrait': 3,
    'lindon-yard': 4,
  },
  milestone_birthday: {
    'river-portrait': 1,
    'river-hearth': 1,
    'river-garage': 1,
    'river-thermal': 2,
    'ranch-portrait': 1,
    'ranch-games': 1,
    'ranch-stars': 2,
    'ranch-coffee': 2,
    'lindon-hearth': 1,
    'lindon-portrait': 1,
    'lindon-yard': 1,
  },
  friends_retreat: {
    'river-portrait': 2,
    'river-hearth': 1,
    'river-garage': 1,
    'river-thermal': 3,
    'ranch-portrait': 2,
    'ranch-games': 1,
    'ranch-stars': 3,
    'ranch-coffee': 2,
    'lindon-hearth': 1,
    'lindon-portrait': 2,
    'lindon-yard': 2,
  },
};

export type TraditionStatus = 'planned' | 'done';
export type TraditionSource = 'signature' | 'custom';
export type TraditionMove = 'earlier' | 'later';

export type TraditionMoment = {
  id: string;
  source: TraditionSource;
  signatureKey: TraditionSignatureKey | null;
  place: HouseId;
  title: string;
  day: number;
  window: TraditionWindow;
  captain: string;
  note: string;
  status: TraditionStatus;
  enabled: boolean;
  order: number;
};

export type TraditionBoard = {
  house: TraditionHouse;
  occasion: TraditionOccasion;
  moments: readonly TraditionMoment[];
};

export type TraditionInput = {
  house?: unknown;
  occasion?: unknown;
  moments?: unknown;
};

export type CustomTraditionInput = {
  title?: unknown;
  day?: unknown;
  window?: unknown;
  captain?: unknown;
  note?: unknown;
  place?: unknown;
};

/** The get, set, and remove methods a browser store provides. Failures stay inside the loaders. */
export type TraditionStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type TraditionPlaceFacts = {
  house: HouseId;
  label: string;
  sleeps: number;
  quietHours: string;
  checkIn: string;
  checkOut: string;
  hasSauna: boolean;
  hasHotTub: boolean;
  hasPergola: boolean;
  hasRiver: boolean;
  hasFireplace: boolean;
  hasStoneFireplace: boolean;
  hasGameGarage: boolean;
  hasGameRoom: boolean;
  hasCasita: boolean;
  hasCoffee: boolean;
  hasPorch: boolean;
  hasBalcony: boolean;
  hasFencedYard: boolean;
  hasGrill: boolean;
  hasLawn: boolean;
  hasMainLodge: boolean;
};

export type TraditionContext = {
  house: TraditionHouse;
  label: string;
  sleeps: number;
  quietHours: string;
  checkIn: string;
  checkOut: string;
  places: readonly TraditionPlaceFacts[];
};

export function isTraditionHouse(value: unknown): value is TraditionHouse {
  return typeof value === 'string' && (TRADITION_HOUSES as readonly string[]).includes(value);
}

export function isTraditionOccasion(value: unknown): value is TraditionOccasion {
  return typeof value === 'string' && (TRADITION_OCCASIONS as readonly string[]).includes(value);
}

export function isTraditionWindow(value: unknown): value is TraditionWindow {
  return typeof value === 'string' && (TRADITION_WINDOWS as readonly string[]).includes(value);
}

export function isTraditionSignatureKey(value: unknown): value is TraditionSignatureKey {
  return typeof value === 'string' && (TRADITION_SIGNATURE_KEYS as readonly string[]).includes(value);
}

export function traditionHouseLabel(house: TraditionHouse): string {
  if (house === 'together') return 'The River House and the Ranch House';
  return HOUSE_LABEL[house];
}

/** Published sleep count. Together is the Ranch plus the River, never Lindon and never a third copy of the sum. */
export function traditionSleeps(house: TraditionHouse): number {
  if (house === 'together') return SLEEPS_TOGETHER;
  return SLEEPS[house];
}

export function traditionPlaces(house: TraditionHouse): readonly HouseId[] {
  if (house === 'together') return ['river', 'ranch'];
  return [house];
}

export function traditionStorageKey(house: TraditionHouse): string {
  return `${TRADITION_STORAGE_PREFIX}:${house}`;
}

export function traditionDayLabel(day: number): string {
  return `Day ${day}`;
}

export function traditionLede(house: TraditionHouse): string {
  if (house === 'together') return TOGETHER_PAIRING;
  if (house === 'river') {
    return 'Portraits on the Provo River frontage, a welcome toast in the Main Lodge, a tournament in the heated game garage, and a recovery hour at the barrel sauna and hot tub. Finish the heat before quiet hours.';
  }
  if (house === 'ranch') {
    return 'A sunset portrait on the wide lawn and pergola, a game room tournament, stargazing at the pergola hot tub, and morning coffee in the detached casita.';
  }
  return 'A welcome toast at the stone fireplace, a golden-hour portrait on the covered front porch and balcony, and a barbecue with lawn games in the fenced yard.';
}

export function traditionTextViolations(text: string): string[] {
  const hits: string[] = [];
  if (text.includes(DOLLAR)) hits.push('price');
  if (phonePattern().test(text) || areaPhonePattern().test(text)) hits.push('phone');
  if (/door\s*code|entry\s*code|gate\s*code/i.test(text)) hits.push('door-code');
  if (/wi-?fi|\bwifi\b/i.test(text)) hits.push('wifi');
  if (/password/i.test(text)) hits.push('password');
  if (bookingPattern().test(text)) hits.push('booking');
  if (/\b\d(?:\.\d)?\s*stars?\b|\brated\s+\d/i.test(text)) hits.push('rating');
  return hits;
}

export function scrubTraditionText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  const limit = Number.isInteger(max) && max > 0 ? max : 0;
  let text = value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  text = text.replace(priceAmountPattern(), ' ');
  text = text.replace(pricePattern(), ' ');
  text = text.replace(secretClause('door|entry|gate', 'codes?'), ' ');
  text = text.replace(secretClause('wi-?fi|wifi', ''), ' ');
  text = text.replace(secretClause('passwords?', ''), ' ');
  text = text.replace(phonePattern('g'), ' ');
  text = text.replace(areaPhonePattern('g'), ' ');
  text = text.replace(bookingPattern(), ' ');
  text = text.replace(/\b\d(?:\.\d)?\s*stars?\b/gi, ' ');
  text = text.replace(/\brated\s+\d(?:\.\d)?\b/gi, ' ');
  text = text.replace(/\s+/g, ' ').trim().slice(0, limit).trim();
  if (!/[A-Za-z]/.test(text)) return '';
  if (traditionTextViolations(text).length > 0) return '';
  return text;
}

/** Minute form of the published quiet-hours sentence. Null when the sentence has no two clocks. */
export function formatQuietHoursClock(sentence: string): string | null {
  const matches = [...sentence.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/gi)];
  if (matches.length < 2) return null;
  const formatPart = (match: RegExpMatchArray): string => {
    const hour = match[1] ?? '';
    const minute = (match[2] ?? '00').padStart(2, '0');
    const suffix = (match[3] ?? '').toUpperCase();
    if (!hour || (suffix !== 'AM' && suffix !== 'PM')) return '';
    return `${hour}:${minute} ${suffix}`;
  };
  const start = formatPart(matches[0]!);
  const end = formatPart(matches[1]!);
  if (!start || !end) return null;
  return `${start} \u2013 ${end}`;
}

export function clampTraditionDay(value: unknown): number | null {
  const parsed = readInteger(value);
  if (parsed === null) return null;
  if (parsed < MIN_TRADITION_DAY) return MIN_TRADITION_DAY;
  if (parsed > MAX_TRADITION_DAY) return MAX_TRADITION_DAY;
  return parsed;
}

export function traditionPlaceFacts(house: HouseId): TraditionPlaceFacts {
  const stay = houseStay(house);
  const quietHours = quietHoursSentence(house).trim();
  const checkIn = stay.checkIn.trim();
  const checkOut = stay.checkOut.trim();
  if (!quietHours || !checkIn || !checkOut || !isPublic(quietHours) || !isPublic(checkIn) || !isPublic(checkOut)) {
    throw new Error(`Published stay clock is missing for ${house}.`);
  }
  const blob = profileBlob(house);
  const facts: TraditionPlaceFacts = {
    house,
    label: HOUSE_LABEL[house],
    sleeps: SLEEPS[house],
    quietHours,
    checkIn,
    checkOut,
    hasSauna: /\bsauna\b/i.test(blob),
    hasHotTub: /\bhot tub\b/i.test(blob),
    hasPergola: /\bpergola\b/i.test(blob),
    hasRiver: /river frontage|\bprovo river\b/i.test(blob),
    hasFireplace: /\bfireplace\b/i.test(blob),
    hasStoneFireplace: /\bstone fireplace\b/i.test(blob),
    hasGameGarage: /heated game garage/i.test(blob),
    hasGameRoom: /\bgame room\b/i.test(blob),
    hasCasita: /\bcasita\b/i.test(blob),
    hasCoffee: /\bcoffee\b/i.test(blob),
    hasPorch: /\bporch\b/i.test(blob),
    hasBalcony: /\bbalcony\b/i.test(blob),
    hasFencedYard: /\bfenced yard\b/i.test(blob),
    hasGrill: /barbecue grill|\bgrill\b/i.test(blob),
    hasLawn: /\blawn\b/i.test(blob),
    hasMainLodge: /\bMain Lodge\b/.test(blob),
  };
  if (house === 'ranch' && (facts.hasSauna || facts.hasRiver)) {
    throw new Error('The Ranch House listing must not publish a sauna or river frontage.');
  }
  if (house === 'lindon' && (facts.hasSauna || facts.hasHotTub || facts.hasPergola)) {
    throw new Error('The Lindon House listing must not publish a sauna, a hot tub, or a pergola.');
  }
  if (house === 'river' && facts.hasPergola) {
    throw new Error('The River House listing must not publish a pergola.');
  }
  if (house === 'river' && (!facts.hasSauna || !facts.hasHotTub || !facts.hasRiver || !facts.hasGameGarage || !facts.hasMainLodge)) {
    throw new Error('The River House listing is missing a published tradition place.');
  }
  if (house === 'ranch' && (!facts.hasHotTub || !facts.hasPergola || !facts.hasGameRoom || !facts.hasCasita || !facts.hasCoffee || !facts.hasLawn)) {
    throw new Error('The Ranch House listing is missing a published tradition place.');
  }
  if (house === 'lindon' && (!facts.hasStoneFireplace || !facts.hasPorch || !facts.hasBalcony || !facts.hasFencedYard || !facts.hasGrill)) {
    throw new Error('The Lindon House listing is missing a published tradition place.');
  }
  return facts;
}

export function traditionContext(house: TraditionHouse): TraditionContext {
  const places = traditionPlaces(house).map((id) => traditionPlaceFacts(id));
  return {
    house,
    label: traditionHouseLabel(house),
    sleeps: traditionSleeps(house),
    quietHours: sharedClock(places.map((place) => ({ label: place.label, clock: place.quietHours }))),
    checkIn: sharedClock(places.map((place) => ({ label: place.label, clock: place.checkIn }))),
    checkOut: sharedClock(places.map((place) => ({ label: place.label, clock: place.checkOut }))),
    places,
  };
}

export function sortTraditions(moments: readonly TraditionMoment[]): TraditionMoment[] {
  return [...moments].sort((a, b) => a.day - b.day || a.order - b.order || a.title.localeCompare(b.title));
}

export function createTraditionBoard(draft?: TraditionInput): TraditionBoard {
  const house = isTraditionHouse(draft?.house) ? draft.house : 'river';
  const occasion = isTraditionOccasion(draft?.occasion) ? draft.occasion : 'family_reunion';
  if (!Array.isArray(draft?.moments)) return { house, occasion, moments: starterMoments(house, occasion) };
  return mergeMoments(house, occasion, draft.moments);
}

export function setTraditionOccasion(board: TraditionBoard, occasion: unknown): TraditionBoard {
  if (!isTraditionOccasion(occasion) || occasion === board.occasion) return board;
  const starters = starterMoments(board.house, occasion);
  const previous = new Map(
    board.moments.filter((moment) => moment.signatureKey).map((moment) => [moment.signatureKey, moment]),
  );
  const signatures = starters.map((starter) => {
    const prev = starter.signatureKey ? previous.get(starter.signatureKey) : undefined;
    if (!prev) return starter;
    return { ...starter, captain: prev.captain, status: prev.status, enabled: prev.enabled };
  });
  const customs = board.moments.filter((moment) => moment.source === 'custom');
  return mergeMoments(board.house, occasion, [...signatures, ...customs]);
}

export function setTraditionDay(board: TraditionBoard, id: string, day: unknown): TraditionBoard {
  const next = clampTraditionDay(day);
  const target = board.moments.find((moment) => moment.id === id);
  if (!target || next === null || target.day === next) return board;
  return replaceMoment(board, id, { ...target, day: next });
}

export function setTraditionWindow(board: TraditionBoard, id: string, window: unknown): TraditionBoard {
  const target = board.moments.find((moment) => moment.id === id);
  if (!target || !isTraditionWindow(window) || target.window === window) return board;
  return replaceMoment(board, id, { ...target, window });
}

export function setTraditionCaptain(board: TraditionBoard, id: string, captain: unknown): TraditionBoard {
  const target = board.moments.find((moment) => moment.id === id);
  if (!target) return board;
  const next = publicField(board.house, captain, CAPTAIN_LIMIT);
  if (next === target.captain) return board;
  return replaceMoment(board, id, { ...target, captain: next });
}

export function setTraditionTitle(board: TraditionBoard, id: string, title: unknown): TraditionBoard {
  const target = board.moments.find((moment) => moment.id === id);
  if (!target || target.source !== 'custom') return board;
  const next = publicField(board.house, title, TITLE_LIMIT);
  if (!next || next === target.title) return board;
  return replaceMoment(board, id, { ...target, title: next });
}

export function setTraditionNote(board: TraditionBoard, id: string, note: unknown): TraditionBoard {
  const target = board.moments.find((moment) => moment.id === id);
  if (!target || target.source !== 'custom') return board;
  const next = publicField(board.house, note, NOTE_LIMIT);
  if (next === target.note) return board;
  return replaceMoment(board, id, { ...target, note: next });
}

export function toggleTraditionStatus(board: TraditionBoard, id: string): TraditionBoard {
  const target = board.moments.find((moment) => moment.id === id);
  if (!target) return board;
  const status: TraditionStatus = target.status === 'done' ? 'planned' : 'done';
  return replaceMoment(board, id, { ...target, status });
}

export function toggleTraditionEnabled(board: TraditionBoard, id: string): TraditionBoard {
  const target = board.moments.find((moment) => moment.id === id);
  if (!target) return board;
  return replaceMoment(board, id, { ...target, enabled: !target.enabled });
}

export function moveTradition(board: TraditionBoard, id: string, direction: TraditionMove): TraditionBoard {
  const sorted = sortTraditions(board.moments);
  const index = sorted.findIndex((moment) => moment.id === id);
  const target = direction === 'earlier' ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= sorted.length) return board;
  const current = sorted[index];
  const other = sorted[target];
  if (!current || !other) return board;
  return {
    ...board,
    moments: board.moments.map((moment) => {
      if (moment.id === current.id) return { ...moment, day: other.day, order: other.order };
      if (moment.id === other.id) return { ...moment, day: current.day, order: current.order };
      return moment;
    }),
  };
}

export function addCustomTradition(board: TraditionBoard, input: CustomTraditionInput = {}): TraditionBoard {
  const customs = board.moments.filter((moment) => moment.source === 'custom');
  if (customs.length >= MAX_CUSTOM_TRADITIONS) return board;
  const title = publicField(board.house, input.title, TITLE_LIMIT);
  if (!title) return board;
  const place = customPlace(board.house, input.place);
  if (!place) return board;
  const used = new Set(board.moments.map((moment) => moment.id));
  const moment: TraditionMoment = {
    id: customId(undefined, used),
    source: 'custom',
    signatureKey: null,
    place,
    title,
    day: clampTraditionDay(input.day) ?? 1,
    window: isTraditionWindow(input.window) ? input.window : 'afternoon',
    captain: publicField(board.house, input.captain, CAPTAIN_LIMIT),
    note: publicField(board.house, input.note, NOTE_LIMIT),
    status: 'planned',
    enabled: true,
    order: nextOrder(board.moments),
  };
  return { ...board, moments: [...board.moments, moment] };
}

export function removeCustomTradition(board: TraditionBoard, id: string): TraditionBoard {
  const target = board.moments.find((moment) => moment.id === id);
  if (!target || target.source !== 'custom') return board;
  return { ...board, moments: board.moments.filter((moment) => moment.id !== id) };
}

export function resetToStarterTraditions(board: TraditionBoard): TraditionBoard {
  return createTraditionBoard({ house: board.house, occasion: board.occasion });
}

export function traditionRunViolations(house: TraditionHouse, text: string): string[] {
  const issues = traditionTextViolations(text);
  const context = traditionContext(house);
  if (!text.includes(context.quietHours)) issues.push('quiet');
  const clock = formatQuietHoursClock(context.quietHours);
  if (clock && !text.includes(clock)) issues.push('quiet-clock');
  if (!text.includes(context.checkIn) || !text.includes(context.checkOut)) issues.push('stay-clock');
  if (!text.includes(TRADITION_RETURN_LINE)) issues.push('return');
  if (!text.includes(`Sleeps ${context.sleeps}`)) issues.push('sleeps');
  if (!text.includes(TRADITION_RUN_HEADING)) issues.push('heading');
  if ((house === 'ranch' || house === 'lindon') && /\bsauna\b/i.test(text)) issues.push('sauna');
  if (house === 'ranch' && /riverbank|river\s*frontage|\bprovo river\b/i.test(text)) issues.push('riverfront');
  if (house === 'lindon' && /\bhot tub\b|\bhot-tub\b|\bsauna\b|\bpergola\b/i.test(text)) issues.push('lindon-heat');
  if (house === 'river' && /\bpergola\b|\bcasita\b|\bbarbecue\b/i.test(text)) issues.push('river-extra');
  if (house === 'together') {
    if (/\bLindon House\b|\bstone fireplace\b|\bcovered front porch\b|\bbarbecue grill\b|\baquatics\b/i.test(text)) {
      issues.push('lindon');
    }
    if (/sauna[^.]*\bRanch House\b/i.test(text) || /\bRanch House\b[^.]*sauna/i.test(text)) issues.push('pair-mix');
    if (!/barrel sauna stays at the River House/i.test(text)) issues.push('pair-sauna');
    if (!/hot tub under the pergola stays at the Ranch House/i.test(text)) issues.push('pair-tub');
  }
  return issues;
}

export function formatTraditionRun(board: TraditionBoard): string {
  const clean = mergeMoments(board.house, board.occasion, board.moments);
  const text = assemble(clean);
  const issues = traditionRunViolations(clean.house, text);
  if (issues.length > 0) {
    throw new Error(`Tradition run failed the public copy check: ${issues.join(', ')}`);
  }
  return text;
}

export function loadTraditionBoard(storage: TraditionStorage | null | undefined, house: TraditionHouse): TraditionBoard {
  const safe = isTraditionHouse(house) ? house : 'river';
  const fallback = createTraditionBoard({ house: safe });
  if (!storage || !isTraditionHouse(house)) return fallback;
  let raw: string | null;
  try {
    raw = storage.getItem(traditionStorageKey(house));
  } catch {
    return fallback;
  }
  if (typeof raw !== 'string' || !raw.trim() || raw.length > MAX_TRADITION_STORAGE_CHARS) return fallback;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return fallback;
    const record = parsed as Record<string, unknown>;
    if (record.v !== STORAGE_VERSION || record.house !== house) return fallback;
    return createTraditionBoard({ house, occasion: record.occasion, moments: record.moments });
  } catch {
    return fallback;
  }
}

export function saveTraditionBoard(storage: TraditionStorage | null | undefined, board: TraditionBoard): void {
  if (!storage || !isTraditionHouse(board.house)) return;
  const clean = mergeMoments(board.house, board.occasion, board.moments);
  const payload = JSON.stringify({
    v: STORAGE_VERSION,
    house: clean.house,
    occasion: clean.occasion,
    moments: clean.moments.map(serializeMoment),
  });
  try {
    storage.setItem(traditionStorageKey(clean.house), payload);
  } catch {
    // The board on screen still works when storage is blocked or full.
  }
}

export function resetTraditionBoard(storage: TraditionStorage | null | undefined, house: TraditionHouse): TraditionBoard {
  const safe = isTraditionHouse(house) ? house : 'river';
  const fresh = createTraditionBoard({ house: safe });
  if (!storage || !isTraditionHouse(house)) return fresh;
  try {
    storage.removeItem(traditionStorageKey(house));
  } catch {
    // A failed delete still returns the starter board for the screen.
  }
  return fresh;
}

function assemble(board: TraditionBoard): string {
  const context = traditionContext(board.house);
  const lines: string[] = [
    TRADITION_RUN_HEADING,
    `House: ${context.label}`,
    `Sleeps ${context.sleeps}`,
    `Occasion: ${TRADITION_OCCASION_LABEL[board.occasion]}`,
    '',
    traditionLede(board.house),
    '',
    context.quietHours,
  ];
  const clock = formatQuietHoursClock(context.quietHours);
  if (clock) lines.push(`Quiet-hours clock: ${clock}.`);
  lines.push(`Check-in ${context.checkIn}. Check-out ${context.checkOut}.`);
  lines.push('');
  const shown = sortTraditions(board.moments).filter((moment) => moment.enabled);
  if (shown.length === 0) lines.push('No traditions are on the run-of-show yet.');
  for (const moment of shown) {
    const status = moment.status === 'done' ? 'Done' : 'Planned';
    lines.push(`${traditionDayLabel(moment.day)} · ${TRADITION_WINDOW_LABEL[moment.window]} · ${status}`);
    lines.push(moment.title);
    lines.push(`Place: ${HOUSE_LABEL[moment.place]}`);
    lines.push(`Family captain / photographer: ${moment.captain.trim() || 'Open'}`);
    if (moment.note.trim()) lines.push(moment.note.trim());
    lines.push('');
  }
  lines.push(TRADITION_RETURN_LINE);
  return lines.join('\n').trim();
}

function starterMoments(house: TraditionHouse, occasion: TraditionOccasion): TraditionMoment[] {
  const places = new Set(traditionPlaces(house));
  const quiet = traditionContext(house).quietHours;
  const moments: TraditionMoment[] = [];
  for (const key of TRADITION_SIGNATURE_KEYS) {
    const place = SIGNATURE_PLACE[key];
    if (!places.has(place)) continue;
    moments.push({
      id: `sig:${key}`,
      source: 'signature',
      signatureKey: key,
      place,
      title: SIGNATURE_TITLE[key],
      day: DAY_PLAN[occasion][key],
      window: SIGNATURE_WINDOW[key],
      captain: '',
      note: signatureNote(key, quiet),
      status: 'planned',
      enabled: true,
      order: (moments.length + 1) * 10,
    });
  }
  return moments;
}

function signatureNote(key: TraditionSignatureKey, quiet: string): string {
  switch (key) {
    case 'river-portrait':
      return publishNote(
        'river',
        `Golden-hour family portrait along the published ${must('river', /^Provo River frontage$/i, 'Provo River frontage')}. ${riverCaution()} Plan the portrait before quiet hours. ${quiet}`,
      );
    case 'river-hearth':
      return publishNote(
        'river',
        `Welcome toast in the ${must('river', /^Main Lodge$/i, 'Main Lodge')} at the published ${must('river', /^Great room with a fireplace$/i, 'great room fireplace')}. Finish before quiet hours. ${quiet}`,
      );
    case 'river-garage':
      return publishNote(
        'river',
        `Tournament night in the published ${must('river', /^Heated game garage$/i, 'heated game garage')}. Wrap up before quiet hours. ${quiet}`,
      );
    case 'river-thermal':
      return publishNote(
        'river',
        `Recovery hour uses the published ${must('river', /^Barrel sauna$/i, 'barrel sauna')} and ${must('river', /^Hot tub$/i, 'hot tub')} at the River House. Finish before quiet hours begin. ${quiet}`,
      );
    case 'ranch-portrait':
      return publishNote(
        'ranch',
        `Sunset portrait on the published ${must('ranch', /^Fenced yard and lawn$/i, 'lawn')} at the Ranch House. ${must('ranch', /timber pergola/i, 'timber pergola')} Plan it before quiet hours. ${quiet}`,
      );
    case 'ranch-games':
      return publishNote(
        'ranch',
        `Evening tournament in the published game room. ${must('ranch', /pool table/i, 'game room')} Finish before quiet hours. ${quiet}`,
      );
    case 'ranch-stars':
      return publishNote(
        'ranch',
        `Stargazing unwind at the published ${must('ranch', /^Hot tub under a pergola$/i, 'pergola hot tub')} at the Ranch House. Finish before quiet hours begin. ${quiet} ${ranchTubCare()}`,
      );
    case 'ranch-coffee':
      return publishNote(
        'ranch',
        `Quiet morning coffee in the detached casita (${must('ranch', /^Detached, off the garage$/i, 'casita')}). ${must('ranch', /apart from the main house/i, 'casita note')} Begin after quiet hours end. ${quiet} The kitchen publishes a ${must('ranch', /^Coffee maker$/i, 'coffee maker')}.`,
      );
    case 'lindon-hearth':
      return publishNote(
        'lindon',
        `Welcome toast at the published ${must('lindon', /^Stone fireplace$/i, 'stone fireplace')}. Finish before quiet hours. ${quiet}`,
      );
    case 'lindon-portrait':
      return publishNote(
        'lindon',
        `Golden-hour portrait on the published ${must('lindon', /^Covered front porch$/i, 'covered front porch')} and ${must('lindon', /^Private balcony with bistro seating$/i, 'balcony')}. Plan it before quiet hours. ${quiet}`,
      );
    case 'lindon-yard':
      return publishNote(
        'lindon',
        `Barbecue on the published ${must('lindon', /^Barbecue grill$/i, 'barbecue grill')} in the ${must('lindon', /^Fenced yard$/i, 'fenced yard')}. Bring lawn games for that yard. Finish before quiet hours. ${quiet}`,
      );
    default: {
      const exhaustive: never = key;
      return exhaustive;
    }
  }
}

function mergeMoments(house: TraditionHouse, occasion: TraditionOccasion, raw: readonly unknown[]): TraditionBoard {
  const starters = starterMoments(house, occasion);
  const starterByKey = new Map(starters.map((moment) => [moment.signatureKey, moment]));
  const used = new Set(starters.map((moment) => moment.id));
  const moments: TraditionMoment[] = [];
  const seenKeys = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const record = item as Record<string, unknown>;
    const key = isTraditionSignatureKey(record.signatureKey) ? record.signatureKey : null;
    const starter = key ? starterByKey.get(key) : undefined;
    if (starter?.signatureKey && !seenKeys.has(starter.signatureKey)) {
      seenKeys.add(starter.signatureKey);
      moments.push({
        ...starter,
        day: clampTraditionDay(record.day) ?? starter.day,
        window: isTraditionWindow(record.window) ? record.window : starter.window,
        captain: publicField(house, record.captain, CAPTAIN_LIMIT),
        status: record.status === 'done' ? 'done' : 'planned',
        enabled: record.enabled !== false,
        order: readOrder(record.order, starter.order),
      });
      continue;
    }
    if (record.source !== 'custom') continue;
    const place = customPlace(house, record.place);
    if (!place) continue;
    const title = publicField(house, record.title, TITLE_LIMIT);
    if (!title) continue;
    moments.push({
      id: customId(record.id, used),
      source: 'custom',
      signatureKey: null,
      place,
      title,
      day: clampTraditionDay(record.day) ?? 1,
      window: isTraditionWindow(record.window) ? record.window : 'afternoon',
      captain: publicField(house, record.captain, CAPTAIN_LIMIT),
      note: publicField(house, record.note, NOTE_LIMIT),
      status: record.status === 'done' ? 'done' : 'planned',
      enabled: record.enabled !== false,
      order: readOrder(record.order, 800 + moments.length),
    });
  }
  for (const starter of starters) {
    if (!starter.signatureKey || seenKeys.has(starter.signatureKey)) continue;
    moments.push(starter);
  }
  const signatures = moments.filter((moment) => moment.source === 'signature');
  const customs = moments.filter((moment) => moment.source === 'custom').slice(0, MAX_CUSTOM_TRADITIONS);
  return { house, occasion, moments: [...signatures, ...customs] };
}

function serializeMoment(moment: TraditionMoment): Record<string, unknown> {
  const shared = {
    id: moment.id,
    source: moment.source,
    signatureKey: moment.signatureKey,
    place: moment.place,
    day: moment.day,
    window: moment.window,
    captain: moment.captain,
    status: moment.status,
    enabled: moment.enabled,
    order: moment.order,
  };
  if (moment.source === 'signature') return shared;
  return { ...shared, title: moment.title, note: moment.note };
}

function replaceMoment(board: TraditionBoard, id: string, next: TraditionMoment): TraditionBoard {
  return { ...board, moments: board.moments.map((moment) => (moment.id === id ? next : moment)) };
}

function publicField(house: TraditionHouse, value: unknown, max: number): string {
  if (typeof value === 'string' && falseClaim(house, value)) return '';
  const text = scrubTraditionText(value, max);
  if (!text || falseClaim(house, text)) return '';
  return text;
}

function falseClaim(house: TraditionHouse, text: string): boolean {
  const line = text.toLowerCase();
  if (!line) return false;
  if ((house === 'ranch' || house === 'lindon') && line.includes('sauna')) return true;
  if (house === 'ranch' && (/riverbank/.test(line) || /river frontage/.test(line) || /provo river/.test(line))) return true;
  if (house === 'lindon' && (/hot tub/.test(line) || /hot-tub/.test(line) || /pergola/.test(line))) return true;
  if (house === 'river' && (/pergola/.test(line) || /casita/.test(line) || /barbecue/.test(line))) return true;
  if (house === 'together') {
    if (/lindon house|stone fireplace|covered front porch|barbecue grill|aquatics/.test(line)) return true;
    if (/sauna/.test(line) && /ranch/.test(line)) return true;
  }
  return false;
}

function customPlace(house: TraditionHouse, value: unknown): HouseId | null {
  const places = traditionPlaces(house);
  if (places.length === 1) return places[0] ?? null;
  if (value === 'lindon') return null;
  if (value === 'river' || value === 'ranch') return value;
  return 'river';
}

function customId(value: unknown, used: Set<string>): string {
  if (typeof value === 'string' && /^custom-\d+$/.test(value) && !used.has(value)) {
    used.add(value);
    return value;
  }
  let n = 1;
  while (used.has(`custom-${n}`)) n += 1;
  const id = `custom-${n}`;
  used.add(id);
  return id;
}

function nextOrder(moments: readonly TraditionMoment[]): number {
  return moments.reduce((max, moment) => Math.max(max, moment.order), 0) + 10;
}

function readOrder(value: unknown, fallback: number): number {
  const parsed = readInteger(value);
  if (parsed === null || parsed < 0 || parsed > 9999) return fallback;
  return parsed;
}

function readInteger(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

function sharedClock(rows: readonly { label: string; clock: string }[]): string {
  const first = rows[0];
  if (!first || !isPublic(first.clock)) return '';
  if (rows.every((row) => row.clock === first.clock)) return first.clock;
  return rows
    .filter((row) => isPublic(row.clock) && isPublic(row.label))
    .map((row) => `${row.label}: ${row.clock}`)
    .join(' ');
}

function profileBlob(house: HouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    profile.setting,
  ].join('\n');
}

function publishedLine(house: HouseId, pattern: RegExp): string | null {
  const profile = houseProfile(house);
  const candidates: string[] = [];
  for (const group of profile.amenityGroups) candidates.push(...group.items);
  for (const item of profile.highlights) candidates.push(item.title, item.detail);
  for (const room of profile.rooms) candidates.push(room.name, room.where, room.note ?? '');
  for (const paragraph of profile.story) {
    for (const sentence of paragraph.split(/(?<=\.)\s+/)) candidates.push(sentence);
  }
  for (const candidate of candidates) {
    const text = candidate.replace(/\s+/g, ' ').trim();
    if (pattern.test(text) && isPublic(text)) return text;
  }
  return null;
}

function must(house: HouseId, pattern: RegExp, label: string): string {
  const line = publishedLine(house, pattern);
  if (!line) throw new Error(`Published ${label} is missing for ${house}.`);
  return line;
}

function riverCaution(): string {
  const body = houseStay('river').notes.find((note) => /river/i.test(note.title))?.body.trim() ?? '';
  if (!body || !isPublic(body)) throw new Error('Published river caution is missing.');
  return body;
}

function ranchTubCare(): string {
  const text = houseRules('ranch').find((rule) => rule.id === 'tub')?.text.trim() ?? '';
  if (!text || !isPublic(text)) throw new Error('Published Ranch hot tub rule is missing.');
  return text;
}

function publishNote(place: HouseId, text: string): string {
  const note = text.replace(/\s+/g, ' ').trim();
  const poisoned = !isPublic(note) || falseClaim(place, note) || (place !== 'lindon' && falseClaim('together', note));
  if (poisoned) throw new Error(`A ${place} signature note failed the public copy check.`);
  return note;
}

function isPublic(text: string): boolean {
  return text.trim().length > 0 && traditionTextViolations(text).length === 0;
}

function secretClause(words: string, suffix: string): RegExp {
  const end = String.fromCharCode(36);
  const head = suffix ? '(?:' + words + ')\\s*' + suffix : '(?:' + words + ')';
  return new RegExp('\\b' + head + '\\b[^.]*' + '(?:\\.|' + end + ')', 'gi');
}

function pricePattern(): RegExp {
  return new RegExp('\\' + DOLLAR, 'g');
}

function priceAmountPattern(): RegExp {
  return new RegExp('\\' + DOLLAR + '\\s?\\d[\\d,]*(?:\\.\\d{2})?', 'g');
}

function phonePattern(flags = ''): RegExp {
  return new RegExp('\\b\\d{3}[-.)\\s]\\d{3}[-.\\s]\\d{4}\\b', flags);
}

function areaPhonePattern(flags = ''): RegExp {
  return new RegExp('\\b(?:801|435)[-.\\s]', flags);
}

function bookingPattern(): RegExp {
  return new RegExp('\\b(?:book\\s+now|instantly\\s+book|instant\\s+book|pay\\s+now|reserve\\s+now)\\b', 'gi');
}
