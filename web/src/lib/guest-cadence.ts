/**
 * Owner 5-stage guest messaging cadence.
 *
 * Copy is built from the published stay guide, house catalog, quiet hours,
 * River wing names, and the gallery share links. Arrival access is the private
 * stay app. Door codes, PINs, Wi-Fi passwords, prices, and phone numbers stay
 * off every preview and export.
 *
 * A partner session passes `hideLindon`. Those saves leave Lindon notes on disk
 * in `uml-guest-cadence-v1` and omit Lindon from previews, counts, and exports.
 */
import { SUNDAY_HOURS_REMINDER } from './canyon-provisions';
import type { Reservation } from './api';
import { isActiveCalendarStay } from './calendar-parity';
import { propertyShareUrl } from '../content/properties';
import { houseProfile } from './house-catalog';
import { quietHoursSentence } from './house-rules';
import { houseCheckout, houseStay, STAY_CHECKOUT } from './house-stay';
import { PAGES_ORIGIN } from './domain-cutover';
import { addDays, isRealDay } from './market/dates';
import type { HouseId } from './market/types';
import { RIVER_UNIT_DETAIL } from './river-units';

export const CADENCE_STORAGE_KEY = 'uml-guest-cadence-v1';

export const CADENCE_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type CadenceHouseId = (typeof CADENCE_HOUSES)[number];

export const CADENCE_STAGES = [
  'confirmed',
  'fourteen_days',
  'three_days',
  'morning_after',
  'departure_thankyou',
] as const;
export type CadenceStageId = (typeof CADENCE_STAGES)[number];

export const CADENCE_HOUSE_PILL: Record<CadenceHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const CADENCE_HOUSE_LABEL: Record<CadenceHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const CADENCE_STAGE_LABEL: Record<CadenceStageId, string> = {
  confirmed: 'Direct Stay Confirmation & Trip-Planning Links',
  fourteen_days: '14-Day Pre-Arrival Check-In & Group Prep',
  three_days: '3-Day Arrival Timing & Authenticated Stay-App Handoff',
  morning_after: 'Morning-After Arrival Check-In',
  departure_thankyou: 'Checkout Eve & Post-Stay Gratitude Note',
};

export const CADENCE_STAGE_TIMING: Record<CadenceStageId, string> = {
  confirmed: 'Immediate',
  fourteen_days: '14 days before check-in',
  three_days: '3 days before check-in',
  morning_after: 'Morning after arrival',
  departure_thankyou: 'Checkout eve',
};

export const CADENCE_SAMPLE_GUEST = 'Alex';
export const CADENCE_SAMPLE_CHECK_IN = '2026-12-18';
export const CADENCE_SAMPLE_CHECK_OUT = '2026-12-21';

export const RETURNING_GUEST_LINE = 'You are welcome to write us directly when you want to stay again.';
export const GROUP_PREP_LINE = 'Send the names in your group when you can, so the house is ready.';
export const CADENCE_SIGN_OFF = 'Utah Mountain Luxury';

export const STAY_APP_URL = `${PAGES_ORIGIN}/stay/`;

const NOTE_LIMIT = 280;

export const CADENCE_TEXT_ISSUES = [
  'door-code',
  'wifi-password',
  'pin',
  'phone',
  'ssn',
  'price',
  'instant-book',
] as const;
export type CadenceTextIssue = (typeof CADENCE_TEXT_ISSUES)[number];

export type CadenceNotes = Partial<Record<CadenceHouseId, string>>;

export type CadenceStageRecord = {
  stage: CadenceStageId;
  enabled: boolean;
  notes: CadenceNotes;
};

export type GuestCadenceState = {
  version: 1;
  stages: CadenceStageRecord[];
};

export type CadencePreviewInput = {
  hideLindon?: boolean;
  house: CadenceHouseId;
  /** Host-selected reservation only. Never persisted with notes or used by portfolio exports. */
  reservation?: Reservation;
  guestFirstName?: string;
  checkIn?: string;
  checkOut?: string;
  winter?: boolean;
};

export type CadenceExportInput = {
  hideLindon?: boolean;
  guestFirstName?: string;
  checkIn?: string;
  checkOut?: string;
  winter?: boolean;
};

export type CadenceMessage = {
  house: CadenceHouseId;
  houseLabel: string;
  stage: CadenceStageId;
  stageLabel: string;
  timing: string;
  sendOn: string | null;
  enabled: boolean;
  guestFirstName: string;
  subject: string;
  email: string;
  sms: string;
  customNote: string;
};

export type CadenceCounts = {
  houses: number;
  stages: number;
  messages: number;
  ready: number;
  paused: number;
};

const HOUSE_INDEX: Record<CadenceHouseId, number> = { river: 0, ranch: 1, lindon: 2 };

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isCadenceHouse(value: unknown): value is CadenceHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

export function isCadenceStage(value: unknown): value is CadenceStageId {
  return (
    value === 'confirmed' ||
    value === 'fourteen_days' ||
    value === 'three_days' ||
    value === 'morning_after' ||
    value === 'departure_thankyou'
  );
}

export function visibleCadenceHouses(hideLindon = false): CadenceHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return [...CADENCE_HOUSES];
}

export function cadenceTextIssues(text: string): CadenceTextIssue[] {
  const issues: CadenceTextIssue[] = [];
  if (/door\s*codes?/i.test(text)) issues.push('door-code');
  if (/\bwi-?fi\b|\bwireless\b|\bpasswords?\b/i.test(text)) issues.push('wifi-password');
  if (/\bpins?\b/i.test(text)) issues.push('pin');
  if (/\b(?:801|435)[\s.-]\d{3}[\s.-]\d{4}\b/.test(text) || /\(\s*(?:801|435)\s*\)\s*\d{3}[\s.-]?\d{4}\b/.test(text)) {
    issues.push('phone');
  }
  if (/\b\d{3}[.\s-]\d{2}[.\s-]\d{4}\b/.test(text)) issues.push('ssn');
  if (text.includes('$')) issues.push('price');
  if (/\b(?:book\s+now|instantly\s+book|pay\s+now)\b/i.test(text)) issues.push('instant-book');
  return issues;
}

function publish(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (!line || cadenceTextIssues(line).length > 0) return '';
  return line;
}

export function scrubCadenceNote(raw: string): string {
  if (typeof raw !== 'string') return '';
  let text = raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return '';
  const cuts = [
    /\S*\/stay\/\S*/gi,
    /\b[a-f0-9]{32}\b/gi,
    /\b\d{3}[.\s-]\d{2}[.\s-]\d{4}\b/g,
    /\(\s*(?:801|435)\s*\)\s*\d{3}[\s.-]?\d{4}\b/g,
    /\b(?:801|435)[\s.-]\d{3}[\s.-]\d{4}\b/g,
    /\b(?:door|lock|gate|entry|garage)\s*codes?\s*(?:is|are|of|:|=)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9-]{1,24}\b/gi,
    /\b(?:door|lock|gate|entry)\s*codes?\b/gi,
    /\bcodes?\s*[#:=]?\s*\d{3,8}\b/gi,
    /\bpins?\s*(?:is|are|of|:|=|#)?\s*[#*]?\s*\d{3,8}\b/gi,
    /\bpins?\b/gi,
    /\b(?:wi-?fi|wifi|wireless)(?:\s+\S+){0,6}\s*(?:passwords?|passcodes?|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:wi-?fi|wifi|wireless)\b/gi,
    /\bpasswords?\s*(?:is|are|:|=)\s*\S+/gi,
    /\bpasswords?\b/gi,
    /\$\s?\d[\d,]*(?:\.\d{2})?/g,
    /\$/g,
    /\b(?:instantly\s+book|book\s+now|pay\s+now)\b/gi,
  ];
  for (const pattern of cuts) text = text.replace(pattern, ' ');
  const kept = text
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.replace(/\s{2,}/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim())
    .filter((sentence) => sentence.length > 0 && !/^[.,;:!?\s]+$/.test(sentence) && cadenceTextIssues(sentence).length === 0);
  return kept.join(' ').replace(/\s{2,}/g, ' ').trim().slice(0, NOTE_LIMIT);
}

export function cleanGuestFirstName(raw: string | undefined): string {
  const name = (raw ?? '').trim().replace(/\s+/g, ' ');
  if (!/^[A-Za-z][A-Za-z' -]{0,39}$/.test(name)) return 'Guest';
  if (cadenceTextIssues(name).length > 0) return 'Guest';
  return name;
}

function orderedNotes(notes: CadenceNotes): CadenceNotes {
  const out: CadenceNotes = {};
  for (const house of CADENCE_HOUSES) {
    const note = notes[house];
    if (typeof note === 'string' && note.length > 0) out[house] = note;
  }
  return out;
}

function cleanedNotes(notes: CadenceNotes): CadenceNotes {
  const out: CadenceNotes = {};
  for (const house of CADENCE_HOUSES) {
    const note = scrubCadenceNote(notes[house] ?? '');
    if (note) out[house] = note;
  }
  return out;
}

function blankStage(stage: CadenceStageId): CadenceStageRecord {
  return { stage, enabled: true, notes: {} };
}

export function normalizeCadence(state: GuestCadenceState): GuestCadenceState {
  const map = new Map<CadenceStageId, CadenceStageRecord>();
  for (const row of state.stages) {
    if (!isCadenceStage(row.stage)) continue;
    map.set(row.stage, {
      stage: row.stage,
      enabled: row.enabled !== false,
      notes: cleanedNotes(row.notes ?? {}),
    });
  }
  return {
    version: 1,
    stages: CADENCE_STAGES.map((stage) => map.get(stage) ?? blankStage(stage)),
  };
}

export function emptyCadence(): GuestCadenceState {
  return normalizeCadence({ version: 1, stages: [] });
}

export function projectCadence(state: GuestCadenceState, opts?: { hideLindon?: boolean }): GuestCadenceState {
  const next = normalizeCadence(state);
  if (opts?.hideLindon !== true) return next;
  return {
    version: 1,
    stages: next.stages.map((row) => {
      const notes = { ...row.notes };
      delete notes.lindon;
      return { stage: row.stage, enabled: row.enabled, notes };
    }),
  };
}

function parseStage(value: unknown): CadenceStageRecord | null {
  if (!isRecord(value) || !isCadenceStage(value.stage)) return null;
  const notes: CadenceNotes = {};
  if (isRecord(value.notes)) {
    for (const house of CADENCE_HOUSES) {
      const note = value.notes[house];
      if (typeof note === 'string') notes[house] = note;
    }
  }
  return {
    stage: value.stage,
    enabled: value.enabled !== false,
    notes,
  };
}

function parseCadence(raw: string | null): GuestCadenceState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.stages)) return null;
    const stages: CadenceStageRecord[] = [];
    for (const entry of parsed.stages) {
      const row = parseStage(entry);
      if (row) stages.push(row);
    }
    return { version: 1, stages };
  } catch {
    return null;
  }
}

function readRaw(store: Storage): string | null {
  try {
    return store.getItem(CADENCE_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Lindon note strings copied from disk as stored, so a partner save cannot blank them. */
function rawLindonNotes(raw: string | null): Partial<Record<CadenceStageId, string>> {
  const out: Partial<Record<CadenceStageId, string>> = {};
  if (!raw) return out;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.stages)) return out;
    for (const entry of parsed.stages) {
      if (!isRecord(entry) || !isCadenceStage(entry.stage) || !isRecord(entry.notes)) continue;
      const note = entry.notes.lindon;
      if (typeof note === 'string' && note.trim().length > 0) out[entry.stage] = note;
    }
  } catch {
    return out;
  }
  return out;
}

export function loadCadence(store: Storage, opts?: { hideLindon?: boolean }): GuestCadenceState {
  return projectCadence(parseCadence(readRaw(store)) ?? { version: 1, stages: [] }, opts);
}

export function saveCadence(store: Storage, state: GuestCadenceState, opts?: { hideLindon?: boolean }): void {
  const next = normalizeCadence(state);
  const stages = next.stages.map((row) => ({ ...row, notes: { ...row.notes } }));
  if (opts?.hideLindon === true) {
    const kept = rawLindonNotes(readRaw(store));
    for (const row of stages) {
      delete row.notes.lindon;
      const lindon = kept[row.stage];
      if (typeof lindon === 'string' && lindon.trim().length > 0) row.notes.lindon = lindon;
      row.notes = orderedNotes(row.notes);
    }
  } else {
    for (const row of stages) row.notes = orderedNotes(row.notes);
  }
  try {
    store.setItem(CADENCE_STORAGE_KEY, JSON.stringify({ version: 1, stages }));
  } catch {
    /* The desk still works for this session when storage is blocked. */
  }
}

function stageRow(state: GuestCadenceState, stage: CadenceStageId): CadenceStageRecord {
  return normalizeCadence(state).stages.find((row) => row.stage === stage) ?? blankStage(stage);
}

export function setStageEnabled(
  state: GuestCadenceState,
  stage: CadenceStageId,
  enabled: boolean,
): GuestCadenceState {
  if (!isCadenceStage(stage)) return state;
  const base = normalizeCadence(state);
  return {
    version: 1,
    stages: base.stages.map((row) => (row.stage === stage ? { ...row, enabled: enabled === true, notes: { ...row.notes } } : row)),
  };
}

export function setCustomNote(
  state: GuestCadenceState,
  stage: CadenceStageId,
  house: CadenceHouseId,
  note: string,
  opts?: { hideLindon?: boolean },
): GuestCadenceState {
  if (!isCadenceStage(stage) || !isCadenceHouse(house)) return state;
  if (opts?.hideLindon === true && house === 'lindon') return state;
  const cleaned = scrubCadenceNote(note);
  const base = normalizeCadence(state);
  return {
    version: 1,
    stages: base.stages.map((row) => {
      if (row.stage !== stage) return row;
      const notes: CadenceNotes = { ...row.notes };
      if (cleaned) notes[house] = cleaned;
      else delete notes[house];
      return { stage, enabled: row.enabled, notes: orderedNotes(notes) };
    }),
  };
}

export function resetStage(
  state: GuestCadenceState,
  stage: CadenceStageId,
  opts?: { hideLindon?: boolean },
): GuestCadenceState {
  if (!isCadenceStage(stage)) return state;
  const hide = opts?.hideLindon === true;
  const base = normalizeCadence(state);
  return {
    version: 1,
    stages: base.stages.map((row) => {
      if (row.stage !== stage) return row;
      if (!hide) return { stage, enabled: true, notes: {} };
      const notes: CadenceNotes = {};
      if (row.notes.lindon) notes.lindon = row.notes.lindon;
      return { stage, enabled: true, notes };
    }),
  };
}

function longDate(iso: string): string {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function stayRange(checkIn: string | undefined, checkOut: string | undefined): { checkIn: string; checkOut: string } | null {
  if (!checkIn || !checkOut || !isRealDay(checkIn) || !isRealDay(checkOut) || checkOut <= checkIn) return null;
  return { checkIn, checkOut };
}

function sendOnFor(stage: CadenceStageId, range: { checkIn: string; checkOut: string } | null): string | null {
  if (!range || stage === 'confirmed') return null;
  if (stage === 'departure_thankyou') return addDays(range.checkOut, -1);
  if (stage === 'morning_after') return addDays(range.checkIn, 1);
  if (stage === 'fourteen_days') return addDays(range.checkIn, -14);
  return addDays(range.checkIn, -3);
}

function galleryUrl(house: CadenceHouseId): string {
  const url = propertyShareUrl(house) ?? '';
  return publish(url);
}

function exactAmenity(house: CadenceHouseId, pattern: RegExp): string {
  const item = houseProfile(house)
    .amenityGroups.flatMap((group) => group.items)
    .find((line) => pattern.test(line));
  if (!item || publish(item) !== item) return '';
  return item;
}

/** Published comfort lines for the morning-after note. Empty when the catalog does not say so. */
export function morningComfortFacts(house: CadenceHouseId): readonly string[] {
  if (!isCadenceHouse(house)) return [];
  if (house === 'river') return [exactAmenity(house, /^hot tub$/i), exactAmenity(house, /barrel sauna/i)].filter(Boolean);
  if (house === 'ranch') return [exactAmenity(house, /hot tub under a pergola/i)].filter(Boolean);
  return [
    exactAmenity(house, /stone fireplace/i),
    exactAmenity(house, /covered front porch/i),
    exactAmenity(house, /fenced yard/i),
  ].filter(Boolean);
}

function listFacts(facts: readonly string[]): string {
  if (facts.length <= 1) return facts[0] ?? '';
  if (facts.length === 2) return `${facts[0]} and ${facts[1]}`;
  return `${facts.slice(0, -1).join(', ')}, and ${facts[facts.length - 1]}`;
}

function winterDrivingNote(): string {
  const note = houseStay('river').nearby.find((place) => place.name === 'Winter driving')?.note ?? '';
  return publish(note);
}

function winterLine(house: CadenceHouseId, winter: boolean): string {
  if (!winter) return '';
  const note = winterDrivingNote();
  if (!note) return '';
  if (house === 'river') return publish(`${note} Check UDOT before you drive Provo Canyon.`);
  return publish(`If Provo Canyon is on your plan, check UDOT first. ${note}`);
}

function wingClarity(): string {
  const names = new Map(RIVER_UNIT_DETAIL.map((unit) => [unit.id, unit.name.replace(/^River\s+/i, '').trim()]));
  const main = names.get('main-lodge');
  const rec = names.get('recreation-wing');
  const garage = names.get('garage-suite');
  if (!main || !rec || !garage) return '';
  return publish(
    `The River House is one house in three parts: ${main}, ${rec}, and ${garage}. Your confirmation names the part that is yours. Shared grounds stay shared.`,
  );
}

function sundayLine(): string {
  const text = SUNDAY_HOURS_REMINDER.trim();
  if (!text) return '';
  return publish(text.endsWith('.') ? text : `${text}.`);
}

function stayNoteLines(house: CadenceHouseId): string[] {
  return houseStay(house).notes.flatMap((note) => {
    const line = publish(`${note.title}. ${note.body}`);
    return line ? [line] : [];
  });
}

function checkoutExtraLines(house: CadenceHouseId): string[] {
  const shared = new Set(STAY_CHECKOUT.map((step) => step.toLowerCase()));
  return houseCheckout(house).flatMap((step) => {
    if (shared.has(step.toLowerCase())) return [];
    const line = publish(step);
    return line ? [line] : [];
  });
}

function clockSentence(house: HouseId, range: { checkIn: string; checkOut: string } | null): string {
  const stay = houseStay(house);
  if (!range) return publish(`Check-in is ${stay.checkIn}. Check-out is ${stay.checkOut}.`);
  return publish(
    `Check-in is ${stay.checkIn} on ${longDate(range.checkIn)}. Check-out is ${stay.checkOut} on ${longDate(range.checkOut)}.`,
  );
}

function checkoutSentence(house: HouseId, range: { checkIn: string; checkOut: string } | null): string {
  const stay = houseStay(house);
  if (!range) return publish(`Checkout is ${stay.checkOut}.`);
  return publish(`Checkout is ${stay.checkOut} on ${longDate(range.checkOut)}.`);
}

function comfortLine(house: CadenceHouseId): string {
  const facts = morningComfortFacts(house);
  const listed = listFacts(facts);
  if (!listed) return publish('We hope the first night was easy. No reply is needed unless something feels off.');
  const pronoun = facts.length === 1 ? 'it' : 'them';
  return publish(
    `We hope the first night was easy. You have ${listed} when you want ${pronoun}. No reply is needed unless something feels off.`,
  );
}

export function arrivalHref(input: CadencePreviewInput): string | null {
  const stay = input.reservation;
  if (!stay || input.hideLindon || stay.propertyId !== input.house ||
      stay.checkIn !== input.checkIn || stay.checkOut !== input.checkOut ||
      cleanGuestFirstName(stay.guestName.split(/\s+/)[0]) !== cleanGuestFirstName(input.guestFirstName) ||
      !isActiveCalendarStay(stay) || !stay.surveyToken || !/^[a-f0-9]{32}$/i.test(stay.surveyToken)) return null;
  return `${STAY_APP_URL}${stay.surveyToken}`;
}

function stageDraft(
  house: CadenceHouseId,
  stage: CadenceStageId,
  name: string,
  range: { checkIn: string; checkOut: string } | null,
  winter: boolean,
  arrivalLink: string | null,
): { subject: string; lines: string[] } {
  const label = CADENCE_HOUSE_LABEL[house];
  const stay = houseStay(house);
  const quiet = publish(quietHoursSentence(house));
  if (stage === 'confirmed') {
    return {
      subject: `Your stay at ${label} is confirmed`,
      lines: [
        `${name}, your stay at ${label} is confirmed.`,
        clockSentence(house, range),
        `Trip planning lives here: ${galleryUrl(house)}`,
        publish(stay.arrival),
      ],
    };
  }
  if (stage === 'fourteen_days') {
    const lines = [
      `${name}, this is the two-week note for ${label}.`,
      clockSentence(house, range),
      quiet,
      sundayLine(),
      GROUP_PREP_LINE,
      ...stayNoteLines(house),
    ];
    if (house === 'river') lines.push(wingClarity());
    lines.push(winterLine(house, winter));
    return { subject: `Two weeks until ${label}`, lines };
  }
  if (stage === 'three_days') {
    return {
      subject: `Three days until ${label}`,
      lines: [
        `${name}, arrival is in three days.`,
        range ? publish(`Check-in is ${stay.checkIn} on ${longDate(range.checkIn)}.`) : publish(`Check-in is ${stay.checkIn}.`),
        ...(arrivalLink
          ? [`Your private stay app holds arrival access: ${arrivalLink}`, 'Open the stay app before you drive.']
          : ['If you haven’t received your private stay link, please contact us before you drive.']),
        publish(stay.arrival),
        publish(stay.parking),
      ],
    };
  }
  if (stage === 'morning_after') {
    return {
      subject: `The morning after at ${label}`,
      lines: [`${name}, good morning from ${label}.`, comfortLine(house)],
    };
  }
  return {
    subject: `Checkout eve at ${label}`,
    lines: [
      `${name}, checkout eve at ${label}.`,
      checkoutSentence(house, range),
      ...checkoutExtraLines(house),
      'The stay guide has the short departure list.',
      RETURNING_GUEST_LINE,
    ],
  };
}

function noteFor(state: GuestCadenceState, stage: CadenceStageId, house: CadenceHouseId, hideLindon: boolean): string {
  if (hideLindon && house === 'lindon') return '';
  return scrubCadenceNote(stageRow(state, stage).notes[house] ?? '');
}

export function renderCadence(state: GuestCadenceState, input: CadencePreviewInput): CadenceMessage[] {
  if (!isCadenceHouse(input.house)) return [];
  if (input.hideLindon === true && input.house === 'lindon') return [];
  const house = input.house;
  const name = cleanGuestFirstName(input.guestFirstName);
  const range = stayRange(input.checkIn, input.checkOut);
  const winter = input.winter === true;
  const hideLindon = input.hideLindon === true;
  const messages: CadenceMessage[] = [];
  for (const stage of CADENCE_STAGES) {
    const row = stageRow(state, stage);
    const draft = stageDraft(house, stage, name, range, winter, stage === 'three_days' && range ? arrivalHref(input) : null);
    const customNote = noteFor(state, stage, house, hideLindon);
    const lines = draft.lines.map((line) => publish(line)).filter((line) => line.length > 0);
    if (customNote) lines.push(customNote);
    const subject = publish(draft.subject) || CADENCE_STAGE_LABEL[stage];
    const sms = lines.join(' ');
    const email = [...lines, CADENCE_SIGN_OFF].join('\n\n');
    const when = sendOnFor(stage, range);
    messages.push({
      house,
      houseLabel: CADENCE_HOUSE_LABEL[house],
      stage,
      stageLabel: CADENCE_STAGE_LABEL[stage],
      timing: when ? `${CADENCE_STAGE_TIMING[stage]} (${when})` : CADENCE_STAGE_TIMING[stage],
      sendOn: when,
      enabled: row.enabled,
      guestFirstName: name,
      subject,
      email,
      sms,
      customNote,
    });
  }
  return messages;
}

export function renderCadenceStage(
  state: GuestCadenceState,
  stage: CadenceStageId,
  input: CadencePreviewInput,
): CadenceMessage | null {
  if (!isCadenceStage(stage)) return null;
  return renderCadence(state, input).find((message) => message.stage === stage) ?? null;
}

export function renderCadencePortfolio(state: GuestCadenceState, input: CadenceExportInput): CadenceMessage[] {
  const preview: CadencePreviewInput = {
    hideLindon: input.hideLindon,
    guestFirstName: input.guestFirstName,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    winter: input.winter,
    house: 'river',
  };
  return visibleCadenceHouses(input.hideLindon === true).flatMap((house) => renderCadence(state, { ...preview, house }));
}

export function cadenceCounts(messages: readonly CadenceMessage[]): CadenceCounts {
  const houses = new Set(messages.map((message) => message.house));
  const stages = new Set(messages.map((message) => message.stage));
  const ready = messages.filter((message) => message.enabled).length;
  return {
    houses: houses.size,
    stages: stages.size,
    messages: messages.length,
    ready,
    paused: messages.length - ready,
  };
}

export function formatStageCopy(message: CadenceMessage): string {
  return [
    message.houseLabel,
    message.stageLabel,
    message.enabled ? 'Status: ready' : 'Status: paused',
    message.timing,
    `Subject: ${message.subject}`,
    '',
    'Email:',
    message.email,
    '',
    'SMS:',
    message.sms,
    '',
  ].join('\n');
}

export function cadenceSequenceBrief(state: GuestCadenceState, input: CadencePreviewInput): string {
  const messages = renderCadence(state, { ...input, reservation: undefined });
  if (messages.length === 0) return 'Utah Mountain Luxury\nGuest messaging cadence\nNo house is in this view.\n';
  const first = messages[0]!;
  const stay = houseStay(first.house);
  const counts = cadenceCounts(messages);
  const lines = [
    'Utah Mountain Luxury',
    'Guest messaging cadence',
    first.houseLabel,
    `Guest: ${first.guestFirstName}`,
    `Check-in clock: ${stay.checkIn}`,
    `Check-out clock: ${stay.checkOut}`,
    `Winter canyon: ${input.winter === true ? 'on' : 'off'}`,
    `Ready: ${counts.ready}`,
    `Paused: ${counts.paused}`,
    '',
  ];
  for (const message of messages) lines.push(formatStageCopy(message));
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Formula prefixes are neutralized, then commas, quotes, and line breaks are quoted. */
export function escapeCadenceCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportCadenceCsv(state: GuestCadenceState, input: CadenceExportInput): string {
  const header = ['house', 'stage', 'enabled', 'send_on', 'subject', 'sms', 'email', 'custom_note'];
  const lines = [header.join(',')];
  const messages = renderCadencePortfolio(state, input).slice().sort((a, b) => {
    return HOUSE_INDEX[a.house] - HOUSE_INDEX[b.house] || CADENCE_STAGES.indexOf(a.stage) - CADENCE_STAGES.indexOf(b.stage);
  });
  for (const message of messages) {
    lines.push(
      [
        message.house,
        message.stage,
        message.enabled ? 'yes' : 'no',
        message.sendOn ?? '',
        message.subject,
        message.sms,
        message.email,
        message.customNote,
      ]
        .map(escapeCadenceCsvCell)
        .join(','),
    );
  }
  return `${lines.join('\n')}\n`;
}

export function exportCadenceJson(state: GuestCadenceState, input: CadenceExportInput): string {
  const messages = renderCadencePortfolio(state, input);
  const body = {
    version: 1 as const,
    partnerView: input.hideLindon === true,
    winter: input.winter === true,
    guestFirstName: cleanGuestFirstName(input.guestFirstName),
    checkIn: stayRange(input.checkIn, input.checkOut)?.checkIn ?? null,
    checkOut: stayRange(input.checkIn, input.checkOut)?.checkOut ?? null,
    counts: cadenceCounts(messages),
    messages,
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}
