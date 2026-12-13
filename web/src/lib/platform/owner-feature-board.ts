/**
 * Owner feature board — the 24 governed modules.
 *
 * Labels match the governance registry. Public on/off comes only from a ready
 * `/api/public/site-control` read. A save, an in-flight fetch, or a failed fetch
 * is pending or unconfirmed, never on.
 *
 * AgentsHub renders independently switched desks even with master control off.
 * The board itself is not gated by any flag.
 */

export const MASTER_CONTROL_FEATURE_ID = 'master-control-side-1';

export const INDEPENDENT_DESK_FEATURES = [
  'unified-smart-home',
  'nora-butler-purchasing',
  'agent-communication-loop',
  'universal-connector-hub',
  'marketing-genius-9-skills',
  'autonomous-marketing-engine',
] as const;

export type FeatureAudience = 'guest' | 'owner';

export type OwnerFeature = {
  id: string;
  label: string;
  audience: FeatureAudience;
  wave: number;
  /** An owner desk that the stay app also reads. The badge stays owner, never vendor. */
  reachesGuest?: boolean;
};

export const FEATURE_BOARD: readonly OwnerFeature[] = [
  { id: 'spatial-3d-tour', label: '3D Architectural Property Tour & Spatial Explorer', audience: 'guest', wave: 1 },
  { id: 'canyon-3d-map-seasons', label: '3D Topographic Canyon Map & 4-Season Atmosphere Engine', audience: 'guest', wave: 1 },
  { id: 'availability-heatmap', label: '12-Month Availability & Compound Heatmap', audience: 'guest', wave: 1 },
  { id: 'ask-nora-concierge', label: 'Live AI Concierge (Ask Nora) Floating Drawer & Edge API', audience: 'guest', wave: 1 },
  { id: 'cinematic-timeline-soundscape', label: 'Cinematic Scroll Storytelling, 24-Hour Alpenglow Timeline & Soundscape', audience: 'guest', wave: 2 },
  { id: 'virtual-staging-twilight', label: 'Virtual Staging & Day-to-Twilight Event Studio', audience: 'guest', wave: 2 },
  { id: 'luxury-trip-planner', label: 'Personalized Group Trip-Planning Wizard & Family Brief', audience: 'guest', wave: 2 },
  { id: 'destination-seo-hubs-cutover', label: 'Editorial Destination SEO Hubs & utahmountainluxury.com Cutover', audience: 'guest', wave: 3 },
  { id: 'visual-amenity-showcase', label: 'Magazine-Grade Visual Amenity & Wellness Showcase', audience: 'guest', wave: 3 },
  { id: 'savings-waterfall', label: 'Direct-vs-OTA Transparent Savings Waterfall', audience: 'guest', wave: 3 },
  { id: 'vivian-park-starfield', label: '3D Night-Sky Starfield over Vivian Park', audience: 'guest', wave: 4 },
  { id: 'private-chef-outfitters', label: 'Private Chef & Canyon Outfitter Concierge', audience: 'guest', wave: 4 },
  { id: 'multigen-mobility-map', label: 'Multi-Gen Accessibility & Mobility Map', audience: 'guest', wave: 4 },
  { id: 'pdf-luxury-brochure', label: 'Client-Side PDF Luxury Lookbook Generator', audience: 'guest', wave: 4 },
  {
    id: 'unified-smart-home',
    label: 'Unified Smart Home Control Hub (Seam + Home Assistant + SmartThings/Tuya)',
    audience: 'owner',
    wave: 5,
    reachesGuest: true,
  },
  {
    id: 'nora-butler-purchasing',
    label: 'Ultimate Butler Nora Persona + Managed-Budget Order Concierge',
    audience: 'owner',
    wave: 5,
    reachesGuest: true,
  },
  {
    id: 'universal-connector-hub',
    label: 'Universal Integration & Connector Platform (OAuth, API Keys, Webhooks, Sandbox)',
    audience: 'owner',
    wave: 5,
  },
  {
    id: 'cinematic-ux-motion-system',
    label: 'Cinematic Luxury UX Audit, Guided Guest Journey & Motion System',
    audience: 'guest',
    wave: 5,
  },
  {
    id: 'autonomous-marketing-engine',
    label: '24/7 Autonomous Occupancy, Event-Demand Intelligence & Marketing Genius Engine',
    audience: 'owner',
    wave: 5,
    reachesGuest: true,
  },
  {
    id: 'agent-communication-loop',
    label: 'Muse ↔ Amanda ↔ Nora Priority Event Bus & Phone Escalation Loop',
    audience: 'owner',
    wave: 6,
    reachesGuest: true,
  },
  {
    id: 'marketing-genius-9-skills',
    label: 'Apex Max — 9-Skill 24/7 Autonomous Marketing & Multivariate CMO Suite',
    audience: 'owner',
    wave: 6,
  },
  {
    id: 'moonshot-luxury-innovations',
    label: 'Moonshot Innovations (Mood Modes, Voice-First Nav, Welcome Reel, Scrapbook, AR Preview)',
    audience: 'guest',
    wave: 6,
  },
  {
    id: 'master-control-side-1',
    label: 'Side 1: Owner Master Control OS & Three-Sided Synergy Backbone',
    audience: 'owner',
    wave: 6,
  },
  {
    id: 'guest-pwa-side-2',
    label: 'Side 2: Branded Mobile-First Guest Experience PWA Shell',
    audience: 'guest',
    wave: 6,
  },
];

const FEATURE_IDS = new Set(FEATURE_BOARD.map((row) => row.id));

export function isRegistryFeatureId(id: string): boolean {
  return FEATURE_IDS.has(id);
}

export type FeatureBoardViewer = {
  known: boolean;
  role: 'admin' | 'owner' | 'cleaner' | 'vendor';
  readOnly: boolean;
};

/** The board opens for a verified interactive host admin. Flags do not decide this. */
export function canOpenFeatureBoard(viewer: FeatureBoardViewer | null | undefined): boolean {
  if (!viewer?.known || viewer.readOnly) return false;
  return viewer.role === 'admin';
}

export type FeatureConfirm = 'pending' | 'unconfirmed' | 'live' | 'off';

export type PublicRead =
  | { phase: 'pending' }
  | { phase: 'unconfirmed' }
  | { phase: 'ready'; version: number; liveFlags: Record<string, boolean> };

export function statusLabel(confirm: FeatureConfirm): 'On' | 'Off' | 'Pending' | 'Unconfirmed' {
  if (confirm === 'live') return 'On';
  if (confirm === 'off') return 'Off';
  if (confirm === 'pending') return 'Pending';
  return 'Unconfirmed';
}

export function interpretPublicPayload(status: number, body: unknown): PublicRead {
  if (status < 200 || status >= 300) return { phase: 'unconfirmed' };
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { phase: 'unconfirmed' };
  const row = body as { ok?: unknown; version?: unknown; liveFlags?: unknown };
  if (row.ok !== true || !Number.isInteger(row.version)) return { phase: 'unconfirmed' };
  if (!row.liveFlags || typeof row.liveFlags !== 'object' || Array.isArray(row.liveFlags)) {
    return { phase: 'unconfirmed' };
  }
  const source = row.liveFlags as Record<string, unknown>;
  const liveFlags: Record<string, boolean> = {};
  for (const feature of FEATURE_BOARD) {
    if (typeof source[feature.id] === 'boolean') liveFlags[feature.id] = source[feature.id] as boolean;
  }
  return { phase: 'ready', version: row.version as number, liveFlags };
}

export function confirmFeature(read: PublicRead, id: string): FeatureConfirm {
  if (read.phase === 'pending') return 'pending';
  if (read.phase !== 'ready') return 'unconfirmed';
  if (!(id in read.liveFlags)) return 'unconfirmed';
  return read.liveFlags[id] === true ? 'live' : 'off';
}

export function publicSiteControlUrl(now = Date.now()): string {
  return `/api/public/site-control?fresh=${now}`;
}

type BoardFetch = (input: string, init?: RequestInit) => Promise<Response>;

function browserInit(extra: Record<string, unknown> = {}): RequestInit {
  return { cache: 'no-store', credentials: 'same-origin', ...extra } as unknown as RequestInit;
}

export async function fetchPublicFeatureFlags(fetchImpl: BoardFetch, now = Date.now()): Promise<PublicRead> {
  try {
    const res = await fetchImpl(publicSiteControlUrl(now), browserInit());
    const body: unknown = await res.json().catch(() => null);
    return interpretPublicPayload(res.status, body);
  } catch {
    return { phase: 'unconfirmed' };
  }
}

export type BoardFeature = {
  id: string;
  label: string;
  audience: FeatureAudience;
  wave: number;
  registryStatus: string;
  storedEnabled: boolean;
  present: boolean;
};

export type BoardPayload = {
  version: number;
  features: BoardFeature[];
};

export async function fetchFeatureBoard(
  fetchImpl: BoardFetch,
): Promise<{ ok: true; board: BoardPayload } | { ok: false; error: string }> {
  try {
    const res = await fetchImpl('/api/platform/features', browserInit());
    const body: unknown = await res.json().catch(() => null);
    const message =
      body && typeof body === 'object' && typeof (body as { error?: unknown }).error === 'string'
        ? (body as { error: string }).error
        : 'The feature board could not be read.';
    if (!res.ok || !body || typeof body !== 'object') return { ok: false, error: message };
    const row = body as { ok?: unknown; version?: unknown; features?: unknown };
    if (row.ok !== true || !Number.isInteger(row.version) || !Array.isArray(row.features)) {
      return { ok: false, error: 'The feature board could not be read.' };
    }
    const byId = new Map<string, BoardFeature>();
    for (const item of row.features) {
      if (!item || typeof item !== 'object') continue;
      const feature = item as Record<string, unknown>;
      if (typeof feature.id !== 'string' || !isRegistryFeatureId(feature.id)) continue;
      const catalog = FEATURE_BOARD.find((entry) => entry.id === feature.id)!;
      byId.set(feature.id, {
        id: feature.id,
        label: typeof feature.label === 'string' && feature.label.trim() ? feature.label : catalog.label,
        audience: catalog.audience,
        wave: catalog.wave,
        registryStatus: typeof feature.registryStatus === 'string' ? feature.registryStatus : 'absent',
        storedEnabled: feature.storedEnabled === true,
        present: feature.present === true,
      });
    }
    if (byId.size !== FEATURE_BOARD.length) return { ok: false, error: 'The feature board did not list every feature.' };
    return {
      ok: true,
      board: {
        version: row.version as number,
        features: FEATURE_BOARD.map((entry) => byId.get(entry.id)!),
      },
    };
  } catch {
    return { ok: false, error: 'The feature board could not be read.' };
  }
}

export async function postFeatureToggle(
  fetchImpl: BoardFetch,
  input: { id: string; enabled: boolean; expectedVersion: number },
): Promise<{ ok: true; version: number } | { ok: false; status: number; error: string; version?: number }> {
  try {
    const res = await fetchImpl(
      '/api/platform/features',
      browserInit({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: input.id,
          enabled: input.enabled,
          expectedVersion: input.expectedVersion,
        }),
      }),
    );
    const body: unknown = await res.json().catch(() => null);
    const error =
      body && typeof body === 'object' && typeof (body as { error?: unknown }).error === 'string'
        ? (body as { error: string }).error
        : 'That switch did not save.';
    const version =
      body && typeof body === 'object' && Number.isInteger((body as { version?: unknown }).version)
        ? (body as { version: number }).version
        : undefined;
    if (!res.ok || !body || typeof body !== 'object' || (body as { ok?: unknown }).ok !== true || version === undefined) {
      return { ok: false, status: res.status, error, version };
    }
    return { ok: true, version };
  } catch {
    return { ok: false, status: 0, error: 'That switch did not save.' };
  }
}

export type BoardCounts = {
  total: number;
  live: number;
  off: number;
  pending: number;
  unconfirmed: number;
  guest: number;
  owner: number;
};

export function boardCounts(confirms: readonly FeatureConfirm[], audiences: readonly FeatureAudience[]): BoardCounts {
  const counts: BoardCounts = { total: confirms.length, live: 0, off: 0, pending: 0, unconfirmed: 0, guest: 0, owner: 0 };
  confirms.forEach((confirm, index) => {
    if (confirm === 'live') counts.live += 1;
    else if (confirm === 'off') counts.off += 1;
    else if (confirm === 'pending') counts.pending += 1;
    else counts.unconfirmed += 1;
    if (audiences[index] === 'guest') counts.guest += 1;
    else counts.owner += 1;
  });
  return counts;
}

export function countsLine(counts: BoardCounts): string {
  const waiting = counts.pending + counts.unconfirmed;
  const waitingLabel =
    counts.unconfirmed > 0 && counts.pending === 0
      ? `${counts.unconfirmed} unconfirmed`
      : counts.unconfirmed > 0
        ? `${waiting} waiting`
        : `${counts.pending} pending`;
  return `${counts.live} on · ${counts.off} off · ${waitingLabel} · ${counts.guest} guest · ${counts.owner} owner`;
}

export function nextSwitchIndex(current: number, length: number, key: string): number | null {
  if (length <= 0) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return length - 1;
  if (current < 0) return null;
  if (key === 'ArrowDown' || key === 'ArrowRight') return (current + 1) % length;
  if (key === 'ArrowUp' || key === 'ArrowLeft') return (current - 1 + length) % length;
  return null;
}

export function publicFlagOn(flags: Record<string, boolean> | null | undefined, id: string): boolean {
  return flags?.[id] === true;
}

export type ConfirmedPublic = { version: number; liveFlags: Record<string, boolean> };

export const FEATURE_FLAGS_EVENT = 'uml-public-features';

export function publishConfirmedFlags(detail: ConfirmedPublic): void {
  const scope = globalThis as unknown as {
    CustomEvent?: new (type: string, init: { detail: ConfirmedPublic }) => Event;
    dispatchEvent?: (event: Event) => boolean;
  };
  if (typeof scope.CustomEvent !== 'function' || typeof scope.dispatchEvent !== 'function') return;
  scope.dispatchEvent(new scope.CustomEvent(FEATURE_FLAGS_EVENT, { detail }));
}

/** Prefer the newer confirmed public read. A failed or in-flight read is simply not passed in. */
export function choosePublicFlags(
  site: { ok?: boolean; version?: number; liveFlags?: Record<string, boolean> | null } | null,
  board: ConfirmedPublic | null,
): Record<string, boolean> | null {
  const siteReady =
    site?.ok === true &&
    site.liveFlags &&
    typeof site.liveFlags === 'object' &&
    !Array.isArray(site.liveFlags) &&
    Number.isInteger(site.version)
      ? { version: site.version as number, liveFlags: site.liveFlags }
      : null;
  const boardReady =
    board && Number.isInteger(board.version) && board.liveFlags && typeof board.liveFlags === 'object' && !Array.isArray(board.liveFlags)
      ? board
      : null;
  if (boardReady && siteReady) return (siteReady.version > boardReady.version ? siteReady : boardReady).liveFlags;
  return boardReady?.liveFlags ?? siteReady?.liveFlags ?? null;
}

export function audienceLabel(feature: OwnerFeature): string {
  if (feature.audience === 'guest') return 'Guest';
  return feature.reachesGuest ? 'Owner · stay app' : 'Owner';
}
