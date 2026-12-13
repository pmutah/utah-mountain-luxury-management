/**
 * Turnover readiness, spa logs, consumable par levels, and maintenance tickets.
 *
 * Inspections cover the River House (whole house, main lodge, recreation wing, or garage suite),
 * the Ranch House, and the Lindon House. A read-only partner session passes `hideLindon` and
 * receives no Lindon rows. Entry credentials, network logins, and phone numbers are not stored.
 */
import { SLEEPS } from './house-stay';
import { RIVER_UNIT_DETAIL } from './river-units';

export const TURNOVER_STORAGE_KEY = 'uml-turnover-vault-v1';

export const TURNOVER_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type TurnoverHouseId = (typeof TURNOVER_HOUSES)[number];

export const RIVER_WINGS = ['whole', 'main', 'rec', 'garage'] as const;
export type RiverWing = (typeof RIVER_WINGS)[number];

export const HOUSE_LABEL: Record<TurnoverHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const WING_LABEL: Record<RiverWing, string> = {
  whole: 'Whole house',
  main: 'Main lodge',
  rec: 'Rec wing',
  garage: 'Garage suite',
};

/**
 * Amenities the listings actually publish.
 * River: hot tub, barrel sauna, and a wood fire pit on the river.
 * Ranch: hot tub and a gas fire pit. No sauna.
 * Lindon: no hot tub, no sauna, and no firewood stock.
 */
export const HOUSE_AMENITIES: Record<
  TurnoverHouseId,
  { hotTub: boolean; sauna: boolean; woodFire: boolean; gasFirePit: boolean }
> = {
  river: { hotTub: true, sauna: true, woodFire: true, gasFirePit: false },
  ranch: { hotTub: true, sauna: false, woodFire: false, gasFirePit: true },
  lindon: { hotTub: false, sauna: false, woodFire: false, gasFirePit: false },
};

export const HOT_TUB_TEMP_F = { min: 100, max: 104 } as const;
export const HOT_TUB_PH = { min: 7.2, max: 7.8 } as const;
export const SPA_SANITIZER_PPM = { min: 3, max: 5 } as const;
export const SAUNA_TEMP_F = { min: 160, max: 190 } as const;

export const CRITICAL_WEIGHT = 3;
export const STANDARD_WEIGHT = 1;

export type CheckKind =
  | 'hot_tub_temp'
  | 'hot_tub_balance'
  | 'sauna_ready'
  | 'lock_battery'
  | 'walkway_clear'
  | 'wing_divider'
  | 'room_reset';

export type ChecklistItem = {
  id: string;
  house: TurnoverHouseId;
  wing: RiverWing;
  room: string;
  label: string;
  kind: CheckKind;
  critical: boolean;
};

export type CheckStatus = 'pass' | 'fail';

export type CheckMark = {
  itemId: string;
  status: CheckStatus;
  at: string;
  note: string;
};

export type ItemView = ChecklistItem & { status: CheckStatus | 'pending' };

export type ReadinessReport = {
  house: TurnoverHouseId;
  wing: RiverWing;
  score: number;
  readyForCheckIn: boolean;
  passed: number;
  total: number;
  missingCritical: ChecklistItem[];
  items: ItemView[];
};

export type HiddenReport = { hidden: true };

export type SpaAmenity = 'hot_tub' | 'sauna';
export type SpaSanitizer = 'bromine' | 'chlorine';

export type SpaWaterLog = {
  id: string;
  house: TurnoverHouseId;
  wing: RiverWing;
  amenity: SpaAmenity;
  at: string;
  tempF: number;
  ph: number | null;
  sanitizer: SpaSanitizer | null;
  sanitizerPpm: number | null;
  ok: boolean;
  note: string;
};

export type WaterCheckRefusal = 'hidden' | 'no_hot_tub' | 'no_sauna' | 'chemistry_not_applicable' | 'invalid_temp';

export type WaterDraft = {
  id?: string;
  house: TurnoverHouseId;
  wing?: RiverWing;
  amenity: SpaAmenity;
  at?: string;
  tempF: number;
  ph?: number | null;
  sanitizer?: SpaSanitizer | null;
  sanitizerPpm?: number | null;
  note?: string;
};

export const CONSUMABLE_KINDS = ['coffee', 'paper_goods', 'firewood', 'spa_bromine', 'spa_chlorine', 'linens'] as const;
export type ConsumableKind = (typeof CONSUMABLE_KINDS)[number];

export const CONSUMABLE_LABEL: Record<ConsumableKind, string> = {
  coffee: 'Coffee',
  paper_goods: 'Paper goods',
  firewood: 'Firewood',
  spa_bromine: 'Spa bromine',
  spa_chlorine: 'Spa chlorine',
  linens: 'Linens',
};

export type ConsumableSpec = {
  kind: ConsumableKind;
  house: TurnoverHouseId;
  wing: RiverWing;
  par: number;
  unit: string;
  label: string;
};

export type ConsumableCount = {
  kind: ConsumableKind;
  house: TurnoverHouseId;
  wing: RiverWing;
  onHand: number;
};

export type ReorderAlert = ConsumableSpec & { onHand: number; shortfall: number };

export const TICKET_PRIORITIES = ['P0_safety', 'P1_guest_impact', 'P2_preventive'] as const;
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export const TICKET_STATUSES = ['open', 'triaged', 'dispatched', 'closed'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const VENDOR_TRADES = ['spa', 'locks', 'snow', 'plumbing', 'electrical', 'hvac', 'appliance', 'general'] as const;
export type VendorTrade = (typeof VENDOR_TRADES)[number];

export const PRIORITY_LABEL: Record<TicketPriority, string> = {
  P0_safety: 'P0 safety',
  P1_guest_impact: 'P1 guest impact',
  P2_preventive: 'P2 preventive',
};

export const TRADE_LABEL: Record<VendorTrade, string> = {
  spa: 'Spa',
  locks: 'Locks',
  snow: 'Snow',
  plumbing: 'Plumbing',
  electrical: 'Electrical',
  hvac: 'HVAC',
  appliance: 'Appliance',
  general: 'General',
};

export const STATUS_LABEL: Record<TicketStatus, string> = {
  open: 'Open',
  triaged: 'Triaged',
  dispatched: 'Dispatched',
  closed: 'Closed',
};

export type DispatchStep = { id: string; label: string; done: boolean };

export type MaintenanceTicket = {
  id: string;
  house: TurnoverHouseId;
  wing: RiverWing;
  priority: TicketPriority;
  status: TicketStatus;
  trade: VendorTrade;
  room: string;
  title: string;
  detail: string;
  openedAt: string;
  dispatch: DispatchStep[];
};

export type TurnoverVaultState = {
  version: 1;
  checks: CheckMark[];
  waterLogs: SpaWaterLog[];
  counts: ConsumableCount[];
  tickets: MaintenanceTicket[];
};

export type KeyValueStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export type VaultOptions = {
  hideLindon?: boolean;
  house?: TurnoverHouseId | 'all';
  wing?: RiverWing | 'all';
};

type Seed = {
  id: string;
  house: TurnoverHouseId;
  wings: readonly RiverWing[];
  room: string;
  label: string;
  kind: CheckKind;
  critical: boolean;
};

const SEEDS: readonly Seed[] = [
  { id: 'river-great-room', house: 'river', wings: ['whole', 'main'], room: 'Great room', label: 'Great room and fireplace screen reset', kind: 'room_reset', critical: false },
  { id: 'river-main-kitchen', house: 'river', wings: ['whole', 'main'], room: 'Main kitchen', label: 'Main kitchen and dining reset', kind: 'room_reset', critical: false },
  { id: 'river-main-beds', house: 'river', wings: ['whole', 'main'], room: 'Main lodge bedrooms', label: 'Main lodge beds made and linens set', kind: 'room_reset', critical: false },
  { id: 'river-main-baths', house: 'river', wings: ['whole', 'main'], room: 'Main lodge baths', label: 'Main lodge baths reset', kind: 'room_reset', critical: false },
  { id: 'river-rec-room', house: 'river', wings: ['whole', 'rec'], room: 'Recreation room', label: 'Recreation room reset', kind: 'room_reset', critical: false },
  { id: 'river-rec-kitchen', house: 'river', wings: ['whole', 'rec'], room: 'Recreation kitchen', label: 'Second kitchen reset', kind: 'room_reset', critical: false },
  { id: 'river-rec-beds', house: 'river', wings: ['whole', 'rec'], room: 'Recreation wing bedrooms', label: 'Recreation wing beds made and linens set', kind: 'room_reset', critical: false },
  { id: 'river-rec-baths', house: 'river', wings: ['whole', 'rec'], room: 'Recreation wing baths', label: 'Recreation wing baths reset', kind: 'room_reset', critical: false },
  { id: 'river-garage-suite', house: 'river', wings: ['whole', 'garage'], room: 'Garage suite', label: 'Garage suite bedroom and bath reset', kind: 'room_reset', critical: false },
  { id: 'river-game-garage', house: 'river', wings: ['whole', 'garage'], room: 'Game garage', label: 'Heated game garage reset', kind: 'room_reset', critical: false },
  { id: 'river-hot-tub-temp', house: 'river', wings: ['whole', 'main'], room: 'Hot tub', label: 'Hot tub temperature in the guest range', kind: 'hot_tub_temp', critical: true },
  { id: 'river-hot-tub-balance', house: 'river', wings: ['whole', 'main'], room: 'Hot tub', label: 'Hot tub water balance', kind: 'hot_tub_balance', critical: true },
  { id: 'river-sauna', house: 'river', wings: ['whole', 'main'], room: 'Barrel sauna', label: 'Barrel sauna heater and benches ready', kind: 'sauna_ready', critical: true },
  { id: 'river-fire-pit', house: 'river', wings: ['whole', 'main'], room: 'Fire pit', label: 'Fire pit area clear', kind: 'room_reset', critical: false },
  { id: 'river-lock-main', house: 'river', wings: ['whole', 'main'], room: 'Main lodge entry', label: 'Smart lock battery checked', kind: 'lock_battery', critical: true },
  { id: 'river-lock-rec', house: 'river', wings: ['whole', 'rec'], room: 'Recreation wing entry', label: 'Smart lock battery checked', kind: 'lock_battery', critical: true },
  { id: 'river-lock-garage', house: 'river', wings: ['whole', 'garage'], room: 'Garage suite entry', label: 'Smart lock battery checked', kind: 'lock_battery', critical: true },
  { id: 'river-walk-main', house: 'river', wings: ['whole', 'main'], room: 'Main lodge walkway', label: 'Snow and ice cleared from the walkway', kind: 'walkway_clear', critical: true },
  { id: 'river-walk-rec', house: 'river', wings: ['whole', 'rec'], room: 'Recreation wing walkway', label: 'Snow and ice cleared from the walkway', kind: 'walkway_clear', critical: true },
  { id: 'river-walk-garage', house: 'river', wings: ['whole', 'garage'], room: 'Garage suite walkway', label: 'Snow and ice cleared from the walkway', kind: 'walkway_clear', critical: true },
  { id: 'river-divider-whole', house: 'river', wings: ['whole'], room: 'Wing divider', label: 'Divider locks set so the whole house is open to this stay', kind: 'wing_divider', critical: true },
  { id: 'river-divider-main', house: 'river', wings: ['main'], room: 'Wing divider', label: 'Divider lock secured against the other River wings', kind: 'wing_divider', critical: true },
  { id: 'river-divider-rec', house: 'river', wings: ['rec'], room: 'Wing divider', label: 'Divider lock secured against the other River wings', kind: 'wing_divider', critical: true },
  { id: 'river-divider-garage', house: 'river', wings: ['garage'], room: 'Wing divider', label: 'Divider lock secured against the other River wings', kind: 'wing_divider', critical: true },
  { id: 'ranch-living', house: 'ranch', wings: ['whole'], room: 'Main level', label: 'Living room, kitchen, and dining reset', kind: 'room_reset', critical: false },
  { id: 'ranch-upper', house: 'ranch', wings: ['whole'], room: 'Upper level', label: 'Upper bedrooms made and linens set', kind: 'room_reset', critical: false },
  { id: 'ranch-lower', house: 'ranch', wings: ['whole'], room: 'Lower level', label: 'Game room and lower bedrooms reset', kind: 'room_reset', critical: false },
  { id: 'ranch-casita', house: 'ranch', wings: ['whole'], room: 'Casita', label: 'Casita bedroom, bath, and kitchenette reset', kind: 'room_reset', critical: false },
  { id: 'ranch-baths', house: 'ranch', wings: ['whole'], room: 'Baths', label: 'Baths reset', kind: 'room_reset', critical: false },
  { id: 'ranch-hot-tub-temp', house: 'ranch', wings: ['whole'], room: 'Hot tub', label: 'Hot tub temperature in the guest range', kind: 'hot_tub_temp', critical: true },
  { id: 'ranch-hot-tub-balance', house: 'ranch', wings: ['whole'], room: 'Hot tub', label: 'Hot tub water balance', kind: 'hot_tub_balance', critical: true },
  { id: 'ranch-fire-pit', house: 'ranch', wings: ['whole'], room: 'Pergola', label: 'Gas fire pit area clear under the pergola', kind: 'room_reset', critical: false },
  { id: 'ranch-lock', house: 'ranch', wings: ['whole'], room: 'Entry', label: 'Smart lock battery checked', kind: 'lock_battery', critical: true },
  { id: 'ranch-walk', house: 'ranch', wings: ['whole'], room: 'Walkway', label: 'Snow and ice cleared from the walkway', kind: 'walkway_clear', critical: true },
  { id: 'lindon-living', house: 'lindon', wings: ['whole'], room: 'Living room', label: 'Living room and stone fireplace reset', kind: 'room_reset', critical: false },
  { id: 'lindon-kitchen', house: 'lindon', wings: ['whole'], room: 'Kitchen', label: 'Kitchen reset', kind: 'room_reset', critical: false },
  { id: 'lindon-beds', house: 'lindon', wings: ['whole'], room: 'Bedrooms', label: 'Bedrooms made and linens set', kind: 'room_reset', critical: false },
  { id: 'lindon-suite', house: 'lindon', wings: ['whole'], room: 'Downstairs suite', label: 'Downstairs suite reset', kind: 'room_reset', critical: false },
  { id: 'lindon-baths', house: 'lindon', wings: ['whole'], room: 'Baths', label: 'Both baths reset', kind: 'room_reset', critical: false },
  { id: 'lindon-lock', house: 'lindon', wings: ['whole'], room: 'Entry', label: 'Smart lock battery checked', kind: 'lock_battery', critical: true },
  { id: 'lindon-walk', house: 'lindon', wings: ['whole'], room: 'Porch', label: 'Snow and ice cleared from the walk and porch', kind: 'walkway_clear', critical: true },
];

const LINDON_ITEM_IDS = new Set(SEEDS.filter((seed) => seed.house === 'lindon').map((seed) => seed.id));

type Stock = { kind: ConsumableKind; house: TurnoverHouseId; wing: RiverWing; par: number; unit: string };

function riverUnitSleeps(id: 'main-lodge' | 'recreation-wing' | 'garage-suite'): number {
  const unit = RIVER_UNIT_DETAIL.find((row) => row.id === id);
  return unit ? unit.sleeps : 0;
}

function linenPar(house: TurnoverHouseId, wing: RiverWing): number {
  if (house === 'ranch') return SLEEPS.ranch;
  if (house === 'lindon') return SLEEPS.lindon;
  if (wing === 'main') return riverUnitSleeps('main-lodge');
  if (wing === 'rec') return riverUnitSleeps('recreation-wing');
  if (wing === 'garage') return riverUnitSleeps('garage-suite');
  return SLEEPS.river;
}

function stockRows(): Stock[] {
  const coffee: Array<[TurnoverHouseId, RiverWing, number]> = [
    ['river', 'whole', 6],
    ['river', 'main', 3],
    ['river', 'rec', 2],
    ['river', 'garage', 1],
    ['ranch', 'whole', 4],
    ['lindon', 'whole', 2],
  ];
  const paper: Array<[TurnoverHouseId, RiverWing, number]> = [
    ['river', 'whole', 12],
    ['river', 'main', 6],
    ['river', 'rec', 4],
    ['river', 'garage', 2],
    ['ranch', 'whole', 8],
    ['lindon', 'whole', 4],
  ];
  const rows: Stock[] = [];
  for (const [house, wing, par] of coffee) rows.push({ kind: 'coffee', house, wing, par, unit: 'bags' });
  for (const [house, wing, par] of paper) rows.push({ kind: 'paper_goods', house, wing, par, unit: 'packs' });
  for (const house of TURNOVER_HOUSES) {
    const wings: readonly RiverWing[] = house === 'river' ? RIVER_WINGS : ['whole'];
    for (const wing of wings) {
      rows.push({ kind: 'linens', house, wing, par: linenPar(house, wing), unit: 'sets' });
      if (HOUSE_AMENITIES[house].woodFire && (wing === 'whole' || wing === 'main')) {
        rows.push({ kind: 'firewood', house, wing, par: wing === 'whole' ? 6 : 4, unit: 'bundles' });
      }
      const hasTub = SEEDS.some((seed) => seed.house === house && seed.wings.includes(wing) && seed.kind === 'hot_tub_temp');
      if (hasTub) {
        const par = house === 'river' && wing === 'whole' ? 2 : 1;
        rows.push({ kind: 'spa_bromine', house, wing, par, unit: 'lb' });
        rows.push({ kind: 'spa_chlorine', house, wing, par, unit: 'lb' });
      }
    }
  }
  return rows;
}

const STOCK = stockRows();

export function isTurnoverHouse(value: unknown): value is TurnoverHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

export function isRiverWing(value: unknown): value is RiverWing {
  return value === 'whole' || value === 'main' || value === 'rec' || value === 'garage';
}

export function visibleHouses(hideLindon?: boolean): TurnoverHouseId[] {
  return hideLindon ? ['river', 'ranch'] : [...TURNOVER_HOUSES];
}

/** Ranch and Lindon have no bookable wings. A River wing is kept as given. */
export function scopeResolution(
  house: TurnoverHouseId,
  wing?: RiverWing,
): { house: TurnoverHouseId; wing: RiverWing; wingHonored: boolean } {
  if (house !== 'river') return { house, wing: 'whole', wingHonored: false };
  if (wing && isRiverWing(wing)) return { house, wing, wingHonored: true };
  return { house, wing: 'whole', wingHonored: true };
}

export function visibleScopes(opts?: VaultOptions): Array<{ house: TurnoverHouseId; wing: RiverWing }> {
  const houses = (opts?.house && opts.house !== 'all' ? [opts.house] : [...TURNOVER_HOUSES]).filter(
    (house) => !(opts?.hideLindon && house === 'lindon'),
  );
  const wing = opts?.wing ?? 'all';
  const scopes: Array<{ house: TurnoverHouseId; wing: RiverWing }> = [];
  for (const house of houses) {
    if (house === 'river') {
      const wings = wing === 'all' ? RIVER_WINGS : [wing];
      for (const item of wings) scopes.push({ house, wing: item });
      continue;
    }
    if (wing === 'all' || wing === 'whole') scopes.push({ house, wing: 'whole' });
  }
  return scopes;
}

export function checklist(house: TurnoverHouseId, wing?: RiverWing, opts?: { hideLindon?: boolean }): ChecklistItem[] {
  if (opts?.hideLindon && house === 'lindon') return [];
  const scope = scopeResolution(house, wing);
  return SEEDS.filter((seed) => seed.house === scope.house && seed.wings.includes(scope.wing)).map((seed) => ({
    id: seed.id,
    house: scope.house,
    wing: scope.wing,
    room: seed.room,
    label: seed.label,
    kind: seed.kind,
    critical: seed.critical,
  }));
}

export function groupByRoom<T extends { room: string }>(items: readonly T[]): Array<{ room: string; items: T[] }> {
  const groups: Array<{ room: string; items: T[] }> = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.room === item.room) last.items.push(item);
    else groups.push({ room: item.room, items: [item] });
  }
  return groups;
}

export function spaAmenitiesFor(house: TurnoverHouseId, wing?: RiverWing): SpaAmenity[] {
  const items = checklist(house, wing);
  const amenities: SpaAmenity[] = [];
  if (items.some((item) => item.kind === 'hot_tub_temp')) amenities.push('hot_tub');
  if (items.some((item) => item.kind === 'sauna_ready')) amenities.push('sauna');
  return amenities;
}

export function isHidden(report: ReadinessReport | HiddenReport): report is HiddenReport {
  return 'hidden' in report && report.hidden === true;
}

export function latestMark(marks: readonly CheckMark[], itemId: string): CheckMark | undefined {
  let found: CheckMark | undefined;
  for (const mark of marks) {
    if (mark.itemId !== itemId) continue;
    if (!found || mark.at >= found.at) found = mark;
  }
  return found;
}

export function readiness(
  marks: readonly CheckMark[],
  house: TurnoverHouseId,
  wing?: RiverWing,
  opts?: { hideLindon?: boolean },
): ReadinessReport | HiddenReport {
  if (opts?.hideLindon && house === 'lindon') return { hidden: true };
  const items = checklist(house, wing);
  const scope = scopeResolution(house, wing);
  let earned = 0;
  let possible = 0;
  let passed = 0;
  const viewed: ItemView[] = items.map((item) => {
    const mark = latestMark(marks, item.id);
    const status = mark?.status ?? 'pending';
    const weight = item.critical ? CRITICAL_WEIGHT : STANDARD_WEIGHT;
    possible += weight;
    if (status === 'pass') {
      earned += weight;
      passed += 1;
    }
    return { ...item, status };
  });
  const raw = possible === 0 ? 100 : Math.round((earned / possible) * 100);
  const score = Math.min(100, Math.max(0, raw));
  const missingCritical = viewed.filter((item) => item.critical && item.status !== 'pass');
  return {
    house: scope.house,
    wing: scope.wing,
    score,
    readyForCheckIn: missingCritical.length === 0,
    passed,
    total: viewed.length,
    missingCritical,
    items: viewed,
  };
}

export function readinessBoard(marks: readonly CheckMark[], opts?: VaultOptions): ReadinessReport[] {
  const reports: ReadinessReport[] = [];
  for (const scope of visibleScopes(opts)) {
    const report = readiness(marks, scope.house, scope.wing, opts);
    if (!isHidden(report)) reports.push(report);
  }
  return reports;
}

function clip(value: string, max: number): string {
  return value.trim().slice(0, max);
}

function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function setCheckStatus(
  state: TurnoverVaultState,
  itemId: string,
  status: CheckStatus | 'clear',
  at = new Date().toISOString(),
  opts?: { hideLindon?: boolean },
): TurnoverVaultState {
  if (opts?.hideLindon && LINDON_ITEM_IDS.has(itemId)) return state;
  const checks = state.checks.filter((mark) => mark.itemId !== itemId);
  if (status === 'clear') return { ...state, checks };
  return { ...state, checks: [...checks, { itemId, status, at, note: '' }] };
}

export function assessSpaLog(log: Pick<SpaWaterLog, 'amenity' | 'tempF' | 'ph' | 'sanitizer' | 'sanitizerPpm'>): {
  tempOk: boolean;
  balanceOk: boolean;
  ready: boolean;
} {
  if (log.amenity === 'sauna') {
    const tempOk = log.tempF >= SAUNA_TEMP_F.min && log.tempF <= SAUNA_TEMP_F.max;
    const dry = log.ph == null && log.sanitizer == null && log.sanitizerPpm == null;
    return { tempOk, balanceOk: false, ready: tempOk && dry };
  }
  const tempOk = log.tempF >= HOT_TUB_TEMP_F.min && log.tempF <= HOT_TUB_TEMP_F.max;
  const balanceOk =
    log.ph != null &&
    log.ph >= HOT_TUB_PH.min &&
    log.ph <= HOT_TUB_PH.max &&
    (log.sanitizer === 'bromine' || log.sanitizer === 'chlorine') &&
    log.sanitizerPpm != null &&
    log.sanitizerPpm >= SPA_SANITIZER_PPM.min &&
    log.sanitizerPpm <= SPA_SANITIZER_PPM.max;
  return { tempOk, balanceOk, ready: tempOk && balanceOk };
}

function tempRecordable(amenity: SpaAmenity, tempF: number): boolean {
  if (!Number.isFinite(tempF)) return false;
  if (amenity === 'hot_tub') return tempF >= 40 && tempF <= 110;
  return tempF >= 70 && tempF <= 220;
}

export function interpretWaterCheck(
  draft: WaterDraft,
  opts?: { hideLindon?: boolean },
): { ok: true; log: SpaWaterLog } | { ok: false; reason: WaterCheckRefusal } {
  if (opts?.hideLindon && draft.house === 'lindon') return { ok: false, reason: 'hidden' };
  const scope = scopeResolution(draft.house, draft.wing);
  const amenities = spaAmenitiesFor(scope.house, scope.wing);
  if (draft.amenity === 'sauna' && !amenities.includes('sauna')) return { ok: false, reason: 'no_sauna' };
  if (draft.amenity === 'hot_tub' && !amenities.includes('hot_tub')) return { ok: false, reason: 'no_hot_tub' };
  const ph = draft.ph ?? null;
  const sanitizer = draft.sanitizer ?? null;
  const sanitizerPpm = draft.sanitizerPpm ?? null;
  if (draft.amenity === 'sauna' && (ph != null || sanitizer != null || sanitizerPpm != null)) {
    return { ok: false, reason: 'chemistry_not_applicable' };
  }
  if (!tempRecordable(draft.amenity, draft.tempF)) return { ok: false, reason: 'invalid_temp' };
  const log: SpaWaterLog = {
    id: draft.id && draft.id.trim() ? clip(draft.id, 80) : newId(),
    house: scope.house,
    wing: scope.wing,
    amenity: draft.amenity,
    at: draft.at && draft.at.trim() ? draft.at : new Date().toISOString(),
    tempF: draft.tempF,
    ph: draft.amenity === 'sauna' ? null : ph,
    sanitizer: draft.amenity === 'sauna' ? null : sanitizer,
    sanitizerPpm: draft.amenity === 'sauna' ? null : sanitizerPpm,
    ok: false,
    note: clip(draft.note ?? '', 500),
  };
  log.ok = assessSpaLog(log).ready;
  return { ok: true, log };
}

export function applyWaterLog(
  state: TurnoverVaultState,
  log: SpaWaterLog,
  opts?: { hideLindon?: boolean },
): TurnoverVaultState {
  if (opts?.hideLindon && log.house === 'lindon') return state;
  if (!spaAmenitiesFor(log.house, log.wing).includes(log.amenity)) return state;
  const assessed = assessSpaLog(log);
  const items = checklist(log.house, log.wing);
  let checks = state.checks;
  const write = (kind: CheckKind, pass: boolean) => {
    const item = items.find((row) => row.kind === kind);
    if (!item) return;
    checks = checks.filter((mark) => mark.itemId !== item.id);
    checks = [...checks, { itemId: item.id, status: pass ? 'pass' : 'fail', at: log.at, note: '' }];
  };
  if (log.amenity === 'hot_tub') {
    write('hot_tub_temp', assessed.tempOk);
    write('hot_tub_balance', assessed.balanceOk);
  } else {
    write('sauna_ready', assessed.tempOk);
  }
  return {
    ...state,
    checks,
    waterLogs: [...state.waterLogs.filter((row) => row.id !== log.id), log],
  };
}

function toSpec(row: Stock): ConsumableSpec {
  return { ...row, label: CONSUMABLE_LABEL[row.kind] };
}

export function consumableCatalog(opts?: VaultOptions): ConsumableSpec[] {
  const scopes = new Set(visibleScopes(opts).map((scope) => `${scope.house}:${scope.wing}`));
  return STOCK.filter((row) => {
    if (opts?.hideLindon && row.house === 'lindon') return false;
    if (opts?.house || opts?.wing) return scopes.has(`${row.house}:${row.wing}`);
    return true;
  }).map(toSpec);
}

export function countsAtPar(opts?: VaultOptions): ConsumableCount[] {
  return consumableCatalog(opts).map((spec) => ({
    kind: spec.kind,
    house: spec.house,
    wing: spec.wing,
    onHand: spec.par,
  }));
}

export function reorderAlerts(counts: readonly ConsumableCount[], opts?: VaultOptions): ReorderAlert[] {
  const alerts: ReorderAlert[] = [];
  for (const spec of consumableCatalog(opts)) {
    const found = counts.find((row) => row.kind === spec.kind && row.house === spec.house && row.wing === spec.wing);
    const onHand = found && Number.isFinite(found.onHand) ? Math.max(0, found.onHand) : 0;
    if (onHand >= spec.par) continue;
    alerts.push({ ...spec, onHand, shortfall: spec.par - onHand });
  }
  return alerts;
}

export function setOnHand(
  state: TurnoverVaultState,
  input: { kind: ConsumableKind; house: TurnoverHouseId; wing: RiverWing; onHand: number },
  opts?: { hideLindon?: boolean },
): TurnoverVaultState {
  if (opts?.hideLindon && input.house === 'lindon') return state;
  const scope = scopeResolution(input.house, input.wing);
  const allowed = consumableCatalog({ house: scope.house, wing: scope.wing }).some((spec) => spec.kind === input.kind);
  if (!allowed || !Number.isFinite(input.onHand)) return state;
  const onHand = Math.min(9999, Math.max(0, Math.round(input.onHand)));
  const next: ConsumableCount = { kind: input.kind, house: scope.house, wing: scope.wing, onHand };
  const counts = state.counts.filter((row) => !(row.kind === next.kind && row.house === next.house && row.wing === next.wing));
  return { ...state, counts: [...counts, next] };
}

const TRADE_STEP: Record<VendorTrade, DispatchStep> = {
  spa: { id: 'spa-retest', label: 'Retest hot tub temperature and water balance before the next check-in', done: false },
  locks: { id: 'lock-retest', label: 'Retest the smart lock battery and confirm the lock operates', done: false },
  snow: { id: 'snow-retest', label: 'Confirm the entry walkway is clear of snow and ice', done: false },
  plumbing: { id: 'plumb-retest', label: 'Confirm the fixture runs and the work area is dry', done: false },
  electrical: { id: 'elec-retest', label: 'Confirm power is restored and the device is safe to use', done: false },
  hvac: { id: 'hvac-retest', label: 'Confirm the room holds a comfortable temperature', done: false },
  appliance: { id: 'appliance-retest', label: 'Confirm the appliance completes a cycle', done: false },
  general: { id: 'general-retest', label: 'Walk the room and confirm the repair holds', done: false },
};

export function dispatchChecklist(priority: TicketPriority, trade: VendorTrade): DispatchStep[] {
  const tradeStep = { ...TRADE_STEP[trade] };
  if (priority === 'P0_safety') {
    return [
      { id: 'contain', label: 'Block guest use of the affected room until the repair is verified', done: false },
      { id: 'stable', label: 'Confirm the hazard is stable and the area is marked', done: false },
      { id: 'trade', label: 'Assign the matching trade and record the visit window on this ticket', done: false },
      tradeStep,
      { id: 'recheck', label: 'Re-run the critical readiness check before check-in', done: false },
      { id: 'hold-close', label: 'Keep the ticket open until that check passes', done: false },
    ];
  }
  if (priority === 'P1_guest_impact') {
    return [
      { id: 'impact', label: 'Name the guest-facing impact on this ticket', done: false },
      { id: 'schedule', label: 'Schedule the repair before check-in', done: false },
      { id: 'parts', label: 'Confirm parts are on hand', done: false },
      tradeStep,
      { id: 'walk', label: 'Walk the room after the repair', done: false },
    ];
  }
  return [
    { id: 'park', label: 'Park the work on the next turnover', done: false },
    { id: 'wait', label: 'Confirm check-in can proceed without this repair', done: false },
    tradeStep,
    { id: 'cycle', label: 'Close it on the preventive cycle', done: false },
  ];
}

export function createTicket(
  input: {
    id?: string;
    house: TurnoverHouseId;
    wing?: RiverWing;
    priority: TicketPriority;
    trade: VendorTrade;
    room?: string;
    title: string;
    detail?: string;
    at?: string;
  },
  opts?: { hideLindon?: boolean },
): { ok: true; ticket: MaintenanceTicket } | { ok: false; reason: 'hidden' | 'empty_title' } {
  if (opts?.hideLindon && input.house === 'lindon') return { ok: false, reason: 'hidden' };
  const title = clip(input.title, 140);
  if (!title) return { ok: false, reason: 'empty_title' };
  const scope = scopeResolution(input.house, input.wing);
  return {
    ok: true,
    ticket: {
      id: input.id && input.id.trim() ? clip(input.id, 80) : newId(),
      house: scope.house,
      wing: scope.wing,
      priority: input.priority,
      status: 'open',
      trade: input.trade,
      room: clip(input.room ?? '', 80) || 'House',
      title,
      detail: clip(input.detail ?? '', 1000),
      openedAt: input.at && input.at.trim() ? input.at : new Date().toISOString(),
      dispatch: dispatchChecklist(input.priority, input.trade),
    },
  };
}

export function addTicket(
  state: TurnoverVaultState,
  ticket: MaintenanceTicket,
  opts?: { hideLindon?: boolean },
): TurnoverVaultState {
  if (opts?.hideLindon && ticket.house === 'lindon') return state;
  const tickets = state.tickets.filter((row) => row.id !== ticket.id);
  return { ...state, tickets: [...tickets, ticket] };
}

export function updateTicket(
  state: TurnoverVaultState,
  id: string,
  patch: { status?: TicketStatus; priority?: TicketPriority; stepId?: string },
  opts?: { hideLindon?: boolean },
): TurnoverVaultState {
  return {
    ...state,
    tickets: state.tickets.map((ticket) => {
      if (ticket.id !== id) return ticket;
      if (opts?.hideLindon && ticket.house === 'lindon') return ticket;
      let next = ticket;
      if (patch.priority && patch.priority !== ticket.priority) {
        const done = new Set(ticket.dispatch.filter((step) => step.done).map((step) => step.id));
        next = {
          ...next,
          priority: patch.priority,
          dispatch: dispatchChecklist(patch.priority, ticket.trade).map((step) => ({ ...step, done: done.has(step.id) })),
        };
      }
      if (patch.status && (patch.status !== 'closed' || ticketReadyToClose(next))) next = { ...next, status: patch.status };
      if (patch.stepId) {
        next = {
          ...next,
          dispatch: next.dispatch.map((step) => (step.id === patch.stepId ? { ...step, done: !step.done } : step)),
        };
      }
      return next;
    }),
  };
}

export function ticketReadyToClose(ticket: MaintenanceTicket): boolean {
  if (ticket.priority !== 'P0_safety') return true;
  return ticket.dispatch.every((step) => step.done);
}

export function sortTickets(tickets: readonly MaintenanceTicket[]): MaintenanceTicket[] {
  const rank: Record<TicketPriority, number> = { P0_safety: 0, P1_guest_impact: 1, P2_preventive: 2 };
  return [...tickets].sort((a, b) => rank[a.priority] - rank[b.priority] || a.openedAt.localeCompare(b.openedAt) || a.id.localeCompare(b.id));
}

export function ticketsInScopes(
  tickets: readonly MaintenanceTicket[],
  scopes: readonly { house: TurnoverHouseId; wing: RiverWing }[],
): MaintenanceTicket[] {
  const keys = new Set(scopes.map((scope) => `${scope.house}:${scope.wing}`));
  return sortTickets(tickets.filter((ticket) => keys.has(`${ticket.house}:${ticket.wing}`)));
}

function isLindonMark(mark: CheckMark): boolean {
  return LINDON_ITEM_IDS.has(mark.itemId) || mark.itemId.startsWith('lindon-');
}

export function projectVault(state: TurnoverVaultState, opts?: { hideLindon?: boolean }): TurnoverVaultState {
  if (!opts?.hideLindon) return state;
  return {
    version: 1,
    checks: state.checks.filter((mark) => !isLindonMark(mark)),
    waterLogs: state.waterLogs.filter((row) => row.house !== 'lindon'),
    counts: state.counts.filter((row) => row.house !== 'lindon'),
    tickets: state.tickets.filter((row) => row.house !== 'lindon'),
  };
}

export function emptyVault(): TurnoverVaultState {
  return { version: 1, checks: [], waterLogs: [], counts: countsAtPar(), tickets: [] };
}

export function exportVaultJson(state: TurnoverVaultState, opts?: { hideLindon?: boolean }): string {
  return JSON.stringify(projectVault(state, opts), null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isSanitizer(value: unknown): value is SpaSanitizer {
  return value === 'bromine' || value === 'chlorine';
}

function parseMark(value: unknown): CheckMark | null {
  if (!isRecord(value)) return null;
  if (typeof value.itemId !== 'string' || !value.itemId.trim()) return null;
  if (value.status !== 'pass' && value.status !== 'fail') return null;
  if (typeof value.at !== 'string' || !value.at.trim()) return null;
  return { itemId: value.itemId, status: value.status, at: value.at, note: typeof value.note === 'string' ? clip(value.note, 500) : '' };
}

function parseLog(value: unknown): SpaWaterLog | null {
  if (!isRecord(value)) return null;
  if (!isTurnoverHouse(value.house) || !isRiverWing(value.wing)) return null;
  if (value.amenity !== 'hot_tub' && value.amenity !== 'sauna') return null;
  if (typeof value.tempF !== 'number' || !Number.isFinite(value.tempF)) return null;
  if (typeof value.id !== 'string' || typeof value.at !== 'string') return null;
  const ph = value.ph == null ? null : typeof value.ph === 'number' && Number.isFinite(value.ph) ? value.ph : null;
  const sanitizer = value.sanitizer == null ? null : isSanitizer(value.sanitizer) ? value.sanitizer : null;
  const sanitizerPpm =
    value.sanitizerPpm == null ? null : typeof value.sanitizerPpm === 'number' && Number.isFinite(value.sanitizerPpm) ? value.sanitizerPpm : null;
  const log: SpaWaterLog = {
    id: clip(value.id, 80),
    house: value.house,
    wing: value.wing,
    amenity: value.amenity,
    at: value.at,
    tempF: value.tempF,
    ph,
    sanitizer,
    sanitizerPpm,
    ok: false,
    note: typeof value.note === 'string' ? clip(value.note, 500) : '',
  };
  if (!spaAmenitiesFor(log.house, log.wing).includes(log.amenity)) return null;
  if (log.amenity === 'sauna' && (log.ph != null || log.sanitizer != null || log.sanitizerPpm != null)) return null;
  log.ok = assessSpaLog(log).ready;
  return log;
}

function parseCount(value: unknown): ConsumableCount | null {
  if (!isRecord(value)) return null;
  if (!CONSUMABLE_KINDS.includes(value.kind as ConsumableKind)) return null;
  if (!isTurnoverHouse(value.house) || !isRiverWing(value.wing)) return null;
  if (typeof value.onHand !== 'number' || !Number.isFinite(value.onHand)) return null;
  const kind = value.kind as ConsumableKind;
  const scope = scopeResolution(value.house, value.wing);
  if (!consumableCatalog({ house: scope.house, wing: scope.wing }).some((spec) => spec.kind === kind)) return null;
  return { kind, house: scope.house, wing: scope.wing, onHand: Math.min(9999, Math.max(0, Math.round(value.onHand))) };
}

function parseStep(value: unknown): DispatchStep | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== 'string' || typeof value.label !== 'string') return null;
  return { id: value.id, label: value.label, done: value.done === true };
}

function parseTicket(value: unknown): MaintenanceTicket | null {
  if (!isRecord(value)) return null;
  if (typeof value.id !== 'string' || !isTurnoverHouse(value.house)) return null;
  if (!TICKET_PRIORITIES.includes(value.priority as TicketPriority)) return null;
  if (!TICKET_STATUSES.includes(value.status as TicketStatus)) return null;
  if (!VENDOR_TRADES.includes(value.trade as VendorTrade)) return null;
  if (typeof value.title !== 'string' || !value.title.trim()) return null;
  const priority = value.priority as TicketPriority;
  const trade = value.trade as VendorTrade;
  const scope = scopeResolution(value.house, isRiverWing(value.wing) ? value.wing : undefined);
  const parsedSteps = Array.isArray(value.dispatch) ? value.dispatch.map(parseStep).filter((step): step is DispatchStep => step !== null) : [];
  const fallback = dispatchChecklist(priority, trade);
  const dispatch = parsedSteps.length > 0 ? parsedSteps : fallback;
  return {
    id: clip(value.id, 80),
    house: scope.house,
    wing: scope.wing,
    priority,
    status: value.status as TicketStatus,
    trade,
    room: typeof value.room === 'string' && value.room.trim() ? clip(value.room, 80) : 'House',
    title: clip(value.title, 140),
    detail: typeof value.detail === 'string' ? clip(value.detail, 1000) : '',
    openedAt: typeof value.openedAt === 'string' && value.openedAt.trim() ? value.openedAt : new Date().toISOString(),
    dispatch,
  };
}

function hydrateCounts(counts: readonly ConsumableCount[]): ConsumableCount[] {
  const next = [...counts];
  for (const spec of consumableCatalog()) {
    const known = next.some((row) => row.kind === spec.kind && row.house === spec.house && row.wing === spec.wing);
    if (!known) next.push({ kind: spec.kind, house: spec.house, wing: spec.wing, onHand: spec.par });
  }
  return next;
}

function parseVault(raw: string | null): TurnoverVaultState | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1) return null;
    const counts = Array.isArray(parsed.counts)
      ? parsed.counts.map(parseCount).filter((row): row is ConsumableCount => row !== null)
      : [];
    return {
      version: 1,
      checks: Array.isArray(parsed.checks) ? parsed.checks.map(parseMark).filter((row): row is CheckMark => row !== null) : [],
      waterLogs: Array.isArray(parsed.waterLogs) ? parsed.waterLogs.map(parseLog).filter((row): row is SpaWaterLog => row !== null) : [],
      counts: hydrateCounts(counts),
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets.map(parseTicket).filter((row): row is MaintenanceTicket => row !== null) : [],
    };
  } catch {
    return null;
  }
}

function mergeLindon(previous: TurnoverVaultState, incoming: TurnoverVaultState): TurnoverVaultState {
  return {
    version: 1,
    checks: [...incoming.checks.filter((mark) => !isLindonMark(mark)), ...previous.checks.filter(isLindonMark)],
    waterLogs: [...incoming.waterLogs.filter((row) => row.house !== 'lindon'), ...previous.waterLogs.filter((row) => row.house === 'lindon')],
    counts: [...incoming.counts.filter((row) => row.house !== 'lindon'), ...previous.counts.filter((row) => row.house === 'lindon')],
    tickets: [...incoming.tickets.filter((row) => row.house !== 'lindon'), ...previous.tickets.filter((row) => row.house === 'lindon')],
  };
}

export function loadVault(store: KeyValueStore, opts?: { hideLindon?: boolean }): TurnoverVaultState {
  let parsed: TurnoverVaultState | null = null;
  try {
    parsed = parseVault(store.getItem(TURNOVER_STORAGE_KEY));
  } catch {
    parsed = null;
  }
  const state = parsed ?? emptyVault();
  return projectVault(state, opts);
}

export function saveVault(store: KeyValueStore, state: TurnoverVaultState, opts?: { hideLindon?: boolean }): void {
  let next = state;
  if (opts?.hideLindon) {
    let previous = emptyVault();
    try {
      previous = parseVault(store.getItem(TURNOVER_STORAGE_KEY)) ?? emptyVault();
    } catch {
      previous = emptyVault();
    }
    next = mergeLindon(previous, projectVault(state, { hideLindon: true }));
  }
  try {
    store.setItem(TURNOVER_STORAGE_KEY, JSON.stringify({ ...next, version: 1 }));
  } catch {
    /* The desk still works for this session when storage is blocked. */
  }
}
