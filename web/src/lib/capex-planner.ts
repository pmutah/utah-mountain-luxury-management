/**
 * Owner multi-year CapEx, furnishings, and property refresh reserve.
 *
 * River, Ranch, and Lindon each keep their own project list. The list starts
 * empty. Templates name real work from the published house text and never
 * invent a dollar amount, a contractor quote, or a completed spend.
 *
 * Sauna, EV charger, and septic starters belong to the River House only.
 * A hot tub starter belongs to River and Ranch. Lindon stays on the fenced
 * yard, interior, air conditioning, furnishings, and valley upkeep.
 *
 * A partner session passes `hideLindon`. Those saves leave Lindon rows on
 * disk under `uml-capex-planner-v1` and omit them from counts, briefs, and exports.
 */
import { houseProfile } from './house-catalog';
import { houseStay } from './house-stay';

export const CAPEX_STORAGE_KEY = 'uml-capex-planner-v1';

export const CAPEX_HOUSES = ['river', 'ranch', 'lindon'] as const;
export type CapExHouseId = (typeof CAPEX_HOUSES)[number];

export const CAPEX_CATEGORIES = ['exterior', 'furnishings', 'mechanical', 'amenity', 'safety'] as const;
export type CapExCategory = (typeof CAPEX_CATEGORIES)[number];

export const CAPEX_PRIORITIES = ['essential', 'guest_impact', 'polish'] as const;
export type CapExPriority = (typeof CAPEX_PRIORITIES)[number];

export const CAPEX_STATUSES = ['planned', 'quoting', 'scheduled', 'complete'] as const;
export type CapExStatus = (typeof CAPEX_STATUSES)[number];

export const TAX_BUCKETS = ['repair_or_maintenance', 'capital_improvement'] as const;
export type TaxBucket = (typeof TAX_BUCKETS)[number];

/** Whole dollars an owner may type. Larger figures are rejected so an account number cannot be stored as a price. */
export const MAX_ENTERED_USD = 1_000_000;

export const TITLE_LIMIT = 80;
export const TIMING_LIMIT = 240;
export const NOTE_LIMIT = 400;
export const CAPEX_REDACTION = '[removed]';

export const CPA_CONFIRM_LABEL = 'Confirm with CPA';

export const RESERVE_DISCLAIMER =
  'Amounts stay blank until you enter them. This brief does not invent prices. Tax tags are labels only. Confirm with CPA.';

export const HOUSE_LABEL: Record<CapExHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

export const CATEGORY_LABEL: Record<CapExCategory, string> = {
  exterior: 'Exterior',
  furnishings: 'Furnishings',
  mechanical: 'Mechanical',
  amenity: 'Amenity',
  safety: 'Safety',
};

export const PRIORITY_LABEL: Record<CapExPriority, string> = {
  essential: 'Essential',
  guest_impact: 'Guest impact',
  polish: 'Polish',
};

export const STATUS_LABEL: Record<CapExStatus, string> = {
  planned: 'Planned',
  quoting: 'Quoting',
  scheduled: 'Scheduled',
  complete: 'Complete',
};

export const TAX_BUCKET_LABEL: Record<TaxBucket, string> = {
  repair_or_maintenance: 'Repair or maintenance',
  capital_improvement: 'Capital improvement',
};

export type CapExProject = {
  id: string;
  house: CapExHouseId;
  title: string;
  category: CapExCategory;
  priority: CapExPriority;
  status: CapExStatus;
  taxBucket: TaxBucket;
  timingNote: string;
  targetQuarter: string | null;
  estimatedUsd: number | null;
  actualUsd: number | null;
  notes: string;
  templateId: string | null;
};

export type CapExPlannerState = {
  version: 1;
  projects: CapExProject[];
};

export type CapExTemplate = {
  id: string;
  house: CapExHouseId;
  title: string;
  category: CapExCategory;
  priority: CapExPriority;
  taxBucket: TaxBucket;
  timingNote: string;
  /** Published phrases this starter cites, joined with a middle dot. */
  grounds: string;
};

export type CapExFilter = {
  hideLindon?: boolean;
  house?: CapExHouseId | 'all';
  status?: CapExStatus | 'all';
  priority?: CapExPriority | 'all';
};

export type CapExSummary = {
  partnerView: boolean;
  house: CapExHouseId | 'all' | 'none';
  houses: CapExHouseId[];
  projectCount: number;
  byStatus: Record<CapExStatus, number>;
  byPriority: Record<CapExPriority, number>;
  byHouse: Partial<Record<CapExHouseId, number>>;
  /** Sum of entered estimates. Null when every project in view is still unpriced. */
  plannedReserveUsd: number | null;
  /** Sum of entered actuals. Null when no actual has been entered. */
  actualSpendUsd: number | null;
  unpricedCount: number;
  pricedCount: number;
  actualCount: number;
};

/** Storage with getItem and setItem. Calls are guarded because storage can throw. */
export type CapExStore = Pick<Storage, 'getItem' | 'setItem'>;

export type ProjectInput = {
  id?: string;
  house: CapExHouseId;
  title: string;
  category: CapExCategory;
  priority: CapExPriority;
  status?: CapExStatus;
  taxBucket: TaxBucket;
  timingNote?: string;
  targetQuarter?: string | null;
  estimatedUsd?: number | string | null;
  actualUsd?: number | string | null;
  notes?: string;
  templateId?: string | null;
};

export type CapExRefusal = 'hidden' | 'invalid' | 'not_found' | 'amenity' | 'money' | 'quarter';

export type CapExResult =
  | { ok: true; state: CapExPlannerState }
  | { ok: false; reason: CapExRefusal; state: CapExPlannerState };

export type AmenityFlags = {
  hotTub: boolean;
  sauna: boolean;
  septic: boolean;
  evChargers: boolean;
};

type TemplateCandidate = {
  id: string;
  house: CapExHouseId;
  title: string;
  category: CapExCategory;
  priority: CapExPriority;
  taxBucket: TaxBucket;
  timingNote: string;
  requires: readonly string[];
};

const DASH = ' \u2014 ';

const HARD_DENY: Record<CapExHouseId, readonly RegExp[]> = {
  river: [],
  ranch: [/\bsaunas?\b/i, /\bev\s+chargers?\b/i, /\belectric\s+vehicle\s+chargers?\b/i, /\bseptic\b/i],
  lindon: [
    /\bsaunas?\b/i,
    /\bev\s+chargers?\b/i,
    /\belectric\s+vehicle\s+chargers?\b/i,
    /\bseptic\b/i,
    /\bhot[\s-]?tubs?\b/i,
  ],
};

function isHouse(value: unknown): value is CapExHouseId {
  return value === 'river' || value === 'ranch' || value === 'lindon';
}

function isCategory(value: unknown): value is CapExCategory {
  return value === 'exterior' || value === 'furnishings' || value === 'mechanical' || value === 'amenity' || value === 'safety';
}

function isPriority(value: unknown): value is CapExPriority {
  return value === 'essential' || value === 'guest_impact' || value === 'polish';
}

function isStatus(value: unknown): value is CapExStatus {
  return value === 'planned' || value === 'quoting' || value === 'scheduled' || value === 'complete';
}

function isTaxBucket(value: unknown): value is TaxBucket {
  return value === 'repair_or_maintenance' || value === 'capital_improvement';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function publishedText(house: CapExHouseId): string {
  const profile = houseProfile(house);
  const stay = houseStay(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    ...stay.notes.flatMap((note) => [note.title, note.body]),
    ...stay.checkout,
    stay.arrival,
    stay.parking,
  ]
    .join('\n')
    .toLowerCase();
}

const PUBLISHED_TEXT: Record<CapExHouseId, string> = {
  river: publishedText('river'),
  ranch: publishedText('ranch'),
  lindon: publishedText('lindon'),
};

/** What the published listing and stay guide actually say. City names in the arrival line are not amenities. */
export function amenityFlags(house: CapExHouseId): AmenityFlags {
  const blob = isHouse(house) ? PUBLISHED_TEXT[house] : '';
  return {
    hotTub: /\bhot tub\b/.test(blob),
    sauna: /\bsauna\b/.test(blob),
    septic: /\bseptic\b/.test(blob),
    evChargers: /\bev\s+chargers?\b/.test(blob),
  };
}

export function visibleCapExHouses(hideLindon = false): CapExHouseId[] {
  if (hideLindon) return ['river', 'ranch'];
  return [...CAPEX_HOUSES];
}

export function taxBucketLabel(bucket: TaxBucket): string {
  const name = TAX_BUCKET_LABEL[bucket] ?? TAX_BUCKET_LABEL.repair_or_maintenance;
  return `${name}${DASH}${CPA_CONFIRM_LABEL}`;
}

export function emptyPlanner(): CapExPlannerState {
  return { version: 1, projects: [] };
}

/** Drop SSNs, bank and account numbers, door codes, and Wi-Fi passwords. Other words stay. */
export function scrubCapExNote(raw: unknown, max = NOTE_LIMIT): string {
  if (typeof raw !== 'string') return '';
  const flat = raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);
  if (!flat) return '';
  const patterns = [
    /\b\d{3}[.\s-]\d{2}[.\s-]\d{4}\b/g,
    /\b(?:account|acct\.?|routing|iban)(?:\s*(?:number|no\.?|#))?\s*[:#-]?\s*\d[\d -]{5,}\d/gi,
    /\b\d{8,17}\b/g,
    /\b(?:door|lock|gate|entry)\s*codes?\s*(?:is|of|:|=)?\s*[#*]?\s*[A-Za-z0-9][A-Za-z0-9-]{2,16}\b/gi,
    /\b(?:wi-?fi|wifi|wireless)(?:\s+[a-z0-9_-]+){0,3}\s*(?:password|passcode|pass|pwd|key)\s*(?:is|:|=)?\s*\S+/gi,
    /\b(?:password|passcode)\s*(?:is|:|=)\s*\S+/gi,
  ];
  let next = flat;
  for (const pattern of patterns) next = next.replace(pattern, CAPEX_REDACTION);
  const limit = Number.isInteger(max) && max > 0 ? max : NOTE_LIMIT;
  return next
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, (gap) => gap.trim())
    .trim()
    .slice(0, limit);
}

export function parseUsd(value: unknown): number | null | 'invalid' {
  if (value == null) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const normalized = trimmed.replace(/[$,\s]/g, '');
    if (!/^\d+$/.test(normalized)) return 'invalid';
    return finishUsd(Number(normalized));
  }
  if (typeof value === 'number') return finishUsd(value);
  return 'invalid';
}

function finishUsd(value: number): number | 'invalid' {
  if (!Number.isInteger(value) || value < 0 || value > MAX_ENTERED_USD) return 'invalid';
  return value;
}

/** `YYYY-Q1` through `YYYY-Q4`, years 2000 to 2099. Blank becomes null. */
export function parseTargetQuarter(value: unknown): string | null | 'invalid' {
  if (value == null) return null;
  if (typeof value !== 'string') return 'invalid';
  const trimmed = value.trim().toUpperCase();
  if (!trimmed) return null;
  const match = /^(20\d{2})-Q([1-4])$/.exec(trimmed);
  if (!match) return 'invalid';
  return `${match[1]}-Q${match[2]}`;
}

export function formatEnteredUsd(value: number | null): string {
  if (value == null) return 'Unpriced';
  const digits = String(value);
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `USD ${grouped}`;
}

function amenityForbidden(house: CapExHouseId, text: string): boolean {
  return HARD_DENY[house].some((pattern) => pattern.test(text));
}

function cleanId(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const id = value.trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id)) return null;
  return id;
}

function candidate(value: TemplateCandidate): TemplateCandidate {
  return value;
}

const CANDIDATES: readonly TemplateCandidate[] = [
  candidate({
    id: 'river-hot-tub',
    house: 'river',
    title: 'Hot tub refresh',
    category: 'amenity',
    priority: 'guest_impact',
    taxBucket: 'capital_improvement',
    timingNote: 'Before peak summer groups, and again before canyon winter.',
    requires: ['Hot tub', 'with the river running past'],
  }),
  candidate({
    id: 'river-barrel-sauna',
    house: 'river',
    title: 'Barrel sauna refresh',
    category: 'amenity',
    priority: 'guest_impact',
    taxBucket: 'capital_improvement',
    timingNote: 'Before winter use, and again at spring startup.',
    requires: ['Barrel sauna'],
  }),
  candidate({
    id: 'river-ev-chargers',
    house: 'river',
    title: 'EV charger refresh',
    category: 'mechanical',
    priority: 'essential',
    taxBucket: 'capital_improvement',
    timingNote: 'Before summer groups, and again before winter.',
    requires: ['Three EV chargers'],
  }),
  candidate({
    id: 'river-septic',
    house: 'river',
    title: 'Septic refresh',
    category: 'mechanical',
    priority: 'essential',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Before peak group months. Only toilet paper belongs in the toilets.',
    requires: ['The house is on septic.'],
  }),
  candidate({
    id: 'river-frontage',
    house: 'river',
    title: 'River frontage upkeep',
    category: 'exterior',
    priority: 'essential',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Walk the frontage in spring runoff.',
    requires: ['Provo River frontage'],
  }),
  candidate({
    id: 'river-bank-safety',
    house: 'river',
    title: 'River bank safety refresh',
    category: 'safety',
    priority: 'essential',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Spring, when the water runs cold and fast.',
    requires: ['Watch kids near the bank'],
  }),
  candidate({
    id: 'river-furnishings',
    house: 'river',
    title: 'Linen and furnishing refresh',
    category: 'furnishings',
    priority: 'guest_impact',
    taxBucket: 'capital_improvement',
    timingNote: 'Between peak summer and the winter canyon season.',
    requires: ['Linens and towels'],
  }),
  candidate({
    id: 'river-hvac',
    house: 'river',
    title: 'Air conditioning service',
    category: 'mechanical',
    priority: 'essential',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Spring startup and fall shutdown.',
    requires: ['Air conditioning'],
  }),
  candidate({
    id: 'river-fire-pit',
    house: 'river',
    title: 'Fire pit refresh',
    category: 'exterior',
    priority: 'polish',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Start of the warm season, and again in early fall.',
    requires: ['Fire pit'],
  }),
  candidate({
    id: 'ranch-hot-tub',
    house: 'ranch',
    title: 'Hot tub and pergola refresh',
    category: 'amenity',
    priority: 'guest_impact',
    taxBucket: 'capital_improvement',
    timingNote: 'Open the season in spring and confirm the cover routine before winter.',
    requires: ['Hot tub under a pergola'],
  }),
  candidate({
    id: 'ranch-hot-tub-safety',
    house: 'ranch',
    title: 'Hot tub cover and glass rule',
    category: 'safety',
    priority: 'essential',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Each season, before guests arrive.',
    requires: ['No glass in or near the tub'],
  }),
  candidate({
    id: 'ranch-fire-pit',
    house: 'ranch',
    title: 'Gas fire pit refresh',
    category: 'exterior',
    priority: 'polish',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Spring and early fall.',
    requires: ['Gas fire pit with seating'],
  }),
  candidate({
    id: 'ranch-yard',
    house: 'ranch',
    title: 'Fenced yard and lawn refresh',
    category: 'exterior',
    priority: 'essential',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Spring green-up and late fall.',
    requires: ['Fenced yard and lawn'],
  }),
  candidate({
    id: 'ranch-furnishings',
    house: 'ranch',
    title: 'King bed and linen refresh',
    category: 'furnishings',
    priority: 'guest_impact',
    taxBucket: 'capital_improvement',
    timingNote: 'Between reunion season and winter.',
    requires: ['Six king beds'],
  }),
  candidate({
    id: 'ranch-hvac',
    house: 'ranch',
    title: 'Air conditioning service',
    category: 'mechanical',
    priority: 'essential',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Spring startup and fall shutdown in the valley.',
    requires: ['Air conditioning'],
  }),
  candidate({
    id: 'ranch-fireplace',
    house: 'ranch',
    title: 'Brick fireplace check',
    category: 'safety',
    priority: 'essential',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Before the heating season.',
    requires: ['brick fireplace'],
  }),
  candidate({
    id: 'ranch-game-room',
    house: 'ranch',
    title: 'Game room furnishing refresh',
    category: 'furnishings',
    priority: 'polish',
    taxBucket: 'capital_improvement',
    timingNote: 'A midweek between large groups.',
    requires: ['Pool table'],
  }),
  candidate({
    id: 'lindon-yard',
    house: 'lindon',
    title: 'Fenced yard refresh',
    category: 'exterior',
    priority: 'essential',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Spring and late fall.',
    requires: ['Fenced yard'],
  }),
  candidate({
    id: 'lindon-hvac',
    house: 'lindon',
    title: 'Air conditioning service',
    category: 'mechanical',
    priority: 'essential',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Spring startup and fall shutdown.',
    requires: ['Air conditioning'],
  }),
  candidate({
    id: 'lindon-furnishings',
    house: 'lindon',
    title: 'Interior furnishings refresh',
    category: 'furnishings',
    priority: 'guest_impact',
    taxBucket: 'capital_improvement',
    timingNote: 'Interior refresh between guest stays.',
    requires: ['taken back to the studs'],
  }),
  candidate({
    id: 'lindon-valley',
    house: 'lindon',
    title: 'Valley property upkeep',
    category: 'exterior',
    priority: 'essential',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Spring through fall valley upkeep.',
    requires: ['north Utah County'],
  }),
  candidate({
    id: 'lindon-porch',
    house: 'lindon',
    title: 'Porch and balcony upkeep',
    category: 'exterior',
    priority: 'polish',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Spring and late fall.',
    requires: ['Covered front porch', 'Private balcony with bistro seating'],
  }),
  candidate({
    id: 'lindon-fireplace',
    house: 'lindon',
    title: 'Stone fireplace check',
    category: 'safety',
    priority: 'essential',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Before the heating season.',
    requires: ['Stone fireplace'],
  }),
  candidate({
    id: 'lindon-grill',
    house: 'lindon',
    title: 'Barbecue grill refresh',
    category: 'amenity',
    priority: 'guest_impact',
    taxBucket: 'repair_or_maintenance',
    timingNote: 'Before the summer cookout season, and again in early fall.',
    requires: ['Barbecue grill'],
  }),
];

function materialize(entry: TemplateCandidate): CapExTemplate | null {
  const blob = PUBLISHED_TEXT[entry.house];
  if (!entry.requires.every((needle) => blob.includes(needle.toLowerCase()))) return null;
  const template: CapExTemplate = {
    id: entry.id,
    house: entry.house,
    title: entry.title,
    category: entry.category,
    priority: entry.priority,
    taxBucket: entry.taxBucket,
    timingNote: entry.timingNote,
    grounds: entry.requires.join(' · '),
  };
  const text = `${template.title}\n${template.timingNote}\n${template.grounds}`;
  if (amenityForbidden(template.house, text)) return null;
  return Object.freeze(template);
}

const TEMPLATES: readonly CapExTemplate[] = Object.freeze(
  CANDIDATES.flatMap((entry) => {
    const template = materialize(entry);
    return template ? [template] : [];
  }),
);

export function capexTemplates(opts?: { hideLindon?: boolean; house?: CapExHouseId | 'all' }): CapExTemplate[] {
  const hideLindon = opts?.hideLindon === true;
  const house = opts?.house;
  return TEMPLATES.filter((template) => {
    if (hideLindon && template.house === 'lindon') return false;
    if (house && house !== 'all' && template.house !== house) return false;
    return true;
  });
}

function nextCapExId(projects: readonly { id: string }[]): string {
  const used = new Set(projects.map((project) => project.id));
  let n = 1;
  while (used.has(`capex-${n}`)) n += 1;
  return `capex-${n}`;
}

function meaningful(text: string): boolean {
  return text.replaceAll(CAPEX_REDACTION, '').trim().length >= 3;
}

function fail(state: CapExPlannerState, reason: CapExRefusal): CapExResult {
  return { ok: false, reason, state };
}

function shell(state: CapExPlannerState | null | undefined): CapExPlannerState {
  if (!state || !Array.isArray(state.projects)) return emptyPlanner();
  return state.version === 1 ? state : { version: 1, projects: state.projects };
}

type Built =
  | { ok: true; project: CapExProject }
  | { ok: false; reason: Exclude<CapExRefusal, 'hidden' | 'not_found'> };

function buildProject(input: ProjectInput, id: string): Built {
  if (!isHouse(input.house) || !isCategory(input.category) || !isPriority(input.priority) || !isTaxBucket(input.taxBucket)) {
    return { ok: false, reason: 'invalid' };
  }
  const status = input.status ?? 'planned';
  if (!isStatus(status)) return { ok: false, reason: 'invalid' };
  const title = scrubCapExNote(input.title, TITLE_LIMIT);
  if (!meaningful(title)) return { ok: false, reason: 'invalid' };
  const timingNote = scrubCapExNote(input.timingNote ?? '', TIMING_LIMIT);
  const notes = scrubCapExNote(input.notes ?? '', NOTE_LIMIT);
  const quarter = parseTargetQuarter(input.targetQuarter === undefined ? null : input.targetQuarter);
  if (quarter === 'invalid') return { ok: false, reason: 'quarter' };
  const estimatedUsd = parseUsd(input.estimatedUsd === undefined ? null : input.estimatedUsd);
  const actualUsd = parseUsd(input.actualUsd === undefined ? null : input.actualUsd);
  if (estimatedUsd === 'invalid' || actualUsd === 'invalid') return { ok: false, reason: 'money' };
  const text = `${title}\n${timingNote}\n${notes}`;
  if (amenityForbidden(input.house, text)) return { ok: false, reason: 'amenity' };
  const templateId = cleanId(input.templateId);
  return {
    ok: true,
    project: {
      id,
      house: input.house,
      title,
      category: input.category,
      priority: input.priority,
      status,
      taxBucket: input.taxBucket,
      timingNote,
      targetQuarter: quarter,
      estimatedUsd,
      actualUsd,
      notes,
      templateId,
    },
  };
}

function parseProject(value: unknown): CapExProject | null {
  if (!isRecord(value)) return null;
  const id = cleanId(value.id);
  if (!id || !isHouse(value.house) || !isCategory(value.category) || !isPriority(value.priority) || !isStatus(value.status)) {
    return null;
  }
  if (!isTaxBucket(value.taxBucket) || typeof value.title !== 'string') return null;
  const built = buildProject(
    {
      house: value.house,
      title: value.title,
      category: value.category,
      priority: value.priority,
      status: value.status,
      taxBucket: value.taxBucket,
      timingNote: typeof value.timingNote === 'string' ? value.timingNote : '',
      targetQuarter: value.targetQuarter == null ? null : typeof value.targetQuarter === 'string' ? value.targetQuarter : 'invalid',
      estimatedUsd: value.estimatedUsd == null ? null : (value.estimatedUsd as number | string),
      actualUsd: value.actualUsd == null ? null : (value.actualUsd as number | string),
      notes: typeof value.notes === 'string' ? value.notes : '',
      templateId: value.templateId == null ? null : typeof value.templateId === 'string' ? value.templateId : null,
    },
    id,
  );
  return built.ok ? built.project : null;
}

function readProjects(state: CapExPlannerState | null | undefined): CapExProject[] {
  if (!state || !Array.isArray(state.projects)) return [];
  const projects: CapExProject[] = [];
  const seen = new Set<string>();
  for (const entry of state.projects) {
    const project = parseProject(entry);
    if (!project || seen.has(project.id)) continue;
    seen.add(project.id);
    projects.push(project);
  }
  return projects;
}

export function addProject(state: CapExPlannerState, input: ProjectInput, opts?: { hideLindon?: boolean }): CapExResult {
  const current = shell(state);
  if (opts?.hideLindon === true && input?.house === 'lindon') return fail(current, 'hidden');
  const existing = readProjects(current);
  const requested = cleanId(input?.id);
  const id = requested ?? nextCapExId(existing);
  if (existing.some((project) => project.id === id)) return fail(current, 'invalid');
  const built = buildProject(input, id);
  if (!built.ok) return fail(current, built.reason);
  return { ok: true, state: { version: 1, projects: [...existing, built.project] } };
}

export function updateProject(
  state: CapExPlannerState,
  id: string,
  input: ProjectInput,
  opts?: { hideLindon?: boolean },
): CapExResult {
  const current = shell(state);
  const clean = cleanId(id);
  const existing = readProjects(current);
  const previous = clean ? existing.find((project) => project.id === clean) : undefined;
  if (!previous || !clean) return fail(current, 'not_found');
  if (opts?.hideLindon === true && (previous.house === 'lindon' || input?.house === 'lindon')) return fail(current, 'hidden');
  const built = buildProject({ ...input, templateId: input.templateId === undefined ? previous.templateId : input.templateId }, clean);
  if (!built.ok) return fail(current, built.reason);
  return {
    ok: true,
    state: { version: 1, projects: existing.map((project) => (project.id === clean ? built.project : project)) },
  };
}

export function deleteProject(state: CapExPlannerState, id: string, opts?: { hideLindon?: boolean }): CapExResult {
  const current = shell(state);
  const clean = cleanId(id);
  const existing = readProjects(current);
  const previous = clean ? existing.find((project) => project.id === clean) : undefined;
  if (!previous || !clean) return fail(current, 'not_found');
  if (opts?.hideLindon === true && previous.house === 'lindon') return fail(current, 'hidden');
  return { ok: true, state: { version: 1, projects: existing.filter((project) => project.id !== clean) } };
}

export function applyCapExTemplate(state: CapExPlannerState, templateId: string, opts?: { hideLindon?: boolean }): CapExResult {
  const template = TEMPLATES.find((entry) => entry.id === templateId);
  if (!template) return fail(shell(state), 'not_found');
  if (opts?.hideLindon === true && template.house === 'lindon') return fail(shell(state), 'hidden');
  return addProject(
    state,
    {
      house: template.house,
      title: template.title,
      category: template.category,
      priority: template.priority,
      status: 'planned',
      taxBucket: template.taxBucket,
      timingNote: template.timingNote,
      targetQuarter: null,
      estimatedUsd: null,
      actualUsd: null,
      notes: '',
      templateId: template.id,
    },
    opts,
  );
}

function housesInView(filter?: CapExFilter): CapExHouseId[] {
  const hideLindon = filter?.hideLindon === true;
  if (filter?.house && filter.house !== 'all') {
    if (!isHouse(filter.house) || (hideLindon && filter.house === 'lindon')) return [];
    return [filter.house];
  }
  return visibleCapExHouses(hideLindon);
}

function pickedStatus(filter?: CapExFilter): CapExStatus | null {
  if (!filter?.status || filter.status === 'all') return null;
  return isStatus(filter.status) ? filter.status : null;
}

function pickedPriority(filter?: CapExFilter): CapExPriority | null {
  if (!filter?.priority || filter.priority === 'all') return null;
  return isPriority(filter.priority) ? filter.priority : null;
}

function compareProjects(a: CapExProject, b: CapExProject): number {
  const houseDelta = CAPEX_HOUSES.indexOf(a.house) - CAPEX_HOUSES.indexOf(b.house);
  if (houseDelta !== 0) return houseDelta;
  const quarterDelta = (a.targetQuarter ?? '9999-Q9').localeCompare(b.targetQuarter ?? '9999-Q9');
  if (quarterDelta !== 0) return quarterDelta;
  const titleDelta = a.title.localeCompare(b.title);
  if (titleDelta !== 0) return titleDelta;
  return a.id.localeCompare(b.id);
}

export function listProjects(state: CapExPlannerState, filter?: CapExFilter): CapExProject[] {
  const hideLindon = filter?.hideLindon === true;
  const houses = new Set(housesInView(filter));
  const status = pickedStatus(filter);
  const priority = pickedPriority(filter);
  return readProjects(state)
    .filter((project) => {
      if (hideLindon && project.house === 'lindon') return false;
      if (!houses.has(project.house)) return false;
      if (status && project.status !== status) return false;
      if (priority && project.priority !== priority) return false;
      return true;
    })
    .sort(compareProjects);
}

export function summarizeCapEx(state: CapExPlannerState, filter?: CapExFilter): CapExSummary {
  const projects = listProjects(state, filter);
  const houses = housesInView(filter);
  const byHouse: Partial<Record<CapExHouseId, number>> = {};
  for (const house of houses) byHouse[house] = 0;
  const byStatus: Record<CapExStatus, number> = { planned: 0, quoting: 0, scheduled: 0, complete: 0 };
  const byPriority: Record<CapExPriority, number> = { essential: 0, guest_impact: 0, polish: 0 };
  let plannedReserveUsd = 0;
  let actualSpendUsd = 0;
  let unpricedCount = 0;
  let pricedCount = 0;
  let actualCount = 0;
  for (const project of projects) {
    byStatus[project.status] += 1;
    byPriority[project.priority] += 1;
    byHouse[project.house] = (byHouse[project.house] ?? 0) + 1;
    if (project.estimatedUsd == null) unpricedCount += 1;
    else {
      pricedCount += 1;
      plannedReserveUsd += project.estimatedUsd;
    }
    if (project.actualUsd != null) {
      actualCount += 1;
      actualSpendUsd += project.actualUsd;
    }
  }
  const house: CapExSummary['house'] = houses.length === 0 ? 'none' : houses.length === 1 ? houses[0] : 'all';
  return {
    partnerView: filter?.hideLindon === true,
    house,
    houses,
    projectCount: projects.length,
    byStatus,
    byPriority,
    byHouse,
    plannedReserveUsd: pricedCount === 0 ? null : plannedReserveUsd,
    actualSpendUsd: actualCount === 0 ? null : actualSpendUsd,
    unpricedCount,
    pricedCount,
    actualCount,
  };
}

function viewLine(filter: CapExFilter | undefined, houses: readonly CapExHouseId[]): string {
  const houseLabel = houses.length === 0 ? 'No houses in this view' : houses.length === 1 ? HOUSE_LABEL[houses[0]] : 'All visible houses';
  const status = pickedStatus(filter);
  const priority = pickedPriority(filter);
  const statusLabel = status ? STATUS_LABEL[status] : 'All statuses';
  const priorityLabel = priority ? PRIORITY_LABEL[priority] : 'All priorities';
  return `View: ${houseLabel} · ${statusLabel} · ${priorityLabel}`;
}

function projectBlock(project: CapExProject): string[] {
  const lines = [
    `- ${project.title}${DASH}${STATUS_LABEL[project.status]}${DASH}${PRIORITY_LABEL[project.priority]}${DASH}${taxBucketLabel(project.taxBucket)}`,
    `  Quarter: ${project.targetQuarter ?? 'none'}`,
    `  Estimate: ${formatEnteredUsd(project.estimatedUsd)}`,
    `  Actual: ${project.actualUsd == null ? 'Not entered' : formatEnteredUsd(project.actualUsd)}`,
  ];
  if (project.timingNote) lines.push(`  Timing: ${project.timingNote}`);
  if (project.notes) lines.push(`  Note: ${project.notes}`);
  return lines;
}

/** Plain-text reserve brief. Dollar figures appear only when the owner entered them. */
export function ownerReserveBrief(state: CapExPlannerState, filter?: CapExFilter): string {
  const projects = listProjects(state, filter);
  const summary = summarizeCapEx(state, filter);
  const lines = [
    'Utah Mountain Luxury',
    'Owner Reserve Brief',
    'CapEx, furnishings, and property refresh',
    '',
    RESERVE_DISCLAIMER,
    '',
    viewLine(filter, summary.houses),
    '',
  ];
  if (projects.length === 0) {
    lines.push('No projects in this view.');
    lines.push('');
  } else {
    let last: CapExHouseId | null = null;
    for (const project of projects) {
      if (project.house !== last) {
        if (last) lines.push('');
        lines.push(HOUSE_LABEL[project.house]);
        last = project.house;
      }
      lines.push(...projectBlock(project));
    }
    lines.push('');
  }
  lines.push('Annual reserve summary');
  lines.push(`Projects: ${summary.projectCount}`);
  lines.push(`Planned reserve entered: ${summary.pricedCount === 0 ? 'Unpriced' : formatEnteredUsd(summary.plannedReserveUsd)}`);
  lines.push(`Actual spend entered: ${summary.actualCount === 0 ? 'Not entered' : formatEnteredUsd(summary.actualSpendUsd)}`);
  lines.push(`Unpriced: ${summary.unpricedCount}`);
  lines.push('');
  lines.push('By status');
  for (const status of CAPEX_STATUSES) lines.push(`${STATUS_LABEL[status]}: ${summary.byStatus[status]}`);
  lines.push('');
  lines.push('By priority');
  for (const priority of CAPEX_PRIORITIES) lines.push(`${PRIORITY_LABEL[priority]}: ${summary.byPriority[priority]}`);
  lines.push('');
  lines.push('By house');
  if (summary.houses.length === 0) lines.push('None');
  for (const house of summary.houses) lines.push(`${HOUSE_LABEL[house]}: ${summary.byHouse[house] ?? 0}`);
  return `${lines.join('\n')}\n`;
}

/** RFC-style CSV cell. Formula prefixes are neutralized, then commas, quotes, and line breaks are quoted. */
export function escapeCsvCell(value: string): string {
  let cell = value;
  if (/^[=+\-@\t\r\n]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) return `"${cell.replace(/"/g, '""')}"`;
  return cell;
}

export function exportCapExCsv(state: CapExPlannerState, filter?: CapExFilter): string {
  const header = [
    'id',
    'house',
    'title',
    'category',
    'priority',
    'status',
    'tax_bucket',
    'tax_label',
    'timing_note',
    'target_quarter',
    'estimated_usd',
    'actual_usd',
    'notes',
    'template_id',
  ];
  const lines = [header.join(',')];
  for (const project of listProjects(state, filter)) {
    const row = [
      project.id,
      project.house,
      project.title,
      project.category,
      project.priority,
      project.status,
      project.taxBucket,
      taxBucketLabel(project.taxBucket),
      project.timingNote,
      project.targetQuarter ?? '',
      project.estimatedUsd == null ? '' : String(project.estimatedUsd),
      project.actualUsd == null ? '' : String(project.actualUsd),
      project.notes,
      project.templateId ?? '',
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function exportCapExJson(state: CapExPlannerState, filter?: CapExFilter): string {
  const projects = listProjects(state, filter);
  const summary = summarizeCapEx(state, filter);
  return `${JSON.stringify({ version: 1, partnerView: filter?.hideLindon === true, summary, projects }, null, 2)}\n`;
}

function parsePlanner(raw: string | null): CapExPlannerState | null {
  if (typeof raw !== 'string' || raw.trim() === '') return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.projects)) return null;
    return { version: 1, projects: readProjects({ version: 1, projects: parsed.projects as CapExProject[] }) };
  } catch {
    return null;
  }
}

function rawLindonRows(raw: string): Record<string, unknown>[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed.version !== 1 || !Array.isArray(parsed.projects)) return null;
    const rows: Record<string, unknown>[] = [];
    for (const row of parsed.projects) {
      if (isRecord(row) && row.house === 'lindon') rows.push({ ...row });
    }
    return rows;
  } catch {
    return null;
  }
}

export function loadPlanner(store: CapExStore, opts?: { hideLindon?: boolean }): CapExPlannerState {
  try {
    const parsed = parsePlanner(store.getItem(CAPEX_STORAGE_KEY));
    if (!parsed) return emptyPlanner();
    const hideLindon = opts?.hideLindon === true;
    return {
      version: 1,
      projects: parsed.projects.filter((project) => !(hideLindon && project.house === 'lindon')),
    };
  } catch {
    return emptyPlanner();
  }
}

/**
 * Partner saves write River and Ranch only, then put the previous Lindon rows
 * back unchanged. Unreadable storage is left alone so that session cannot wipe it.
 */
export function savePlanner(store: CapExStore, state: CapExPlannerState, opts?: { hideLindon?: boolean }): void {
  try {
    const hideLindon = opts?.hideLindon === true;
    const visible = readProjects(state).filter((project) => !(hideLindon && project.house === 'lindon'));
    let projects: unknown[] = visible;
    if (hideLindon) {
      let raw: string | null = null;
      try {
        raw = store.getItem(CAPEX_STORAGE_KEY);
      } catch {
        return;
      }
      if (typeof raw === 'string' && raw.trim() !== '') {
        const kept = rawLindonRows(raw);
        if (!kept) return;
        const keptIds = new Set(kept.map((row) => (typeof row.id === 'string' ? row.id : '')));
        projects = [...visible.filter((project) => !keptIds.has(project.id)), ...kept];
      }
    }
    store.setItem(CAPEX_STORAGE_KEY, JSON.stringify({ version: 1, projects }));
  } catch {
    /* This visit still shows the desk when storage is blocked. */
  }
}
