/**
 * Seasonal listing photo shotlist for the River House, the Ranch House, and the Lindon House.
 *
 * The shotlist starts empty. A starter pack names frames the published house text already
 * supports. Nothing here invents a photographer fee, a camera body, a door code, or a web link.
 *
 * Sauna, EV chargers, and river frontage belong to the River House. The Ranch House has the
 * pergola hot tub, the game room, and the detached casita. The Lindon House has the stone
 * fireplace, the porch and balcony, and the fenced yard. Nearby trails are not property amenities.
 *
 * A partner session passes `hideLindon`. Those saves leave Lindon rows on disk under
 * `uml-photo-refresh-v1` and omit them from counts, briefs, and exports.
 *
 * Staging notes drop door codes, network passwords, phone numbers, and prices before they
 * are stored, shown, or copied.
 */
import { houseProfile } from './house-catalog';

export const PHOTO_REFRESH_STORAGE_KEY = 'uml-photo-refresh-v1';
export const PHOTO_REFRESH_VERSION = 1;

/** A frame captured on this day or earlier, back through this many days, is still fresh. */
export const FRESH_WINDOW_DAYS = 365;

export const TITLE_LIMIT = 80;
export const NOTES_LIMIT = 400;
export const PHOTO_REDACTION = '[removed]';

export const PHOTOGRAPHER_BRIEF_TITLE = 'Photographer Staging & Shotlist Brief';

export const PHOTO_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type PhotoHouseId = (typeof PHOTO_HOUSES)[number];

export const PHOTO_SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type PhotoSeason = (typeof PHOTO_SEASONS)[number];

export const SHOT_TYPES = ['twilight_exterior', 'hero_interior', 'amenity_detail', 'bedroom_suite', 'aerial_grounds'] as const;
export type ShotType = (typeof SHOT_TYPES)[number];

export const SHOT_STATUSES = ['planned', 'scheduled', 'captured', 'published'] as const;
export type ShotStatus = (typeof SHOT_STATUSES)[number];

export const SHOT_FRESHNESS = ['needs_shoot', 'fresh', 'refresh_due'] as const;
export type ShotFreshness = (typeof SHOT_FRESHNESS)[number];

export const STAGING_CHECKLIST = [
  'Clear surfaces and personal papers before the shutter.',
  'Set the lights for the season named on the shot.',
  'Keep people out of the frame.',
  'Leave network names and prices out of the notes and the frame.',
] as const;

export const HOUSE_LABEL: Record<PhotoHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const SEASON_LABEL: Record<PhotoSeason, string> = {
  winter: 'Winter',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
};

export const SHOT_TYPE_LABEL: Record<ShotType, string> = {
  twilight_exterior: 'Twilight exterior',
  hero_interior: 'Hero interior',
  amenity_detail: 'Amenity detail',
  bedroom_suite: 'Bedroom suite',
  aerial_grounds: 'Aerial grounds',
};

export const STATUS_LABEL: Record<ShotStatus, string> = {
  planned: 'Planned',
  scheduled: 'Scheduled',
  captured: 'Captured',
  published: 'Published',
};

export const FRESHNESS_LABEL: Record<ShotFreshness, string> = {
  needs_shoot: 'Needs a shoot',
  fresh: 'Fresh',
  refresh_due: 'Refresh due',
};

export type PhotoAmenityFlags = {
  hotTub: boolean;
  sauna: boolean;
  evChargers: boolean;
  riverFrontage: boolean;
};

export type PhotoShot = {
  id: string;
  house: PhotoHouseId;
  title: string;
  season: PhotoSeason;
  shotType: ShotType;
  status: ShotStatus;
  lastCapturedIso: string | null;
  stagingNotes: string;
  packId: string | null;
};

export type PhotoRefreshState = {
  version: typeof PHOTO_REFRESH_VERSION;
  shots: PhotoShot[];
};

export type ShotPack = {
  id: string;
  house: PhotoHouseId;
  title: string;
  season: PhotoSeason;
  shotType: ShotType;
  stagingNotes: string;
  /** Published phrases this frame cites, joined with a middle dot. */
  grounds: string;
};

export type PhotoOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type PhotoQuery = PhotoOptions & {
  house?: PhotoHouseId | 'all';
  season?: PhotoSeason | 'all';
  status?: ShotStatus | 'all';
  freshness?: ShotFreshness | 'all';
};

export type PhotoSummary = {
  asOf: string;
  partnerView: boolean;
  house: PhotoHouseId | 'all' | 'none';
  total: number;
  published: number;
  refreshDue: number;
  needsShoot: number;
  fresh: number;
  seasonalCoverage: number;
  seasonCount: number;
  seasonsPresent: PhotoSeason[];
  byHouse: Partial<Record<PhotoHouseId, number>>;
  bySeason: Record<PhotoSeason, number>;
  byStatus: Record<ShotStatus, number>;
  byFreshness: Record<ShotFreshness, number>;
};

export type ListedShot = PhotoShot & {
  freshness: ShotFreshness;
  houseLabel: string;
  seasonLabel: string;
  shotTypeLabel: string;
  statusLabel: string;
  freshnessLabel: string;
  grounds: string;
};

export type ShotInput = {
  id?: string;
  house: string;
  title: string;
  season: string;
  shotType: string;
  status?: string;
  lastCapturedIso?: string | null;
  stagingNotes?: string;
  packId?: string | null;
};

export type PhotoRefusal = 'hidden' | 'invalid' | 'not_found' | 'amenity' | 'duplicate';

export type PhotoWriteResult =
  | { ok: true; state: PhotoRefreshState; shot: PhotoShot | null; added: number }
  | { ok: false; reason: PhotoRefusal; state: PhotoRefreshState };

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type PhotoStore = Pick<Storage, 'getItem' | 'setItem'>;

const GROUNDS_GAP = ' \u00b7 ';
const HOUSE_RANK: Record<PhotoHouseId, number> = { river: 0, ranch: 1, lindon: 2 };

const PACKS: readonly ShotPack[] = [
  {
    id: 'river-riverbank-twilight',
    house: 'river',
    title: 'Provo Riverbank golden-hour twilight exterior',
    season: 'autumn',
    shotType: 'twilight_exterior',
    stagingNotes:
      'Frame the Provo River frontage at Vivian Park in the last light. Keep the bank in the frame and leave people out of the shot.',
    grounds: ['Provo River frontage', 'Vivian Park'].join(GROUNDS_GAP),
  },
  {
    id: 'river-sauna-steam',
    house: 'river',
    title: 'Winter snow steam on the barrel sauna and hot tub',
    season: 'winter',
    shotType: 'amenity_detail',
    stagingNotes: 'Shoot the barrel sauna and the hot tub while snow is on the ground and steam is in the air.',
    grounds: ['Barrel sauna', 'Hot tub'].join(GROUNDS_GAP),
  },
  {
    id: 'river-main-lodge',
    house: 'river',
    title: 'Main Lodge great room and kitchen',
    season: 'winter',
    shotType: 'hero_interior',
    stagingNotes:
      'Open the Main Lodge toward the great room with a fireplace and the kitchen built around a long island. Surfaces clear and lights warm.',
    grounds: ['Main Lodge', 'Great room with a fireplace', 'a kitchen built around a long island'].join(GROUNDS_GAP),
  },
  {
    id: 'river-recreation-ev',
    house: 'river',
    title: 'Recreation Wing and three EV chargers',
    season: 'summer',
    shotType: 'amenity_detail',
    stagingNotes: 'Show the recreation wing with the three EV chargers in one frame. Cars can stay out of the shot.',
    grounds: ['The recreation wing', 'Three EV chargers'].join(GROUNDS_GAP),
  },
  {
    id: 'river-game-garage',
    house: 'river',
    title: 'Heated game garage',
    season: 'spring',
    shotType: 'amenity_detail',
    stagingNotes: 'Open the heated game garage so the games and river gear read in one wide frame.',
    grounds: ['Heated game garage', 'games and river gear'].join(GROUNDS_GAP),
  },
  {
    id: 'ranch-lawn-pergola',
    house: 'ranch',
    title: 'Wide canyon lawn and pergola hot tub at dusk',
    season: 'summer',
    shotType: 'twilight_exterior',
    stagingNotes:
      'Frame the fenced yard and lawn with the hot tub under a pergola as the lights come on at dusk. The canyon mouth is a short drive.',
    grounds: ['Fenced yard and lawn', 'Hot tub under a pergola', 'Provo Canyon mouth'].join(GROUNDS_GAP),
  },
  {
    id: 'ranch-living-room',
    house: 'ranch',
    title: 'Main House living room',
    season: 'winter',
    shotType: 'hero_interior',
    stagingNotes: 'Frame the living room with a brick fireplace and the seating that faces it. Clear the tables.',
    grounds: ['a living room with a brick fireplace'].join(GROUNDS_GAP),
  },
  {
    id: 'ranch-game-room',
    house: 'ranch',
    title: 'Game Room',
    season: 'autumn',
    shotType: 'amenity_detail',
    stagingNotes: 'Set the pool table, the arcade, the theater seating, and the bar so each one reads. Lights on and the floor clear.',
    grounds: ['Pool table', 'A game room for the group'].join(GROUNDS_GAP),
  },
  {
    id: 'ranch-casita',
    house: 'ranch',
    title: 'Detached casita exterior and suite',
    season: 'spring',
    shotType: 'bedroom_suite',
    stagingNotes:
      'Pair the detached casita exterior with the king bed inside. It has its own bath and kitchenette, apart from the main house.',
    grounds: ['Casita', 'Its own bath and kitchenette, apart from the main house'].join(GROUNDS_GAP),
  },
  {
    id: 'lindon-fireplace',
    house: 'lindon',
    title: 'Stone fireplace dusk glow',
    season: 'winter',
    shotType: 'hero_interior',
    stagingNotes: 'Let the stone fireplace carry the dusk glow in the living room. Lamps low and surfaces clear.',
    grounds: ['Stone fireplace', 'stone fireplace in the living room'].join(GROUNDS_GAP),
  },
  {
    id: 'lindon-porch-view',
    house: 'lindon',
    title: 'Covered front porch and balcony Timpanogos view',
    season: 'autumn',
    shotType: 'twilight_exterior',
    stagingNotes:
      'Shoot the covered front porch, then the private balcony with bistro seating. Mount Timpanogos fills the kitchen window, so include that view while the light is on the mountain.',
    grounds: ['Covered front porch', 'Private balcony with bistro seating', 'Mount Timpanogos'].join(GROUNDS_GAP),
  },
  {
    id: 'lindon-backyard',
    house: 'lindon',
    title: 'Fenced backyard and barbecue patio',
    season: 'summer',
    shotType: 'aerial_grounds',
    stagingNotes: 'Frame the fenced yard and the barbecue grill on the patio. Keep the shot on the yard and the grill.',
    grounds: ['Fenced yard', 'Barbecue grill'].join(GROUNDS_GAP),
  },
];

const PACK_BY_ID = new Map<string, ShotPack>(PACKS.map((pack) => [pack.id, pack]));

const SECRET_SOURCES = [
  String.raw`\b(?:door|gate|entry|lockbox|garage|access|keypad|alarm)\s*codes?\s*(?:is|was|of|:|=|#)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9#*._@+-]{2,24}`,
  String.raw`\b(?:pins?|passcodes?)\b(?:\s*(?:is|was|code|:|=|#))?\s*[#*]?\d{3,8}\b`,
  String.raw`\b\d{3,8}\s*(?:pins?|passcodes?)\b`,
  String.raw`\b(?:wi-?fi|wifi|wireless)(?:\s+(?:network|name|password|passcode|pass|pwd|key|code|ssid)s?){1,4}(?:\s*(?:is|was|:|=))?(?:\s+[A-Za-z0-9#*_@+-]+(?:\.[A-Za-z0-9#*_@+-]+)*){0,2}`,
  String.raw`\b(?:passwords?|passcodes?)\s*(?:is|was|:|=)?\s*[A-Za-z0-9#*_@+-]+(?:\.[A-Za-z0-9#*_@+-]+)*`,
  String.raw`(?:\+?1[\s.-])?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b`,
  String.raw`\+\d{10,15}\b`,
  String.raw`\b\d{10}\b`,
  String.raw`\b(?:usd|dollars)\s*\d[\d,]*(?:\.\d{1,2})?\b`,
  String.raw`\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b`,
  String.raw`\bhttps?:\/\/\S+`,
  String.raw`\bwww\.\S+`,
] as const;

function isHouse(value: unknown): value is PhotoHouseId {
  return typeof value === 'string' && (PHOTO_HOUSES as readonly string[]).includes(value);
}

function isSeason(value: unknown): value is PhotoSeason {
  return typeof value === 'string' && (PHOTO_SEASONS as readonly string[]).includes(value);
}

function isShotType(value: unknown): value is ShotType {
  return typeof value === 'string' && (SHOT_TYPES as readonly string[]).includes(value);
}

function isStatus(value: unknown): value is ShotStatus {
  return typeof value === 'string' && (SHOT_STATUSES as readonly string[]).includes(value);
}

function isFreshness(value: unknown): value is ShotFreshness {
  return typeof value === 'string' && (SHOT_FRESHNESS as readonly string[]).includes(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function publishedText(house: PhotoHouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
  ]
    .join('\n')
    .toLowerCase();
}

const PUBLISHED_TEXT: Record<PhotoHouseId, string> = {
  river: publishedText('river'),
  ranch: publishedText('ranch'),
  lindon: publishedText('lindon'),
};

function currencyAmount(): RegExp {
  return /\$\s?\d[\d,]*(?:\.\d{1,2})?/g;
}

function tidy(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/ +[,.;:]/g, (gap: string) => gap.trim())
    .trim();
}

function clip(text: string, max: number): string {
  const clean = tidy(text);
  const limit = Number.isInteger(max) && max > 0 ? max : NOTES_LIMIT;
  if (clean.length <= limit) return clean;
  return tidy(clean.slice(0, limit));
}

function collapseRedactions(text: string): string {
  return text.replace(/(?:\[removed\]\s*){2,}/g, `${PHOTO_REDACTION} `);
}

function meaningful(text: string): boolean {
  const stripped = text.split(PHOTO_REDACTION).join(' ');
  return /[A-Za-z0-9]/.test(stripped);
}

/** Drop door codes, network passwords, phone numbers, prices, and web links. Other words stay. */
export function scrubStagingNotes(raw: unknown, max = NOTES_LIMIT): string {
  if (typeof raw !== 'string') return '';
  let out = raw.replace(/[\u200B-\u200D\uFEFF]/g, '');
  for (let pass = 0; pass < 3; pass += 1) {
    for (const source of SECRET_SOURCES) {
      out = out.replace(new RegExp(source, 'gi'), ` ${PHOTO_REDACTION} `);
    }
    out = out.replace(currencyAmount(), ` ${PHOTO_REDACTION} `);
  }
  out = out.split(String.fromCharCode(36)).join(' ');
  out = collapseRedactions(out);
  const cleaned = clip(out, max);
  if (!meaningful(cleaned)) return '';
  return cleaned;
}

function parseIsoDay(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

export function resolvePhotoToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && parseIsoDay(todayIso.trim())) return todayIso.trim();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Days from the capture date to today. Negative when the capture date is still ahead. */
export function captureAgeDays(lastCapturedIso: string | null, todayIso?: string): number | null {
  if (!lastCapturedIso) return null;
  const captured = parseIsoDay(lastCapturedIso.trim());
  const today = parseIsoDay(resolvePhotoToday(todayIso));
  if (!captured || !today) return null;
  return Math.round((today.getTime() - captured.getTime()) / 86_400_000);
}

/**
 * Never captured is `needs_shoot`. Captured within 365 days, including day 365 and a future date, is `fresh`.
 * Older than 365 days is `refresh_due`.
 */
export function shotFreshness(lastCapturedIso: string | null, todayIso?: string): ShotFreshness {
  const age = captureAgeDays(lastCapturedIso, todayIso);
  if (age === null) return 'needs_shoot';
  if (age > FRESH_WINDOW_DAYS) return 'refresh_due';
  return 'fresh';
}

/** What the published house profile actually says. A nearby trail is not a property amenity. */
export function photoAmenityFlags(house: PhotoHouseId): PhotoAmenityFlags {
  const blob = isHouse(house) ? PUBLISHED_TEXT[house] : '';
  return {
    hotTub: /\bhot tub\b/.test(blob),
    sauna: /\bsauna\b/.test(blob),
    evChargers: /\bev chargers?\b/.test(blob),
    riverFrontage: /\bprovo river\b/.test(blob) || /\briver frontage\b/.test(blob),
  };
}

function mentionsForbidden(text: string): PhotoAmenityFlags {
  return {
    hotTub: /\bhot[\s-]?tubs?\b/i.test(text),
    sauna: /\bsaunas?\b/i.test(text),
    evChargers: /\bev\s+chargers?\b/i.test(text) || /\belectric\s+vehicle\s+chargers?\b/i.test(text),
    riverFrontage:
      /\briverbanks?\b/i.test(text) ||
      /\briver\s*front(?:age)?\b/i.test(text) ||
      /\briversides?\b/i.test(text) ||
      /\bprovo\s+river\b/i.test(text) ||
      /\bon the river\b/i.test(text),
  };
}

function amenityClash(house: PhotoHouseId, text: string): boolean {
  const flags = photoAmenityFlags(house);
  const said = mentionsForbidden(text);
  if (said.sauna && !flags.sauna) return true;
  if (said.evChargers && !flags.evChargers) return true;
  if (said.hotTub && !flags.hotTub) return true;
  if (said.riverFrontage && !flags.riverFrontage) return true;
  return false;
}

function packAllowed(pack: ShotPack): boolean {
  const blob = PUBLISHED_TEXT[pack.house];
  const phrases = pack.grounds.split(GROUNDS_GAP).map((phrase) => phrase.trim().toLowerCase()).filter(Boolean);
  if (phrases.length === 0) return false;
  if (!phrases.every((phrase) => blob.includes(phrase))) return false;
  return !amenityClash(pack.house, `${pack.title}\n${pack.stagingNotes}\n${pack.grounds}`);
}

const LIVE_PACKS: readonly ShotPack[] = PACKS.filter(packAllowed);

function cleanId(value: unknown): string {
  if (typeof value !== 'string') return '';
  const id = value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id)) return '';
  return id;
}

function boundPack(house: PhotoHouseId, packId: unknown): string | null {
  if (typeof packId !== 'string' || !packId.trim()) return null;
  const pack = PACK_BY_ID.get(packId.trim());
  if (!pack || pack.house !== house || !packAllowed(pack)) return null;
  return pack.id;
}

function groundsFor(shot: PhotoShot): string {
  if (!shot.packId) return '';
  const pack = PACK_BY_ID.get(shot.packId);
  if (!pack || pack.house !== shot.house) return '';
  return pack.grounds;
}

function parseCapture(value: unknown): { ok: true; date: string | null } | { ok: false } {
  if (value === null || value === undefined || value === '') return { ok: true, date: null };
  if (typeof value !== 'string') return { ok: false };
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, date: null };
  if (!parseIsoDay(trimmed)) return { ok: false };
  return { ok: true, date: trimmed };
}

function emptyCounts<T extends string>(keys: readonly T[]): Record<T, number> {
  const counts = {} as Record<T, number>;
  for (const key of keys) counts[key] = 0;
  return counts;
}

export function emptyPhotoRefresh(): PhotoRefreshState {
  return { version: PHOTO_REFRESH_VERSION, shots: [] };
}

export function visiblePhotoHouses(hideLindon?: boolean): PhotoHouseId[] {
  if (hideLindon === true) return ['river', 'ranch'];
  return [...PHOTO_HOUSES];
}

export function joinHouseLabels(houses: readonly PhotoHouseId[]): string {
  const labels = houses.map((house) => HOUSE_LABEL[house]);
  if (labels.length === 0) return 'the houses on this desk';
  if (labels.length === 1) return labels[0] ?? '';
  if (labels.length === 2) return `${labels[0]} and ${labels[1]}`;
  const last = labels[labels.length - 1] ?? '';
  return `${labels.slice(0, -1).join(', ')}, and ${last}`;
}

export function photoDeskLead(hideLindon?: boolean): string {
  const names = joinHouseLabels(visiblePhotoHouses(hideLindon));
  return `Seasonal frames and staging notes for ${names}. The shotlist starts empty. Each pack names only what that house publishes.`;
}

export function shotPacks(opts?: { hideLindon?: boolean; house?: PhotoHouseId | 'all' }): ShotPack[] {
  return LIVE_PACKS.filter((pack) => {
    if (opts?.hideLindon === true && pack.house === 'lindon') return false;
    if (opts?.house && opts.house !== 'all' && pack.house !== opts.house) return false;
    return true;
  }).map((pack) => ({ ...pack }));
}

export function photoRefusalMessage(reason: PhotoRefusal): string {
  switch (reason) {
    case 'hidden':
      return 'Lindon stays on the owner desk.';
    case 'amenity':
      return 'That frame does not match what this house publishes.';
    case 'not_found':
      return 'That shot is no longer on the list.';
    case 'duplicate':
      return 'That shot is already on the list.';
    case 'invalid':
      return 'Check the shot and try again.';
    default: {
      const exhaustive: never = reason;
      return exhaustive;
    }
  }
}

function compareShots(a: PhotoShot, b: PhotoShot): number {
  const house = HOUSE_RANK[a.house] - HOUSE_RANK[b.house];
  if (house !== 0) return house;
  const season = PHOTO_SEASONS.indexOf(a.season) - PHOTO_SEASONS.indexOf(b.season);
  if (season !== 0) return season;
  const kind = SHOT_TYPES.indexOf(a.shotType) - SHOT_TYPES.indexOf(b.shotType);
  if (kind !== 0) return kind;
  const title = a.title.localeCompare(b.title);
  if (title !== 0) return title;
  return a.id.localeCompare(b.id);
}

function parseShot(value: unknown): PhotoShot | null {
  if (!isRecord(value) || !isHouse(value.house) || !isSeason(value.season) || !isShotType(value.shotType)) return null;
  if (!isStatus(value.status)) return null;
  const id = cleanId(value.id);
  if (!id) return null;
  const captured = parseCapture(value.lastCapturedIso);
  const title = scrubStagingNotes(value.title, TITLE_LIMIT);
  if (!meaningful(title)) return null;
  const stagingNotes = scrubStagingNotes(value.stagingNotes, NOTES_LIMIT);
  const spoken = `${title}\n${stagingNotes}`;
  if (amenityClash(value.house, spoken)) return null;
  return {
    id,
    house: value.house,
    title,
    season: value.season,
    shotType: value.shotType,
    status: value.status,
    lastCapturedIso: captured.ok ? captured.date : null,
    stagingNotes,
    packId: boundPack(value.house, value.packId),
  };
}

export function sanitizePhotoRefresh(input: PhotoRefreshState | null | undefined): PhotoRefreshState {
  if (!input || !Array.isArray(input.shots)) return emptyPhotoRefresh();
  const byId = new Map<string, PhotoShot>();
  for (const row of input.shots) {
    const parsed = parseShot(row);
    if (!parsed || byId.has(parsed.id)) continue;
    byId.set(parsed.id, parsed);
  }
  return { version: PHOTO_REFRESH_VERSION, shots: [...byId.values()].sort(compareShots) };
}

function shell(state: PhotoRefreshState | null | undefined): PhotoRefreshState {
  return sanitizePhotoRefresh(state);
}

function fail(state: PhotoRefreshState, reason: PhotoRefusal): PhotoWriteResult {
  return { ok: false, reason, state };
}

function succeed(state: PhotoRefreshState, shot: PhotoShot | null, added: number): PhotoWriteResult {
  return { ok: true, state, shot, added };
}

function mintId(shots: readonly { id: string }[], house: PhotoHouseId): string {
  const taken = new Set(shots.map((shot) => shot.id));
  let n = 1;
  let id = `shot-${house}-custom-${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `shot-${house}-custom-${n}`;
  }
  return id;
}

function packShotId(pack: ShotPack): string {
  return `shot-${pack.id}`;
}

export function applyHousePack(state: PhotoRefreshState, house: string, opts?: PhotoOptions): PhotoWriteResult {
  const current = shell(state);
  if (!isHouse(house)) return fail(current, 'invalid');
  if (opts?.hideLindon === true && house === 'lindon') return fail(current, 'hidden');
  const takenIds = new Set(current.shots.map((shot) => shot.id));
  const takenPacks = new Set(current.shots.map((shot) => shot.packId).filter((id): id is string => Boolean(id)));
  const missing = LIVE_PACKS.filter((pack) => pack.house === house && !takenPacks.has(pack.id) && !takenIds.has(packShotId(pack)));
  const created: PhotoShot[] = missing.map((pack) => ({
    id: packShotId(pack),
    house: pack.house,
    title: pack.title,
    season: pack.season,
    shotType: pack.shotType,
    status: 'planned',
    lastCapturedIso: null,
    stagingNotes: scrubStagingNotes(pack.stagingNotes, NOTES_LIMIT),
    packId: pack.id,
  }));
  const next = sanitizePhotoRefresh({ version: PHOTO_REFRESH_VERSION, shots: [...current.shots, ...created] });
  return succeed(next, null, next.shots.length - current.shots.length);
}

export function saveShot(state: PhotoRefreshState, input: ShotInput, opts?: PhotoOptions): PhotoWriteResult {
  const current = shell(state);
  if (!input || typeof input !== 'object') return fail(current, 'invalid');
  const requested = cleanId(input.id);
  if (input.id && !requested) return fail(current, 'invalid');
  const existing = requested ? current.shots.find((shot) => shot.id === requested) : undefined;
  if (requested && !existing) return fail(current, 'not_found');
  if (opts?.hideLindon === true && (input.house === 'lindon' || existing?.house === 'lindon')) return fail(current, 'hidden');
  if (!isHouse(input.house) || !isSeason(input.season) || !isShotType(input.shotType)) return fail(current, 'invalid');
  const status = input.status === undefined || input.status === '' ? (existing?.status ?? 'planned') : input.status;
  if (!isStatus(status)) return fail(current, 'invalid');
  const captured = input.lastCapturedIso === undefined ? { ok: true as const, date: existing?.lastCapturedIso ?? null } : parseCapture(input.lastCapturedIso);
  if (!captured.ok) return fail(current, 'invalid');
  const title = scrubStagingNotes(input.title, TITLE_LIMIT);
  if (!meaningful(title)) return fail(current, 'invalid');
  const stagingNotes = scrubStagingNotes(input.stagingNotes ?? '', NOTES_LIMIT);
  if (amenityClash(input.house, `${title}\n${stagingNotes}`)) return fail(current, 'amenity');
  const packId = boundPack(input.house, input.packId === undefined ? (existing?.packId ?? null) : input.packId);
  const id = existing?.id ?? mintId(current.shots, input.house);
  const shot: PhotoShot = {
    id,
    house: input.house,
    title,
    season: input.season,
    shotType: input.shotType,
    status,
    lastCapturedIso: captured.date,
    stagingNotes,
    packId,
  };
  const shots = existing ? current.shots.map((row) => (row.id === id ? shot : row)) : [...current.shots, shot];
  const next = sanitizePhotoRefresh({ version: PHOTO_REFRESH_VERSION, shots });
  const saved = next.shots.find((row) => row.id === id) ?? null;
  if (!saved) return fail(current, 'invalid');
  return succeed(next, saved, existing ? 0 : 1);
}

export function removeShot(state: PhotoRefreshState, id: string, opts?: PhotoOptions): PhotoWriteResult {
  const current = shell(state);
  const clean = cleanId(id);
  const existing = clean ? current.shots.find((shot) => shot.id === clean) : undefined;
  if (!existing) return fail(current, 'not_found');
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(current, 'hidden');
  return succeed(
    { version: PHOTO_REFRESH_VERSION, shots: current.shots.filter((shot) => shot.id !== existing.id) },
    null,
    0,
  );
}

export function markCapturedToday(state: PhotoRefreshState, id: string, opts?: PhotoOptions): PhotoWriteResult {
  const current = shell(state);
  const clean = cleanId(id);
  const existing = clean ? current.shots.find((shot) => shot.id === clean) : undefined;
  if (!existing) return fail(current, 'not_found');
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(current, 'hidden');
  const shot: PhotoShot = { ...existing, status: 'captured', lastCapturedIso: resolvePhotoToday(opts?.todayIso) };
  return succeed(
    { version: PHOTO_REFRESH_VERSION, shots: current.shots.map((row) => (row.id === shot.id ? shot : row)) },
    shot,
    0,
  );
}

export function markPublished(state: PhotoRefreshState, id: string, opts?: PhotoOptions): PhotoWriteResult {
  const current = shell(state);
  const clean = cleanId(id);
  const existing = clean ? current.shots.find((shot) => shot.id === clean) : undefined;
  if (!existing) return fail(current, 'not_found');
  if (opts?.hideLindon === true && existing.house === 'lindon') return fail(current, 'hidden');
  const shot: PhotoShot = { ...existing, status: 'published' };
  return succeed(
    { version: PHOTO_REFRESH_VERSION, shots: current.shots.map((row) => (row.id === shot.id ? shot : row)) },
    shot,
    0,
  );
}

function housesInScope(query?: PhotoQuery): PhotoHouseId[] {
  const visible = visiblePhotoHouses(query?.hideLindon);
  if (!query?.house || query.house === 'all') return visible;
  if (!isHouse(query.house)) return [];
  if (query.hideLindon === true && query.house === 'lindon') return [];
  return visible.filter((house) => house === query.house);
}

function matchesQuery(shot: PhotoShot, query: PhotoQuery | undefined, today: string): boolean {
  if (query?.hideLindon === true && shot.house === 'lindon') return false;
  if (query?.house && query.house !== 'all') {
    if (!isHouse(query.house) || shot.house !== query.house) return false;
    if (query.hideLindon === true && query.house === 'lindon') return false;
  }
  if (query?.season && query.season !== 'all') {
    if (!isSeason(query.season) || shot.season !== query.season) return false;
  }
  if (query?.status && query.status !== 'all') {
    if (!isStatus(query.status) || shot.status !== query.status) return false;
  }
  if (query?.freshness && query.freshness !== 'all') {
    if (!isFreshness(query.freshness) || shotFreshness(shot.lastCapturedIso, today) !== query.freshness) return false;
  }
  return true;
}

function queriedShots(state: PhotoRefreshState, query?: PhotoQuery): { today: string; shots: PhotoShot[] } {
  const today = resolvePhotoToday(query?.todayIso);
  const shots = shell(state).shots.filter((shot) => matchesQuery(shot, query, today));
  return { today, shots };
}

export function listShots(state: PhotoRefreshState, query?: PhotoQuery): ListedShot[] {
  const { today, shots } = queriedShots(state, query);
  return shots.map((shot) => {
    const freshness = shotFreshness(shot.lastCapturedIso, today);
    return {
      ...shot,
      freshness,
      houseLabel: HOUSE_LABEL[shot.house],
      seasonLabel: SEASON_LABEL[shot.season],
      shotTypeLabel: SHOT_TYPE_LABEL[shot.shotType],
      statusLabel: STATUS_LABEL[shot.status],
      freshnessLabel: FRESHNESS_LABEL[freshness],
      grounds: groundsFor(shot),
    };
  });
}

export function summarizePhotos(state: PhotoRefreshState, query?: PhotoQuery): PhotoSummary {
  const { today, shots } = queriedShots(state, query);
  const bySeason = emptyCounts(PHOTO_SEASONS);
  const byStatus = emptyCounts(SHOT_STATUSES);
  const byFreshness = emptyCounts(SHOT_FRESHNESS);
  const byHouse: Partial<Record<PhotoHouseId, number>> = {};
  for (const house of housesInScope(query)) byHouse[house] = 0;
  for (const shot of shots) {
    bySeason[shot.season] += 1;
    byStatus[shot.status] += 1;
    byFreshness[shotFreshness(shot.lastCapturedIso, today)] += 1;
    byHouse[shot.house] = (byHouse[shot.house] ?? 0) + 1;
  }
  const seasonsPresent = PHOTO_SEASONS.filter((season) => bySeason[season] > 0);
  const scope = housesInScope(query);
  let house: PhotoSummary['house'] = 'all';
  if (query?.house && query.house !== 'all') house = scope[0] ?? 'none';
  else if (scope.length === 0) house = 'none';
  return {
    asOf: today,
    partnerView: query?.hideLindon === true,
    house,
    total: shots.length,
    published: byStatus.published,
    refreshDue: byFreshness.refresh_due,
    needsShoot: byFreshness.needs_shoot,
    fresh: byFreshness.fresh,
    seasonalCoverage: seasonsPresent.length,
    seasonCount: PHOTO_SEASONS.length,
    seasonsPresent,
    byHouse,
    bySeason,
    byStatus,
    byFreshness,
  };
}

export function photographerBrief(state: PhotoRefreshState, query?: PhotoQuery): string {
  const summary = summarizePhotos(state, query);
  const shots = listShots(state, query);
  const houses = housesInScope(query);
  const lines = [
    PHOTOGRAPHER_BRIEF_TITLE,
    'Utah Mountain Luxury',
    `As of ${summary.asOf}`,
    `Houses: ${joinHouseLabels(houses)}`,
    '',
    `Shots: ${summary.total}`,
    `Published: ${summary.published}`,
    `Refresh due: ${summary.refreshDue}`,
    `Needs a shoot: ${summary.needsShoot}`,
    `Fresh: ${summary.fresh}`,
    `Seasonal coverage: ${summary.seasonalCoverage} of ${summary.seasonCount}`,
    '',
  ];
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    const rows = shots.filter((shot) => shot.house === house);
    if (rows.length === 0) {
      lines.push('  No shots planned.');
      lines.push('');
      continue;
    }
    for (const shot of rows) {
      lines.push(`  ${shot.title}`);
      lines.push(`    Season: ${shot.seasonLabel}`);
      lines.push(`    Frame: ${shot.shotTypeLabel}`);
      lines.push(`    Status: ${shot.statusLabel}`);
      lines.push(`    Freshness: ${shot.freshnessLabel}`);
      lines.push(`    Last captured: ${shot.lastCapturedIso ?? 'Not yet'}`);
      if (shot.stagingNotes) lines.push(`    Staging: ${shot.stagingNotes}`);
      if (shot.grounds) lines.push(`    Grounds: ${shot.grounds}`);
    }
    lines.push('');
  }
  lines.push('Staging checklist');
  for (const item of STAGING_CHECKLIST) lines.push(`  ${item}`);
  lines.push('');
  lines.push('Frames and staging only. This brief does not name a fee, a camera body, or a web link.');
  return lines.join('\n');
}

export function escapePhotoCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r\n]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportPhotoCsv(state: PhotoRefreshState, query?: PhotoQuery): string {
  const header = [
    'id',
    'house',
    'house_label',
    'title',
    'season',
    'shot_type',
    'shot_type_label',
    'status',
    'freshness',
    'last_captured',
    'staging_notes',
    'pack_id',
    'grounds',
  ];
  const lines = [header.join(',')];
  for (const shot of listShots(state, query)) {
    const row = [
      shot.id,
      shot.house,
      shot.houseLabel,
      shot.title,
      shot.season,
      shot.shotType,
      shot.shotTypeLabel,
      shot.status,
      shot.freshness,
      shot.lastCapturedIso ?? '',
      shot.stagingNotes,
      shot.packId ?? '',
      shot.grounds,
    ];
    lines.push(row.map((cell) => escapePhotoCsvCell(cell)).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function exportPhotoJson(state: PhotoRefreshState, query?: PhotoQuery): string {
  const summary = summarizePhotos(state, query);
  const shots = listShots(state, query).map((shot) => ({
    id: shot.id,
    house: shot.house,
    houseLabel: shot.houseLabel,
    title: shot.title,
    season: shot.season,
    seasonLabel: shot.seasonLabel,
    shotType: shot.shotType,
    shotTypeLabel: shot.shotTypeLabel,
    status: shot.status,
    statusLabel: shot.statusLabel,
    freshness: shot.freshness,
    freshnessLabel: shot.freshnessLabel,
    lastCapturedIso: shot.lastCapturedIso,
    stagingNotes: shot.stagingNotes,
    packId: shot.packId,
    grounds: shot.grounds,
  }));
  return `${JSON.stringify(
    {
      version: PHOTO_REFRESH_VERSION,
      title: PHOTOGRAPHER_BRIEF_TITLE,
      asOf: summary.asOf,
      partnerView: summary.partnerView,
      summary,
      checklist: [...STAGING_CHECKLIST],
      shots,
    },
    null,
    2,
  )}\n`;
}

function parseStored(raw: string | null): PhotoRefreshState | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== PHOTO_REFRESH_VERSION || !Array.isArray(parsed.shots)) return null;
    return sanitizePhotoRefresh({ version: PHOTO_REFRESH_VERSION, shots: parsed.shots as PhotoShot[] });
  } catch {
    return null;
  }
}

function rawLindonRows(raw: string): Record<string, unknown>[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== PHOTO_REFRESH_VERSION || !Array.isArray(parsed.shots)) return null;
    const rows: Record<string, unknown>[] = [];
    for (const row of parsed.shots) {
      if (isRecord(row) && row.house === 'lindon') rows.push({ ...row });
    }
    return rows;
  } catch {
    return null;
  }
}

export function loadPhotoRefresh(store: PhotoStore, opts?: PhotoOptions): PhotoRefreshState {
  try {
    const parsed = parseStored(store.getItem(PHOTO_REFRESH_STORAGE_KEY));
    if (!parsed) return emptyPhotoRefresh();
    const hideLindon = opts?.hideLindon === true;
    return {
      version: PHOTO_REFRESH_VERSION,
      shots: parsed.shots.filter((shot) => !(hideLindon && shot.house === 'lindon')),
    };
  } catch {
    return emptyPhotoRefresh();
  }
}

/**
 * Partner saves write River and Ranch only, then put the previous Lindon rows
 * back unchanged. Unreadable storage is left alone so that session cannot wipe it.
 */
export function savePhotoRefresh(store: PhotoStore, state: PhotoRefreshState, opts?: PhotoOptions): void {
  try {
    const hideLindon = opts?.hideLindon === true;
    const visible = sanitizePhotoRefresh(state).shots.filter((shot) => !(hideLindon && shot.house === 'lindon'));
    let shots: unknown[] = visible;
    if (hideLindon) {
      let raw: string | null = null;
      try {
        raw = store.getItem(PHOTO_REFRESH_STORAGE_KEY);
      } catch {
        return;
      }
      if (typeof raw === 'string' && raw.trim() !== '') {
        const kept = rawLindonRows(raw);
        if (!kept) return;
        const keptIds = new Set(kept.map((row) => (typeof row.id === 'string' ? row.id : '')));
        shots = [...visible.filter((shot) => !keptIds.has(shot.id)), ...kept];
      }
    }
    store.setItem(PHOTO_REFRESH_STORAGE_KEY, JSON.stringify({ version: PHOTO_REFRESH_VERSION, shots }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}
