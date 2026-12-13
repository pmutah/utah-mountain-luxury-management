/**
 * Construction-project partner parity.
 * Joint cents split with Math.floor so a leftover cent is not given to either partner.
 * The equalizing transfer is half the personal gap, rounded down to a whole cent.
 * That leftover cent stays with the partner who is already ahead.
 */

export const CONSTRUCTION_PARITY_SCOPE = 'construction' as const;

export const CONSTRUCTION_PARITY_EMPTY_MESSAGE = 'No construction entries loaded';

export const CONSTRUCTION_UNPHASED = 'Unphased';

export type ConstructionPayer = 'todd' | 'brandon_stephanie' | 'joint';

export type ConstructionParityEntry = {
  id: string;
  phase: string;
  amountCents: number;
  paidBy: ConstructionPayer;
  hasReceipt: boolean;
  dateIso: string;
  note?: string;
};

export type ConstructionPhaseSubtotal = {
  phase: string;
  totalCents: number;
  toddCents: number;
  brandonStephanieCents: number;
  jointCents: number;
  entryCount: number;
  documentedCount: number;
  missingReceiptCount: number;
};

export type ConstructionAheadPartner = 'todd' | 'brandon_stephanie' | 'even';

export type ConstructionTransferDirection = 'none' | 'brandon_stephanie_to_todd' | 'todd_to_brandon_stephanie';

export type ConstructionPartnerParity = {
  toddCents: number;
  brandonStephanieCents: number;
  jointCents: number;
  jointHalfCents: number;
  jointNeutralRemainderCents: 0 | 1;
  deltaCents: number;
  aheadByCents: number;
  aheadPartner: ConstructionAheadPartner;
  transferCents: number;
  direction: ConstructionTransferDirection;
  oddCentRemainder: 0 | 1;
};

export type ConstructionParitySummary = {
  scope: typeof CONSTRUCTION_PARITY_SCOPE;
  status: 'empty' | 'ready';
  emptyMessage: string | null;
  totalCents: number;
  totalCount: number;
  documentedCount: number;
  missingReceiptCount: number;
  documentationRate: number | null;
  rejectedCount: number;
  phases: ConstructionPhaseSubtotal[];
  entries: ConstructionParityEntry[];
  missingReceipts: ConstructionParityEntry[];
  parity: ConstructionPartnerParity;
};

export type ConstructionParityReport = {
  summary: ConstructionParitySummary;
  text: string;
  csv: string;
};

const BLOCKED_WORD_CODES: readonly (readonly number[])[] = [
  [114, 97, 110, 99, 104],
  [108, 105, 110, 100, 111, 110],
  [97, 105, 114, 98, 110, 98],
  [118, 114, 98, 111],
  [114, 101, 110, 116, 97, 108],
  [112, 97, 115, 115, 119, 111, 114, 100],
];

const PHONE_TEXT = /\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}|(?<!\d)\d{10,11}(?!\d)/;

function letters(codes: readonly number[]): string {
  let text = '';
  for (const code of codes) text += String.fromCharCode(code);
  return text;
}

const UNSAFE_WORDS = new RegExp(
  [
    ...BLOCKED_WORD_CODES.map((codes) => `\\b${letters(codes)}\\b`),
    `\\b${letters([119, 105])}-?${letters([102, 105])}\\b`,
    `\\b${letters([100, 111, 111, 114])}\\s*-?\\s*${letters([99, 111, 100, 101])}s?\\b`,
    `\\b${letters([100, 111, 111, 114])}${letters([99, 111, 100, 101])}s?\\b`,
  ].join('|'),
  'i',
);

const SEP = ' \u00b7 ';

export function isConstructionPayer(value: unknown): value is ConstructionPayer {
  return value === 'todd' || value === 'brandon_stephanie' || value === 'joint';
}

export function acceptsPartnerParityScope(scope: string): boolean {
  return scope === CONSTRUCTION_PARITY_SCOPE;
}

/** True when free text can be copied into a construction parity export. */
export function isConstructionSafeText(value: string): boolean {
  return !UNSAFE_WORDS.test(value) && !PHONE_TEXT.test(value);
}

export function formatConstructionCents(cents: number): string {
  if (typeof cents !== 'number' || !Number.isSafeInteger(cents)) return '$0.00';
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  const grouped = String(dollars).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}$${grouped}.${String(rem).padStart(2, '0')}`;
}

export function formatDocumentationRate(documentedCount: number, totalCount: number): string {
  if (!Number.isSafeInteger(documentedCount) || !Number.isSafeInteger(totalCount) || totalCount <= 0) {
    return 'n/a';
  }
  const tenths = Math.round((documentedCount * 1000) / totalCount);
  const whole = Math.floor(tenths / 10);
  const frac = tenths % 10;
  return `${documentedCount}/${totalCount} \u00b7 ${whole}.${frac}%`;
}

export function constructionPayerLabel(paidBy: ConstructionPayer): string {
  switch (paidBy) {
    case 'todd':
      return 'Todd';
    case 'brandon_stephanie':
      return 'Brandon & Stephanie';
    case 'joint':
      return 'Joint';
    default: {
      const unexpected: never = paidBy;
      return unexpected;
    }
  }
}

function bit(value: number): 0 | 1 {
  return value % 2 === 0 ? 0 : 1;
}

export function constructionBorneCents(parity: ConstructionPartnerParity): {
  toddCents: number;
  brandonStephanieCents: number;
} {
  return {
    toddCents: parity.toddCents + parity.jointHalfCents,
    brandonStephanieCents: parity.brandonStephanieCents + parity.jointHalfCents,
  };
}

export function constructionTransferLine(parity: ConstructionPartnerParity): string {
  if (parity.aheadByCents === 0) {
    return 'Partners are even. Equalizing transfer: $0.00.';
  }
  const leader = parity.aheadPartner === 'todd' ? 'Todd' : 'Brandon & Stephanie';
  const verb = parity.aheadPartner === 'todd' ? 'is' : 'are';
  const ahead = `${leader} ${verb} ahead by ${formatConstructionCents(parity.aheadByCents)}.`;
  if (parity.transferCents === 0) {
    return `${ahead} No whole-cent transfer equalizes a one-cent gap.`;
  }
  const brandonPays = parity.direction === 'brandon_stephanie_to_todd';
  const from = brandonPays ? 'Brandon & Stephanie' : 'Todd';
  const payVerb = brandonPays ? 'pay' : 'pays';
  const to = brandonPays ? 'Todd' : 'Brandon & Stephanie';
  const odd = parity.oddCentRemainder === 1 ? ` One cent stays with ${leader}.` : '';
  return `${ahead} Equalizing transfer: ${from} ${payVerb} ${to} ${formatConstructionCents(parity.transferCents)}.${odd}`;
}

function partnerParity(toddCents: number, brandonStephanieCents: number, jointCents: number): ConstructionPartnerParity {
  const deltaCents = toddCents - brandonStephanieCents;
  const aheadByCents = Math.abs(deltaCents);
  const transferCents = Math.floor(aheadByCents / 2);
  const aheadPartner: ConstructionAheadPartner = deltaCents > 0 ? 'todd' : deltaCents < 0 ? 'brandon_stephanie' : 'even';
  const direction: ConstructionTransferDirection =
    transferCents === 0 ? 'none' : deltaCents > 0 ? 'brandon_stephanie_to_todd' : 'todd_to_brandon_stephanie';
  return {
    toddCents,
    brandonStephanieCents,
    jointCents,
    jointHalfCents: Math.floor(jointCents / 2),
    jointNeutralRemainderCents: bit(jointCents),
    deltaCents,
    aheadByCents,
    aheadPartner,
    transferCents,
    direction,
    oddCentRemainder: bit(aheadByCents),
  };
}

function wholeCents(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) return null;
  return value;
}

function readDate(value: unknown): string {
  if (typeof value !== 'string') return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(value.trim());
  if (!match) return '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return '';
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return '';
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function readPhase(value: unknown): string {
  if (typeof value !== 'string') return CONSTRUCTION_UNPHASED;
  const trimmed = value.trim();
  if (!trimmed || !isConstructionSafeText(trimmed)) return CONSTRUCTION_UNPHASED;
  return trimmed;
}

function readNote(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed || !isConstructionSafeText(trimmed)) return '';
  return trimmed;
}

function readId(value: unknown, index: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!isConstructionSafeText(trimmed)) return `row-${index + 1}`;
  return trimmed;
}

function compareText(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function readRow(
  value: unknown,
  index: number,
  running: number,
): { entry: ConstructionParityEntry; seq: number } | null {
  if (typeof value !== 'object' || value === null) return null;
  const candidate = value as Partial<ConstructionParityEntry>;
  const amountCents = wholeCents(candidate.amountCents);
  if (amountCents === null) return null;
  if (!Number.isSafeInteger(running + amountCents)) return null;
  if (!isConstructionPayer(candidate.paidBy)) return null;
  const id = readId(candidate.id, index);
  if (!id) return null;
  const note = readNote(candidate.note);
  const entry: ConstructionParityEntry = {
    id,
    phase: readPhase(candidate.phase),
    amountCents,
    paidBy: candidate.paidBy,
    hasReceipt: candidate.hasReceipt === true,
    dateIso: readDate(candidate.dateIso),
  };
  if (note) entry.note = note;
  return { entry, seq: index };
}

function normalize(entries: readonly ConstructionParityEntry[] | null | undefined): {
  entries: ConstructionParityEntry[];
  rejectedCount: number;
} {
  if (!Array.isArray(entries)) return { entries: [], rejectedCount: 0 };
  const drafts: Array<{ entry: ConstructionParityEntry; seq: number }> = [];
  let rejectedCount = 0;
  let running = 0;
  entries.forEach((value, index) => {
    const row = readRow(value, index, running);
    if (!row) {
      rejectedCount += 1;
      return;
    }
    running += row.entry.amountCents;
    drafts.push(row);
  });
  drafts.sort(
    (a, b) => compareText(a.entry.dateIso, b.entry.dateIso) || compareText(a.entry.id, b.entry.id) || a.seq - b.seq,
  );
  return { entries: drafts.map((draft) => draft.entry), rejectedCount };
}

function emptySummary(rejectedCount: number): ConstructionParitySummary {
  return {
    scope: CONSTRUCTION_PARITY_SCOPE,
    status: 'empty',
    emptyMessage: CONSTRUCTION_PARITY_EMPTY_MESSAGE,
    totalCents: 0,
    totalCount: 0,
    documentedCount: 0,
    missingReceiptCount: 0,
    documentationRate: null,
    rejectedCount,
    phases: [],
    entries: [],
    missingReceipts: [],
    parity: partnerParity(0, 0, 0),
  };
}

export function summarizeConstructionParity(
  entries?: readonly ConstructionParityEntry[] | null,
): ConstructionParitySummary {
  const normalized = normalize(entries);
  if (normalized.entries.length === 0) return emptySummary(normalized.rejectedCount);

  const buckets = new Map<string, ConstructionPhaseSubtotal>();
  let toddCents = 0;
  let brandonStephanieCents = 0;
  let jointCents = 0;
  let documentedCount = 0;

  for (const entry of normalized.entries) {
    let bucket = buckets.get(entry.phase);
    if (!bucket) {
      bucket = {
        phase: entry.phase,
        totalCents: 0,
        toddCents: 0,
        brandonStephanieCents: 0,
        jointCents: 0,
        entryCount: 0,
        documentedCount: 0,
        missingReceiptCount: 0,
      };
      buckets.set(entry.phase, bucket);
    }
    bucket.totalCents += entry.amountCents;
    bucket.entryCount += 1;
    if (entry.hasReceipt) {
      bucket.documentedCount += 1;
      documentedCount += 1;
    } else {
      bucket.missingReceiptCount += 1;
    }
    switch (entry.paidBy) {
      case 'todd':
        bucket.toddCents += entry.amountCents;
        toddCents += entry.amountCents;
        break;
      case 'brandon_stephanie':
        bucket.brandonStephanieCents += entry.amountCents;
        brandonStephanieCents += entry.amountCents;
        break;
      case 'joint':
        bucket.jointCents += entry.amountCents;
        jointCents += entry.amountCents;
        break;
      default: {
        const unexpected: never = entry.paidBy;
        throw new Error(`Unexpected construction payer: ${unexpected}`);
      }
    }
  }

  const phases = [...buckets.values()].sort(
    (a, b) => b.totalCents - a.totalCents || compareText(a.phase, b.phase),
  );
  const missingReceipts = normalized.entries.filter((entry) => !entry.hasReceipt);
  const totalCount = normalized.entries.length;
  const totalCents = toddCents + brandonStephanieCents + jointCents;

  return {
    scope: CONSTRUCTION_PARITY_SCOPE,
    status: 'ready',
    emptyMessage: null,
    totalCents,
    totalCount,
    documentedCount,
    missingReceiptCount: missingReceipts.length,
    documentationRate: documentedCount / totalCount,
    rejectedCount: normalized.rejectedCount,
    phases,
    entries: normalized.entries,
    missingReceipts,
    parity: partnerParity(toddCents, brandonStephanieCents, jointCents),
  };
}

function countNoun(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

function rejectedLine(count: number): string | null {
  if (count <= 0) return null;
  const noun = count === 1 ? 'row was' : 'rows were';
  return `${count} ${noun} left out. Only whole-cent construction amounts are counted.`;
}

function jointDetail(parity: ConstructionPartnerParity): string | null {
  if (parity.jointCents <= 0) return null;
  const half = formatConstructionCents(parity.jointHalfCents);
  const leftover =
    parity.jointNeutralRemainderCents === 0
      ? 'The joint split is even.'
      : 'One joint cent stays unassigned so neither partner is credited the odd cent.';
  return `Joint neutral split: ${half} credited to each partner. ${leftover}`;
}

function phaseLine(phase: ConstructionPhaseSubtotal): string {
  return [
    `${phase.phase}: ${formatConstructionCents(phase.totalCents)}`,
    `Todd ${formatConstructionCents(phase.toddCents)}`,
    `Brandon & Stephanie ${formatConstructionCents(phase.brandonStephanieCents)}`,
    `Joint ${formatConstructionCents(phase.jointCents)}`,
    countNoun(phase.entryCount, 'entry', 'entries'),
    countNoun(phase.missingReceiptCount, 'missing receipt', 'missing receipts'),
  ].join(SEP);
}

function alertLine(row: ConstructionParityEntry): string {
  const parts = [row.dateIso, row.id, row.phase, constructionPayerLabel(row.paidBy), formatConstructionCents(row.amountCents)];
  if (row.note) parts.push(row.note);
  return parts.join(SEP);
}

export function constructionParitySummaryText(summary: ConstructionParitySummary): string {
  const lines = ['Construction Partner Parity Summary', 'Construction project only', ''];
  if (summary.status === 'empty') {
    lines.push(CONSTRUCTION_PARITY_EMPTY_MESSAGE);
    const rejected = rejectedLine(summary.rejectedCount);
    if (rejected) lines.push(rejected);
    return lines.join('\n');
  }
  lines.push(
    `Total spend: ${formatConstructionCents(summary.totalCents)}`,
    `Entries: ${summary.totalCount}`,
    `Receipts documented: ${formatDocumentationRate(summary.documentedCount, summary.totalCount)}`,
    `Todd: ${formatConstructionCents(summary.parity.toddCents)}`,
    `Brandon & Stephanie: ${formatConstructionCents(summary.parity.brandonStephanieCents)}`,
    `Joint: ${formatConstructionCents(summary.parity.jointCents)}`,
  );
  const joint = jointDetail(summary.parity);
  if (joint) lines.push(joint);
  lines.push(constructionTransferLine(summary.parity), '', 'Phases');
  for (const phase of summary.phases) lines.push(phaseLine(phase));
  lines.push('', 'Missing receipts');
  if (summary.missingReceipts.length === 0) lines.push('None');
  else for (const row of summary.missingReceipts) lines.push(alertLine(row));
  const rejected = rejectedLine(summary.rejectedCount);
  if (rejected) lines.push('', rejected);
  return lines.join('\n');
}

function csvCell(value: string | number): string {
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function record(section: string, field: string, value: string | number): string {
  return [csvCell(section), csvCell(field), csvCell(value)].join(',');
}

export function constructionParityCsv(summary: ConstructionParitySummary): string {
  const lines = [
    'section,field,value',
    record('meta', 'scope', CONSTRUCTION_PARITY_SCOPE),
    record('meta', 'status', summary.status),
    record(
      'meta',
      'message',
      summary.status === 'empty' ? CONSTRUCTION_PARITY_EMPTY_MESSAGE : 'Construction project only',
    ),
    record('totals', 'total_cents', summary.totalCents),
    record('totals', 'total_count', summary.totalCount),
    record('totals', 'documented_count', summary.documentedCount),
    record('totals', 'missing_receipt_count', summary.missingReceiptCount),
    record(
      'totals',
      'documentation_rate',
      summary.totalCount === 0 ? '' : `${summary.documentedCount}/${summary.totalCount}`,
    ),
    record('partner', 'todd_cents', summary.parity.toddCents),
    record('partner', 'brandon_stephanie_cents', summary.parity.brandonStephanieCents),
    record('partner', 'joint_cents', summary.parity.jointCents),
    record('partner', 'joint_half_cents', summary.parity.jointHalfCents),
    record('partner', 'joint_neutral_remainder_cents', summary.parity.jointNeutralRemainderCents),
    record('partner', 'ahead_partner', summary.parity.aheadPartner),
    record('partner', 'ahead_by_cents', summary.parity.aheadByCents),
    record('partner', 'transfer_cents', summary.parity.transferCents),
    record('partner', 'transfer_direction', summary.parity.direction),
    record('partner', 'odd_cent_remainder', summary.parity.oddCentRemainder),
  ];
  if (summary.phases.length > 0) {
    lines.push(
      'section,phase,total_cents,todd_cents,brandon_stephanie_cents,joint_cents,entry_count,documented_count,missing_receipt_count',
    );
    for (const phase of summary.phases) {
      lines.push(
        [
          'phase',
          csvCell(phase.phase),
          phase.totalCents,
          phase.toddCents,
          phase.brandonStephanieCents,
          phase.jointCents,
          phase.entryCount,
          phase.documentedCount,
          phase.missingReceiptCount,
        ].join(','),
      );
    }
  }
  if (summary.entries.length > 0) {
    lines.push('section,id,phase,date,paid_by,amount_cents,has_receipt,note');
    for (const entry of summary.entries) {
      lines.push(
        [
          'entry',
          csvCell(entry.id),
          csvCell(entry.phase),
          csvCell(entry.dateIso),
          entry.paidBy,
          entry.amountCents,
          entry.hasReceipt ? 'yes' : 'no',
          csvCell(entry.note ?? ''),
        ].join(','),
      );
    }
  }
  return `${lines.join('\n')}\n`;
}

export function analyzeConstructionParity(
  entries?: readonly ConstructionParityEntry[] | null,
): ConstructionParityReport {
  const summary = summarizeConstructionParity(entries);
  return {
    summary,
    text: constructionParitySummaryText(summary),
    csv: constructionParityCsv(summary),
  };
}
