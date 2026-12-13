/**
 * Local-first vendor and trade dispatch for the River House, the Ranch House,
 * and the Lindon House.
 *
 * The roster starts empty. The owner adds real contacts. Nothing here is a
 * sample company, a sample phone, a sample email, or a sample rate.
 *
 * Coverage follows the published house:
 * River — hot tub, barrel sauna, septic, three EV chargers, canyon plow lane.
 * Ranch — hot tub under the pergola, and winter access for the driveway.
 *   The Ranch House does not publish a sauna, EV chargers, or a septic system.
 * Lindon — fenced yard, air conditioning, and turnover housekeeping.
 *   The Lindon House does not publish a sauna or EV chargers.
 *
 * `hideLindon` drops Lindon vendors, Lindon gaps, and Lindon export rows.
 * A partner save leaves Lindon rows already in `uml-vendor-directory-v1` as they were.
 *
 * Work-order text drops entry codes and network passwords before it is shown or copied.
 */

export const VENDOR_STORAGE_KEY = 'uml-vendor-directory-v1';
export const DIRECTORY_VERSION = 1;

export const VENDOR_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type VendorHouseId = (typeof VENDOR_HOUSES)[number];

export const VENDOR_TRADES = [
  'housekeeping',
  'spa_sauna',
  'snow_plow',
  'hvac',
  'plumbing_septic',
  'electrical_ev',
  'landscaping',
  'handyman',
  'emergency',
] as const;
export type VendorTrade = (typeof VENDOR_TRADES)[number];

export const VENDOR_RANKS = ['primary', 'backup'] as const;
export type VendorRank = (typeof VENDOR_RANKS)[number];

export const HOUSE_LABEL: Record<VendorHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const TRADE_LABEL: Record<VendorTrade, string> = {
  housekeeping: 'Housekeeping',
  spa_sauna: 'Spa',
  snow_plow: 'Snow plow',
  hvac: 'HVAC',
  plumbing_septic: 'Plumbing & septic',
  electrical_ev: 'Electrical & EV',
  landscaping: 'Landscaping',
  handyman: 'Handyman',
  emergency: 'Emergency',
};

export const RANK_LABEL: Record<VendorRank, string> = {
  primary: 'Primary',
  backup: 'Backup',
};

export type VendorRefusal =
  | 'hidden'
  | 'name'
  | 'trade'
  | 'house'
  | 'rank'
  | 'sauna_not_published'
  | 'ev_not_published'
  | 'septic_not_published'
  | 'phone'
  | 'email';

export type TradeFit = {
  house: VendorHouseId;
  trade: VendorTrade;
  allowed: boolean;
  required: boolean;
  focus: string;
  grounds: string;
  refusal: VendorRefusal | null;
};

export type VendorRecord = {
  id: string;
  house: VendorHouseId;
  name: string;
  trade: VendorTrade;
  rank: VendorRank;
  phone: string;
  email: string;
  rateNote: string;
  notes: string;
  updatedAt: string;
};

export type VendorDirectory = {
  version: typeof DIRECTORY_VERSION;
  vendors: VendorRecord[];
};

export type VendorDraft = {
  id?: string;
  house: string;
  name: string;
  trade: string;
  rank?: string;
  phone?: string;
  email?: string;
  rateNote?: string;
  notes?: string;
};

export type DirectoryOptions = {
  hideLindon?: boolean;
};

export type DirectoryWriteOptions = DirectoryOptions & {
  at?: string;
};

export type VendorWriteResult =
  | { ok: true; directory: VendorDirectory; vendor: VendorRecord }
  | { ok: false; reason: VendorRefusal; directory: VendorDirectory };

export type VendorQuery = {
  house?: VendorHouseId | 'all';
  trade?: VendorTrade | 'all';
  rank?: VendorRank | 'all';
  text?: string;
  hideLindon?: boolean;
};

export type CoverageStatus = 'covered' | 'gap' | 'backup_only' | 'optional' | 'not_applicable';

export type CoverageCell = {
  house: VendorHouseId;
  houseLabel: string;
  trade: VendorTrade;
  tradeLabel: string;
  status: CoverageStatus;
  required: boolean;
  allowed: boolean;
  focus: string;
  grounds: string;
  primaryId: string | null;
  primaryName: string | null;
  backupIds: string[];
  backupNames: string[];
};

export type WorkOrderRequest = {
  vendorId: string;
  when?: string;
  task?: string;
};

export type WorkOrderResult =
  | { ok: true; text: string; vendorId: string; house: VendorHouseId; trade: VendorTrade }
  | { ok: false; reason: 'hidden' | 'missing' };

export type KeyValueStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

type Rule = {
  house: VendorHouseId;
  trade: VendorTrade;
  required: boolean;
  focus: string;
  grounds: string;
};

/**
 * Allowed trades only. A missing pair is closed for that house.
 * Required rows are the coverage gaps until the owner adds a real contact.
 */
const RULES: readonly Rule[] = [
  { house: 'river', trade: 'housekeeping', required: false, focus: 'Turnover clean', grounds: 'Linens and towels' },
  { house: 'river', trade: 'spa_sauna', required: true, focus: 'Hot tub and barrel sauna', grounds: 'Hot tub and barrel sauna on the Provo River' },
  { house: 'river', trade: 'snow_plow', required: true, focus: 'Canyon driveway and walk', grounds: 'Keep the canyon road clear for plows in winter.' },
  { house: 'river', trade: 'hvac', required: false, focus: 'Air conditioning', grounds: 'Air conditioning' },
  { house: 'river', trade: 'plumbing_septic', required: true, focus: 'Septic system', grounds: 'The house is on septic. Only toilet paper goes in the toilets.' },
  { house: 'river', trade: 'electrical_ev', required: true, focus: 'Three EV chargers', grounds: 'Three EV chargers' },
  { house: 'river', trade: 'landscaping', required: false, focus: 'River frontage and grounds', grounds: 'Provo River frontage' },
  { house: 'river', trade: 'handyman', required: false, focus: 'General repairs', grounds: 'On-site repairs the owner assigns' },
  { house: 'river', trade: 'emergency', required: false, focus: 'After-hours emergency', grounds: 'Owner-assigned emergency call' },

  { house: 'ranch', trade: 'housekeeping', required: false, focus: 'Turnover clean', grounds: 'Linens and towels' },
  { house: 'ranch', trade: 'spa_sauna', required: true, focus: 'Hot tub under the pergola', grounds: 'A pergola over the hot tub' },
  { house: 'ranch', trade: 'snow_plow', required: true, focus: 'Winter driveway and walk', grounds: 'Large driveway' },
  { house: 'ranch', trade: 'hvac', required: false, focus: 'Air conditioning', grounds: 'Air conditioning' },
  { house: 'ranch', trade: 'landscaping', required: false, focus: 'Fenced yard and garden beds', grounds: 'Fenced yard and lawn' },
  { house: 'ranch', trade: 'handyman', required: false, focus: 'General repairs', grounds: 'On-site repairs the owner assigns' },
  { house: 'ranch', trade: 'emergency', required: false, focus: 'After-hours emergency', grounds: 'Owner-assigned emergency call' },

  { house: 'lindon', trade: 'housekeeping', required: true, focus: 'Turnover clean', grounds: 'A remodeled family home' },
  { house: 'lindon', trade: 'snow_plow', required: false, focus: 'Porch and walk', grounds: 'Covered front porch' },
  { house: 'lindon', trade: 'hvac', required: true, focus: 'Air conditioning', grounds: 'Air conditioning' },
  { house: 'lindon', trade: 'landscaping', required: true, focus: 'Fenced yard', grounds: 'Fenced yard' },
  { house: 'lindon', trade: 'handyman', required: false, focus: 'General repairs', grounds: 'On-site repairs the owner assigns' },
  { house: 'lindon', trade: 'emergency', required: false, focus: 'After-hours emergency', grounds: 'Owner-assigned emergency call' },
];

const HOUSE_ORDER: Record<VendorHouseId, number> = { river: 0, ranch: 1, lindon: 2 };
const TRADE_ORDER: Record<VendorTrade, number> = {
  housekeeping: 0,
  spa_sauna: 1,
  snow_plow: 2,
  hvac: 3,
  plumbing_septic: 4,
  electrical_ev: 5,
  landscaping: 6,
  handyman: 7,
  emergency: 8,
};

const SECRET_LABEL = /\b(?:door|gate|entry|lockbox|garage|access|keypad)\s*codes?\b|\bpin\b|\b(?:wi-?fi|wifi|wireless)\b|\b(?:passwords?|passcodes?)\b/gi;
const SECRET_VALUE = /^(?:\s*(?:is|was|of|:|=))?\s*[A-Za-z0-9#*._@+\-]+(?:\s+[a-z0-9#*._@+\-]+){0,2}/;

function isHouse(value: unknown): value is VendorHouseId {
  return typeof value === 'string' && (VENDOR_HOUSES as readonly string[]).includes(value);
}

function isTrade(value: unknown): value is VendorTrade {
  return typeof value === 'string' && (VENDOR_TRADES as readonly string[]).includes(value);
}

function isRank(value: unknown): value is VendorRank {
  return value === 'primary' || value === 'backup';
}

function tidyLine(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, (_space, mark: string) => mark)
    .replace(/(?:\s*\.){2,}/g, '.')
    .replace(/^(?:[\s.,;:])+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function clip(text: string, max: number): string {
  const clean = tidyLine(text);
  if (clean.length <= max) return clean;
  return clean.slice(0, max).trim();
}

export function stripDispatchSecrets(text: string): string {
  let current = text;
  for (let pass = 0; pass < 3; pass += 1) {
    const label = new RegExp(SECRET_LABEL.source, 'gi');
    let cursor = 0;
    let next = '';
    for (const match of current.matchAll(label)) {
      const start = match.index ?? 0;
      if (start < cursor) continue;
      next += current.slice(cursor, start);
      let end = start + match[0].length;
      const value = SECRET_VALUE.exec(current.slice(end));
      if (value?.[0] && /[A-Za-z0-9]/.test(value[0])) end += value[0].length;
      cursor = end;
    }
    next += current.slice(cursor);
    if (next === current) break;
    current = next;
  }
  return tidyLine(current);
}

function stripUnpublishedEquipment(house: VendorHouseId, text: string): string {
  if (house === 'river') return text;
  return text
    .replace(/\bbarrel\s+saunas?\b/gi, ' ')
    .replace(/\bsaunas?\b/gi, ' ')
    .replace(/\belectric\s+vehicle\s+chargers?\b/gi, ' ')
    .replace(/\bEV\s+chargers?\b/gi, ' ')
    .replace(/\bEV\s+charging\b/gi, ' ');
}

function cleanName(raw: string): string {
  return clip(stripDispatchSecrets(raw), 80);
}

function cleanJobText(house: VendorHouseId, raw: string, max: number): string {
  return clip(stripUnpublishedEquipment(house, stripDispatchSecrets(raw)), max);
}

function cleanPhone(raw: string): { ok: true; phone: string } | { ok: false } {
  const phone = clip(stripDispatchSecrets(raw), 40);
  if (!phone) return { ok: true, phone: '' };
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return { ok: false };
  return { ok: true, phone };
}

function cleanEmail(raw: string): { ok: true; email: string } | { ok: false } {
  const email = clip(stripDispatchSecrets(raw), 120);
  if (!email) return { ok: true, email: '' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false };
  return { ok: true, email };
}

function refusalFor(trade: VendorTrade): VendorRefusal | null {
  if (trade === 'spa_sauna') return 'sauna_not_published';
  if (trade === 'electrical_ev') return 'ev_not_published';
  if (trade === 'plumbing_septic') return 'septic_not_published';
  return null;
}

function shortTradeLabel(house: VendorHouseId, trade: VendorTrade): string {
  if (trade === 'spa_sauna' && house === 'ranch') return 'Hot tub';
  if (trade === 'spa_sauna' && house === 'river') return 'Spa & sauna';
  return TRADE_LABEL[trade];
}

function ruleFor(house: VendorHouseId, trade: VendorTrade): Rule | null {
  return RULES.find((rule) => rule.house === house && rule.trade === trade) ?? null;
}

export function visibleHouses(hideLindon?: boolean): VendorHouseId[] {
  return hideLindon === true ? ['river', 'ranch'] : [...VENDOR_HOUSES];
}

export function tradeFit(house: VendorHouseId, trade: VendorTrade): TradeFit {
  const rule = ruleFor(house, trade);
  if (!rule) {
    return {
      house,
      trade,
      allowed: false,
      required: false,
      focus: '',
      grounds: '',
      refusal: refusalFor(trade) ?? 'trade',
    };
  }
  return {
    house,
    trade,
    allowed: true,
    required: rule.required,
    focus: rule.focus,
    grounds: rule.grounds,
    refusal: null,
  };
}

export function tradesForHouse(house: VendorHouseId): VendorTrade[] {
  return VENDOR_TRADES.filter((trade) => tradeFit(house, trade).allowed);
}

export function requiredTrades(house: VendorHouseId): VendorTrade[] {
  return VENDOR_TRADES.filter((trade) => tradeFit(house, trade).required);
}

export function refusalMessage(reason: VendorRefusal): string {
  switch (reason) {
    case 'hidden':
      return 'That house is not on this desk.';
    case 'name':
      return 'Enter the vendor name.';
    case 'trade':
      return 'Choose a trade.';
    case 'house':
      return 'Choose a house.';
    case 'rank':
      return 'Choose primary or backup.';
    case 'sauna_not_published':
      return 'The barrel sauna is at the River House. Choose a trade this house publishes.';
    case 'ev_not_published':
      return 'The EV chargers are at the River House. Choose a trade this house publishes.';
    case 'septic_not_published':
      return 'Septic service is at the River House. Choose a trade this house publishes.';
    case 'phone':
      return 'Enter a phone number with at least 7 digits, or leave it blank.';
    case 'email':
      return 'Enter a valid email, or leave it blank.';
    default:
      return 'Check that vendor and try again.';
  }
}

export function emptyDirectory(): VendorDirectory {
  return { version: DIRECTORY_VERSION, vendors: [] };
}

export function gapLabel(cell: CoverageCell): string {
  if (cell.status === 'gap') return `${cell.houseLabel} needs ${cell.focus}.`;
  if (cell.status === 'backup_only') return `${cell.houseLabel} has a backup for ${cell.focus} and no primary.`;
  if (cell.status === 'covered') return `${cell.houseLabel}: ${cell.focus} has a primary.`;
  if (cell.status === 'optional') return `${cell.houseLabel}: ${cell.focus} can wait.`;
  return `${cell.tradeLabel} stays off ${cell.houseLabel}.`;
}

function stamp(at?: string): string {
  if (at && at.trim()) return at.trim().slice(0, 40);
  return new Date().toISOString();
}

function slug(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || 'contact';
}

function mintId(rows: readonly VendorRecord[], house: VendorHouseId, trade: VendorTrade, name: string): string {
  const root = `${house}-${trade}-${slug(name)}`;
  if (!rows.some((row) => row.id === root)) return root;
  let n = 2;
  while (rows.some((row) => row.id === `${root}-${n}`)) n += 1;
  return `${root}-${n}`;
}

function safeId(value: string | undefined): string | null {
  if (!value) return null;
  const id = value.trim();
  return /^[A-Za-z0-9_-]{1,80}$/.test(id) ? id : null;
}

function normalizedName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function sortVendors(vendors: readonly VendorRecord[]): VendorRecord[] {
  return [...vendors].sort((a, b) => {
    const house = HOUSE_ORDER[a.house] - HOUSE_ORDER[b.house];
    if (house !== 0) return house;
    const trade = TRADE_ORDER[a.trade] - TRADE_ORDER[b.trade];
    if (trade !== 0) return trade;
    const rank = (a.rank === 'primary' ? 0 : 1) - (b.rank === 'primary' ? 0 : 1);
    if (rank !== 0) return rank;
    const name = a.name.localeCompare(b.name);
    if (name !== 0) return name;
    return a.id.localeCompare(b.id);
  });
}

function normalizeRanks(rows: readonly VendorRecord[]): VendorRecord[] {
  const keeper = new Map<string, string>();
  for (const row of rows) {
    if (row.rank !== 'primary') continue;
    const key = `${row.house}:${row.trade}`;
    const currentId = keeper.get(key);
    const current = currentId ? rows.find((item) => item.id === currentId) : undefined;
    if (!current || row.updatedAt > current.updatedAt || (row.updatedAt === current.updatedAt && row.id > current.id)) {
      keeper.set(key, row.id);
    }
  }
  return rows.map((row) => {
    if (row.rank !== 'primary') return row;
    return keeper.get(`${row.house}:${row.trade}`) === row.id ? row : { ...row, rank: 'backup' };
  });
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function parseVendor(value: unknown): VendorRecord | null {
  const record = asRecord(value);
  if (!record || !isHouse(record.house) || !isTrade(record.trade) || !isRank(record.rank)) return null;
  const fit = tradeFit(record.house, record.trade);
  if (!fit.allowed) return null;
  const id = safeId(typeof record.id === 'string' ? record.id : undefined);
  const name = cleanName(typeof record.name === 'string' ? record.name : '');
  if (!id || name.length < 2 || !/[A-Za-z0-9]/.test(name)) return null;
  const phone = cleanPhone(typeof record.phone === 'string' ? record.phone : '');
  const email = cleanEmail(typeof record.email === 'string' ? record.email : '');
  if (!phone.ok || !email.ok) return null;
  return {
    id,
    house: record.house,
    name,
    trade: record.trade,
    rank: record.rank,
    phone: phone.phone,
    email: email.email,
    rateNote: cleanJobText(record.house, typeof record.rateNote === 'string' ? record.rateNote : '', 160),
    notes: cleanJobText(record.house, typeof record.notes === 'string' ? record.notes : '', 600),
    updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt.trim().slice(0, 40) : '',
  };
}

export function sanitizeDirectory(input: VendorDirectory | null | undefined): VendorDirectory {
  if (!input || input.version !== DIRECTORY_VERSION || !Array.isArray(input.vendors)) return emptyDirectory();
  const byId = new Map<string, VendorRecord>();
  for (const row of input.vendors) {
    const parsed = parseVendor(row);
    if (parsed) byId.set(parsed.id, parsed);
  }
  return { version: DIRECTORY_VERSION, vendors: sortVendors(normalizeRanks([...byId.values()])) };
}

export function projectDirectory(directory: VendorDirectory, opts?: DirectoryOptions): VendorDirectory {
  const clean = sanitizeDirectory(directory);
  if (opts?.hideLindon !== true) return clean;
  return {
    version: DIRECTORY_VERSION,
    vendors: clean.vendors.filter((row) => row.house !== 'lindon'),
  };
}

function mergeLindonRows(previous: VendorDirectory, incoming: VendorDirectory): VendorDirectory {
  const hidden = sanitizeDirectory(previous).vendors.filter((row) => row.house === 'lindon').map((row) => ({ ...row }));
  const shown = sanitizeDirectory(incoming).vendors.filter((row) => row.house !== 'lindon').map((row) => ({ ...row }));
  return sanitizeDirectory({ version: DIRECTORY_VERSION, vendors: [...shown, ...hidden] });
}

export function upsertVendor(directory: VendorDirectory, draft: VendorDraft, opts?: DirectoryWriteOptions): VendorWriteResult {
  const fail = (reason: VendorRefusal): VendorWriteResult => ({
    ok: false,
    reason,
    directory: projectDirectory(directory, opts),
  });
  if (!isHouse(draft.house)) return fail('house');
  const existing = safeId(draft.id) ? directory.vendors.find((row) => row.id === draft.id) : undefined;
  if (opts?.hideLindon === true && (draft.house === 'lindon' || existing?.house === 'lindon')) return fail('hidden');
  if (!isTrade(draft.trade)) return fail('trade');
  const fit = tradeFit(draft.house, draft.trade);
  if (!fit.allowed) return fail(fit.refusal ?? 'trade');
  if (draft.rank !== undefined && draft.rank !== '' && !isRank(draft.rank)) return fail('rank');
  const name = cleanName(draft.name);
  if (name.length < 2 || !/[A-Za-z0-9]/.test(name)) return fail('name');
  const phone = cleanPhone(draft.phone ?? '');
  if (!phone.ok) return fail('phone');
  const email = cleanEmail(draft.email ?? '');
  if (!email.ok) return fail('email');
  const rank: VendorRank = draft.rank === 'primary' ? 'primary' : 'backup';
  const base = sanitizeDirectory(directory);
  const requested = safeId(draft.id);
  const twin = base.vendors.find(
    (row) => row.house === draft.house && row.trade === draft.trade && normalizedName(row.name) === normalizedName(name),
  );
  const id = requested ?? twin?.id ?? mintId(base.vendors, draft.house, draft.trade, name);
  if (opts?.hideLindon === true && base.vendors.some((row) => row.id === id && row.house === 'lindon')) return fail('hidden');
  const vendor: VendorRecord = {
    id,
    house: draft.house,
    name,
    trade: draft.trade,
    rank,
    phone: phone.phone,
    email: email.email,
    rateNote: cleanJobText(draft.house, draft.rateNote ?? '', 160),
    notes: cleanJobText(draft.house, draft.notes ?? '', 600),
    updatedAt: stamp(opts?.at),
  };
  const without = base.vendors
    .filter((row) => row.id !== vendor.id)
    .map((row) =>
      vendor.rank === 'primary' && row.house === vendor.house && row.trade === vendor.trade && row.rank === 'primary'
        ? { ...row, rank: 'backup' as const }
        : row,
    );
  const next = sanitizeDirectory({ version: DIRECTORY_VERSION, vendors: [...without, vendor] });
  const saved = next.vendors.find((row) => row.id === vendor.id) ?? vendor;
  return { ok: true, directory: projectDirectory(next, opts), vendor: saved };
}

export function removeVendor(directory: VendorDirectory, id: string, opts?: DirectoryOptions): VendorDirectory {
  const clean = sanitizeDirectory(directory);
  const existing = clean.vendors.find((row) => row.id === id);
  if (!existing) return projectDirectory(clean, opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return projectDirectory(clean, opts);
  return projectDirectory(
    { version: DIRECTORY_VERSION, vendors: clean.vendors.filter((row) => row.id !== id) },
    opts,
  );
}

export function setVendorRank(directory: VendorDirectory, id: string, rank: VendorRank, opts?: DirectoryWriteOptions): VendorDirectory {
  if (!isRank(rank)) return projectDirectory(directory, opts);
  const clean = sanitizeDirectory(directory);
  const existing = clean.vendors.find((row) => row.id === id);
  if (!existing) return projectDirectory(clean, opts);
  if (opts?.hideLindon === true && existing.house === 'lindon') return projectDirectory(clean, opts);
  const next = sanitizeDirectory({
    version: DIRECTORY_VERSION,
    vendors: clean.vendors.map((row) => {
      if (row.id === id) return { ...row, rank, updatedAt: stamp(opts?.at) };
      if (rank === 'primary' && row.house === existing.house && row.trade === existing.trade && row.rank === 'primary') {
        return { ...row, rank: 'backup' as const };
      }
      return row;
    }),
  });
  return projectDirectory(next, opts);
}

export function filterVendors(directory: VendorDirectory, query: VendorQuery = {}): VendorRecord[] {
  const hideLindon = query.hideLindon === true;
  if (query.house && query.house !== 'all' && hideLindon && query.house === 'lindon') return [];
  let rows = projectDirectory(directory, { hideLindon }).vendors;
  if (query.house && query.house !== 'all') {
    if (!isHouse(query.house)) return [];
    rows = rows.filter((row) => row.house === query.house);
  }
  if (query.trade && query.trade !== 'all') {
    if (!isTrade(query.trade)) return [];
    rows = rows.filter((row) => row.trade === query.trade);
  }
  if (query.rank && query.rank !== 'all') {
    if (!isRank(query.rank)) return [];
    rows = rows.filter((row) => row.rank === query.rank);
  }
  const needle = query.text?.trim().toLowerCase() ?? '';
  if (needle) {
    rows = rows.filter((row) => {
      const fit = tradeFit(row.house, row.trade);
      const hay = [row.name, row.phone, row.email, row.notes, row.rateNote, fit.focus, TRADE_LABEL[row.trade], HOUSE_LABEL[row.house]]
        .join(' ')
        .toLowerCase();
      return hay.includes(needle);
    });
  }
  return sortVendors(rows);
}

export function coverageMatrix(directory: VendorDirectory, opts?: DirectoryOptions): CoverageCell[] {
  const visible = projectDirectory(directory, opts);
  const cells: CoverageCell[] = [];
  for (const house of visibleHouses(opts?.hideLindon)) {
    for (const trade of VENDOR_TRADES) {
      const fit = tradeFit(house, trade);
      const matches = sortVendors(visible.vendors.filter((row) => row.house === house && row.trade === trade && fit.allowed));
      const primary = matches.find((row) => row.rank === 'primary') ?? null;
      const backups = matches.filter((row) => row.rank !== 'primary');
      let status: CoverageStatus;
      if (!fit.allowed) status = 'not_applicable';
      else if (matches.length === 0) status = fit.required ? 'gap' : 'optional';
      else if (!primary) status = 'backup_only';
      else status = 'covered';
      cells.push({
        house,
        houseLabel: HOUSE_LABEL[house],
        trade,
        tradeLabel: shortTradeLabel(house, trade),
        status,
        required: fit.required,
        allowed: fit.allowed,
        focus: fit.focus,
        grounds: fit.grounds,
        primaryId: primary?.id ?? null,
        primaryName: primary?.name ?? null,
        backupIds: backups.map((row) => row.id),
        backupNames: backups.map((row) => row.name),
      });
    }
  }
  return cells;
}

export function coverageGaps(directory: VendorDirectory, opts?: DirectoryOptions): CoverageCell[] {
  return coverageMatrix(directory, opts).filter((cell) => cell.status === 'gap');
}

export function coverageAttention(directory: VendorDirectory, opts?: DirectoryOptions): CoverageCell[] {
  return coverageMatrix(directory, opts).filter((cell) => cell.status === 'gap' || cell.status === 'backup_only');
}

function briefLines(vendor: VendorRecord, request: WorkOrderRequest): string {
  const fit = tradeFit(vendor.house, vendor.trade);
  const phone = cleanPhone(vendor.phone);
  const email = cleanEmail(vendor.email);
  const when = cleanJobText(vendor.house, request.when ?? '', 120);
  const task = cleanJobText(vendor.house, request.task ?? '', 600);
  const rate = cleanJobText(vendor.house, vendor.rateNote, 160);
  const notes = cleanJobText(vendor.house, vendor.notes, 600);
  const lines = [
    HOUSE_LABEL[vendor.house],
    `${fit.focus} · ${RANK_LABEL[vendor.rank]}`,
    cleanJobText(vendor.house, vendor.name, 80) || 'Vendor',
    phone.ok ? phone.phone : '',
    email.ok ? email.email : '',
    when ? `When: ${when}` : '',
    task ? `Task: ${task}` : '',
    rate ? `Rate note: ${rate}` : '',
    notes ? `Notes: ${notes}` : '',
    fit.grounds ? `Scope: ${fit.grounds}` : '',
  ];
  return lines.map((line) => tidyLine(stripUnpublishedEquipment(vendor.house, stripDispatchSecrets(line)))).filter((line) => line.length > 0).join('\n');
}

export function workOrderBrief(directory: VendorDirectory, request: WorkOrderRequest, opts?: DirectoryOptions): WorkOrderResult {
  const existing = directory.vendors.find((row) => row.id === request.vendorId);
  if (opts?.hideLindon === true && existing?.house === 'lindon') return { ok: false, reason: 'hidden' };
  const vendor = projectDirectory(directory, opts).vendors.find((row) => row.id === request.vendorId);
  if (!vendor || !tradeFit(vendor.house, vendor.trade).allowed) return { ok: false, reason: 'missing' };
  return {
    ok: true,
    text: briefLines(vendor, request),
    vendorId: vendor.id,
    house: vendor.house,
    trade: vendor.trade,
  };
}

function csvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@]/.test(cell)) cell = `'${cell}`;
  if (/[",\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function exportRows(directory: VendorDirectory, opts?: DirectoryOptions): VendorRecord[] {
  return sortVendors(projectDirectory(directory, opts).vendors.filter((row) => tradeFit(row.house, row.trade).allowed));
}

export function vendorsToCsv(directory: VendorDirectory, opts?: DirectoryOptions): string {
  const header = ['house', 'house_label', 'trade', 'trade_label', 'rank', 'name', 'phone', 'email', 'rate_note', 'notes', 'focus', 'grounds', 'updated_at'];
  const lines = [header.join(',')];
  for (const row of exportRows(directory, opts)) {
    const fit = tradeFit(row.house, row.trade);
    lines.push(
      [
        row.house,
        HOUSE_LABEL[row.house],
        row.trade,
        shortTradeLabel(row.house, row.trade),
        row.rank,
        row.name,
        row.phone,
        row.email,
        row.rateNote,
        row.notes,
        fit.focus,
        fit.grounds,
        row.updatedAt,
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return lines.join('\n');
}

export function vendorsToJson(directory: VendorDirectory, opts?: DirectoryOptions): string {
  const vendors = exportRows(directory, opts).map((row) => {
    const fit = tradeFit(row.house, row.trade);
    return {
      id: row.id,
      house: row.house,
      houseLabel: HOUSE_LABEL[row.house],
      trade: row.trade,
      tradeLabel: shortTradeLabel(row.house, row.trade),
      rank: row.rank,
      name: row.name,
      phone: row.phone,
      email: row.email,
      rateNote: row.rateNote,
      notes: row.notes,
      focus: fit.focus,
      grounds: fit.grounds,
      updatedAt: row.updatedAt,
    };
  });
  const gaps = coverageGaps(directory, opts).map((cell) => ({
    house: cell.house,
    houseLabel: cell.houseLabel,
    trade: cell.trade,
    tradeLabel: cell.tradeLabel,
    focus: cell.focus,
    grounds: cell.grounds,
    status: cell.status,
  }));
  return JSON.stringify({ version: DIRECTORY_VERSION, vendors, gaps }, null, 2);
}

function parseDirectory(raw: string | null): VendorDirectory | null {
  if (!raw) return null;
  try {
    const parsed = asRecord(JSON.parse(raw));
    if (!parsed || parsed.version !== DIRECTORY_VERSION || !Array.isArray(parsed.vendors)) return null;
    return sanitizeDirectory({ version: DIRECTORY_VERSION, vendors: parsed.vendors as VendorRecord[] });
  } catch {
    return null;
  }
}

function readStore(store: KeyValueStore): VendorDirectory | null {
  try {
    return parseDirectory(store.getItem(VENDOR_STORAGE_KEY));
  } catch {
    return null;
  }
}

export function loadDirectory(store: KeyValueStore, opts?: DirectoryOptions): VendorDirectory {
  return projectDirectory(readStore(store) ?? emptyDirectory(), opts);
}

export function saveDirectory(store: KeyValueStore, directory: VendorDirectory, opts?: DirectoryOptions): void {
  const clean = sanitizeDirectory(directory);
  const next = opts?.hideLindon === true ? mergeLindonRows(readStore(store) ?? emptyDirectory(), projectDirectory(clean, { hideLindon: true })) : clean;
  try {
    store.setItem(VENDOR_STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* The desk still works for this session when storage is blocked. */
  }
}
