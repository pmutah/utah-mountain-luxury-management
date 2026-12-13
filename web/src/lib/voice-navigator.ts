import { houseStay, partyFits, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';
import { HOUSE_LABEL, type MoodId } from './property-moods';

/**
 * Natural-language concierge commands. The parser is deterministic.
 * Spoken replies stay off unless the guest turns voice mode on.
 */

export const VOICE_REPLIES_START_ON = false;

export const VOICE_EXAMPLES = [
  'Show me the River House',
  'Switch to Luxe Spa mood',
  'Compare Ranch and River for 18 guests',
  'Open the 3D tour',
  'Check availability in November',
  'Switch to Fresh Snow light mode',
  'Ask Nora about Sundance ski distance',
] as const;

export const ASK_NORA_EVENT = 'uml-ask-nora';
export const OPEN_TOUR_EVENT = 'uml-open-spatial-tour';
export const AVAILABILITY_EVENT = 'uml-check-availability';

export const HOUSE_PATH: Record<HouseId, string> = {
  river: '/properties/river/',
  ranch: '/properties/ranch/',
  lindon: '/properties/lindon/',
};

export type CalendarDay = { year: number; month: number; day: number };

export type HouseFit = {
  house: HouseId;
  label: string;
  sleeps: number;
  ok: boolean;
  reason: string | null;
  line: string;
};

export type VoiceIntent =
  | { kind: 'show-house'; house: HouseId; label: string; href: string; spoken: string }
  | { kind: 'set-mood'; mood: MoodId; title: string; spoken: string }
  | {
      kind: 'compare';
      houses: HouseId[];
      guests: number | null;
      fits: HouseFit[];
      together: { ok: boolean; sleeps: number; line: string } | null;
      spoken: string;
    }
  | { kind: 'open-tour'; house: HouseId | null; target: 'spatial-house-tour'; spoken: string }
  | { kind: 'availability'; month: string; label: string; house: HouseId | null; href: string; spoken: string }
  | { kind: 'set-theme'; choice: 'snow' | 'noir'; label: string; spoken: string }
  | { kind: 'ask-nora'; question: string; spoken: string }
  | { kind: 'unknown'; heard: string; spoken: string };

export type SpeechRecognitionHandle = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export type SpeechRecognitionCtor = new () => SpeechRecognitionHandle;

export type SpeechScope = {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
};

export type SpeechLike = {
  cancel(): void;
  speak(text: string): void;
};

export type VoiceEffects = {
  assign(href: string): void;
  applyMood(mood: MoodId): void;
  applyTheme(choice: 'noir' | 'snow'): void;
  askNora(question: string): void;
  openTour(house: HouseId | null): void;
  openAvailability(month: string, house: HouseId | null): void;
  showCompare(intent: Extract<VoiceIntent, { kind: 'compare' }>): void;
};

const MONTHS: ReadonlyArray<{ month: number; name: string; pattern: RegExp }> = [
  { month: 1, name: 'January', pattern: /\bjanuary\b|\bjan\b/ },
  { month: 2, name: 'February', pattern: /\bfebruary\b|\bfeb\b/ },
  { month: 3, name: 'March', pattern: /\bmarch\b|\bmar\b/ },
  { month: 4, name: 'April', pattern: /\bapril\b|\bapr\b/ },
  { month: 5, name: 'May', pattern: /\bmay\b/ },
  { month: 6, name: 'June', pattern: /\bjune\b|\bjun\b/ },
  { month: 7, name: 'July', pattern: /\bjuly\b|\bjul\b/ },
  { month: 8, name: 'August', pattern: /\baugust\b|\baug\b/ },
  { month: 9, name: 'September', pattern: /\bseptember\b|\bsep\b|\bsept\b/ },
  { month: 10, name: 'October', pattern: /\boctober\b|\boct\b/ },
  { month: 11, name: 'November', pattern: /\bnovember\b|\bnov\b/ },
  { month: 12, name: 'December', pattern: /\bdecember\b|\bdec\b/ },
];

const MOOD_PATTERNS: ReadonlyArray<{ id: MoodId; title: string; pattern: RegExp }> = [
  { id: 'spa', title: 'Luxe Alpine Spa', pattern: /\bluxe\b|\balpine spa\b|\bspa\b|\bhydrotherapy\b/ },
  { id: 'fireside', title: 'Cozy Fireside Cabin', pattern: /\bfireside\b|\bcozy\b|\bcocoa\b|\bhearth\b/ },
  { id: 'basecamp', title: 'Wasatch Adventure Basecamp', pattern: /\bbasecamp\b|\badventure\b|\bwasatch\b/ },
  { id: 'gala', title: 'Black-Tie Mountain Gala', pattern: /\bgala\b|\bblack tie\b|\bobsidian\b/ },
];

export function localCalendarDay(now = new Date()): CalendarDay {
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

export function normalizeCommand(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function unknown(heard: string): VoiceIntent {
  const clean = heard.trim();
  return {
    kind: 'unknown',
    heard: clean,
    spoken: clean
      ? 'I can show a house, change a mood, compare a party, open the 3D tour, check a month, switch Fresh Snow or Alpine Pine, or ask Nora.'
      : 'Type a request, or turn the microphone on if this browser has speech recognition.',
  };
}

function mentionedHouses(text: string): HouseId[] {
  const hits: Array<{ id: HouseId; at: number }> = [];
  const add = (id: HouseId, pattern: RegExp) => {
    const match = pattern.exec(text);
    if (match) hits.push({ id, at: match.index });
  };
  add('river', /\briver\b/);
  add('ranch', /\branch\b/);
  add('lindon', /\blindon\b/);
  hits.sort((left, right) => left.at - right.at);
  return hits.map((hit) => hit.id);
}

function guestCount(text: string): number | null {
  const match = text.match(/\b(\d+)\s*(guests|guest|people|persons|of us)\b/) ?? text.match(/\bfor\s+(\d+)\b/);
  if (!match?.[1]) return null;
  const count = Number(match[1]);
  if (!Number.isInteger(count) || count < 1 || count > 999) return null;
  return count;
}

function fitLine(house: HouseId, guests: number): HouseFit {
  const fit = partyFits(house, guests);
  const label = HOUSE_LABEL[house];
  return {
    house,
    label,
    sleeps: houseStay(house).sleeps,
    ok: fit.ok,
    reason: fit.reason,
    line: fit.ok ? `${label} can host this party of ${guests}.` : (fit.reason ?? `${label} cannot host this party.`),
  };
}

function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

function resolveMonth(month: number, explicitYear: number | null, today: CalendarDay): { year: number; month: number; name: string } {
  const name = MONTHS.find((item) => item.month === month)?.name ?? 'Month';
  if (explicitYear) return { year: explicitYear, month, name };
  const year = month < today.month ? today.year + 1 : today.year;
  return { year, month, name };
}

function parseNora(original: string, text: string): VoiceIntent | null {
  if (!/\bask nora\b/.test(text)) return null;
  const question = original.replace(/^\s*(please\s+)?ask\s+nora\s+(about\s+)?/i, '').trim();
  const asked = question || 'the canyon';
  return {
    kind: 'ask-nora',
    question: asked,
    spoken: `Nora can take that from the published guide: ${asked}`,
  };
}

function parseCompare(text: string): VoiceIntent | null {
  if (!/\bcompare\b/.test(text)) return null;
  let houses = mentionedHouses(text);
  if (houses.length === 0) houses = ['river', 'ranch', 'lindon'];
  const guests = guestCount(text);
  if (guests === null) {
    return {
      kind: 'compare',
      houses,
      guests: null,
      fits: [],
      together: null,
      spoken: 'Say how many overnight guests to compare.',
    };
  }
  const fits = houses.map((house) => fitLine(house, guests));
  const wantsTogether = /\b(together|combined)\b/.test(text);
  const together =
    wantsTogether && houses.includes('river') && houses.includes('ranch')
      ? {
          ok: guests <= SLEEPS_TOGETHER,
          sleeps: SLEEPS_TOGETHER,
          line:
            guests <= SLEEPS_TOGETHER
              ? `Together they can host this party of ${guests}. Ranch and River together sleep ${SLEEPS_TOGETHER}.`
              : `Together they cannot host this party of ${guests}. Ranch and River together sleep ${SLEEPS_TOGETHER}.`,
        }
      : null;
  const spoken = [fits.map((fit) => fit.line).join(' '), together?.line ?? ''].filter(Boolean).join(' ');
  return { kind: 'compare', houses, guests, fits, together, spoken };
}

function parseAvailability(text: string, today: CalendarDay): VoiceIntent | null {
  if (!/\b(availability|available|calendar)\b/.test(text)) return null;
  const named = MONTHS.find((item) => item.pattern.test(text));
  const yearMatch = text.match(/\b(20\d{2})\b/);
  const explicitYear = yearMatch?.[1] ? Number(yearMatch[1]) : null;
  const resolved = named
    ? resolveMonth(named.month, explicitYear, today)
    : { year: today.year, month: today.month, name: MONTHS[today.month - 1]?.name ?? 'This month' };
  const month = monthKey(resolved.year, resolved.month);
  const houses = mentionedHouses(text);
  const house = houses.length === 1 ? houses[0]! : null;
  const href = `${house ? HOUSE_PATH[house] : '/properties/'}?month=${month}`;
  return {
    kind: 'availability',
    month,
    label: `${resolved.name} ${resolved.year}`,
    house,
    href,
    spoken: `Opening ${resolved.name} ${resolved.year}. This looks at the calendar. It does not hold dates.`,
  };
}

function parseTour(text: string): VoiceIntent | null {
  if (!/\b(3d tour|spatial tour|walkthrough|3d)\b/.test(text)) return null;
  const houses = mentionedHouses(text);
  const house = houses.length === 1 ? houses[0]! : null;
  return {
    kind: 'open-tour',
    house,
    target: 'spatial-house-tour',
    spoken: house ? `Opening the 3D tour of ${HOUSE_LABEL[house]}.` : 'Opening the 3D tour.',
  };
}

function parseTheme(text: string): VoiceIntent | null {
  if (/\b(fresh snow|light mode|light theme)\b/.test(text)) {
    return { kind: 'set-theme', choice: 'snow', label: 'Fresh Snow', spoken: 'Fresh Snow light mode is on.' };
  }
  if (/\b(alpine pine|dark mode|dark theme|noir)\b/.test(text)) {
    return { kind: 'set-theme', choice: 'noir', label: 'Alpine Pine', spoken: 'Alpine Pine dark mode is on.' };
  }
  return null;
}

function parseMood(text: string): VoiceIntent | null {
  const mood = MOOD_PATTERNS.find((item) => item.pattern.test(text));
  if (!mood) return null;
  if (!/\b(mood|switch|set|luxe|fireside|spa|basecamp|gala|wasatch|cozy|obsidian)\b/.test(text)) return null;
  return { kind: 'set-mood', mood: mood.id, title: mood.title, spoken: `${mood.title} is on.` };
}

function parseShowHouse(text: string): VoiceIntent | null {
  const houses = mentionedHouses(text);
  if (houses.length !== 1) return null;
  const house = houses[0]!;
  const named = new RegExp(`^(the )?${house} house$`).test(text);
  const verb = /\b(show|open|see|go|take)\b/.test(text);
  if (!named && !verb) return null;
  return {
    kind: 'show-house',
    house,
    label: HOUSE_LABEL[house],
    href: HOUSE_PATH[house],
    spoken: `Opening ${HOUSE_LABEL[house]}.`,
  };
}

export function parseVoiceCommand(utterance: string, today: CalendarDay = localCalendarDay()): VoiceIntent {
  const heard = utterance.replace(/\s+/g, ' ').trim();
  const text = normalizeCommand(heard);
  if (!text) return unknown(heard);
  return (
    parseNora(heard, text) ??
    parseCompare(text) ??
    parseAvailability(text, today) ??
    parseTour(text) ??
    parseTheme(text) ??
    parseMood(text) ??
    parseShowHouse(text) ??
    unknown(heard)
  );
}

export function recognitionConstructor(scope: SpeechScope | null | undefined = defaultSpeechScope()): SpeechRecognitionCtor | null {
  if (!scope) return null;
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

function defaultSpeechScope(): SpeechScope | null {
  if (typeof window === 'undefined') return null;
  return window as unknown as SpeechScope;
}

export function voiceInputMode(scope?: SpeechScope | null): 'speech' | 'text' {
  return recognitionConstructor(scope) ? 'speech' : 'text';
}

export function shouldSpeak(voiceMode: boolean): boolean {
  return voiceMode;
}

export function speakReply(text: string, voiceMode: boolean, synth: SpeechLike | null): boolean {
  if (!shouldSpeak(voiceMode) || !synth || !text.trim()) return false;
  synth.cancel();
  synth.speak(text);
  return true;
}

export function followVoiceIntent(intent: VoiceIntent, effects: VoiceEffects): void {
  switch (intent.kind) {
    case 'show-house':
      effects.assign(intent.href);
      return;
    case 'set-mood':
      effects.applyMood(intent.mood);
      return;
    case 'set-theme':
      effects.applyTheme(intent.choice);
      return;
    case 'ask-nora':
      effects.askNora(intent.question);
      return;
    case 'open-tour':
      effects.openTour(intent.house);
      return;
    case 'availability':
      effects.openAvailability(intent.month, intent.house);
      return;
    case 'compare':
      effects.showCompare(intent);
      return;
    case 'unknown':
      return;
  }
}
