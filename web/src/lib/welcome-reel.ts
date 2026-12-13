import { houseProfile } from './house-catalog';
import { houseGallery, photoSrcSet, type GalleryPhoto } from './house-photos';
import { houseStay, partyFits } from './house-stay';
import { isRealDay } from './market/dates';
import type { HouseId } from './market/types';
import { HOUSE_LABEL } from './property-moods';

/**
 * A browser-only welcome reel. Weather lines are passed in by the caller.
 * An empty reading stays empty. This module does not invent a forecast.
 */

export const NARRATION_STARTS_ON = false;
export const CHAPTER_MS = 6400;

export type ReelSeason = 'winter' | 'spring' | 'summer' | 'autumn';

export type ReelConditionStatus = 'loading' | 'live' | 'unread';

export type ReelConditions = {
  status: ReelConditionStatus;
  weatherLine: string | null;
  snowLine: string | null;
  riverLine: string | null;
};

export type ReelPhoto = {
  src: string;
  caption: string;
  srcSet?: string;
  sizes?: string;
  renderingLabel: string | null;
};

export type ReelChapter = {
  id: 'welcome' | 'season' | 'party' | 'conditions' | 'highlights' | 'close';
  kicker: string;
  title: string;
  body: string;
  photo: ReelPhoto;
  durationMs: number;
};

export type WelcomeReel = {
  guestName: string;
  house: HouseId;
  houseLabel: string;
  season: ReelSeason;
  partySize: number;
  checkIn: string;
  today: string;
  countdown: { nights: number; label: string };
  highlights: string[];
  chapters: ReelChapter[];
  sharePath: string;
  narration: string;
};

export type KenBurnsFrame = { scale: number; originX: number; originY: number };

const PRIVATE = /door\s*code|password|passcode|\bwi-?fi\b|\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/i;

function bookingPitch(value: string): boolean {
  const text = value.toLowerCase();
  const phrases = [
    ['book', 'now'],
    ['instantly', 'book'],
    ['confirm', 'booking'],
    ['pay', 'now'],
    ['we', 'will', 'charge'],
  ];
  return phrases.some((words) => text.includes(words.join(' ')));
}

export function architecturalLabel(caption: string): string | null {
  if (/architectural rendering/i.test(caption) || /\brendering\b/i.test(caption)) return 'Architectural rendering';
  if (/floor plan/i.test(caption)) return 'Floor plan';
  if (/site plan/i.test(caption)) return 'Site plan';
  return null;
}

function withoutControls(value: string): string {
  let text = '';
  for (const char of value) text += char.charCodeAt(0) < 32 ? ' ' : char;
  return text;
}

export function cleanGuestName(value: string): string {
  const name = withoutControls(value).replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!name || PRIVATE.test(name) || bookingPitch(name)) return 'Guest';
  return name;
}

export function seasonFromDate(iso: string): ReelSeason {
  const month = Number(iso.slice(5, 7));
  if (month === 12 || month <= 2) return 'winter';
  if (month <= 5) return 'spring';
  if (month <= 8) return 'summer';
  return 'autumn';
}

export function stayCountdown(checkIn: string, today: string): { nights: number; label: string } {
  if (!isRealDay(checkIn) || !isRealDay(today)) return { nights: 0, label: 'Add a check-in date.' };
  const [checkYear, checkMonth, checkDay] = checkIn.split('-').map(Number);
  const [todayYear, todayMonth, todayDay] = today.split('-').map(Number);
  const checkUtc = Date.UTC(checkYear!, checkMonth! - 1, checkDay!);
  const todayUtc = Date.UTC(todayYear!, todayMonth! - 1, todayDay!);
  const nights = Math.round((checkUtc - todayUtc) / 86_400_000);
  if (nights > 1) return { nights, label: `${nights} nights until check-in.` };
  if (nights === 1) return { nights, label: 'One night until check-in.' };
  if (nights === 0) return { nights, label: 'Check-in is today.' };
  if (nights === -1) return { nights, label: 'Check-in was yesterday.' };
  return { nights, label: `Check-in was ${Math.abs(nights)} nights ago.` };
}

export function curatedHighlights(house: HouseId, season: ReelSeason): string[] {
  const places = houseStay(house).nearby;
  const order =
    season === 'winter'
      ? (['ski', 'food', 'essentials', 'outdoors', 'family'] as const)
      : season === 'summer'
        ? (['outdoors', 'food', 'family', 'ski', 'essentials'] as const)
        : season === 'autumn'
          ? (['outdoors', 'food', 'ski', 'family', 'essentials'] as const)
          : (['outdoors', 'food', 'family', 'ski', 'essentials'] as const);
  const picked: string[] = [];
  for (const kind of order) {
    for (const place of places) {
      if (place.kind !== kind) continue;
      const line = [place.name, place.area, place.note].filter(Boolean).join(' — ');
      if (!line || PRIVATE.test(line) || picked.includes(line)) continue;
      picked.push(line);
      if (picked.length === 3) return picked;
    }
  }
  return picked;
}

export function describeConditions(conditions: ReelConditions, checkIn: string, today: string): string {
  if (conditions.status === 'loading') {
    return 'Live weather is still being read. Nothing is filled in while that read is open.';
  }
  const lines = [conditions.weatherLine, conditions.snowLine, conditions.riverLine].filter((line): line is string => Boolean(line && line.trim()));
  if (conditions.status !== 'live' || lines.length === 0) {
    return 'Live weather, snow, and river flow were not read, so this reel will not guess them.';
  }
  const when =
    checkIn === today
      ? 'This is the live reading for today, which is also check-in.'
      : 'This is the live reading while the reel was opened. It is not a forecast reconstructed for another date.';
  return `${when} ${lines.join(' ')}`;
}

export function kenBurnsFrame(progress: number, reducedMotion: boolean): KenBurnsFrame {
  const t = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  if (reducedMotion) return { scale: 1, originX: 0.5, originY: 0.5 };
  return {
    scale: 1.04 + t * 0.08,
    originX: 0.42 + t * 0.16,
    originY: 0.46 + Math.sin(t * Math.PI) * 0.06,
  };
}

function asPhoto(photo: GalleryPhoto): ReelPhoto {
  return {
    src: photo.src,
    caption: photo.caption,
    ...photoSrcSet(photo.src, '(max-width: 900px) 100vw, 900px'),
    renderingLabel: architecturalLabel(photo.caption),
  };
}

function choosePhoto(photos: readonly GalleryPhoto[], index: number, prefer: RegExp): GalleryPhoto {
  const matches = photos.filter((photo) => prefer.test(`${photo.caption} ${photo.room} ${photo.src}`));
  const pool = matches.length > 0 ? matches : photos;
  return pool[index % pool.length] ?? photos[0]!;
}

export function welcomeReelSharePath(input: { house: HouseId; guestName: string; partySize: number; checkIn: string }): string {
  const params = new URLSearchParams();
  params.set('welcome', '1');
  params.set('guest', cleanGuestName(input.guestName));
  if (Number.isInteger(input.partySize) && input.partySize > 0) params.set('party', String(input.partySize));
  if (isRealDay(input.checkIn)) params.set('in', input.checkIn);
  return `/properties/${input.house}/?${params.toString()}`;
}

export function parseWelcomeReelSearch(search: string): { active: boolean; guestName: string; partySize: number | null; checkIn: string | null } | null {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  if (params.get('welcome') !== '1') return null;
  const partyRaw = params.get('party') ?? '';
  const partySize = /^\d+$/.test(partyRaw) ? Number(partyRaw) : null;
  const checkInRaw = params.get('in') ?? '';
  return {
    active: true,
    guestName: cleanGuestName(params.get('guest') ?? ''),
    partySize: partySize && partySize > 0 && partySize < 1000 ? partySize : null,
    checkIn: isRealDay(checkInRaw) ? checkInRaw : null,
  };
}

export function emptyConditions(status: ReelConditionStatus = 'unread'): ReelConditions {
  return { status, weatherLine: null, snowLine: null, riverLine: null };
}

export function buildWelcomeReel(input: {
  guestName: string;
  house: HouseId;
  partySize: number;
  checkIn: string;
  today: string;
  season?: ReelSeason;
  conditions?: ReelConditions;
}): WelcomeReel {
  const photos = houseGallery(input.house);
  if (photos.length === 0) throw new Error(`No gallery photos for ${input.house}.`);
  const guestName = cleanGuestName(input.guestName);
  const houseLabel = HOUSE_LABEL[input.house];
  const stay = houseStay(input.house);
  const season = input.season ?? (isRealDay(input.checkIn) ? seasonFromDate(input.checkIn) : 'winter');
  const countdown = stayCountdown(input.checkIn, input.today);
  const highlights = curatedHighlights(input.house, season);
  const conditions = input.conditions ?? emptyConditions();
  const fit = partyFits(input.house, input.partySize);
  const partyBody = fit.ok
    ? `A party of ${input.partySize}. ${houseLabel} sleeps ${stay.sleeps}.`
    : (fit.reason ?? 'Add the overnight party size.');
  const seasonTitle = season.charAt(0).toUpperCase() + season.slice(1);
  const prefers: Array<{ id: ReelChapter['id']; pattern: RegExp }> = [
    { id: 'welcome', pattern: /exterior|rendering|front|entry/i },
    { id: 'season', pattern: /outdoor|river|yard|fall|tub|sauna/i },
    { id: 'party', pattern: /dining|kitchen|living/i },
    { id: 'conditions', pattern: /outdoor|river|exterior/i },
    { id: 'highlights', pattern: /amenities|game|living/i },
    { id: 'close', pattern: /exterior|living|rendering/i },
  ];
  const bodies: Record<ReelChapter['id'], { kicker: string; title: string; body: string }> = {
    welcome: {
      kicker: houseLabel,
      title: `Welcome, ${guestName}`,
      body: `${countdown.label} Check-in ${stay.checkIn}. Check-out ${stay.checkOut}. ${stay.arrival}`,
    },
    season: {
      kicker: seasonTitle,
      title: `${seasonTitle} at ${houseLabel}`,
      body: houseProfile(input.house).setting,
    },
    party: {
      kicker: 'Your party',
      title: fit.ok ? `${input.partySize} around one table` : 'Party size',
      body: partyBody,
    },
    conditions: {
      kicker: 'Canyon now',
      title: 'Weather, snow, and the river',
      body: describeConditions(conditions, input.checkIn, input.today),
    },
    highlights: {
      kicker: 'For this season',
      title: 'Curated from the house guide',
      body: highlights.length > 0 ? highlights.join(' ') : 'The published guide has no nearby notes to curate.',
    },
    close: {
      kicker: 'For your group',
      title: 'Take this reel with you',
      body: 'This reel stays in the browser. Share the link with your group. It does not hold dates.',
    },
  };
  const chapters: ReelChapter[] = prefers.map((pref, index) => ({
    id: pref.id,
    ...bodies[pref.id],
    photo: asPhoto(choosePhoto(photos, index, pref.pattern)),
    durationMs: CHAPTER_MS,
  }));
  const narration = chapters.map((chapter) => `${chapter.title}. ${chapter.body}`).join('\n');
  return {
    guestName,
    house: input.house,
    houseLabel,
    season,
    partySize: input.partySize,
    checkIn: input.checkIn,
    today: input.today,
    countdown,
    highlights,
    chapters,
    sharePath: welcomeReelSharePath(input),
    narration,
  };
}

export function narrationHook(reel: WelcomeReel): {
  provider: 'webspeech';
  elevenLabs: 'ready';
  videoRender: 'ready';
  script: string;
  note: string;
} {
  return {
    provider: 'webspeech',
    elevenLabs: 'ready',
    videoRender: 'ready',
    script: reel.narration,
    note: 'Speak this with the browser only after the guest turns narration on. The same script is the ElevenLabs and video-render hook. This module does not call either service.',
  };
}
