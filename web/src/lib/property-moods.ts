import { houseProfile } from './house-catalog';
import { houseStay, SLEEPS, SLEEPS_TOGETHER } from './house-stay';
import type { HouseId } from './market/types';

/**
 * Site-wide aesthetic modes. Sleep counts are read from `SLEEPS` when a line needs them.
 * A mood changes palette and suggestions. It does not change a stay.
 */

export const MOOD_IDS = ['fireside', 'spa', 'basecamp', 'gala'] as const;
export type MoodId = (typeof MOOD_IDS)[number];

export type MoodThemeName = 'pine' | 'snow';

export type MoodPaint = { glow: string; accent: string };

export type MoodCallout = { id: string; title: string; detail: string };

export type PropertyMood = {
  id: MoodId;
  title: string;
  kicker: string;
  summary: string;
  motion: 'ember' | 'mist' | 'ridge' | 'candle';
  pine: MoodPaint;
  snow: MoodPaint;
};

export const MOOD_STORAGE_KEY = 'uml-property-mood';

const SAFE_COLOR = /^#[0-9a-f]{6}$/i;

export const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'The River House',
  ranch: 'The Ranch House',
  lindon: 'The Lindon House',
};

export const PROPERTY_MOODS: readonly PropertyMood[] = [
  {
    id: 'fireside',
    title: 'Cozy Fireside Cabin',
    kicker: 'Warm amber hearth',
    summary: 'Warm amber hearth glow, a mellow serif, and an evening pulled in around the fireplace.',
    motion: 'ember',
    pine: { glow: '#e39b4a', accent: '#f0d2a0' },
    snow: { glow: '#9a4e16', accent: '#7a3e12' },
  },
  {
    id: 'spa',
    title: 'Luxe Alpine Spa',
    kicker: 'Glacier and champagne',
    summary: 'Glacier teal and champagne gold for a hydrotherapy circuit and a wellness pause.',
    motion: 'mist',
    pine: { glow: '#7ec8c3', accent: '#e7d7a8' },
    snow: { glow: '#1f6f6a', accent: '#8a6a32' },
  },
  {
    id: 'basecamp',
    title: 'Wasatch Adventure Basecamp',
    kicker: 'Crisp alpine contrast',
    summary: 'Crisp alpine contrast for a Sundance start, the Provo River, and a Timpanogos day.',
    motion: 'ridge',
    pine: { glow: '#d5e6ef', accent: '#f0c14d' },
    snow: { glow: '#16384a', accent: '#8a5a10' },
  },
  {
    id: 'gala',
    title: 'Black-Tie Mountain Gala',
    kicker: 'Champagne obsidian',
    summary: 'Champagne obsidian elegance for reunion dining, a twilight terrace, and a private chef wish.',
    motion: 'candle',
    pine: { glow: '#f4e7c8', accent: '#c6a15a' },
    snow: { glow: '#2a241c', accent: '#6e5428' },
  },
];

export type MoodRoot = {
  dataset: { umlMood?: string; umlMoodMotion?: string; theme?: string };
  style: {
    setProperty(property: string, value: string | null, priority?: string): void;
    removeProperty(property: string): string;
    getPropertyValue(property: string): string;
  };
};

export type MoodStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type AppliedMood = {
  id: MoodId;
  title: string;
  theme: MoodThemeName;
  glow: string;
  accent: string;
  reducedMotion: boolean;
};

export function isMoodId(value: string | null | undefined): value is MoodId {
  return value === 'fireside' || value === 'spa' || value === 'basecamp' || value === 'gala';
}

export function moodById(id: string | null | undefined): PropertyMood | null {
  if (!isMoodId(id)) return null;
  return PROPERTY_MOODS.find((mood) => mood.id === id) ?? null;
}

export function moodPaint(mood: PropertyMood, theme: MoodThemeName): MoodPaint {
  const paint = theme === 'snow' ? mood.snow : mood.pine;
  if (!SAFE_COLOR.test(paint.glow) || !SAFE_COLOR.test(paint.accent)) {
    throw new Error('Mood color is not a safe hex value.');
  }
  return { glow: paint.glow.toLowerCase(), accent: paint.accent.toLowerCase() };
}

export function readSiteTheme(root: MoodRoot): MoodThemeName {
  return root.dataset.theme === 'snow' ? 'snow' : 'pine';
}

export function prefersReducedMotion(match?: (query: string) => boolean): boolean {
  const ask =
    match ??
    ((query: string) => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
      return window.matchMedia(query).matches;
    });
  try {
    return ask('(prefers-reduced-motion: reduce)');
  } catch {
    return false;
  }
}

function browserStorage(): MoodStorage | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function rememberMood(id: MoodId, storage: MoodStorage | null = browserStorage()): void {
  try {
    storage?.setItem(MOOD_STORAGE_KEY, id);
  } catch {
    /* private mode */
  }
}

export function recallMood(storage: MoodStorage | null = browserStorage()): MoodId | null {
  try {
    const value = storage?.getItem(MOOD_STORAGE_KEY) ?? null;
    return isMoodId(value) ? value : null;
  } catch {
    return null;
  }
}

export function applyPropertyMood(
  id: string,
  options?: { root?: MoodRoot; theme?: MoodThemeName; reducedMotion?: boolean },
): AppliedMood | null {
  const mood = moodById(id);
  if (!mood) return null;
  const root = options?.root ?? (typeof document === 'undefined' ? null : document.documentElement);
  if (!root) return null;
  const theme = options?.theme ?? readSiteTheme(root);
  const paint = moodPaint(mood, theme);
  const reduced = options?.reducedMotion ?? prefersReducedMotion();
  root.dataset.umlMood = mood.id;
  root.dataset.umlMoodMotion = reduced ? 'off' : mood.motion;
  root.style.setProperty('--uml-mood-glow', paint.glow);
  root.style.setProperty('--uml-mood-accent', paint.accent);
  root.style.setProperty(
    '--uml-mood-font',
    mood.id === 'fireside' ? 'var(--font-display), Georgia, serif' : 'var(--font-sans), Outfit, sans-serif',
  );
  return { id: mood.id, title: mood.title, theme, glow: paint.glow, accent: paint.accent, reducedMotion: reduced };
}

export function clearPropertyMood(root: MoodRoot): void {
  delete root.dataset.umlMood;
  delete root.dataset.umlMoodMotion;
  root.style.removeProperty('--uml-mood-glow');
  root.style.removeProperty('--uml-mood-accent');
  root.style.removeProperty('--uml-mood-font');
}

export function houseCapacityLine(house: HouseId): string {
  return `${HOUSE_LABEL[house]} sleeps ${SLEEPS[house]}.`;
}

function highlightLine(house: HouseId, title: string): string | null {
  const hit = houseProfile(house).highlights.find((item) => item.title === title);
  return hit ? `${hit.title}: ${hit.detail}` : null;
}

function nearbyLine(house: HouseId, name: string): string | null {
  const place = houseStay(house).nearby.find((item) => item.name === name);
  if (!place) return null;
  return [place.name, place.area, place.note].filter(Boolean).join(' — ');
}

function housesOf(house: HouseId | 'all'): HouseId[] {
  return house === 'all' ? ['river', 'ranch', 'lindon'] : [house];
}

function firesideCallouts(house: HouseId | 'all'): MoodCallout[] {
  const hearth = housesOf(house)
    .map((id) => {
      if (id === 'river') return 'The River House gathers on the great-room fireplace.';
      if (id === 'ranch') return 'The Ranch House living room has a brick fireplace. Outside, the gas fire pit has seating.';
      return 'The Lindon House gathers on the stone fireplace.';
    })
    .join(' ');
  const games = housesOf(house)
    .map((id) => {
      if (id === 'river') return highlightLine(id, 'A heated game garage') ?? 'The heated game garage holds river gear and games.';
      if (id === 'ranch') return highlightLine(id, 'A game room for the group') ?? 'The game room is downstairs.';
      return 'Pack a board game. The Lindon House does not publish a game room.';
    })
    .join(' ');
  return [
    { id: 'hearth', title: 'Fireside hearth', detail: `${hearth} This is the warm amber hearth glow.` },
    { id: 'games', title: 'Board games', detail: games },
    {
      id: 'cocoa',
      title: 'Hot cocoa ritual',
      detail: 'Set a hot cocoa ritual before evening if you brought cocoa. The house does not promise a stocked pantry.',
    },
    {
      id: 'blankets',
      title: 'Blanket ritual',
      detail: 'A blanket ritual for the seating: pull throws close before the canyon cools. Bring extras if the party likes to nest.',
    },
  ];
}

function spaCallouts(house: HouseId | 'all'): MoodCallout[] {
  const riverCircuit = 'The River House circuit is the barrel sauna, the hot tub, and a sunrise cold plunge in the Provo River, with a wellness pause between rounds.';
  const ranchTub = highlightLine('ranch', 'Hot tub and fire pit') ?? 'The Ranch House has a hot tub under the pergola.';
  const lindonWater = highlightLine('lindon', 'Across from the aquatics center') ?? 'The Lindon Aquatics Center is across the street.';
  if (house === 'river') {
    return [
      { id: 'sauna', title: 'Barrel sauna', detail: highlightLine('river', 'Hot tub and barrel sauna') ?? riverCircuit },
      { id: 'tub', title: 'Hot tub hydrotherapy', detail: 'The hot tub sits outside with the river running past. Keep glass away from the water.' },
      { id: 'plunge', title: 'Sunrise cold plunge', detail: 'A sunrise cold plunge means the Provo River, which runs cold and fast. This is a wellness pause, not a promise of calm water.' },
      { id: 'wellness', title: 'Wellness pause', detail: 'Leave a quiet hour between sauna, hot tub, and the day. Glacier teal and champagne gold are the palette.' },
    ];
  }
  if (house === 'ranch') {
    return [
      { id: 'sauna', title: 'Sauna plan', detail: 'A barrel sauna is at the River House, not at this house.' },
      { id: 'tub', title: 'Hot tub hydrotherapy', detail: ranchTub },
      { id: 'plunge', title: 'Sunrise cold plunge', detail: 'A Provo River cold plunge is a canyon morning, not a soak in this yard.' },
      { id: 'wellness', title: 'Wellness pause', detail: 'Keep the wellness pause at the hot tub and treat the canyon circuit as a day away.' },
    ];
  }
  if (house === 'lindon') {
    return [
      { id: 'sauna', title: 'Sauna plan', detail: 'A barrel sauna is at the River House, not at this house.' },
      { id: 'tub', title: 'Hot tub hydrotherapy', detail: 'This house does not publish a hot tub. The aquatics center across the street is the water.' },
      { id: 'plunge', title: 'Sunrise cold plunge', detail: 'A river cold plunge is a Provo Canyon plan, not a feature of this yard.' },
      { id: 'wellness', title: 'Wellness pause', detail: `${lindonWater} Glacier teal and champagne gold still set the mood.` },
    ];
  }
  return [
    { id: 'sauna', title: 'Barrel sauna', detail: riverCircuit },
    { id: 'tub', title: 'Hot tub hydrotherapy', detail: `${ranchTub} Lindon does not publish a hot tub.` },
    { id: 'plunge', title: 'Sunrise cold plunge', detail: 'The cold plunge is the Provo River at the River House. It is not in the Lindon or Ranch yards.' },
    { id: 'wellness', title: 'Wellness pause', detail: 'A wellness pause between heat and cold. The sauna and the river stay at the River House.' },
  ];
}

function basecampCallouts(house: HouseId | 'all'): MoodCallout[] {
  const scope = housesOf(house);
  const sundance = scope
    .map((id) => nearbyLine(id, 'Sundance Mountain Resort'))
    .filter((line): line is string => Boolean(line))
    .join(' ');
  const fishing = nearbyLine('river', 'Fly fishing the Provo River');
  const fishingLine =
    house === 'ranch' || house === 'lindon'
      ? `Provo River fly fishing is a canyon day from this house, not a backyard cast. ${fishing ?? 'A Utah fishing license is required.'}`
      : (fishing ?? 'Fly fishing the Provo River starts outside. A Utah fishing license is required.');
  const timpanogos = scope
    .map((id) => {
      if (id === 'lindon' || id === 'ranch') {
        return nearbyLine(id, 'Timpanogos Cave') ?? highlightLine(id, 'Mountain views');
      }
      return nearbyLine(id, 'Stewart Falls');
    })
    .filter((line): line is string => Boolean(line))
    .join(' ');
  return [
    {
      id: 'ski',
      title: 'Sundance first-chair',
      detail: `Sundance first-chair prep means layers, a thermos, and an early canyon start. ${sundance}`,
    },
    { id: 'fishing', title: 'Provo River fly fishing', detail: fishingLine },
    {
      id: 'trail',
      title: 'Timpanogos trail gear',
      detail: `Timpanogos trail gear is staged by the guest: boots, water, and a turnaround time before dusk. ${timpanogos}`,
    },
    {
      id: 'contrast',
      title: 'Crisp alpine contrast',
      detail: 'Crisp alpine contrast on the page. The gear list is a packing ritual, not a rental the house provides.',
    },
  ];
}

function galaCallouts(house: HouseId | 'all'): MoodCallout[] {
  const capacity =
    house === 'all'
      ? `Reunion dining scales to the house. ${houseCapacityLine('river')} ${houseCapacityLine('ranch')} ${houseCapacityLine('lindon')}`
      : `Reunion dining for a party this house can host. ${houseCapacityLine(house)}`;
  const terrace = housesOf(house)
    .map((id) => {
      if (id === 'river') return 'At the River House the twilight terrace is the river frontage and the fire pit.';
      if (id === 'ranch') return 'At the Ranch House the twilight terrace is the pergola, the fire pit, and the patio seating.';
      return 'At the Lindon House the twilight terrace is the private balcony.';
    })
    .join(' ');
  return [
    { id: 'dining', title: 'Reunion dining', detail: capacity },
    { id: 'terrace', title: 'Twilight terrace', detail: `${terrace} Champagne obsidian is the light, not a dress code the house enforces.` },
    {
      id: 'chef',
      title: 'Private chef',
      detail: 'A private chef is a wish Nora can carry after dates are confirmed. This mood does not place that order.',
    },
    {
      id: 'together',
      title: 'The whole party',
      detail: `Ranch and River together sleep ${SLEEPS_TOGETHER}. Lindon stays its own house.`,
    },
  ];
}

export function moodCallouts(id: MoodId, house: HouseId | 'all' = 'river'): MoodCallout[] {
  if (id === 'fireside') return firesideCallouts(house);
  if (id === 'spa') return spaCallouts(house);
  if (id === 'basecamp') return basecampCallouts(house);
  return galaCallouts(house);
}

export function moodRituals(id: MoodId, house: HouseId | 'all' = 'river'): string[] {
  return moodCallouts(id, house).map((callout) => callout.title);
}
