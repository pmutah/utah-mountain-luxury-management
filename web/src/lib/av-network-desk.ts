/**
 * Owner streaming TV, guest Wi-Fi, and AV readiness for River, Ranch, and Lindon.
 *
 * River — Provo Canyon River House. Main Lodge living TV and soundbar, Recreation Wing
 * TV and media, Heated Game Garage screen and audio, and Main Lodge and Recreation Wing
 * mesh nodes. No fenced yard, no pool table, no arcade.
 * Ranch — Utah Mountain Ranch. Main floor living TV and audio, detached casita TV and
 * mesh node, Game Room TV and arcade power and audio, and the main router with foothill
 * mesh coverage. No barrel sauna, no septic, no EV charger, no riverfront.
 * Lindon — Lindon House. Living room TV and streaming remote, primary bedroom TV, and
 * the residential router and mesh node. No hot tub, no barrel sauna, no septic, no EV
 * charger, no game room.
 *
 * Starter slots stay unverified until an owner records a real check. This desk does not
 * store Wi-Fi passwords, SSIDs, router logins, speed readings, or vendor phones.
 * `hideLindon` hides Lindon from the desk and from exports. A partner save puts the
 * previous Lindon rows in `uml-av-network-v1` back untouched.
 */

export const AV_STORAGE_KEY = 'uml-av-network-v1';
export const AV_STATE_VERSION = 1;
export const AV_READY_DAYS = 30;
export const LABEL_LIMIT = 80;
export const ZONE_LIMIT = 60;
export const NOTE_LIMIT = 400;
export const MAX_DEVICES = 80;

export const AV_SECURITY_REMINDER =
  'Store Wi-Fi credentials and router admin logins only in Bitwarden / approved guest welcome flows — never paste passwords into equipment logs.';

export const AV_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type AvHouseId = (typeof AV_HOUSES)[number];

export const AV_KINDS = ['smart_tv', 'wifi_mesh', 'audio_hdmi', 'arcade_media'] as const;
export type AvKind = (typeof AV_KINDS)[number];

export const AV_READINESS = ['unverified', 'ready', 'reset_needed', 'stale'] as const;
export type AvReadiness = (typeof AV_READINESS)[number];

export const HOUSE_LABEL: Record<AvHouseId, string> = {
  river: 'Provo Canyon River House',
  ranch: 'Utah Mountain Ranch',
  lindon: 'Lindon House',
};

export const HOUSE_PILL: Record<AvHouseId, string> = {
  river: 'River',
  ranch: 'Ranch',
  lindon: 'Lindon',
};

export const HOUSE_FOCUS: Record<AvHouseId, string> = {
  river:
    'Main Lodge living TV and soundbar, Recreation Wing TV and media, Heated Game Garage screen and audio, and Main Lodge and Recreation Wing mesh nodes.',
  ranch:
    'Main floor living TV and audio, detached casita TV and mesh node, Game Room TV and arcade power and audio, and the main router with foothill mesh coverage.',
  lindon: 'Living room TV and streaming remote, primary bedroom TV, and the residential router and mesh node.',
};

export const KIND_LABEL: Record<AvKind, string> = {
  smart_tv: 'Smart TV',
  wifi_mesh: 'Mesh Wi-Fi',
  audio_hdmi: 'Soundbar and HDMI',
  arcade_media: 'Arcade power and audio',
};

export const READINESS_LABEL: Record<AvReadiness, string> = {
  unverified: 'Unverified',
  ready: 'Ready',
  reset_needed: 'Guest-mode reset needed',
  stale: 'Stale >30d',
};

export type AvStarterSlot = {
  id: string;
  house: AvHouseId;
  kind: AvKind;
  label: string;
  zone: string;
};

export type AvDevice = {
  id: string;
  house: AvHouseId;
  kind: AvKind;
  label: string;
  zone: string;
  guestModeReset: boolean;
  lastVerifiedIso: string | null;
  lastSpeedMbps: number | null;
  notes: string;
  starter: boolean;
};

export type AvNetworkState = {
  version: typeof AV_STATE_VERSION;
  devices: AvDevice[];
};

export type AvOptions = {
  hideLindon?: boolean;
  todayIso?: string;
};

export type AvQuery = AvOptions & {
  house?: AvHouseId | 'all';
  kind?: AvKind | 'all';
  readiness?: AvReadiness | 'all';
};

export type AvDeviceDraft = {
  id?: string;
  house: string;
  kind: string;
  label: string;
  zone?: string;
  notes?: string;
};

export type AvRefusal =
  | 'hidden'
  | 'house'
  | 'kind'
  | 'label'
  | 'amenity'
  | 'not_found'
  | 'starter'
  | 'speed'
  | 'full';

export type AvWriteResult =
  | { ok: true; state: AvNetworkState; device: AvDevice | null }
  | { ok: false; reason: AvRefusal; state: AvNetworkState };

export type ListedAvDevice = AvDevice & {
  readiness: AvReadiness;
  houseLabel: string;
  kindLabel: string;
  readinessLabel: string;
};

export type AvSummary = {
  todayIso: string;
  partnerView: boolean;
  total: number;
  ready: number;
  resetNeeded: number;
  stale: number;
  unverified: number;
};

/** Storage with getItem and setItem. Tests pass an in-memory store. */
export type AvStore = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const HOUSE_RANK: Record<AvHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const DAY_MS = 86_400_000;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const CUSTOM_ID = /^av-[a-z0-9-]{4,80}$/;

const DEFAULT_ZONE: Record<AvHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

const SECRET_SOURCES: readonly string[] = [
  String.raw`\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b`,
  String.raw`\b(?:\+?1[\s.-]?)?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b`,
  String.raw`\b\d{10,11}\b`,
  String.raw`\$\s?\d[\d,]*(?:\.\d{1,2})?`,
  String.raw`\b\d[\d,]*(?:\.\d{1,2})?\s*(?:usd|dollars)\b`,
  String.raw`\b(?:password|passcode|passwd|pass|pw)\s*[:=]\s*\S+`,
  String.raw`\b(?:wi-?fi|wifi)\s*(?:password|passcode|pass|pw|pin|code|ssid)\s*[:=]?\s*\S+`,
  String.raw`\b(?:wi-?fi|wifi|ssid)\s*[:=]\s*\S+`,
  String.raw`\b(?:pin|pincode)\s*[:=#]?\s*[#*]?\d{3,10}\b`,
  String.raw`\bcode\s*[:=]?\s*[#*]?\d{3,10}\b`,
];

/** Wrong-house phrases. Each house keeps the amenities it actually has. */
const AMENITY: Record<AvHouseId, readonly RegExp[]> = {
  river: [
    /\bfenced\s+yards?\b/i,
    /\bpool\s+tables?\b/i,
    /\barcades?\b/i,
    /\bcasitas?\b/i,
    /\bpergolas?\b/i,
    /\bgame\s+rooms?\b/i,
    /\blindon\s+house\b/i,
    /\butah\s+mountain\s+ranch\b/i,
  ],
  ranch: [
    /\bbarrel\s+saunas?\b/i,
    /\bsaunas?\b/i,
    /\bseptic(?:\s+(?:tank|system|field))?s?\b/i,
    /\belectric\s+vehicle\s+chargers?\b/i,
    /\bev\s+chargers?\b/i,
    /\briver\s+frontage\b/i,
    /\briverfronts?\b/i,
    /\bprovo\s+river\b/i,
    /\bheated\s+game\s+garages?\b/i,
    /\bgame\s+garages?\b/i,
    /\brecreation\s+wings?\b/i,
    /\bmain\s+lodges?\b/i,
    /\bprovo\s+canyon\s+river\s+house\b/i,
    /\blindon\s+house\b/i,
  ],
  lindon: [
    /\bhot\s+tubs?\b/i,
    /\bbarrel\s+saunas?\b/i,
    /\bsaunas?\b/i,
    /\bseptic(?:\s+(?:tank|system|field))?s?\b/i,
    /\belectric\s+vehicle\s+chargers?\b/i,
    /\bev\s+chargers?\b/i,
    /\bgame\s+rooms?\b/i,
    /\bpool\s+tables?\b/i,
    /\barcades?\b/i,
    /\bcasitas?\b/i,
    /\bpergolas?\b/i,
    /\bheated\s+game\s+garages?\b/i,
    /\bgame\s+garages?\b/i,
    /\brecreation\s+wings?\b/i,
    /\bmain\s+lodges?\b/i,
    /\briver\s+frontage\b/i,
    /\briverfronts?\b/i,
    /\bprovo\s+river\b/i,
    /\bprovo\s+canyon\s+river\s+house\b/i,
    /\butah\s+mountain\s+ranch\b/i,
  ],
};

function starter(id: string, house: AvHouseId, kind: AvKind, label: string, zone: string): AvStarterSlot {
  return Object.freeze({ id, house, kind, label, zone });
}

export const AV_STARTER_SLOTS: readonly AvStarterSlot[] = Object.freeze([
  starter('river-lodge-tv', 'river', 'smart_tv', 'Main Lodge living TV', 'Main Lodge'),
  starter('river-lodge-soundbar', 'river', 'audio_hdmi', 'Main Lodge living soundbar', 'Main Lodge'),
  starter('river-rec-tv', 'river', 'smart_tv', 'Recreation Wing TV', 'Recreation Wing'),
  starter('river-rec-media', 'river', 'audio_hdmi', 'Recreation Wing media setup', 'Recreation Wing'),
  starter('river-garage-screen', 'river', 'smart_tv', 'Heated Game Garage screen and audio', 'Heated Game Garage'),
  starter('river-lodge-mesh', 'river', 'wifi_mesh', 'Main Lodge mesh Wi-Fi node', 'Main Lodge'),
  starter('river-rec-mesh', 'river', 'wifi_mesh', 'Recreation Wing mesh Wi-Fi node', 'Recreation Wing'),
  starter('ranch-living-tv', 'ranch', 'smart_tv', 'Main floor living TV', 'Main floor'),
  starter('ranch-living-audio', 'ranch', 'audio_hdmi', 'Main floor living audio', 'Main floor'),
  starter('ranch-casita-tv', 'ranch', 'smart_tv', 'Detached Casita TV', 'Detached Casita'),
  starter('ranch-casita-mesh', 'ranch', 'wifi_mesh', 'Detached Casita mesh node', 'Detached Casita'),
  starter('ranch-game-tv', 'ranch', 'smart_tv', 'Game Room TV', 'Game Room'),
  starter('ranch-arcade', 'ranch', 'arcade_media', 'Game Room arcade power and audio', 'Game Room'),
  starter('ranch-main-mesh', 'ranch', 'wifi_mesh', 'Main router and foothill mesh coverage', 'Main house'),
  starter('lindon-living-tv', 'lindon', 'smart_tv', 'Living room TV and streaming remote', 'Living room'),
  starter('lindon-primary-tv', 'lindon', 'smart_tv', 'Primary bedroom TV', 'Primary bedroom'),
  starter('lindon-mesh', 'lindon', 'wifi_mesh', 'Residential router and mesh node', 'Residence'),
]);

const STARTER_BY_ID = new Map(AV_STARTER_SLOTS.map((slot) => [slot.id, slot]));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isAvHouse(value: unknown): value is AvHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

export function isAvKind(value: unknown): value is AvKind {
  return value === 'smart_tv' || value === 'wifi_mesh' || value === 'audio_hdmi' || value === 'arcade_media';
}

export function isAvReadiness(value: unknown): value is AvReadiness {
  return value === 'unverified' || value === 'ready' || value === 'reset_needed' || value === 'stale';
}

/** Arcade gear belongs on the Ranch game room only. */
export function kindAllowed(house: AvHouseId, kind: AvKind): boolean {
  if (!isAvHouse(house) || !isAvKind(kind)) return false;
  if (kind === 'arcade_media') return house === 'ranch';
  return true;
}

export function kindsForHouse(house: AvHouseId): AvKind[] {
  return AV_KINDS.filter((kind) => kindAllowed(house, kind));
}

export function visibleAvHouses(hideLindon?: boolean): AvHouseId[] {
  if (hideLindon === true) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

export function isAvIsoDate(value: string): boolean {
  const match = ISO_DAY.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

function utcDayIndex(iso: string): number | null {
  if (!isAvIsoDate(iso)) return null;
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  return Math.floor(Date.UTC(year, month - 1, day) / DAY_MS);
}

export function avDaysBetween(fromIso: string, toIso: string): number | null {
  const from = utcDayIndex(fromIso);
  const to = utcDayIndex(toIso);
  if (from == null || to == null) return null;
  return to - from;
}

export function resolveAvToday(todayIso?: string, now: Date = new Date()): string {
  if (typeof todayIso === 'string' && isAvIsoDate(todayIso)) return todayIso;
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Unverified when no real check date exists.
 * Stale when the check is older than 30 UTC days.
 * Smart TVs inside the window still need a guest-mode signout before they are ready.
 */
export function evaluateAvDevice(item: AvDevice, todayIso: string): AvReadiness {
  const today = resolveAvToday(todayIso);
  if (!item.lastVerifiedIso || !isAvIsoDate(item.lastVerifiedIso)) return 'unverified';
  const age = avDaysBetween(item.lastVerifiedIso, today);
  if (age == null || age < 0) return 'unverified';
  if (age > AV_READY_DAYS) return 'stale';
  if (item.kind === 'smart_tv' && item.guestModeReset !== true) return 'reset_needed';
  return 'ready';
}

function collapse(text: string): string {
  return text.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]*\n[ \t]*/g, '\n').trim();
}

function stripSecrets(text: string): string {
  let next = text;
  for (const source of SECRET_SOURCES) {
    next = next.replace(new RegExp(source, 'gi'), ' ');
  }
  return next;
}

function leaksAmenity(house: AvHouseId, text: string): boolean {
  return AMENITY[house].some((pattern) => pattern.test(text));
}

function stripAmenities(text: string, house: AvHouseId): string {
  let next = text;
  for (const pattern of AMENITY[house]) {
    next = next.replace(new RegExp(pattern.source, 'gi'), ' ');
  }
  return next;
}

/** Drop passwords, PINs, Wi-Fi secrets, emails, phones, prices, and wrong-house amenities. */
export function scrubAvNote(note: unknown, house?: AvHouseId | string | null): string {
  const raw = typeof note === 'string' ? note : '';
  let next = stripSecrets(raw);
  if (isAvHouse(house)) next = stripAmenities(next, house);
  return collapse(next).slice(0, NOTE_LIMIT);
}

function blankStarter(slot: AvStarterSlot): AvDevice {
  return {
    id: slot.id,
    house: slot.house,
    kind: slot.kind,
    label: slot.label,
    zone: slot.zone,
    guestModeReset: false,
    lastVerifiedIso: null,
    lastSpeedMbps: null,
    notes: '',
    starter: true,
  };
}

function deviceFromStarter(slot: AvStarterSlot, stored: unknown): AvDevice {
  const base = blankStarter(slot);
  if (!isRecord(stored)) return base;
  const verified =
    typeof stored.lastVerifiedIso === 'string' && isAvIsoDate(stored.lastVerifiedIso) ? stored.lastVerifiedIso : null;
  return {
    ...base,
    guestModeReset: slot.kind === 'smart_tv' && stored.guestModeReset === true,
    lastVerifiedIso: verified,
    lastSpeedMbps: slot.kind === 'wifi_mesh' ? normalizeAvSpeed(stored.lastSpeedMbps) : null,
    notes: scrubAvNote(stored.notes, slot.house),
  };
}

export function normalizeAvSpeed(value: unknown): number | null {
  if (value == null || value === '') return null;
  const numeric =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^\d+(\.\d+)?$/.test(value.trim())
        ? Number(value.trim())
        : Number.NaN;
  if (!Number.isFinite(numeric) || numeric <= 0 || numeric > 10000) return null;
  return Math.round(numeric * 10) / 10;
}

function cleanLabel(raw: unknown, house: AvHouseId): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = collapse(raw);
  if (trimmed.length < 3 || trimmed.length > LABEL_LIMIT) return null;
  if (leaksAmenity(house, trimmed)) return null;
  const stripped = collapse(stripSecrets(trimmed));
  if (stripped.length < 3 || stripped.length > LABEL_LIMIT) return null;
  if (leaksAmenity(house, stripped)) return null;
  return stripped;
}

function cleanZone(raw: unknown, house: AvHouseId): string | null | undefined {
  if (raw == null || raw === '') return undefined;
  if (typeof raw !== 'string') return null;
  const stripped = collapse(stripSecrets(raw));
  if (!stripped) return undefined;
  if (stripped.length > ZONE_LIMIT) return null;
  if (leaksAmenity(house, raw) || leaksAmenity(house, stripped)) return null;
  return stripped;
}

function parseCustom(row: Record<string, unknown>, taken: Set<string>): AvDevice | null {
  if (typeof row.id !== 'string') return null;
  const id = row.id.trim().toLowerCase();
  if (!CUSTOM_ID.test(id) || taken.has(id) || STARTER_BY_ID.has(id)) return null;
  if (!isAvHouse(row.house) || !isAvKind(row.kind) || !kindAllowed(row.house, row.kind)) return null;
  const label = cleanLabel(row.label, row.house);
  if (!label) return null;
  const zoneResult = cleanZone(row.zone, row.house);
  if (zoneResult === null) return null;
  const zone = zoneResult ?? DEFAULT_ZONE[row.house];
  taken.add(id);
  const verified =
    typeof row.lastVerifiedIso === 'string' && isAvIsoDate(row.lastVerifiedIso) ? row.lastVerifiedIso : null;
  return {
    id,
    house: row.house,
    kind: row.kind,
    label,
    zone,
    guestModeReset: row.kind === 'smart_tv' && row.guestModeReset === true,
    lastVerifiedIso: verified,
    lastSpeedMbps: row.kind === 'wifi_mesh' ? normalizeAvSpeed(row.lastSpeedMbps) : null,
    notes: scrubAvNote(row.notes, row.house),
    starter: false,
  };
}

function sanitizeState(input: { devices?: unknown }): AvNetworkState {
  const incoming = Array.isArray(input.devices) ? input.devices : [];
  const storedStarters = new Map<string, unknown>();
  const custom: AvDevice[] = [];
  const taken = new Set<string>(AV_STARTER_SLOTS.map((slot) => slot.id));
  for (const row of incoming) {
    if (!isRecord(row) || typeof row.id !== 'string') continue;
    if (STARTER_BY_ID.has(row.id)) {
      if (!storedStarters.has(row.id)) storedStarters.set(row.id, row);
      continue;
    }
    const device = parseCustom(row, taken);
    if (device) custom.push(device);
  }
  const devices = [
    ...AV_STARTER_SLOTS.map((slot) => deviceFromStarter(slot, storedStarters.get(slot.id))),
    ...custom,
  ].slice(0, MAX_DEVICES);
  return { version: AV_STATE_VERSION, devices };
}

function finish(state: AvNetworkState, opts?: AvOptions): AvNetworkState {
  const clean = sanitizeState(state);
  if (opts?.hideLindon !== true) return clean;
  return {
    version: AV_STATE_VERSION,
    devices: clean.devices.filter((device) => device.house !== 'lindon'),
  };
}

export function createStarterState(): AvNetworkState {
  return {
    version: AV_STATE_VERSION,
    devices: AV_STARTER_SLOTS.map((slot) => blankStarter(slot)),
  };
}

export function projectAvState(state: AvNetworkState, opts?: AvOptions): AvNetworkState {
  return finish(state, opts);
}

function houseForId(state: AvNetworkState, id: string): AvHouseId | null {
  const row = state.devices.find((device) => device.id === id);
  if (row) return row.house;
  return STARTER_BY_ID.get(id)?.house ?? null;
}

function blocked(state: AvNetworkState, id: string, opts?: AvOptions): AvRefusal | null {
  const house = houseForId(state, id);
  if (opts?.hideLindon === true && house === 'lindon') return 'hidden';
  if (!state.devices.some((device) => device.id === id)) return 'not_found';
  return null;
}

function mutate(
  state: AvNetworkState,
  id: string,
  opts: AvOptions | undefined,
  change: (device: AvDevice) => AvDevice | AvRefusal,
): AvWriteResult {
  const block = blocked(state, id, opts);
  if (block) return { ok: false, reason: block, state };
  const devices = state.devices.map((device) => ({ ...device }));
  const index = devices.findIndex((device) => device.id === id);
  const current = devices[index];
  if (!current) return { ok: false, reason: 'not_found', state };
  const changed = change(current);
  if (typeof changed === 'string') return { ok: false, reason: changed, state };
  devices[index] = changed;
  const next = finish({ version: AV_STATE_VERSION, devices }, opts);
  return { ok: true, state: next, device: next.devices.find((device) => device.id === id) ?? null };
}

export function verifyAvDevice(state: AvNetworkState, id: string, opts?: AvOptions): AvWriteResult {
  const today = resolveAvToday(opts?.todayIso);
  return mutate(state, id, opts, (device) => ({ ...device, lastVerifiedIso: today }));
}

export function setAvGuestMode(state: AvNetworkState, id: string, reset: boolean, opts?: AvOptions): AvWriteResult {
  return mutate(state, id, opts, (device) => {
    if (device.kind !== 'smart_tv') return 'kind';
    return { ...device, guestModeReset: reset === true };
  });
}

export function setAvSpeed(state: AvNetworkState, id: string, speed: unknown, opts?: AvOptions): AvWriteResult {
  return mutate(state, id, opts, (device) => {
    if (device.kind !== 'wifi_mesh') return 'kind';
    if (speed == null || (typeof speed === 'string' && speed.trim() === '')) {
      return { ...device, lastSpeedMbps: null };
    }
    const parsed = normalizeAvSpeed(speed);
    if (parsed == null) return 'speed';
    return { ...device, lastSpeedMbps: parsed };
  });
}

export function setAvNote(state: AvNetworkState, id: string, note: unknown, opts?: AvOptions): AvWriteResult {
  return mutate(state, id, opts, (device) => ({ ...device, notes: scrubAvNote(note, device.house) }));
}

function makeId(taken: Set<string>): string {
  let id = '';
  do {
    const rand =
      globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    id = `av-${rand}`.toLowerCase().replace(/[^a-z0-9-]/g, '');
  } while (!CUSTOM_ID.test(id) || taken.has(id));
  return id;
}

export function addAvDevice(state: AvNetworkState, draft: AvDeviceDraft, opts?: AvOptions): AvWriteResult {
  if (opts?.hideLindon === true && draft.house === 'lindon') return { ok: false, reason: 'hidden', state };
  if (!isAvHouse(draft.house)) return { ok: false, reason: 'house', state };
  if (!isAvKind(draft.kind) || !kindAllowed(draft.house, draft.kind)) return { ok: false, reason: 'kind', state };
  const label = cleanLabel(draft.label, draft.house);
  if (!label) {
    const raw = typeof draft.label === 'string' ? draft.label : '';
    if (leaksAmenity(draft.house, raw)) return { ok: false, reason: 'amenity', state };
    return { ok: false, reason: 'label', state };
  }
  const zoneResult = cleanZone(draft.zone, draft.house);
  if (zoneResult === null) {
    const rawZone = typeof draft.zone === 'string' ? draft.zone : '';
    if (leaksAmenity(draft.house, rawZone)) return { ok: false, reason: 'amenity', state };
    return { ok: false, reason: 'label', state };
  }
  const base = sanitizeState(state);
  if (base.devices.length >= MAX_DEVICES) return { ok: false, reason: 'full', state };
  const taken = new Set(base.devices.map((device) => device.id));
  let id = typeof draft.id === 'string' ? draft.id.trim().toLowerCase() : '';
  if (id) {
    if (!CUSTOM_ID.test(id) || taken.has(id)) return { ok: false, reason: 'label', state };
  } else {
    id = makeId(taken);
  }
  const device: AvDevice = {
    id,
    house: draft.house,
    kind: draft.kind,
    label,
    zone: zoneResult ?? DEFAULT_ZONE[draft.house],
    guestModeReset: false,
    lastVerifiedIso: null,
    lastSpeedMbps: null,
    notes: scrubAvNote(draft.notes, draft.house),
    starter: false,
  };
  const next = finish({ version: AV_STATE_VERSION, devices: [...base.devices, device] }, opts);
  return { ok: true, state: next, device: next.devices.find((row) => row.id === id) ?? null };
}

export function deleteAvDevice(state: AvNetworkState, id: string, opts?: AvOptions): AvWriteResult {
  const block = blocked(state, id, opts);
  if (block === 'hidden') return { ok: false, reason: 'hidden', state };
  const current = state.devices.find((device) => device.id === id);
  if (!current) return { ok: false, reason: 'not_found', state };
  if (current.starter || STARTER_BY_ID.has(id)) return { ok: false, reason: 'starter', state };
  const next = finish(
    { version: AV_STATE_VERSION, devices: state.devices.filter((device) => device.id !== id) },
    opts,
  );
  return { ok: true, state: next, device: null };
}

export function resetVisibleAv(state: AvNetworkState, opts?: AvOptions): AvNetworkState {
  const fresh = createStarterState();
  if (opts?.hideLindon !== true) return fresh;
  const kept = state.devices.filter((device) => device.house === 'lindon').map((device) => ({ ...device }));
  const visible = fresh.devices.filter((device) => device.house !== 'lindon');
  return { version: AV_STATE_VERSION, devices: [...visible, ...kept] };
}

export function avRefusalMessage(reason: AvRefusal): string {
  if (reason === 'hidden') return 'That house is off this desk.';
  if (reason === 'house') return 'Pick a house that is on this desk.';
  if (reason === 'kind') return 'That equipment kind does not belong on this house.';
  if (reason === 'amenity') return 'That amenity belongs on a different house.';
  if (reason === 'not_found') return 'That device is no longer on this desk.';
  if (reason === 'starter') return 'Starter equipment stays on the desk.';
  if (reason === 'speed') return 'Enter a measured Mbps reading, or leave it blank.';
  if (reason === 'full') return 'The desk is full.';
  return 'Give the device a short house-true name.';
}

function decorate(device: AvDevice, today: string): ListedAvDevice {
  const readiness = evaluateAvDevice(device, today);
  return {
    ...device,
    readiness,
    houseLabel: HOUSE_LABEL[device.house],
    kindLabel: KIND_LABEL[device.kind],
    readinessLabel: READINESS_LABEL[readiness],
  };
}

export function listAvDevices(state: AvNetworkState, query: AvQuery = {}): ListedAvDevice[] {
  const today = resolveAvToday(query.todayIso);
  if (query.hideLindon === true && query.house === 'lindon') return [];
  const house = query.house && query.house !== 'all' ? query.house : null;
  if (house && !isAvHouse(house)) return [];
  const kind = query.kind && query.kind !== 'all' ? query.kind : null;
  if (kind && !isAvKind(kind)) return [];
  const readiness = query.readiness && query.readiness !== 'all' ? query.readiness : null;
  if (readiness && !isAvReadiness(readiness)) return [];
  return finish(state, { hideLindon: query.hideLindon })
    .devices.filter((device) => (house ? device.house === house : true))
    .filter((device) => (kind ? device.kind === kind : true))
    .map((device) => decorate(device, today))
    .filter((device) => (readiness ? device.readiness === readiness : true))
    .sort((a, b) => {
      const houseDelta = HOUSE_RANK[a.house] - HOUSE_RANK[b.house];
      if (houseDelta !== 0) return houseDelta;
      if (a.starter !== b.starter) return a.starter ? -1 : 1;
      const aSlot = STARTER_BY_ID.has(a.id) ? AV_STARTER_SLOTS.findIndex((slot) => slot.id === a.id) : 999;
      const bSlot = STARTER_BY_ID.has(b.id) ? AV_STARTER_SLOTS.findIndex((slot) => slot.id === b.id) : 999;
      if (aSlot !== bSlot) return aSlot - bSlot;
      return a.label.localeCompare(b.label);
    });
}

export function summarizeAv(state: AvNetworkState, query: AvQuery = {}): AvSummary {
  const rows = listAvDevices(state, query);
  return {
    todayIso: resolveAvToday(query.todayIso),
    partnerView: query.hideLindon === true,
    total: rows.length,
    ready: rows.filter((row) => row.readiness === 'ready').length,
    resetNeeded: rows.filter((row) => row.readiness === 'reset_needed').length,
    stale: rows.filter((row) => row.readiness === 'stale').length,
    unverified: rows.filter((row) => row.readiness === 'unverified').length,
  };
}

export function formatAvChecklistText(state: AvNetworkState, opts?: AvOptions): string {
  const today = resolveAvToday(opts?.todayIso);
  const rows = listAvDevices(state, { hideLindon: opts?.hideLindon, todayIso: today });
  const summary = summarizeAv(state, { hideLindon: opts?.hideLindon, todayIso: today });
  const houses = visibleAvHouses(opts?.hideLindon);
  const lines = [
    'AV & Wi-Fi Turnover Checklist',
    `As of ${today}`,
    houses.map((house) => HOUSE_LABEL[house]).join(' · '),
    '',
    AV_SECURITY_REMINDER,
    '',
    `Total devices: ${summary.total}`,
    `Ready: ${summary.ready}`,
    `Guest-mode reset needed: ${summary.resetNeeded}`,
    `Stale >30d: ${summary.stale}`,
    `Unverified: ${summary.unverified}`,
    '',
  ];
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    lines.push(HOUSE_FOCUS[house]);
    const group = rows.filter((row) => row.house === house);
    if (group.length === 0) lines.push('  No devices on this desk.');
    for (const row of group) {
      const guest =
        row.kind === 'smart_tv' ? (row.guestModeReset ? 'guest mode signed out' : 'guest mode not confirmed') : '';
      const speed =
        row.kind === 'wifi_mesh' ? (row.lastSpeedMbps == null ? 'speed not recorded' : `${row.lastSpeedMbps} Mbps`) : '';
      const checked = row.lastVerifiedIso ?? 'not recorded';
      const note = row.notes ? ` — ${row.notes}` : '';
      const extras = [guest, speed].filter(Boolean).join(' — ');
      lines.push(
        `  ${row.label} — ${row.kindLabel} — ${row.readinessLabel} — checked ${checked}${extras ? ` — ${extras}` : ''}${note}`,
      );
    }
    lines.push('');
  }
  return `${lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/** Quote commas, quotes, and breaks. Prefix a spreadsheet formula so a cell cannot run. */
export function escapeAvCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function csvLine(cells: readonly string[]): string {
  return cells.map((cell) => escapeAvCsvCell(cell)).join(',');
}

const CSV_HEADER = [
  'id',
  'house',
  'zone',
  'kind',
  'label',
  'readiness',
  'guest_mode_reset',
  'last_verified',
  'last_speed_mbps',
  'notes',
  'starter',
];

export function exportAvCsv(state: AvNetworkState, opts?: AvOptions): string {
  const today = resolveAvToday(opts?.todayIso);
  const rows = listAvDevices(state, { hideLindon: opts?.hideLindon, todayIso: today });
  const lines = [
    csvLine(CSV_HEADER),
    csvLine(['security', '', '', '', '', '', '', '', '', AV_SECURITY_REMINDER, '']),
  ];
  for (const row of rows) {
    lines.push(
      csvLine([
        row.id,
        row.house,
        row.zone,
        row.kind,
        row.label,
        row.readiness,
        row.kind === 'smart_tv' ? (row.guestModeReset ? 'yes' : 'no') : '',
        row.lastVerifiedIso ?? '',
        row.lastSpeedMbps == null ? '' : String(row.lastSpeedMbps),
        row.notes,
        row.starter ? 'yes' : 'no',
      ]),
    );
  }
  return `${lines.join('\r\n')}\r\n`;
}

export function exportAvJson(state: AvNetworkState, opts?: AvOptions): string {
  const today = resolveAvToday(opts?.todayIso);
  const scope: AvQuery = { hideLindon: opts?.hideLindon, todayIso: today };
  const summary = summarizeAv(state, scope);
  const devices = listAvDevices(state, scope).map((row) => ({
    id: row.id,
    house: row.house,
    houseLabel: row.houseLabel,
    zone: row.zone,
    kind: row.kind,
    kindLabel: row.kindLabel,
    label: row.label,
    readiness: row.readiness,
    readinessLabel: row.readinessLabel,
    guestModeReset: row.kind === 'smart_tv' ? row.guestModeReset : false,
    lastVerifiedIso: row.lastVerifiedIso,
    lastSpeedMbps: row.kind === 'wifi_mesh' ? row.lastSpeedMbps : null,
    notes: row.notes,
    starter: row.starter,
  }));
  return `${JSON.stringify(
    {
      version: AV_STATE_VERSION,
      securityReminder: AV_SECURITY_REMINDER,
      partnerView: opts?.hideLindon === true,
      todayIso: today,
      summary: {
        total: summary.total,
        ready: summary.ready,
        resetNeeded: summary.resetNeeded,
        stale: summary.stale,
        unverified: summary.unverified,
      },
      devices,
    },
    null,
    2,
  )}\n`;
}

function parseAvState(raw: string | null): AvNetworkState | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !Array.isArray(parsed.devices)) return null;
    return sanitizeState({ devices: parsed.devices });
  } catch {
    return null;
  }
}

export function loadAvState(store: AvStore, opts?: AvOptions): AvNetworkState {
  try {
    const parsed = parseAvState(store.getItem(AV_STORAGE_KEY));
    if (!parsed) return projectAvState(createStarterState(), opts);
    return projectAvState(parsed, opts);
  } catch {
    return projectAvState(createStarterState(), opts);
  }
}

function rawLindonDevices(raw: string): Record<string, unknown>[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !Array.isArray(parsed.devices)) return null;
    const rows: Record<string, unknown>[] = [];
    for (const row of parsed.devices) {
      if (isRecord(row) && row.house === 'lindon') rows.push({ ...row });
    }
    return rows;
  } catch {
    return null;
  }
}

function separateIds(visible: readonly AvDevice[], hidden: readonly Record<string, unknown>[]): AvDevice[] {
  const taken = new Set<string>();
  for (const row of hidden) {
    if (typeof row.id === 'string' && row.id) taken.add(row.id);
  }
  return visible.map((device) => {
    if (!taken.has(device.id)) {
      taken.add(device.id);
      return device;
    }
    let n = 2;
    let next = `${device.id}-${n}`;
    while (taken.has(next)) {
      n += 1;
      next = `${device.id}-${n}`;
    }
    taken.add(next);
    return { ...device, id: next };
  });
}

/**
 * Partner saves write River and Ranch only, then put the previous Lindon rows
 * back unchanged. Unreadable storage is left alone so that session cannot wipe it.
 */
export function saveAvState(store: AvStore, state: AvNetworkState, opts?: AvOptions): void {
  try {
    if (opts?.hideLindon !== true) {
      store.setItem(AV_STORAGE_KEY, JSON.stringify(sanitizeState(state)));
      return;
    }
    let raw: string | null;
    try {
      raw = store.getItem(AV_STORAGE_KEY);
    } catch {
      return;
    }
    const visible = sanitizeState(state).devices.filter((device) => device.house !== 'lindon');
    if (typeof raw === 'string' && raw.trim() !== '') {
      const kept = rawLindonDevices(raw);
      if (!kept) return;
      const devices = [...separateIds(visible, kept), ...kept];
      store.setItem(AV_STORAGE_KEY, JSON.stringify({ version: AV_STATE_VERSION, devices }));
      return;
    }
    store.setItem(AV_STORAGE_KEY, JSON.stringify({ version: AV_STATE_VERSION, devices: visible }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}
