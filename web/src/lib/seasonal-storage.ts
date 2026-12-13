/**
 * Owner seasonal storage, holiday decor, and off-season gear vault.
 *
 * River is the Provo Canyon River House: heated game garage bays and shelves,
 * plus Main Lodge and Recreation Wing locked owner closets. Ranch is the
 * foothill house: garage and utility storage, pergola shade and patio furniture
 * covers, and the detached casita. Lindon is the residential house: garage,
 * covered porch covers, and the locked owner closet.
 *
 * Starter slots begin unverified with a blank location. A partner session
 * passes `hideLindon`. Those saves leave Lindon rows on disk under
 * `uml-seasonal-storage-v1` and omit them from counts, the changeover sheet,
 * and exports. Notes drop phones, emails, prices, door codes, lockbox PINs,
 * Wi-Fi passwords, and wrong-house amenities.
 */

export const SEASONAL_STORAGE_KEY = 'uml-seasonal-storage-v1';
export const SEASONAL_STATE_VERSION = 1;
export const SEASONAL_NOTE_LIMIT = 400;
export const SEASONAL_LOCATION_LIMIT = 160;
export const SEASONAL_LABEL_LIMIT = 140;
export const SEASONAL_ZONE_LIMIT = 120;
export const SEASONAL_HONESTY_NOTICE =
  'Starter slots stay unverified with a blank location until an owner records a real bin. This vault does not store door codes, lockbox PINs, prices, or phone numbers.';

export const SEASONAL_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type SeasonalHouseId = (typeof SEASONAL_HOUSES)[number];

export const SEASONAL_CATEGORIES = [
  'patio_covers',
  'winter_tools',
  'holiday_decor',
  'family_baby_gear',
  'owner_closet_bins',
] as const;
export type SeasonalCategory = (typeof SEASONAL_CATEGORIES)[number];

export const SWAP_SEASONS = ['spring_out', 'summer_active', 'autumn_store', 'winter_ready', 'year_round'] as const;
export type SwapSeason = (typeof SWAP_SEASONS)[number];

export const BIN_STATES = ['in_storage', 'staged_for_guests', 'needs_replacement', 'unverified'] as const;
export type BinState = (typeof BIN_STATES)[number];

export const CHANGEOVER_CUES = ['spring_changeover', 'summer_hold', 'autumn_winterize', 'holiday_winter'] as const;
export type ChangeoverCue = (typeof CHANGEOVER_CUES)[number];

export const HOUSE_LABEL: Record<SeasonalHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<SeasonalHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_AREA: Record<SeasonalHouseId, string> = {
  river:
    'Heated Game Garage storage bays and shelves, Main Lodge locked owner closet, and Recreation Wing locked owner closet.',
  ranch: 'Foothill garage and utility storage, pergola shade covers, the locked owner closet, and the detached casita.',
  lindon: 'Garage and locked owner closet, with covered porch cushion covers and a sidewalk winter shovel bin.',
};

export const CATEGORY_LABEL: Record<SeasonalCategory, string> = {
  patio_covers: 'Patio covers',
  winter_tools: 'Winter tools',
  holiday_decor: 'Holiday decor',
  family_baby_gear: 'Family and baby gear',
  owner_closet_bins: 'Owner closet bins',
};

export const SWAP_LABEL: Record<SwapSeason, string> = {
  spring_out: 'Spring out',
  summer_active: 'Summer active',
  autumn_store: 'Autumn store',
  winter_ready: 'Winter ready',
  year_round: 'Year round',
};

export const BIN_STATE_LABEL: Record<BinState, string> = {
  in_storage: 'In storage',
  staged_for_guests: 'Staged for guests',
  needs_replacement: 'Needs replacement',
  unverified: 'Unverified',
};

export const CUE_LABEL: Record<ChangeoverCue, string> = {
  spring_changeover: 'Spring changeover',
  summer_hold: 'Summer hold',
  autumn_winterize: 'Autumn winterize',
  holiday_winter: 'Holiday winter',
};

export const CUE_DETAIL: Record<ChangeoverCue, string> = {
  spring_changeover: 'Bring stored covers out and confirm shade, closets, and family gear.',
  summer_hold: 'Leave summer covers staged and confirm year-round closets.',
  autumn_winterize: 'Store covers and stage snow tools, blankets, and holiday decor.',
  holiday_winter: 'Confirm holiday decor, snow tools, and winter blankets are in a known location.',
};

export type SeasonalStarter = {
  readonly id: string;
  readonly house: SeasonalHouseId;
  readonly category: SeasonalCategory;
  readonly swapSeason: SwapSeason;
  readonly zone: string;
  readonly label: string;
  readonly locationLabel: '';
  readonly lastVerifiedIso: null;
  readonly state: 'unverified';
  readonly notes: '';
  readonly custom: false;
};

export type SeasonalSlot = {
  id: string;
  house: SeasonalHouseId;
  category: SeasonalCategory;
  swapSeason: SwapSeason;
  zone: string;
  label: string;
  locationLabel: string;
  lastVerifiedIso: string | null;
  state: BinState;
  notes: string;
  custom: boolean;
};

export type SeasonalStorageState = {
  version: typeof SEASONAL_STATE_VERSION;
  slots: SeasonalSlot[];
};

export type SeasonalOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type SeasonalQuery = SeasonalOptions & {
  house?: SeasonalHouseId | 'all';
  category?: SeasonalCategory | 'all';
  swapSeason?: SwapSeason | 'all';
  onCue?: boolean;
};

export type SeasonalDraft = {
  house: string;
  category: string;
  swapSeason: string;
  zone: string;
  label: string;
  locationLabel?: string | null;
  notes?: string | null;
};

export type SeasonalRefusal = 'hidden' | 'invalid' | 'amenity' | 'protected' | 'not_found';

export type SeasonalWriteResult =
  | { ok: true; state: SeasonalStorageState; id: string }
  | { ok: false; reason: SeasonalRefusal; state: SeasonalStorageState };

export type SeasonalListedSlot = SeasonalSlot & {
  inCue: boolean;
  cue: ChangeoverCue;
  houseLabel: string;
  categoryLabel: string;
  swapLabel: string;
  stateLabel: string;
  daysSinceVerify: number | null;
};

export type SeasonalKpis = {
  total: number;
  unverified: number;
  inStorage: number;
  stagedForGuests: number;
  needsReplacement: number;
  blankLocation: number;
  onThisChangeover: number;
};

export type SeasonSnapshot = {
  todayIso: string;
  cue: ChangeoverCue;
  cueLabel: string;
  focusSeason: SwapSeason;
  focusLabel: string;
  detail: string;
  kpis: SeasonalKpis;
};

/** Storage with getItem and setItem. Tests pass an in-memory store. */
export type SeasonalStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_ORDER: Record<SeasonalHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const CATEGORY_ORDER: Record<SeasonalCategory, number> = {
  patio_covers: 0,
  winter_tools: 1,
  holiday_decor: 2,
  family_baby_gear: 3,
  owner_closet_bins: 4,
};
const DAY_MS = 86_400_000;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ITEM_ID = /^[a-z0-9][a-z0-9:-]{0,80}$/;
const MAX_CUSTOM = 80;

function starterSlot(
  id: string,
  house: SeasonalHouseId,
  category: SeasonalCategory,
  swapSeason: SwapSeason,
  zone: string,
  label: string,
): SeasonalStarter {
  return Object.freeze({
    id,
    house,
    category,
    swapSeason,
    zone,
    label,
    locationLabel: '',
    lastVerifiedIso: null,
    state: 'unverified',
    notes: '',
    custom: false,
  });
}

export const SEASONAL_SLOTS: readonly SeasonalStarter[] = Object.freeze([
  starterSlot(
    'river:garage-patio-covers',
    'river',
    'patio_covers',
    'spring_out',
    'Heated Game Garage shelves',
    'Patio cushion covers',
  ),
  starterSlot(
    'river:garage-snow-tools',
    'river',
    'winter_tools',
    'winter_ready',
    'Heated Game Garage bays',
    'Winter snow shovels and traction tubs',
  ),
  starterSlot(
    'river:garage-winter-blankets',
    'river',
    'winter_tools',
    'winter_ready',
    'Heated Game Garage shelves',
    'Canyon winter blankets',
  ),
  starterSlot(
    'river:lodge-holiday',
    'river',
    'holiday_decor',
    'winter_ready',
    'Main Lodge locked owner closet',
    'Holiday decor bins',
  ),
  starterSlot(
    'river:lodge-family',
    'river',
    'family_baby_gear',
    'year_round',
    'Main Lodge locked owner closet',
    'Spare pack-n-play and high-chair staging',
  ),
  starterSlot(
    'river:rec-bins',
    'river',
    'owner_closet_bins',
    'year_round',
    'Recreation Wing locked owner closet',
    'Owner closet bins',
  ),
  starterSlot(
    'ranch:pergola-covers',
    'ranch',
    'patio_covers',
    'autumn_store',
    'Foothill garage and utility storage',
    'Pergola shade and patio furniture covers',
  ),
  starterSlot(
    'ranch:pergola-summer',
    'ranch',
    'patio_covers',
    'summer_active',
    'Foothill garage and utility storage',
    'Pergola shade staged for summer guests',
  ),
  starterSlot(
    'ranch:winter-tools',
    'ranch',
    'winter_tools',
    'winter_ready',
    'Foothill garage and utility storage',
    'Winter shovel and ice-melt bins',
  ),
  starterSlot(
    'ranch:holiday',
    'ranch',
    'holiday_decor',
    'winter_ready',
    'Locked owner closet',
    'Holiday decor totes',
  ),
  starterSlot(
    'ranch:casita-blankets',
    'ranch',
    'winter_tools',
    'winter_ready',
    'Detached Casita',
    'Seasonal blankets',
  ),
  starterSlot(
    'ranch:casita-family',
    'ranch',
    'family_baby_gear',
    'year_round',
    'Detached Casita',
    'Spare family gear',
  ),
  starterSlot(
    'ranch:closet-bins',
    'ranch',
    'owner_closet_bins',
    'year_round',
    'Locked owner closet',
    'Owner closet bins',
  ),
  starterSlot(
    'lindon:porch-covers',
    'lindon',
    'patio_covers',
    'spring_out',
    'Garage',
    'Covered porch cushion and furniture covers',
  ),
  starterSlot(
    'lindon:sidewalk-tools',
    'lindon',
    'winter_tools',
    'winter_ready',
    'Garage',
    'Winter sidewalk shovel and ice-melt bin',
  ),
  starterSlot(
    'lindon:holiday',
    'lindon',
    'holiday_decor',
    'winter_ready',
    'Locked owner closet',
    'Holiday decor totes',
  ),
  starterSlot(
    'lindon:family',
    'lindon',
    'family_baby_gear',
    'year_round',
    'Locked owner closet',
    'Spare family and baby gear',
  ),
  starterSlot(
    'lindon:closet-bins',
    'lindon',
    'owner_closet_bins',
    'year_round',
    'Locked owner closet',
    'Owner closet bins',
  ),
]);

const STARTER_BY_ID = new Map(SEASONAL_SLOTS.map((row) => [row.id, row]));
const STARTER_IDS = new Set(STARTER_BY_ID.keys());

export function visibleSeasonalHouses(hideLindon = false): SeasonalHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

export function seasonalDeskLead(hideLindon = false): string {
  if (hideLindon) {
    return 'Bin locations and seasonal changeover for patio covers, winter tools, holiday decor, and family gear at the Provo Canyon River House and Utah Mountain Ranch. Locations stay blank until an owner writes them down.';
  }
  return 'Bin locations and seasonal changeover for patio covers, winter tools, holiday decor, and family gear at the Provo Canyon River House, Utah Mountain Ranch, and Lindon House. Locations stay blank until an owner writes them down.';
}

export function isSeasonalHouse(value: unknown): value is SeasonalHouseId {
  return typeof value === 'string' && (SEASONAL_HOUSES as readonly string[]).includes(value);
}

export function isSeasonalCategory(value: unknown): value is SeasonalCategory {
  return typeof value === 'string' && (SEASONAL_CATEGORIES as readonly string[]).includes(value);
}

export function isSwapSeason(value: unknown): value is SwapSeason {
  return typeof value === 'string' && (SWAP_SEASONS as readonly string[]).includes(value);
}

export function isBinState(value: unknown): value is BinState {
  return typeof value === 'string' && (BIN_STATES as readonly string[]).includes(value);
}

export function isChangeoverCue(value: unknown): value is ChangeoverCue {
  return typeof value === 'string' && (CHANGEOVER_CUES as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isRealSeasonalDay(value: string): boolean {
  const match = ISO_DAY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export function resolveSeasonalToday(todayIso?: string): string {
  if (todayIso && isRealSeasonalDay(todayIso)) return todayIso;
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Month map from a real ISO day, read off the date string.
 * Mar–May spring changeover, Jun–Aug summer hold, Sep–Nov autumn winterize,
 * Dec–Feb holiday winter. An unreadable day stays on holiday winter.
 */
export function seasonalChangeoverCue(todayIso: string): ChangeoverCue {
  if (!isRealSeasonalDay(todayIso)) return 'holiday_winter';
  const month = Number(todayIso.slice(5, 7));
  if (month >= 3 && month <= 5) return 'spring_changeover';
  if (month >= 6 && month <= 8) return 'summer_hold';
  if (month >= 9 && month <= 11) return 'autumn_winterize';
  return 'holiday_winter';
}

export function focusSeasonForCue(cue: ChangeoverCue): SwapSeason {
  if (cue === 'spring_changeover') return 'spring_out';
  if (cue === 'summer_hold') return 'summer_active';
  if (cue === 'autumn_winterize') return 'autumn_store';
  return 'winter_ready';
}

/** Seasons that belong on the changeover sheet for this cue. Year-round closets are always on it. */
export function seasonsForCue(cue: ChangeoverCue): readonly SwapSeason[] {
  if (cue === 'spring_changeover') return ['spring_out', 'summer_active', 'autumn_store', 'year_round'];
  if (cue === 'summer_hold') return ['summer_active', 'spring_out', 'year_round'];
  if (cue === 'autumn_winterize') return ['autumn_store', 'spring_out', 'summer_active', 'winter_ready', 'year_round'];
  return ['winter_ready', 'year_round'];
}

export function slotOnChangeover(season: SwapSeason, cue: ChangeoverCue): boolean {
  for (const item of seasonsForCue(cue)) {
    if (item === season) return true;
  }
  return false;
}

function utcDays(fromIso: string, toIso: string): number {
  const from = fromIso.split('-').map(Number);
  const to = toIso.split('-').map(Number);
  return Math.round((Date.UTC(to[0], to[1] - 1, to[2]) - Date.UTC(from[0], from[1] - 1, from[2])) / DAY_MS);
}

function secretPatterns(): RegExp[] {
  return [
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    /\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/g,
    /\b\d{10,11}\b/g,
    /\$\s?\d[\d,]*(?:\.\d{1,2})?/g,
    /\b(?:usd|dollars)\s*\$?\d[\d,]*(?:\.\d{1,2})?/gi,
    /\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b/gi,
    /\b(?:access|entry|door|lock|gate|lockbox|keypad|garage|closet)\s+codes?\s*(?:is|of|:|=)?\s*[#*]?[A-Za-z0-9-]{3,24}\b/gi,
    /\bcode\s*(?:is|:|=)\s*[#*]?\d{3,8}\b/gi,
    /\b(?:pin|pincode)\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
    /\b(?:closet\s+)?lockbox\s*(?:pin|code|combo)?\s*(?:is|:|#|=)?\s*[#*]?\d{3,10}\b/gi,
    /\blockbox\s*[#*]?\d{3,8}\b/gi,
    /\b(?:wi-?fi|wifi|wireless)(?:\s+\w+){0,4}\s*\b(?:password|passcode|pass|pwd|key)\b\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:password|passcode|pwd)\s*(?:is|:|=)\s*\S+/gi,
  ];
}

function amenityPatterns(house: SeasonalHouseId): RegExp[] {
  const shared = [
    /\bfenced\s+yards?\b/gi,
    /\bpool[-\s]?tables?\b/gi,
    /\barcades?\b/gi,
    /\bhot[\s-]*tubs?\b/gi,
    /\bhottubs?\b/gi,
    /\bbarrel\s+saunas?\b/gi,
    /\bsaunas?\b/gi,
    /\bseptic(?:\s+(?:tank|system|field))?s?\b/gi,
    /\belectric\s+vehicle\s+chargers?\b/gi,
    /\bev\s+chargers?\b/gi,
    /\bgame\s+rooms?\b/gi,
  ];
  const riverOnly = [
    /\bheated\s+game\s+garages?\b/gi,
    /\bgame\s+garages?\b/gi,
    /\brecreation\s+wings?\b/gi,
    /\bmain\s+lodges?\b/gi,
  ];
  const ranchOnly = [/\bdetached\s+casitas?\b/gi, /\bcasitas?\b/gi, /\bpergolas?\b/gi];
  const lindonOnly = [/\bcovered\s+porches?\b/gi];
  const water = [/\briverbanks?\b/gi, /\briverfronts?\b/gi, /\bprovo\s+river\b/gi];
  if (house === 'river') return [...shared, ...ranchOnly, ...lindonOnly];
  if (house === 'ranch') return [...shared, ...riverOnly, ...lindonOnly, ...water];
  return [...shared, ...riverOnly, ...ranchOnly, ...water];
}

function collapseSpaces(value: string): string {
  return value.replace(/[ \t]{2,}/g, ' ').replace(/\s+([.,;:])/g, '$1').trim();
}

export function seasonalAmenityForbidden(house: SeasonalHouseId, text: string): boolean {
  if (!isSeasonalHouse(house) || typeof text !== 'string' || text.trim() === '') return false;
  return amenityPatterns(house).some((pattern) => pattern.test(text));
}

/** Strip phones, emails, prices, door codes, lockbox PINs, Wi-Fi passwords, and wrong-house amenities. */
export function scrubSeasonalNote(note: unknown, house: SeasonalHouseId): string {
  if (typeof note !== 'string' || !isSeasonalHouse(house)) return '';
  let text = note;
  for (const pattern of [...secretPatterns(), ...amenityPatterns(house)]) {
    text = text.replace(pattern, ' ');
  }
  return collapseSpaces(text).slice(0, SEASONAL_NOTE_LIMIT);
}

function cloneSlot(row: SeasonalStarter): SeasonalSlot {
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    swapSeason: row.swapSeason,
    zone: row.zone,
    label: row.label,
    locationLabel: '',
    lastVerifiedIso: null,
    state: 'unverified',
    notes: '',
    custom: false,
  };
}

function tidy(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim();
}

function normalizeDay(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return isRealSeasonalDay(trimmed) ? trimmed : null;
}

function normalizeBinState(value: unknown): BinState {
  return isBinState(value) ? value : 'unverified';
}

function cleanLocation(value: unknown, house: SeasonalHouseId): string {
  return scrubSeasonalNote(typeof value === 'string' ? value : '', house).slice(0, SEASONAL_LOCATION_LIMIT);
}

function cleanNotes(value: unknown, house: SeasonalHouseId): string {
  return scrubSeasonalNote(typeof value === 'string' ? value : '', house);
}

function sanitizeCustom(row: Record<string, unknown>): SeasonalSlot | null {
  if (typeof row.id !== 'string' || !ITEM_ID.test(row.id) || STARTER_IDS.has(row.id)) return null;
  if (!isSeasonalHouse(row.house) || !isSeasonalCategory(row.category) || !isSwapSeason(row.swapSeason)) return null;
  const zoneRaw = tidy(row.zone);
  const labelRaw = tidy(row.label);
  const locationRaw = tidy(row.locationLabel);
  const notesRaw = tidy(row.notes);
  if (!zoneRaw || !labelRaw) return null;
  if (zoneRaw.length > SEASONAL_ZONE_LIMIT || labelRaw.length > SEASONAL_LABEL_LIMIT) return null;
  if (locationRaw.length > SEASONAL_LOCATION_LIMIT || notesRaw.length > SEASONAL_NOTE_LIMIT) return null;
  const blob = `${zoneRaw}\n${labelRaw}\n${locationRaw}\n${notesRaw}`;
  if (seasonalAmenityForbidden(row.house, blob)) return null;
  const zone = scrubSeasonalNote(zoneRaw, row.house);
  const label = scrubSeasonalNote(labelRaw, row.house);
  const locationLabel = cleanLocation(locationRaw, row.house);
  const notes = cleanNotes(notesRaw, row.house);
  if (!zone || !label) return null;
  const state = normalizeBinState(row.state);
  return {
    id: row.id,
    house: row.house,
    category: row.category,
    swapSeason: row.swapSeason,
    zone,
    label,
    locationLabel,
    lastVerifiedIso: state === 'unverified' ? null : normalizeDay(row.lastVerifiedIso),
    state,
    notes,
    custom: true,
  };
}

function mergeSlots(list: readonly unknown[]): SeasonalStorageState {
  const overlays = new Map<string, { locationLabel: string; lastVerifiedIso: string | null; state: BinState; notes: string }>();
  const customs: SeasonalSlot[] = [];
  const seen = new Set<string>();
  for (const row of list) {
    if (!isRecord(row) || typeof row.id !== 'string') continue;
    if (STARTER_IDS.has(row.id)) {
      const starter = STARTER_BY_ID.get(row.id);
      if (!starter) continue;
      const state = normalizeBinState(row.state);
      overlays.set(row.id, {
        locationLabel: cleanLocation(row.locationLabel, starter.house),
        lastVerifiedIso: state === 'unverified' ? null : normalizeDay(row.lastVerifiedIso),
        state,
        notes: cleanNotes(row.notes, starter.house),
      });
      continue;
    }
    if (customs.length >= MAX_CUSTOM || seen.has(row.id)) continue;
    const custom = sanitizeCustom(row);
    if (!custom) continue;
    seen.add(custom.id);
    customs.push(custom);
  }
  const slots = SEASONAL_SLOTS.map((starter) => {
    const copy = cloneSlot(starter);
    const overlay = overlays.get(starter.id);
    if (!overlay) return copy;
    copy.locationLabel = overlay.locationLabel;
    copy.lastVerifiedIso = overlay.lastVerifiedIso;
    copy.state = overlay.state;
    copy.notes = overlay.notes;
    return copy;
  });
  return { version: SEASONAL_STATE_VERSION, slots: [...slots, ...customs] };
}

export function sanitizeSeasonalState(state: SeasonalStorageState | null | undefined): SeasonalStorageState {
  const slots = Array.isArray(state?.slots) ? state.slots : [];
  return mergeSlots(slots);
}

export function projectSeasonalState(
  state: SeasonalStorageState | null | undefined,
  opts?: { hideLindon?: boolean },
): SeasonalStorageState {
  const clean = sanitizeSeasonalState(state);
  if (opts?.hideLindon !== true) return clean;
  return {
    version: SEASONAL_STATE_VERSION,
    slots: clean.slots.filter((slot) => slot.house !== 'lindon'),
  };
}

export function starterSeasonalState(opts?: { hideLindon?: boolean }): SeasonalStorageState {
  return projectSeasonalState({ version: SEASONAL_STATE_VERSION, slots: SEASONAL_SLOTS.map(cloneSlot) }, opts);
}

function viewOf(state: SeasonalStorageState | null | undefined, opts?: SeasonalOptions): SeasonalStorageState {
  return projectSeasonalState(state, { hideLindon: opts?.hideLindon === true });
}

function fail(state: SeasonalStorageState | null | undefined, reason: SeasonalRefusal, opts?: SeasonalOptions): SeasonalWriteResult {
  return { ok: false, reason, state: viewOf(state, opts) };
}

function stampDay(opts?: SeasonalOptions): string | SeasonalRefusal {
  if (opts?.todayIso !== undefined && !isRealSeasonalDay(opts.todayIso)) return 'invalid';
  return resolveSeasonalToday(opts?.todayIso);
}

function findSlot(state: SeasonalStorageState, id: string): SeasonalSlot | undefined {
  return state.slots.find((slot) => slot.id === id);
}

function replaceSlot(state: SeasonalStorageState, id: string, next: SeasonalSlot, opts?: SeasonalOptions): SeasonalWriteResult {
  const slots = state.slots.map((slot) => (slot.id === id ? next : slot));
  return { ok: true, id, state: viewOf({ version: SEASONAL_STATE_VERSION, slots }, opts) };
}

export function setSeasonalLocation(
  state: SeasonalStorageState | null | undefined,
  id: string,
  location: string,
  opts?: SeasonalOptions,
): SeasonalWriteResult {
  const clean = sanitizeSeasonalState(state);
  const current = findSlot(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  const raw = tidy(location);
  if (raw.length > SEASONAL_LOCATION_LIMIT) return fail(clean, 'invalid', opts);
  if (seasonalAmenityForbidden(current.house, raw)) return fail(clean, 'amenity', opts);
  return replaceSlot(clean, id, { ...current, locationLabel: cleanLocation(raw, current.house) }, opts);
}

export function setSeasonalNote(
  state: SeasonalStorageState | null | undefined,
  id: string,
  note: string,
  opts?: SeasonalOptions,
): SeasonalWriteResult {
  const clean = sanitizeSeasonalState(state);
  const current = findSlot(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  const raw = tidy(note);
  if (raw.length > SEASONAL_NOTE_LIMIT) return fail(clean, 'invalid', opts);
  if (seasonalAmenityForbidden(current.house, raw)) return fail(clean, 'amenity', opts);
  return replaceSlot(clean, id, { ...current, notes: cleanNotes(raw, current.house) }, opts);
}

export function setSeasonalBinState(
  state: SeasonalStorageState | null | undefined,
  id: string,
  binState: BinState,
  opts?: SeasonalOptions,
): SeasonalWriteResult {
  if (!isBinState(binState)) return fail(state, 'invalid', opts);
  const today = stampDay(opts);
  if (today === 'invalid') return fail(state, 'invalid', opts);
  const clean = sanitizeSeasonalState(state);
  const current = findSlot(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  return replaceSlot(
    clean,
    id,
    {
      ...current,
      state: binState,
      lastVerifiedIso: binState === 'unverified' ? null : today,
    },
    opts,
  );
}

function nextCustomId(slots: readonly SeasonalSlot[], house: SeasonalHouseId): string {
  const taken = new Set(slots.map((slot) => slot.id));
  let n = 1;
  let id = `custom:${house}:${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `custom:${house}:${n}`;
  }
  return id;
}

export function addSeasonalTote(
  state: SeasonalStorageState | null | undefined,
  draft: SeasonalDraft,
  opts?: SeasonalOptions,
): SeasonalWriteResult {
  const clean = sanitizeSeasonalState(state);
  if (!isSeasonalHouse(draft.house)) return fail(clean, 'invalid', opts);
  if (opts?.hideLindon === true && draft.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!isSeasonalCategory(draft.category) || !isSwapSeason(draft.swapSeason)) return fail(clean, 'invalid', opts);
  const zoneRaw = tidy(draft.zone);
  const labelRaw = tidy(draft.label);
  const locationRaw = tidy(draft.locationLabel);
  const notesRaw = tidy(draft.notes);
  if (!zoneRaw || !labelRaw) return fail(clean, 'invalid', opts);
  if (
    zoneRaw.length > SEASONAL_ZONE_LIMIT ||
    labelRaw.length > SEASONAL_LABEL_LIMIT ||
    locationRaw.length > SEASONAL_LOCATION_LIMIT ||
    notesRaw.length > SEASONAL_NOTE_LIMIT
  ) {
    return fail(clean, 'invalid', opts);
  }
  if (seasonalAmenityForbidden(draft.house, `${zoneRaw}\n${labelRaw}\n${locationRaw}\n${notesRaw}`)) {
    return fail(clean, 'amenity', opts);
  }
  if (clean.slots.filter((slot) => slot.custom).length >= MAX_CUSTOM) return fail(clean, 'invalid', opts);
  const zone = scrubSeasonalNote(zoneRaw, draft.house);
  const label = scrubSeasonalNote(labelRaw, draft.house);
  const locationLabel = cleanLocation(locationRaw, draft.house);
  const notes = cleanNotes(notesRaw, draft.house);
  if (!zone || !label) return fail(clean, 'invalid', opts);
  const id = nextCustomId(clean.slots, draft.house);
  const slot: SeasonalSlot = {
    id,
    house: draft.house,
    category: draft.category,
    swapSeason: draft.swapSeason,
    zone,
    label,
    locationLabel,
    lastVerifiedIso: null,
    state: 'unverified',
    notes,
    custom: true,
  };
  return {
    ok: true,
    id,
    state: viewOf({ version: SEASONAL_STATE_VERSION, slots: [...clean.slots, slot] }, opts),
  };
}

export function removeSeasonalTote(
  state: SeasonalStorageState | null | undefined,
  id: string,
  opts?: SeasonalOptions,
): SeasonalWriteResult {
  const clean = sanitizeSeasonalState(state);
  const current = findSlot(clean, id);
  if (!current) return fail(clean, 'not_found', opts);
  if (opts?.hideLindon === true && current.house === 'lindon') return fail(clean, 'hidden', opts);
  if (!current.custom || STARTER_IDS.has(current.id)) return fail(clean, 'protected', opts);
  return {
    ok: true,
    id,
    state: viewOf({ version: SEASONAL_STATE_VERSION, slots: clean.slots.filter((slot) => slot.id !== id) }, opts),
  };
}

export function resetVisibleSeasonal(
  state: SeasonalStorageState | null | undefined,
  opts?: { hideLindon?: boolean },
): SeasonalStorageState {
  const hide = opts?.hideLindon === true;
  const fresh = SEASONAL_SLOTS.filter((row) => !(hide && row.house === 'lindon')).map(cloneSlot);
  if (!hide) return { version: SEASONAL_STATE_VERSION, slots: fresh };
  const hidden = sanitizeSeasonalState(state).slots.filter((slot) => slot.house === 'lindon');
  return { version: SEASONAL_STATE_VERSION, slots: [...fresh, ...hidden] };
}

function selectedHouse(query: SeasonalQuery): SeasonalHouseId | 'all' | 'none' {
  if (query.hideLindon === true && query.house === 'lindon') return 'none';
  if (query.house && query.house !== 'all' && isSeasonalHouse(query.house)) return query.house;
  return 'all';
}

function queryToday(query: SeasonalQuery): string {
  if (typeof query.todayIso === 'string' && isRealSeasonalDay(query.todayIso)) return query.todayIso;
  return resolveSeasonalToday();
}

export function listSeasonalSlots(state: SeasonalStorageState | null | undefined, query: SeasonalQuery = {}): SeasonalListedSlot[] {
  const house = selectedHouse(query);
  if (house === 'none') return [];
  const today = queryToday(query);
  const cue = seasonalChangeoverCue(today);
  const slots = projectSeasonalState(state, { hideLindon: query.hideLindon === true }).slots.filter((slot) => {
    if (house !== 'all' && slot.house !== house) return false;
    if (query.category && query.category !== 'all' && slot.category !== query.category) return false;
    if (query.swapSeason && query.swapSeason !== 'all' && slot.swapSeason !== query.swapSeason) return false;
    if (query.onCue === true && !slotOnChangeover(slot.swapSeason, cue)) return false;
    return true;
  });
  const rows: SeasonalListedSlot[] = slots.map((slot) => {
    let daysSinceVerify: number | null = null;
    if (slot.lastVerifiedIso && isRealSeasonalDay(slot.lastVerifiedIso) && isRealSeasonalDay(today)) {
      const days = utcDays(slot.lastVerifiedIso, today);
      daysSinceVerify = days < 0 ? 0 : days;
    }
    return {
      ...slot,
      inCue: slotOnChangeover(slot.swapSeason, cue),
      cue,
      houseLabel: HOUSE_LABEL[slot.house],
      categoryLabel: CATEGORY_LABEL[slot.category],
      swapLabel: SWAP_LABEL[slot.swapSeason],
      stateLabel: BIN_STATE_LABEL[slot.state],
      daysSinceVerify,
    };
  });
  rows.sort((a, b) => {
    const houseDelta = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
    if (houseDelta !== 0) return houseDelta;
    const categoryDelta = CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category];
    if (categoryDelta !== 0) return categoryDelta;
    if (a.custom !== b.custom) return a.custom ? 1 : -1;
    return a.label.localeCompare(b.label);
  });
  return rows;
}

export function seasonalKpis(state: SeasonalStorageState | null | undefined, query: SeasonalQuery = {}): SeasonalKpis {
  const rows = listSeasonalSlots(state, { ...query, onCue: false });
  return {
    total: rows.length,
    unverified: rows.filter((row) => row.state === 'unverified').length,
    inStorage: rows.filter((row) => row.state === 'in_storage').length,
    stagedForGuests: rows.filter((row) => row.state === 'staged_for_guests').length,
    needsReplacement: rows.filter((row) => row.state === 'needs_replacement').length,
    blankLocation: rows.filter((row) => row.locationLabel.trim() === '').length,
    onThisChangeover: rows.filter((row) => row.inCue).length,
  };
}

/** Deterministic cue, focus season, and KPI counts for a calendar day. */
export function currentSeasonalSnapshot(state: SeasonalStorageState | null | undefined, query: SeasonalQuery = {}): SeasonSnapshot {
  const todayIso = queryToday(query);
  const cue = seasonalChangeoverCue(todayIso);
  const focusSeason = focusSeasonForCue(cue);
  return {
    todayIso,
    cue,
    cueLabel: CUE_LABEL[cue],
    focusSeason,
    focusLabel: SWAP_LABEL[focusSeason],
    detail: CUE_DETAIL[cue],
    kpis: seasonalKpis(state, { ...query, todayIso }),
  };
}

function scopeLine(query: SeasonalQuery): string {
  const house = selectedHouse(query);
  if (house === 'none') return 'Scope: no house is in this view.';
  const ids = house === 'all' ? visibleSeasonalHouses(query.hideLindon === true) : [house];
  const names = ids.map((id) => HOUSE_LABEL[id]);
  if (names.length === 1) return `Scope: ${names[0]}.`;
  if (names.length === 2) return `Scope: ${names[0]} and ${names[1]}.`;
  return `Scope: ${names[0]}, ${names[1]}, and ${names[2]}.`;
}

function writeSlotLines(lines: string[], rows: readonly SeasonalListedSlot[]) {
  if (rows.length === 0) {
    lines.push('None.');
    return;
  }
  let last: SeasonalHouseId | null = null;
  for (const row of rows) {
    if (row.house !== last) {
      if (last) lines.push('');
      lines.push(row.houseLabel);
      last = row.house;
    }
    lines.push(row.label);
    lines.push(
      `Zone: ${row.zone}. Season: ${row.swapLabel}. State: ${row.stateLabel}. Location: ${row.locationLabel || 'not recorded'}. Last verified: ${row.lastVerifiedIso ?? 'not recorded'}.`,
    );
    if (row.notes) lines.push(`Note: ${row.notes}`);
  }
}

export function formatSeasonalBriefText(state: SeasonalStorageState | null | undefined, query: SeasonalQuery = {}): string {
  const today = queryToday(query);
  const scoped = { ...query, todayIso: today, onCue: false as const };
  const rows = listSeasonalSlots(state, scoped);
  const snap = currentSeasonalSnapshot(state, scoped);
  const lines = [
    'Utah Mountain Luxury',
    'Seasonal Changeover Brief',
    `As of ${today}`,
    `Changeover: ${snap.cueLabel}`,
    `Focus: ${snap.focusLabel}`,
    '',
    scopeLine(query),
    '',
    SEASONAL_HONESTY_NOTICE,
    '',
    snap.detail,
    '',
    `Total slots: ${snap.kpis.total}`,
    `Unverified: ${snap.kpis.unverified}`,
    `In storage: ${snap.kpis.inStorage}`,
    `Staged for guests: ${snap.kpis.stagedForGuests}`,
    `Needs replacement: ${snap.kpis.needsReplacement}`,
    `Blank locations: ${snap.kpis.blankLocation}`,
    `On this changeover: ${snap.kpis.onThisChangeover}`,
    '',
    'On this changeover',
  ];
  writeSlotLines(lines, rows.filter((row) => row.inCue));
  lines.push('');
  lines.push('Rest of the vault');
  writeSlotLines(lines, rows.filter((row) => !row.inCue));
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Quote commas, quotes, and line breaks. Prefix a spreadsheet formula so a cell cannot run. */
export function escapeSeasonalCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\r\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

const CSV_HEADER = [
  'id',
  'house',
  'houseLabel',
  'category',
  'categoryLabel',
  'swapSeason',
  'swapLabel',
  'zone',
  'label',
  'locationLabel',
  'lastVerifiedIso',
  'state',
  'stateLabel',
  'inCue',
  'notes',
];

export function exportSeasonalCsv(state: SeasonalStorageState | null | undefined, query: SeasonalQuery = {}): string {
  const today = queryToday(query);
  const lines = [CSV_HEADER.join(',')];
  for (const row of listSeasonalSlots(state, { ...query, todayIso: today })) {
    lines.push(
      [
        row.id,
        row.house,
        row.houseLabel,
        row.category,
        row.categoryLabel,
        row.swapSeason,
        row.swapLabel,
        row.zone,
        row.label,
        row.locationLabel,
        row.lastVerifiedIso ?? '',
        row.state,
        row.stateLabel,
        row.inCue ? 'true' : 'false',
        row.notes,
      ]
        .map(escapeSeasonalCsvCell)
        .join(','),
    );
  }
  return `${lines.join('\r\n')}\r\n`;
}

export function exportSeasonalJson(state: SeasonalStorageState | null | undefined, query: SeasonalQuery = {}): string {
  const today = queryToday(query);
  const scoped = { ...query, todayIso: today };
  const rows = listSeasonalSlots(state, scoped);
  const snap = currentSeasonalSnapshot(state, scoped);
  const body = {
    version: SEASONAL_STATE_VERSION,
    asOf: today,
    cue: snap.cue,
    cueLabel: snap.cueLabel,
    focusSeason: snap.focusSeason,
    partnerView: query.hideLindon === true,
    kpis: snap.kpis,
    slots: rows.map((row) => ({
      id: row.id,
      house: row.house,
      houseLabel: row.houseLabel,
      category: row.category,
      categoryLabel: row.categoryLabel,
      swapSeason: row.swapSeason,
      swapLabel: row.swapLabel,
      zone: row.zone,
      label: row.label,
      locationLabel: row.locationLabel,
      lastVerifiedIso: row.lastVerifiedIso,
      state: row.state,
      stateLabel: row.stateLabel,
      inCue: row.inCue,
      notes: row.notes,
      custom: row.custom,
      daysSinceVerify: row.daysSinceVerify,
    })),
  };
  return `${JSON.stringify(body, null, 2)}\n`;
}

export function seasonalRefusalMessage(reason: SeasonalRefusal): string {
  if (reason === 'hidden') return 'That house is off this desk.';
  if (reason === 'amenity') return 'That note names a feature from another house.';
  if (reason === 'protected') return 'Starter slots stay on the vault.';
  if (reason === 'not_found') return 'That tote is no longer on this desk.';
  return 'Check the house, category, season, and tote name.';
}

function readRaw(store: SeasonalStore): string | null | undefined {
  try {
    const value = store.getItem(SEASONAL_STORAGE_KEY);
    return typeof value === 'string' ? value : null;
  } catch {
    return undefined;
  }
}

function readSlotArray(parsed: unknown): unknown[] | null {
  if (!isRecord(parsed) || !Array.isArray(parsed.slots)) return null;
  return parsed.slots;
}

function rawLindonSlots(raw: string | null): Record<string, unknown>[] | null {
  if (raw == null || raw.trim() === '') return [];
  try {
    const list = readSlotArray(JSON.parse(raw) as unknown);
    if (!list) return null;
    const kept: Record<string, unknown>[] = [];
    for (const row of list) {
      if (!isRecord(row)) continue;
      const id = typeof row.id === 'string' ? row.id : '';
      if (row.house === 'lindon' || id.startsWith('lindon:')) kept.push({ ...row });
    }
    return kept;
  } catch {
    return null;
  }
}

function serializeSlot(slot: SeasonalSlot): Record<string, unknown> {
  return {
    id: slot.id,
    house: slot.house,
    category: slot.category,
    swapSeason: slot.swapSeason,
    zone: slot.zone,
    label: slot.label,
    locationLabel: slot.locationLabel,
    lastVerifiedIso: slot.lastVerifiedIso,
    state: slot.state,
    notes: slot.notes,
    custom: slot.custom,
  };
}

export function loadSeasonalState(store: SeasonalStore, opts?: { hideLindon?: boolean }): SeasonalStorageState {
  const raw = readRaw(store);
  if (typeof raw !== 'string' || raw.trim() === '') return starterSeasonalState(opts);
  try {
    const list = readSlotArray(JSON.parse(raw) as unknown);
    if (!list) return starterSeasonalState(opts);
    return projectSeasonalState(mergeSlots(list), opts);
  } catch {
    return starterSeasonalState(opts);
  }
}

/**
 * A hidden-house save writes the visible rows, then puts stored Lindon rows back
 * unchanged. Unreadable storage is left alone so that session cannot wipe it.
 */
export function saveSeasonalState(
  store: SeasonalStore,
  state: SeasonalStorageState | null | undefined,
  opts?: { hideLindon?: boolean },
): void {
  try {
    const hide = opts?.hideLindon === true;
    const visible = sanitizeSeasonalState(state).slots.filter((slot) => !(hide && slot.house === 'lindon'));
    let slots: unknown[] = visible.map(serializeSlot);
    if (hide) {
      const raw = readRaw(store);
      if (raw === undefined) return;
      const kept = rawLindonSlots(raw);
      if (kept === null) return;
      const taken = new Set(kept.map((row) => (typeof row.id === 'string' ? row.id : '')));
      slots = [...visible.filter((slot) => !taken.has(slot.id)).map(serializeSlot), ...kept];
    }
    store.setItem(SEASONAL_STORAGE_KEY, JSON.stringify({ version: SEASONAL_STATE_VERSION, slots }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}
