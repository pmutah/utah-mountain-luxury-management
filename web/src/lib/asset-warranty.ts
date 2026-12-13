/**
 * Local-first asset and warranty register for the River House, the Ranch House,
 * and the Lindon House.
 *
 * Plates start blank. The owner enters brand, model, serial, price, and warranty
 * dates. Nothing here is a sample manufacturer, a sample serial, or a sample date.
 *
 * Published equipment:
 * River — hot tub, barrel sauna, fire pit, and three EV chargers.
 * Ranch — hot tub under a pergola, and a gas fire pit. No sauna and no EV chargers.
 * Lindon — air conditioning, kitchen, washer and dryer, smart lock, stone fireplace,
 *   and yard or patio equipment. No hot tub, fire pit, sauna, or EV chargers.
 *
 * `hideLindon` drops Lindon assets, alerts, and export rows.
 * A partner save leaves Lindon rows already in `uml-asset-warranty-v1` untouched.
 *
 * Notes drop door codes, PINs, network passwords, and phone numbers before they
 * are stored, shown, or copied.
 */

export const ASSET_STORAGE_KEY = 'uml-asset-warranty-v1';
export const LEDGER_VERSION = 1;

export const ASSET_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type AssetHouseId = (typeof ASSET_HOUSES)[number];

export const ASSET_CATEGORIES = [
  'hvac',
  'water_heater',
  'kitchen_appliance',
  'smart_lock',
  'hot_tub',
  'barrel_sauna',
  'ev_charger',
  'fire_pit',
  'washer_dryer',
  'fireplace',
  'yard_patio',
] as const;
export type AssetCategory = (typeof ASSET_CATEGORIES)[number];

export const WARRANTY_STATUSES = ['active', 'expiring_90d', 'expired', 'unrecorded'] as const;
export type WarrantyStatus = (typeof WARRANTY_STATUSES)[number];

export const HOUSE_LABEL: Record<AssetHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const CATEGORY_LABEL: Record<AssetCategory, string> = {
  hvac: 'HVAC',
  water_heater: 'Water heater',
  kitchen_appliance: 'Kitchen appliance',
  smart_lock: 'Smart lock',
  hot_tub: 'Hot tub',
  barrel_sauna: 'Barrel sauna',
  ev_charger: 'EV charger',
  fire_pit: 'Fire pit',
  washer_dryer: 'Washer and dryer',
  fireplace: 'Fireplace',
  yard_patio: 'Yard and patio',
};

export const STATUS_LABEL: Record<WarrantyStatus, string> = {
  active: 'Active',
  expiring_90d: 'Expiring in 90 days',
  expired: 'Expired',
  unrecorded: 'Not recorded',
};

export type AssetRefusal =
  | 'hidden'
  | 'house'
  | 'category'
  | 'sauna_not_on_house'
  | 'ev_not_on_house'
  | 'hot_tub_not_on_house'
  | 'fire_pit_not_on_house'
  | 'label'
  | 'price'
  | 'date'
  | 'slot';

export type AssetTemplate = {
  id: string;
  house: AssetHouseId;
  category: AssetCategory;
  slot: number;
  label: string;
  grounds: string;
};

export type CategoryFit = {
  house: AssetHouseId;
  category: AssetCategory;
  allowed: boolean;
  slots: number;
  capped: boolean;
  grounds: string;
  refusal: AssetRefusal | null;
};

export type AssetRecord = {
  id: string;
  house: AssetHouseId;
  category: AssetCategory;
  templateId: string | null;
  label: string;
  brand: string;
  model: string;
  serial: string;
  purchasedOn: string;
  purchasePrice: number | null;
  warrantyEnds: string;
  notes: string;
  updatedAt: string;
};

export type AssetLedger = {
  version: typeof LEDGER_VERSION;
  assets: AssetRecord[];
};

export type AssetDraft = {
  id?: string;
  house: string;
  category: string;
  templateId?: string | null;
  label?: string;
  brand?: string;
  model?: string;
  serial?: string;
  purchasedOn?: string | null;
  purchasePrice?: number | string | null;
  warrantyEnds?: string | null;
  notes?: string;
};

export type LedgerOptions = {
  hideLindon?: boolean;
  today?: string;
  at?: string;
};

export type RegisterQuery = LedgerOptions & {
  house?: AssetHouseId | 'all';
  category?: AssetCategory | 'all';
  status?: WarrantyStatus | 'all';
};

export type RegisterEntry =
  | { kind: 'asset'; asset: AssetRecord; status: WarrantyStatus; template: AssetTemplate | null }
  | { kind: 'open'; template: AssetTemplate; status: 'unrecorded' };

export type WarrantySummary = {
  asOf: string;
  active: number;
  expiring_90d: number;
  expired: number;
  unrecorded: number;
};

export type WarrantyAlert = {
  id: string;
  house: AssetHouseId;
  houseLabel: string;
  category: AssetCategory;
  categoryLabel: string;
  label: string;
  grounds: string;
  status: Exclude<WarrantyStatus, 'active'>;
  warrantyEnds: string;
  daysRemaining: number | null;
};

export type AssetWriteResult =
  | { ok: true; ledger: AssetLedger; asset: AssetRecord }
  | { ok: false; reason: AssetRefusal; ledger: AssetLedger };

export type KeyValueStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

const PLATE_GROUNDS = 'The owner reads this from the equipment plate.';
const LOCK_GROUNDS = 'The owner reads this from the lock on the door.';

/**
 * One row per published piece. EV chargers are three blank slots, only on River.
 * Fireplace and yard equipment follow the house that actually has them.
 */
const TEMPLATES: readonly AssetTemplate[] = [
  { id: 'river-hvac', house: 'river', category: 'hvac', slot: 1, label: 'Air conditioning', grounds: 'Air conditioning' },
  { id: 'river-water-heater', house: 'river', category: 'water_heater', slot: 1, label: 'Water heater', grounds: PLATE_GROUNDS },
  { id: 'river-kitchen-main', house: 'river', category: 'kitchen_appliance', slot: 1, label: 'Main kitchen', grounds: 'Two kitchens' },
  { id: 'river-kitchen-rec', house: 'river', category: 'kitchen_appliance', slot: 2, label: 'Recreation wing kitchen', grounds: 'A second kitchen in the recreation wing' },
  { id: 'river-smart-lock', house: 'river', category: 'smart_lock', slot: 1, label: 'Smart lock', grounds: LOCK_GROUNDS },
  { id: 'river-hot-tub', house: 'river', category: 'hot_tub', slot: 1, label: 'Hot tub', grounds: 'Hot tub' },
  { id: 'river-barrel-sauna', house: 'river', category: 'barrel_sauna', slot: 1, label: 'Barrel sauna', grounds: 'Barrel sauna' },
  { id: 'river-ev-charger-1', house: 'river', category: 'ev_charger', slot: 1, label: 'EV charger 1', grounds: 'Three EV chargers' },
  { id: 'river-ev-charger-2', house: 'river', category: 'ev_charger', slot: 2, label: 'EV charger 2', grounds: 'Three EV chargers' },
  { id: 'river-ev-charger-3', house: 'river', category: 'ev_charger', slot: 3, label: 'EV charger 3', grounds: 'Three EV chargers' },
  { id: 'river-fire-pit', house: 'river', category: 'fire_pit', slot: 1, label: 'Fire pit', grounds: 'Fire pit' },
  { id: 'river-washer-dryer', house: 'river', category: 'washer_dryer', slot: 1, label: 'Washer and dryer', grounds: 'Washer and dryer' },
  { id: 'river-fireplace', house: 'river', category: 'fireplace', slot: 1, label: 'Great room fireplace', grounds: 'Great room with a fireplace' },

  { id: 'ranch-hvac', house: 'ranch', category: 'hvac', slot: 1, label: 'Air conditioning', grounds: 'Air conditioning' },
  { id: 'ranch-water-heater', house: 'ranch', category: 'water_heater', slot: 1, label: 'Water heater', grounds: PLATE_GROUNDS },
  { id: 'ranch-kitchen-main', house: 'ranch', category: 'kitchen_appliance', slot: 1, label: 'Main kitchen', grounds: 'Full kitchen with a wide island' },
  { id: 'ranch-kitchen-casita', house: 'ranch', category: 'kitchen_appliance', slot: 2, label: 'Casita kitchenette', grounds: 'Its own bath and kitchenette, apart from the main house.' },
  { id: 'ranch-smart-lock', house: 'ranch', category: 'smart_lock', slot: 1, label: 'Smart lock', grounds: LOCK_GROUNDS },
  { id: 'ranch-hot-tub', house: 'ranch', category: 'hot_tub', slot: 1, label: 'Hot tub under a pergola', grounds: 'Hot tub under a pergola' },
  { id: 'ranch-fire-pit', house: 'ranch', category: 'fire_pit', slot: 1, label: 'Gas fire pit', grounds: 'Gas fire pit with seating' },
  { id: 'ranch-washer-dryer', house: 'ranch', category: 'washer_dryer', slot: 1, label: 'Washer and dryer', grounds: 'Washer and dryer' },
  { id: 'ranch-fireplace', house: 'ranch', category: 'fireplace', slot: 1, label: 'Brick fireplace', grounds: 'A living room with a brick fireplace' },
  { id: 'ranch-patio', house: 'ranch', category: 'yard_patio', slot: 1, label: 'Patio furniture', grounds: 'Patio furniture' },

  { id: 'lindon-hvac', house: 'lindon', category: 'hvac', slot: 1, label: 'Air conditioning', grounds: 'Air conditioning' },
  { id: 'lindon-water-heater', house: 'lindon', category: 'water_heater', slot: 1, label: 'Water heater', grounds: PLATE_GROUNDS },
  { id: 'lindon-kitchen', house: 'lindon', category: 'kitchen_appliance', slot: 1, label: 'Full kitchen', grounds: 'Full kitchen' },
  { id: 'lindon-smart-lock', house: 'lindon', category: 'smart_lock', slot: 1, label: 'Smart lock', grounds: LOCK_GROUNDS },
  { id: 'lindon-washer-dryer', house: 'lindon', category: 'washer_dryer', slot: 1, label: 'Washer and dryer', grounds: 'Washer and dryer' },
  { id: 'lindon-fireplace', house: 'lindon', category: 'fireplace', slot: 1, label: 'Stone fireplace', grounds: 'Stone fireplace' },
  { id: 'lindon-grill', house: 'lindon', category: 'yard_patio', slot: 1, label: 'Barbecue grill', grounds: 'Barbecue grill' },
  { id: 'lindon-balcony', house: 'lindon', category: 'yard_patio', slot: 2, label: 'Balcony seating', grounds: 'Private balcony with bistro seating' },
];

const TEMPLATE_BY_ID = new Map<string, AssetTemplate>(TEMPLATES.map((item) => [item.id, item]));

/** One published unit each. Extra kitchen, HVAC, lock, and yard rows stay open. */
const SLOT_CAPPED: ReadonlySet<AssetCategory> = new Set([
  'barrel_sauna',
  'ev_charger',
  'hot_tub',
  'fire_pit',
  'fireplace',
]);

const HOUSE_RANK: Record<AssetHouseId, number> = { river: 0, ranch: 1, lindon: 2 };

const ISO_STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

const SECRET_SOURCES = [
  String.raw`\b(?:door|gate|entry|lockbox|garage|access|keypad|alarm)\s*codes?\b(?:\s*(?:is|was|of|:|=|#))?(?:\s*[A-Za-z0-9#*._@+-]+){0,3}`,
  String.raw`\b(?:pins?|passcodes?)\b(?:\s*(?:is|was|code|:|=|#))?\s*[#*]?\d{3,8}\b`,
  String.raw`\b\d{3,8}\s*(?:pins?|passcodes?)\b`,
  String.raw`\b(?:wi-?fi|wifi|wireless)(?:\s+(?:network|password|passcode|pass|key|code|ssid)s?){0,3}(?:\s*(?:is|was|:|=))?(?:\s+[A-Za-z0-9#*._@+-]+){0,3}`,
  String.raw`\b(?:passwords?|passcodes?)\b(?:\s*(?:is|was|:|=))?(?:\s+[A-Za-z0-9#*._@+-]+){0,3}`,
  String.raw`(?:\+?1[\s.-])?\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b`,
  String.raw`\+\d{10,15}\b`,
  String.raw`\b\d{10}\b`,
] as const;

const CSV_HEADER = [
  'house',
  'house_label',
  'category',
  'category_label',
  'label',
  'brand',
  'model',
  'serial',
  'purchased_on',
  'purchase_price',
  'warranty_ends',
  'warranty_status',
  'days_remaining',
  'notes',
  'template_id',
  'grounds',
  'updated_at',
];

function isHouse(value: unknown): value is AssetHouseId {
  return typeof value === 'string' && (ASSET_HOUSES as readonly string[]).includes(value);
}

function isCategory(value: unknown): value is AssetCategory {
  return typeof value === 'string' && (ASSET_CATEGORIES as readonly string[]).includes(value);
}

function isStatus(value: unknown): value is WarrantyStatus {
  return typeof value === 'string' && (WARRANTY_STATUSES as readonly string[]).includes(value);
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function tidyLine(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:])/g, (full: string) => full.trim())
    .replace(/([,.;:])\1+/g, (full: string) => full[0] ?? full)
    .replace(/^(?:[\s.,;:])+/, '')
    .replace(/(?:[\s.,;:])+$/, '')
    .trim();
}

function clip(text: string, max: number): string {
  const clean = tidyLine(text);
  if (clean.length <= max) return clean;
  return tidyLine(clean.slice(0, max));
}

export function stripAssetSecrets(text: string): string {
  let out = text;
  for (let pass = 0; pass < 4; pass += 1) {
    for (const source of SECRET_SOURCES) {
      out = out.replace(new RegExp(source, 'gi'), ' ');
    }
  }
  return tidyLine(out);
}

function cleanFreeText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  return clip(stripAssetSecrets(value), max);
}

function cleanSerial(value: unknown): string {
  if (typeof value !== 'string') return '';
  return clip(value, 64);
}

function parseIsoDay(value: string): Date | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

export function resolveToday(today?: string, now: Date = new Date()): string {
  if (typeof today === 'string' && parseIsoDay(today)) return today;
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function warrantyDaysRemaining(warrantyEnds: string, today?: string): number | null {
  const end = parseIsoDay(warrantyEnds);
  const start = parseIsoDay(resolveToday(today));
  if (!end || !start) return null;
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

export function warrantyStatus(warrantyEnds: string, today?: string): WarrantyStatus {
  const days = warrantyDaysRemaining(warrantyEnds, today);
  if (days === null) return 'unrecorded';
  if (days < 0) return 'expired';
  if (days <= 90) return 'expiring_90d';
  return 'active';
}

function readDate(value: unknown): { ok: true; date: string } | { ok: false } {
  if (value === null || value === undefined) return { ok: true, date: '' };
  if (typeof value !== 'string') return { ok: false };
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, date: '' };
  if (!parseIsoDay(trimmed)) return { ok: false };
  return { ok: true, date: trimmed };
}

function cleanPrice(value: unknown): { ok: true; price: number | null } | { ok: false } {
  if (value === null || value === undefined || value === '') return { ok: true, price: null };
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > 250000) return { ok: false };
    return { ok: true, price: Math.round(value * 100) / 100 };
  }
  if (typeof value !== 'string') return { ok: false };
  const trimmed = value.trim();
  if (!trimmed) return { ok: true, price: null };
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return { ok: false };
  const price = Number(trimmed);
  if (!Number.isFinite(price) || price > 250000) return { ok: false };
  return { ok: true, price: Math.round(price * 100) / 100 };
}

function safeId(value: string | undefined): string {
  if (!value) return '';
  const id = value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(id)) return '';
  return id;
}

function stamp(at: string | undefined): string {
  if (at && ISO_STAMP.test(at)) return at;
  return new Date().toISOString();
}

function categoryRank(category: AssetCategory): number {
  return ASSET_CATEGORIES.indexOf(category);
}

function templateSlot(id: string | null): number {
  if (!id) return 99;
  return TEMPLATE_BY_ID.get(id)?.slot ?? 99;
}

function refusalFor(category: AssetCategory): AssetRefusal {
  if (category === 'barrel_sauna') return 'sauna_not_on_house';
  if (category === 'ev_charger') return 'ev_not_on_house';
  if (category === 'hot_tub') return 'hot_tub_not_on_house';
  if (category === 'fire_pit') return 'fire_pit_not_on_house';
  return 'category';
}

function assetCap(house: AssetHouseId, category: AssetCategory): number {
  const slots = TEMPLATES.filter((item) => item.house === house && item.category === category).length;
  if (slots === 0) return 0;
  if (SLOT_CAPPED.has(category)) return slots;
  return 8;
}

export function emptyLedger(): AssetLedger {
  return { version: LEDGER_VERSION, assets: [] };
}

export function assetTemplates(house?: AssetHouseId): AssetTemplate[] {
  const rows = house ? TEMPLATES.filter((item) => item.house === house) : TEMPLATES;
  return rows.map((item) => ({ ...item }));
}

export function categoriesForHouse(house: AssetHouseId): AssetCategory[] {
  const present = new Set(TEMPLATES.filter((item) => item.house === house).map((item) => item.category));
  return ASSET_CATEGORIES.filter((category) => present.has(category));
}

export function categoryFit(house: AssetHouseId, category: AssetCategory): CategoryFit {
  const slots = TEMPLATES.filter((item) => item.house === house && item.category === category);
  if (slots.length > 0) {
    return {
      house,
      category,
      allowed: true,
      slots: slots.length,
      capped: SLOT_CAPPED.has(category),
      grounds: slots[0]?.grounds ?? '',
      refusal: null,
    };
  }
  return {
    house,
    category,
    allowed: false,
    slots: 0,
    capped: SLOT_CAPPED.has(category),
    grounds: '',
    refusal: refusalFor(category),
  };
}

export function visibleHouses(hideLindon?: boolean): AssetHouseId[] {
  if (hideLindon === true) return ['river', 'ranch'];
  return ['river', 'ranch', 'lindon'];
}

export function refusalMessage(reason: AssetRefusal): string {
  switch (reason) {
    case 'hidden':
      return 'Lindon stays on the owner desk.';
    case 'house':
      return 'Choose River, Ranch, or Lindon.';
    case 'category':
      return 'That equipment is not on this house.';
    case 'sauna_not_on_house':
      return 'The barrel sauna is only at the River House.';
    case 'ev_not_on_house':
      return 'The three EV chargers are only at the River House.';
    case 'hot_tub_not_on_house':
      return 'The hot tub is at the River House and the Ranch House.';
    case 'fire_pit_not_on_house':
      return 'The fire pit is at the River House and the Ranch House.';
    case 'label':
      return 'Add a short name from the plate.';
    case 'price':
      return 'Enter a purchase price, or leave it blank.';
    case 'date':
      return 'Use a real date, or leave it blank.';
    case 'slot':
      return 'That piece is already recorded. Edit the existing row.';
    default: {
      const exhaustive: never = reason;
      return exhaustive;
    }
  }
}

function sortAssets(assets: readonly AssetRecord[]): AssetRecord[] {
  return [...assets].sort((a, b) => {
    const house = HOUSE_RANK[a.house] - HOUSE_RANK[b.house];
    if (house !== 0) return house;
    const category = categoryRank(a.category) - categoryRank(b.category);
    if (category !== 0) return category;
    const slot = templateSlot(a.templateId) - templateSlot(b.templateId);
    if (slot !== 0) return slot;
    const label = a.label.localeCompare(b.label);
    if (label !== 0) return label;
    return a.id.localeCompare(b.id);
  });
}

function boundTemplate(house: AssetHouseId, category: AssetCategory, templateId: unknown): string | null {
  if (typeof templateId !== 'string' || !templateId.trim()) return null;
  const template = TEMPLATE_BY_ID.get(templateId.trim());
  if (!template || template.house !== house || template.category !== category) return null;
  return template.id;
}

function fallbackLabel(templateId: string | null, category: AssetCategory): string {
  if (templateId) return TEMPLATE_BY_ID.get(templateId)?.label ?? CATEGORY_LABEL[category];
  return CATEGORY_LABEL[category];
}

function parseAsset(value: unknown): AssetRecord | null {
  const record = asRecord(value);
  if (!record || !isHouse(record.house) || !isCategory(record.category)) return null;
  if (!categoryFit(record.house, record.category).allowed) return null;
  const id = safeId(typeof record.id === 'string' ? record.id : undefined);
  if (!id) return null;
  const templateId = boundTemplate(record.house, record.category, record.templateId);
  const label = cleanFreeText(record.label, 80) || fallbackLabel(templateId, record.category);
  if (!/[A-Za-z0-9]/.test(label)) return null;
  const purchased = readDate(record.purchasedOn);
  const warranty = readDate(record.warrantyEnds);
  const priced = cleanPrice(record.purchasePrice);
  return {
    id,
    house: record.house,
    category: record.category,
    templateId,
    label,
    brand: cleanFreeText(record.brand, 60),
    model: cleanFreeText(record.model, 60),
    serial: cleanSerial(record.serial),
    purchasedOn: purchased.ok ? purchased.date : '',
    purchasePrice: priced.ok ? priced.price : null,
    warrantyEnds: warranty.ok ? warranty.date : '',
    notes: cleanFreeText(record.notes, 600),
    updatedAt: typeof record.updatedAt === 'string' && ISO_STAMP.test(record.updatedAt) ? record.updatedAt : '',
  };
}

function enforceCaps(assets: readonly AssetRecord[]): AssetRecord[] {
  const counts = new Map<string, number>();
  const usedTemplates = new Set<string>();
  const kept: AssetRecord[] = [];
  for (const asset of assets) {
    const cap = assetCap(asset.house, asset.category);
    const key = `${asset.house}:${asset.category}`;
    const count = counts.get(key) ?? 0;
    if (count >= cap) continue;
    let templateId = asset.templateId;
    if (templateId && usedTemplates.has(templateId)) templateId = null;
    if (templateId) usedTemplates.add(templateId);
    kept.push(templateId === asset.templateId ? asset : { ...asset, templateId });
    counts.set(key, count + 1);
  }
  return kept;
}

export function sanitizeLedger(input: AssetLedger | null | undefined): AssetLedger {
  if (!input || !Array.isArray(input.assets)) return emptyLedger();
  const byId = new Map<string, AssetRecord>();
  for (const row of input.assets) {
    const parsed = parseAsset(row);
    if (parsed) byId.set(parsed.id, parsed);
  }
  return { version: LEDGER_VERSION, assets: enforceCaps(sortAssets([...byId.values()])) };
}

export function projectLedger(ledger: AssetLedger, opts?: LedgerOptions): AssetLedger {
  const clean = sanitizeLedger(ledger);
  if (opts?.hideLindon !== true) return clean;
  return { version: LEDGER_VERSION, assets: clean.assets.filter((asset) => asset.house !== 'lindon') };
}

function mintId(assets: readonly { id: string }[], house: AssetHouseId, category: AssetCategory): string {
  const taken = new Set(assets.map((row) => row.id));
  const slug = category.replace(/_/g, '-');
  let n = 1;
  let id = `asset-${house}-${slug}-${n}`;
  while (taken.has(id)) {
    n += 1;
    id = `asset-${house}-${slug}-${n}`;
  }
  return id;
}

export function upsertAsset(ledger: AssetLedger, draft: AssetDraft, opts?: LedgerOptions): AssetWriteResult {
  const fail = (reason: AssetRefusal): AssetWriteResult => ({
    ok: false,
    reason,
    ledger: projectLedger(ledger, opts),
  });
  const base = sanitizeLedger(ledger);
  if (!isHouse(draft.house)) return fail('house');
  const requestedId = safeId(typeof draft.id === 'string' ? draft.id : undefined);
  const existing = requestedId ? base.assets.find((row) => row.id === requestedId) : undefined;
  if (opts?.hideLindon === true && (draft.house === 'lindon' || existing?.house === 'lindon')) return fail('hidden');
  if (!isCategory(draft.category)) return fail('category');
  const fit = categoryFit(draft.house, draft.category);
  if (!fit.allowed) return fail(fit.refusal ?? 'category');
  const purchased = readDate(draft.purchasedOn ?? '');
  if (!purchased.ok) return fail('date');
  const warranty = readDate(draft.warrantyEnds ?? '');
  if (!warranty.ok) return fail('date');
  const priced = cleanPrice(draft.purchasePrice ?? '');
  if (!priced.ok) return fail('price');

  const house = draft.house;
  const category = draft.category;
  const id = existing?.id ?? (requestedId || mintId(base.assets, house, category));
  const siblings = base.assets.filter((row) => row.id !== id && row.house === house && row.category === category);
  if (siblings.length >= assetCap(house, category)) return fail('slot');

  let templateId: string | null = null;
  const requestedTemplate = typeof draft.templateId === 'string' ? draft.templateId.trim() : null;
  if (requestedTemplate) {
    const template = TEMPLATE_BY_ID.get(requestedTemplate);
    if (!template || template.house !== house || template.category !== category) return fail('category');
    if (base.assets.some((row) => row.id !== id && row.templateId === requestedTemplate)) return fail('slot');
    templateId = template.id;
  } else if (draft.templateId === '' && !fit.capped) {
    templateId = null;
  } else {
    const open = TEMPLATES.find(
      (item) => item.house === house && item.category === category && !base.assets.some((row) => row.id !== id && row.templateId === item.id),
    );
    if (!open) {
      if (fit.capped) return fail('slot');
      templateId = null;
    } else {
      templateId = open.id;
    }
  }

  const label = cleanFreeText(draft.label ?? '', 80) || fallbackLabel(templateId, category);
  if (!/[A-Za-z0-9]/.test(label)) return fail('label');
  const asset: AssetRecord = {
    id,
    house,
    category,
    templateId,
    label,
    brand: cleanFreeText(draft.brand ?? '', 60),
    model: cleanFreeText(draft.model ?? '', 60),
    serial: cleanSerial(draft.serial ?? ''),
    purchasedOn: purchased.date,
    purchasePrice: priced.price,
    warrantyEnds: warranty.date,
    notes: cleanFreeText(draft.notes ?? '', 600),
    updatedAt: stamp(opts?.at),
  };
  const next = sanitizeLedger({
    version: LEDGER_VERSION,
    assets: [...base.assets.filter((row) => row.id !== asset.id), asset],
  });
  const saved = next.assets.find((row) => row.id === asset.id);
  if (!saved) return fail('slot');
  return { ok: true, ledger: projectLedger(next, opts), asset: saved };
}

export function removeAsset(ledger: AssetLedger, id: string, opts?: LedgerOptions): AssetLedger {
  const clean = sanitizeLedger(ledger);
  const existing = clean.assets.find((row) => row.id === id);
  if (!existing || (opts?.hideLindon === true && existing.house === 'lindon')) return projectLedger(clean, opts);
  return projectLedger(
    { version: LEDGER_VERSION, assets: clean.assets.filter((row) => row.id !== id) },
    opts,
  );
}

function entryHouse(entry: RegisterEntry): AssetHouseId {
  return entry.kind === 'open' ? entry.template.house : entry.asset.house;
}

export function buildRegister(ledger: AssetLedger, query: RegisterQuery = {}): RegisterEntry[] {
  const today = resolveToday(query.today);
  const hideLindon = query.hideLindon === true;
  if (query.house && query.house !== 'all' && !isHouse(query.house)) return [];
  if (query.category && query.category !== 'all' && !isCategory(query.category)) return [];
  if (query.status && query.status !== 'all' && !isStatus(query.status)) return [];
  const houseFilter = query.house && query.house !== 'all' ? query.house : 'all';
  const categoryFilter = query.category && query.category !== 'all' ? query.category : 'all';
  const statusFilter = query.status && query.status !== 'all' ? query.status : 'all';
  if (hideLindon && houseFilter === 'lindon') return [];

  const assets = projectLedger(ledger, { hideLindon }).assets.filter((asset) => {
    if (houseFilter !== 'all' && asset.house !== houseFilter) return false;
    if (categoryFilter !== 'all' && asset.category !== categoryFilter) return false;
    return true;
  });
  const templates = assetTemplates().filter((template) => {
    if (hideLindon && template.house === 'lindon') return false;
    if (houseFilter !== 'all' && template.house !== houseFilter) return false;
    if (categoryFilter !== 'all' && template.category !== categoryFilter) return false;
    return true;
  });

  const byTemplate = new Map<string, AssetRecord>();
  for (const asset of assets) {
    if (asset.templateId) byTemplate.set(asset.templateId, asset);
  }

  const entries: RegisterEntry[] = [];
  const consumed = new Set<string>();
  for (const template of templates) {
    const asset = byTemplate.get(template.id);
    if (asset) {
      consumed.add(asset.id);
      const status = warrantyStatus(asset.warrantyEnds, today);
      if (statusFilter === 'all' || statusFilter === status) {
        entries.push({ kind: 'asset', asset, status, template });
      }
    } else if (statusFilter === 'all' || statusFilter === 'unrecorded') {
      entries.push({ kind: 'open', template, status: 'unrecorded' });
    }
  }
  for (const asset of assets) {
    if (consumed.has(asset.id)) continue;
    const status = warrantyStatus(asset.warrantyEnds, today);
    if (statusFilter !== 'all' && statusFilter !== status) continue;
    entries.push({ kind: 'asset', asset, status, template: null });
  }
  return entries.sort((a, b) => {
    const house = HOUSE_RANK[entryHouse(a)] - HOUSE_RANK[entryHouse(b)];
    if (house !== 0) return house;
    const categoryA = a.kind === 'open' ? a.template.category : a.asset.category;
    const categoryB = b.kind === 'open' ? b.template.category : b.asset.category;
    const category = categoryRank(categoryA) - categoryRank(categoryB);
    if (category !== 0) return category;
    const slotA = a.kind === 'open' ? a.template.slot : templateSlot(a.asset.templateId);
    const slotB = b.kind === 'open' ? b.template.slot : templateSlot(b.asset.templateId);
    return slotA - slotB;
  });
}

export function warrantySummary(ledger: AssetLedger, query: RegisterQuery = {}): WarrantySummary {
  const summary: WarrantySummary = {
    asOf: resolveToday(query.today),
    active: 0,
    expiring_90d: 0,
    expired: 0,
    unrecorded: 0,
  };
  for (const entry of buildRegister(ledger, { ...query, status: 'all', category: 'all' })) {
    summary[entry.status] += 1;
  }
  return summary;
}

export function warrantyAlerts(ledger: AssetLedger, query: RegisterQuery = {}): WarrantyAlert[] {
  const today = resolveToday(query.today);
  const alerts: WarrantyAlert[] = [];
  for (const entry of buildRegister(ledger, { ...query, status: 'all', category: 'all' })) {
    if (entry.kind === 'open') {
      alerts.push({
        id: entry.template.id,
        house: entry.template.house,
        houseLabel: HOUSE_LABEL[entry.template.house],
        category: entry.template.category,
        categoryLabel: CATEGORY_LABEL[entry.template.category],
        label: entry.template.label,
        grounds: entry.template.grounds,
        status: 'unrecorded',
        warrantyEnds: '',
        daysRemaining: null,
      });
      continue;
    }
    if (entry.status === 'active') continue;
    alerts.push({
      id: entry.asset.id,
      house: entry.asset.house,
      houseLabel: HOUSE_LABEL[entry.asset.house],
      category: entry.asset.category,
      categoryLabel: CATEGORY_LABEL[entry.asset.category],
      label: entry.asset.label,
      grounds: entry.template?.grounds ?? categoryFit(entry.asset.house, entry.asset.category).grounds,
      status: entry.status,
      warrantyEnds: entry.asset.warrantyEnds,
      daysRemaining: warrantyDaysRemaining(entry.asset.warrantyEnds, today),
    });
  }
  return alerts;
}

function statusSentence(label: string, status: WarrantyStatus, end: string, days: number | null): string {
  if (status === 'unrecorded') return `${label} — Not recorded`;
  if (status === 'expired') {
    const ago = days === null ? '' : days === -1 ? ' (yesterday)' : ` (${Math.abs(days)} days ago)`;
    return `${label} — Expired ${end}${ago}`;
  }
  if (status === 'expiring_90d') {
    if (days === 0) return `${label} — Expires today (${end})`;
    if (days === 1) return `${label} — Expires tomorrow (${end})`;
    return `${label} — Expires in ${days ?? 0} days (${end})`;
  }
  return `${label} — Active through ${end}`;
}

function entryLines(entry: RegisterEntry, today: string): string[] {
  if (entry.kind === 'open') return [`  ${entry.template.label} — Not recorded`];
  const asset = entry.asset;
  const days = warrantyDaysRemaining(asset.warrantyEnds, today);
  const lines = [`  ${statusSentence(asset.label, entry.status, asset.warrantyEnds, days)}`];
  const plate = cleanFreeText(`${asset.brand} ${asset.model}`, 160);
  if (plate) lines.push(`    ${plate}`);
  if (asset.serial) lines.push(`    Serial ${cleanSerial(asset.serial)}`);
  if (asset.purchasedOn) lines.push(`    Purchased ${asset.purchasedOn}`);
  if (asset.purchasePrice !== null) lines.push(`    Purchase price ${asset.purchasePrice}`);
  if (asset.notes) lines.push(`    Notes ${cleanFreeText(asset.notes, 600)}`);
  return lines;
}

export function maintenanceSummary(ledger: AssetLedger, query: RegisterQuery = {}): string {
  const today = resolveToday(query.today);
  const scope: RegisterQuery = { ...query, status: 'all', category: 'all' };
  const entries = buildRegister(ledger, scope);
  const summary = warrantySummary(ledger, scope);
  const houses = visibleHouses(query.hideLindon).filter((house) => !query.house || query.house === 'all' || query.house === house);
  const lines = ['Utah Mountain Luxury', 'Asset and warranty register', `As of ${today}`, ''];
  for (const house of houses) {
    lines.push(HOUSE_LABEL[house]);
    const rows = entries.filter((entry) => entryHouse(entry) === house);
    if (rows.length === 0) lines.push('  Nothing to record for this house.');
    for (const entry of rows) lines.push(...entryLines(entry, today));
    lines.push('');
  }
  lines.push('Counts');
  lines.push(`Active ${summary.active}`);
  lines.push(`Expiring within 90 days ${summary.expiring_90d}`);
  lines.push(`Expired ${summary.expired}`);
  lines.push(`Not recorded ${summary.unrecorded}`);
  return lines.join('\n').trim();
}

function recordedAssets(ledger: AssetLedger, query: RegisterQuery): AssetRecord[] {
  const assets: AssetRecord[] = [];
  for (const entry of buildRegister(ledger, { ...query, status: 'all', category: 'all' })) {
    if (entry.kind === 'asset') assets.push(entry.asset);
  }
  return assets;
}

function csvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@]/.test(cell)) cell = `'${cell}`;
  if (/[",\n]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

function groundsFor(asset: AssetRecord): string {
  if (asset.templateId) return TEMPLATE_BY_ID.get(asset.templateId)?.grounds ?? '';
  return categoryFit(asset.house, asset.category).grounds;
}

export function assetsToCsv(ledger: AssetLedger, query: RegisterQuery = {}): string {
  const today = resolveToday(query.today);
  const lines = [CSV_HEADER.join(',')];
  for (const asset of recordedAssets(ledger, query)) {
    const notes = cleanFreeText(asset.notes, 600);
    const label = cleanFreeText(asset.label, 80) || CATEGORY_LABEL[asset.category];
    lines.push(
      [
        asset.house,
        HOUSE_LABEL[asset.house],
        asset.category,
        CATEGORY_LABEL[asset.category],
        label,
        cleanFreeText(asset.brand, 60),
        cleanFreeText(asset.model, 60),
        cleanSerial(asset.serial),
        asset.purchasedOn,
        asset.purchasePrice === null ? '' : String(asset.purchasePrice),
        asset.warrantyEnds,
        warrantyStatus(asset.warrantyEnds, today),
        warrantyDaysRemaining(asset.warrantyEnds, today)?.toString() ?? '',
        notes,
        asset.templateId ?? '',
        groundsFor(asset),
        asset.updatedAt,
      ]
        .map(csvCell)
        .join(','),
    );
  }
  return lines.join('\n');
}

export function assetsToJson(ledger: AssetLedger, query: RegisterQuery = {}): string {
  const today = resolveToday(query.today);
  const scope: RegisterQuery = { ...query, status: 'all', category: 'all' };
  const assets = recordedAssets(ledger, scope).map((asset) => ({
    id: asset.id,
    house: asset.house,
    houseLabel: HOUSE_LABEL[asset.house],
    category: asset.category,
    categoryLabel: CATEGORY_LABEL[asset.category],
    templateId: asset.templateId,
    label: cleanFreeText(asset.label, 80) || CATEGORY_LABEL[asset.category],
    brand: cleanFreeText(asset.brand, 60),
    model: cleanFreeText(asset.model, 60),
    serial: cleanSerial(asset.serial),
    purchasedOn: asset.purchasedOn,
    purchasePrice: asset.purchasePrice,
    warrantyEnds: asset.warrantyEnds,
    warrantyStatus: warrantyStatus(asset.warrantyEnds, today),
    daysRemaining: warrantyDaysRemaining(asset.warrantyEnds, today),
    notes: cleanFreeText(asset.notes, 600),
    grounds: groundsFor(asset),
    updatedAt: asset.updatedAt,
  }));
  return JSON.stringify(
    {
      version: LEDGER_VERSION,
      asOf: today,
      summary: warrantySummary(ledger, scope),
      assets,
      alerts: warrantyAlerts(ledger, scope),
    },
    null,
    2,
  );
}

function parseStored(raw: string | null): AssetLedger | null {
  if (!raw) return null;
  try {
    const parsed = asRecord(JSON.parse(raw));
    if (!parsed || !Array.isArray(parsed.assets)) return null;
    return sanitizeLedger({ version: LEDGER_VERSION, assets: parsed.assets as AssetRecord[] });
  } catch {
    return null;
  }
}

export function loadLedger(store: KeyValueStore, opts?: LedgerOptions): AssetLedger {
  try {
    return projectLedger(parseStored(store.getItem(ASSET_STORAGE_KEY)) ?? emptyLedger(), opts);
  } catch {
    return emptyLedger();
  }
}

function readRawLindon(store: KeyValueStore): unknown[] {
  const raw = store.getItem(ASSET_STORAGE_KEY);
  if (!raw) return [];
  const parsed = asRecord(JSON.parse(raw));
  if (!parsed || !Array.isArray(parsed.assets)) return [];
  return parsed.assets.filter((row) => asRecord(row)?.house === 'lindon');
}

function separateIds(visible: readonly AssetRecord[], hidden: readonly unknown[]): AssetRecord[] {
  const taken = new Set<string>();
  for (const row of hidden) {
    const id = asRecord(row)?.id;
    if (typeof id === 'string' && id) taken.add(id);
  }
  return visible.map((asset) => {
    if (!taken.has(asset.id)) {
      taken.add(asset.id);
      return asset;
    }
    let n = 2;
    let next = `${asset.id}-${n}`;
    while (taken.has(next)) {
      n += 1;
      next = `${asset.id}-${n}`;
    }
    taken.add(next);
    return { ...asset, id: next };
  });
}

export function saveLedger(store: KeyValueStore, ledger: AssetLedger, opts?: LedgerOptions): void {
  try {
    const clean = sanitizeLedger(ledger);
    if (opts?.hideLindon === true) {
      const hidden = readRawLindon(store);
      const visible = separateIds(
        clean.assets.filter((asset) => asset.house !== 'lindon'),
        hidden,
      );
      store.setItem(ASSET_STORAGE_KEY, JSON.stringify({ version: LEDGER_VERSION, assets: [...visible, ...hidden] }));
      return;
    }
    store.setItem(ASSET_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    /* The desk still works for this session when storage is blocked. */
  }
}
