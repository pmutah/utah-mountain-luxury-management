import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ConstructionParityDesk } from '../components/ConstructionParityDesk.tsx';
import {
  CONSTRUCTION_PARITY_EMPTY_MESSAGE,
  CONSTRUCTION_PARITY_SCOPE,
  CONSTRUCTION_UNPHASED,
  acceptsPartnerParityScope,
  analyzeConstructionParity,
  constructionBorneCents,
  constructionParityCsv,
  constructionParitySummaryText,
  constructionTransferLine,
  formatConstructionCents,
  formatDocumentationRate,
  isConstructionPayer,
  isConstructionSafeText,
  summarizeConstructionParity,
  type ConstructionParityEntry,
  type ConstructionPartnerParity,
} from './construction-parity.ts';

const here = dirname(fileURLToPath(import.meta.url));
const libSource = readFileSync(join(here, 'construction-parity.ts'), 'utf8');
const deskSource = readFileSync(join(here, '../components/ConstructionParityDesk.tsx'), 'utf8');
const dot = '\u00b7';
const sep = ` ${dot} `;

function entry(
  partial: Pick<ConstructionParityEntry, 'id' | 'amountCents' | 'paidBy'> & Partial<ConstructionParityEntry>,
): ConstructionParityEntry {
  return {
    phase: 'Foundation',
    hasReceipt: true,
    dateIso: '2026-03-01',
    ...partial,
  };
}

function assertBalanced(parity: ConstructionPartnerParity): void {
  assert.equal(parity.deltaCents, parity.toddCents - parity.brandonStephanieCents);
  assert.equal(parity.aheadByCents, Math.abs(parity.deltaCents));
  assert.equal(parity.aheadByCents, parity.transferCents * 2 + parity.oddCentRemainder);
  assert.equal(parity.jointCents, parity.jointHalfCents * 2 + parity.jointNeutralRemainderCents);
  assert.ok(parity.oddCentRemainder === 0 || parity.oddCentRemainder === 1);
  assert.ok(parity.jointNeutralRemainderCents === 0 || parity.jointNeutralRemainderCents === 1);
  const borne = constructionBorneCents(parity);
  assert.equal(borne.toddCents, parity.toddCents + parity.jointHalfCents);
  assert.equal(borne.brandonStephanieCents, parity.brandonStephanieCents + parity.jointHalfCents);
  assert.equal(borne.toddCents - borne.brandonStephanieCents, parity.deltaCents);
  if (parity.aheadByCents === 0) {
    assert.equal(parity.aheadPartner, 'even');
    assert.equal(parity.direction, 'none');
    assert.equal(parity.transferCents, 0);
    return;
  }
  if (parity.deltaCents > 0) {
    assert.equal(parity.aheadPartner, 'todd');
    assert.equal(parity.direction, parity.transferCents === 0 ? 'none' : 'brandon_stephanie_to_todd');
    return;
  }
  assert.equal(parity.aheadPartner, 'brandon_stephanie');
  assert.equal(parity.direction, parity.transferCents === 0 ? 'none' : 'todd_to_brandon_stephanie');
}

function canonicalRows(): ConstructionParityEntry[] {
  return [
    entry({
      id: 'f1',
      phase: 'Foundation',
      amountCents: 10001,
      paidBy: 'todd',
      hasReceipt: true,
      dateIso: '2026-03-01',
      note: 'Slab, "north" wall',
    }),
    entry({
      id: 'f2',
      phase: 'Foundation',
      amountCents: 5000,
      paidBy: 'brandon_stephanie',
      hasReceipt: false,
      dateIso: '2026-03-02',
    }),
    entry({
      id: 'j1',
      phase: 'Framing',
      amountCents: 101,
      paidBy: 'joint',
      hasReceipt: true,
      dateIso: '2026-04-01',
    }),
  ];
}

test('empty construction entries stay at zero cents', () => {
  const empty = summarizeConstructionParity();
  const fromNull = summarizeConstructionParity(null);
  const fromList = summarizeConstructionParity([]);
  assert.deepEqual(empty, fromNull);
  assert.deepEqual(empty, fromList);
  assert.deepEqual(empty, {
    scope: 'construction',
    status: 'empty',
    emptyMessage: 'No construction entries loaded',
    totalCents: 0,
    totalCount: 0,
    documentedCount: 0,
    missingReceiptCount: 0,
    documentationRate: null,
    rejectedCount: 0,
    phases: [],
    entries: [],
    missingReceipts: [],
    parity: {
      toddCents: 0,
      brandonStephanieCents: 0,
      jointCents: 0,
      jointHalfCents: 0,
      jointNeutralRemainderCents: 0,
      deltaCents: 0,
      aheadByCents: 0,
      aheadPartner: 'even',
      transferCents: 0,
      direction: 'none',
      oddCentRemainder: 0,
    },
  });
  const text = constructionParitySummaryText(empty);
  assert.equal(
    text,
    ['Construction Partner Parity Summary', 'Construction project only', '', CONSTRUCTION_PARITY_EMPTY_MESSAGE].join('\n'),
  );
  assert.equal(text.includes('$'), false);
  assert.equal(CONSTRUCTION_PARITY_SCOPE, 'construction');
  const csv = constructionParityCsv(empty);
  assert.equal(csv.startsWith('section,field,value\nmeta,scope,construction\n'), true);
  assert.match(csv, /meta,status,empty/);
  assert.match(csv, /meta,message,No construction entries loaded/);
  assert.match(csv, /totals,total_cents,0/);
  assert.match(csv, /^totals,documentation_rate,$/m);
  assert.equal(csv.includes('$'), false);
  assert.doesNotMatch(csv, /\nphase,/);
  assert.doesNotMatch(csv, /\nentry,/);
  const report = analyzeConstructionParity([]);
  assert.equal(report.text, text);
  assert.equal(report.csv, csv);
});

test('whole cents format without rounding a fraction', () => {
  assert.equal(formatConstructionCents(0), '$0.00');
  assert.equal(formatConstructionCents(1), '$0.01');
  assert.equal(formatConstructionCents(99), '$0.99');
  assert.equal(formatConstructionCents(100), '$1.00');
  assert.equal(formatConstructionCents(10001), '$100.01');
  assert.equal(formatConstructionCents(200_000_000), '$2,000,000.00');
  assert.equal(formatConstructionCents(-1), '-$0.01');
  assert.equal(formatConstructionCents(10.5), '$0.00');
  assert.equal(formatConstructionCents(Number.NaN), '$0.00');
  assert.equal(formatDocumentationRate(0, 0), 'n/a');
  assert.equal(formatDocumentationRate(2, 3), `2/3${sep}66.7%`);
  assert.equal(formatDocumentationRate(1, 1), `1/1${sep}100.0%`);
  assert.equal(formatDocumentationRate(0, 1), `0/1${sep}0.0%`);
  assert.equal(formatDocumentationRate(1, 2), `1/2${sep}50.0%`);
  assert.equal(formatDocumentationRate(1, 6), `1/6${sep}16.7%`);
});

test('cent-exact 50/50 parity holds across personal gaps and joint splits', () => {
  const amounts = [0, 1, 2, 5, 100, 101, 5000, 10001];
  const joints = [0, 1, 2, 5, 101];
  for (const todd of amounts) {
    for (const brandon of amounts) {
      for (const joint of joints) {
        const summary = summarizeConstructionParity([
          entry({ id: 't', amountCents: todd, paidBy: 'todd', hasReceipt: true }),
          entry({
            id: 'b',
            amountCents: brandon,
            paidBy: 'brandon_stephanie',
            hasReceipt: false,
            dateIso: '2026-03-02',
          }),
          entry({
            id: 'j',
            amountCents: joint,
            paidBy: 'joint',
            phase: 'Framing',
            hasReceipt: true,
            dateIso: '2026-03-03',
          }),
        ]);
        assert.equal(summary.scope, 'construction');
        assert.equal(summary.status, 'ready');
        assert.equal(summary.emptyMessage, null);
        assert.equal(summary.rejectedCount, 0);
        assert.equal(summary.totalCount, 3);
        assert.equal(summary.totalCents, todd + brandon + joint);
        assert.equal(summary.parity.toddCents, todd);
        assert.equal(summary.parity.brandonStephanieCents, brandon);
        assert.equal(summary.parity.jointCents, joint);
        assert.equal(summary.documentedCount, 2);
        assert.equal(summary.missingReceiptCount, 1);
        assert.equal(summary.documentationRate, summary.documentedCount / summary.totalCount);
        assert.equal(summary.missingReceipts[0]?.id, 'b');
        assertBalanced(summary.parity);
        const foundation = summary.phases.find((phase) => phase.phase === 'Foundation');
        const framing = summary.phases.find((phase) => phase.phase === 'Framing');
        assert.ok(foundation);
        assert.ok(framing);
        assert.equal(foundation.totalCents, todd + brandon);
        assert.equal(foundation.toddCents, todd);
        assert.equal(foundation.brandonStephanieCents, brandon);
        assert.equal(foundation.jointCents, 0);
        assert.equal(framing.totalCents, joint);
        assert.equal(framing.jointCents, joint);
        assert.equal(
          summary.phases.reduce((sum, phase) => sum + phase.totalCents, 0),
          summary.totalCents,
        );
        if (todd === 0 && brandon === 0 && joint === 0) {
          assert.equal(summary.totalCents, 0);
          assert.doesNotMatch(constructionParitySummaryText(summary), /No construction entries loaded/);
        }
      }
    }
  }
});

test('odd-cent transfers name who pays and who keeps the leftover cent', () => {
  const one = summarizeConstructionParity([entry({ id: 't', amountCents: 1, paidBy: 'todd' })]);
  assert.equal(one.parity.aheadByCents, 1);
  assert.equal(one.parity.transferCents, 0);
  assert.equal(one.parity.oddCentRemainder, 1);
  assert.equal(one.parity.direction, 'none');
  assert.equal(one.parity.aheadPartner, 'todd');
  assert.equal(
    constructionTransferLine(one.parity),
    'Todd is ahead by $0.01. No whole-cent transfer equalizes a one-cent gap.',
  );

  const brandonAhead = summarizeConstructionParity([
    entry({ id: 'b', amountCents: 401, paidBy: 'brandon_stephanie' }),
    entry({ id: 't', amountCents: 100, paidBy: 'todd', dateIso: '2026-03-02' }),
  ]);
  assert.equal(brandonAhead.parity.deltaCents, -301);
  assert.equal(brandonAhead.parity.aheadByCents, 301);
  assert.equal(brandonAhead.parity.transferCents, 150);
  assert.equal(brandonAhead.parity.oddCentRemainder, 1);
  assert.equal(brandonAhead.parity.direction, 'todd_to_brandon_stephanie');
  assert.equal(
    constructionTransferLine(brandonAhead.parity),
    'Brandon & Stephanie are ahead by $3.01. Equalizing transfer: Todd pays Brandon & Stephanie $1.50. One cent stays with Brandon & Stephanie.',
  );

  const evenJoint = summarizeConstructionParity([
    entry({ id: 't', amountCents: 200, paidBy: 'todd' }),
    entry({ id: 'b', amountCents: 200, paidBy: 'brandon_stephanie', dateIso: '2026-03-02' }),
    entry({ id: 'j', amountCents: 5, paidBy: 'joint', phase: 'Framing', dateIso: '2026-03-03' }),
  ]);
  assert.equal(evenJoint.parity.aheadByCents, 0);
  assert.equal(evenJoint.parity.jointHalfCents, 2);
  assert.equal(evenJoint.parity.jointNeutralRemainderCents, 1);
  assert.equal(constructionBorneCents(evenJoint.parity).toddCents, 202);
  assert.equal(constructionBorneCents(evenJoint.parity).brandonStephanieCents, 202);
  assert.equal(constructionTransferLine(evenJoint.parity), 'Partners are even. Equalizing transfer: $0.00.');
  assert.match(
    constructionParitySummaryText(evenJoint),
    /One joint cent stays unassigned so neither partner is credited the odd cent/,
  );

  const jointOnly = summarizeConstructionParity([entry({ id: 'j', amountCents: 1, paidBy: 'joint' })]);
  assert.equal(jointOnly.parity.aheadByCents, 0);
  assert.equal(jointOnly.parity.jointHalfCents, 0);
  assert.equal(jointOnly.parity.jointNeutralRemainderCents, 1);
  assert.equal(constructionBorneCents(jointOnly.parity).toddCents, 0);
  assert.equal(constructionBorneCents(jointOnly.parity).brandonStephanieCents, 0);
});

test('receipt coverage is documented count over total count', () => {
  const summary = summarizeConstructionParity(canonicalRows());
  assert.equal(summary.documentedCount, 2);
  assert.equal(summary.totalCount, 3);
  assert.equal(summary.missingReceiptCount, 1);
  assert.equal(summary.documentationRate, 2 / 3);
  assert.equal(summary.documentedCount / summary.totalCount, summary.documentationRate);
  assert.equal(summary.missingReceipts.length, 1);
  assert.equal(summary.missingReceipts[0].id, 'f2');
  assert.equal(summary.missingReceipts[0].hasReceipt, false);
  assert.equal(summary.phases[0].documentedCount + summary.phases[0].missingReceiptCount, summary.phases[0].entryCount);
  const none = summarizeConstructionParity([
    entry({ id: 'a', amountCents: 10, paidBy: 'todd', hasReceipt: false }),
    entry({ id: 'b', amountCents: 10, paidBy: 'todd', hasReceipt: false, dateIso: '2026-03-02' }),
  ]);
  assert.equal(none.documentationRate, 0);
  assert.equal(none.documentedCount, 0);
  assert.equal(formatDocumentationRate(none.documentedCount, none.totalCount), `0/2${sep}0.0%`);
});

test('phase subtotals match the construction total', () => {
  const summary = summarizeConstructionParity([
    entry({ id: 'a', phase: 'Framing', amountCents: 300, paidBy: 'todd', dateIso: '2026-04-02' }),
    entry({ id: 'b', phase: 'Foundation', amountCents: 800, paidBy: 'brandon_stephanie', dateIso: '2026-04-01' }),
    entry({ id: 'c', phase: 'Foundation', amountCents: 200, paidBy: 'joint', dateIso: '2026-04-03' }),
    entry({ id: 'd', phase: '  ', amountCents: 50, paidBy: 'todd', dateIso: '2026-04-04' }),
  ]);
  assert.deepEqual(
    summary.phases.map((phase) => phase.phase),
    ['Foundation', 'Framing', CONSTRUCTION_UNPHASED],
  );
  assert.equal(summary.phases[0].totalCents, 1000);
  assert.equal(summary.phases[0].brandonStephanieCents, 800);
  assert.equal(summary.phases[0].jointCents, 200);
  assert.equal(summary.phases[1].toddCents, 300);
  assert.equal(summary.phases[2].phase, 'Unphased');
  assert.equal(summary.phases[2].totalCents, 50);
  assert.equal(
    summary.phases.reduce((sum, phase) => sum + phase.toddCents + phase.brandonStephanieCents + phase.jointCents, 0),
    summary.totalCents,
  );
  assert.equal(summary.entries.map((row) => row.id).join(','), 'b,a,c,d');
});

test('invalid amounts and non-construction payers are left out', () => {
  const summary = summarizeConstructionParity([
    entry({ id: 'ok', amountCents: 100, paidBy: 'todd' }),
    entry({ id: 'neg', amountCents: -50, paidBy: 'todd' }),
    entry({ id: 'float', amountCents: 10.5, paidBy: 'brandon_stephanie' }),
    entry({ id: 'nan', amountCents: Number.NaN, paidBy: 'joint' }),
    {
      id: 'legacy',
      phase: 'Foundation',
      amountCents: 777,
      paidBy: 'brandon',
      hasReceipt: true,
      dateIso: '2026-03-01',
    } as ConstructionParityEntry,
  ]);
  assert.equal(summary.totalCents, 100);
  assert.equal(summary.totalCount, 1);
  assert.equal(summary.parity.toddCents, 100);
  assert.equal(summary.parity.brandonStephanieCents, 0);
  assert.equal(summary.parity.jointCents, 0);
  assert.equal(summary.rejectedCount, 4);
  const text = constructionParitySummaryText(summary);
  assert.match(text, /4 rows were left out\. Only whole-cent construction amounts are counted\./);
  assert.doesNotMatch(text, /777|10\.5|NaN/);
  const allBad = summarizeConstructionParity([
    entry({ id: 'neg', amountCents: -1, paidBy: 'todd' }),
    entry({ id: 'float', amountCents: 1.2, paidBy: 'joint' }),
  ]);
  assert.equal(allBad.status, 'empty');
  assert.equal(allBad.totalCents, 0);
  assert.equal(allBad.phases.length, 0);
  const badText = constructionParitySummaryText(allBad);
  assert.match(badText, /No construction entries loaded/);
  assert.match(badText, /2 rows were left out/);
  assert.equal(badText.includes('$'), false);
});

test('csv quotes commas, quotes, newlines, and formula text', () => {
  const summary = summarizeConstructionParity([
    entry({
      id: 'eq',
      phase: '=North wall',
      amountCents: 10,
      paidBy: 'todd',
      note: '=SUM(A1), extra',
    }),
    entry({
      id: 'nl',
      phase: 'Drywall',
      amountCents: 20,
      paidBy: 'joint',
      dateIso: '2026-03-02',
      note: 'line one\nline two',
    }),
    entry({
      id: 'pad',
      amountCents: 1,
      paidBy: 'brandon_stephanie',
      dateIso: '2026-03-03',
      note: '  pad  ',
    }),
  ]);
  assert.equal(summary.entries.find((row) => row.id === 'pad')?.note, 'pad');
  const csv = constructionParityCsv(summary);
  assert.match(csv, /phase,'=North wall,10,10,0,0,1,1,0/);
  assert.match(csv, /"'=SUM\(A1\), extra"/);
  assert.match(csv, /"line one\nline two"/);
  const quoted = constructionParityCsv(summarizeConstructionParity(canonicalRows()));
  assert.match(quoted, /entry,f1,Foundation,2026-03-01,todd,10001,yes,"Slab, ""north"" wall"/);
  assert.match(quoted, /entry,f2,Foundation,2026-03-02,brandon_stephanie,5000,no,/);
  assert.match(quoted, /phase,Foundation,15001,10001,5000,0,2,1,1/);
  assert.match(quoted, /phase,Framing,101,0,0,101,1,1,0/);
  assert.match(quoted, /partner,ahead_by_cents,5001/);
  assert.match(quoted, /partner,transfer_cents,2500/);
  assert.match(quoted, /partner,transfer_direction,brandon_stephanie_to_todd/);
  assert.match(quoted, /partner,odd_cent_remainder,1/);
  assert.match(quoted, /partner,joint_cents,101/);
  assert.match(quoted, /partner,joint_half_cents,50/);
  assert.match(quoted, /partner,joint_neutral_remainder_cents,1/);
  assert.match(quoted, /totals,total_cents,15102/);
  assert.match(quoted, /totals,documentation_rate,2\/3/);
});

test('exports drop private text and accept only the construction scope', () => {
  assert.equal(String.fromCharCode(114, 97, 110, 99, 104), 'ranch');
  assert.equal(String.fromCharCode(108, 105, 110, 100, 111, 110), 'lindon');
  assert.equal(String.fromCharCode(97, 105, 114, 98, 110, 98), 'airbnb');
  assert.equal(String.fromCharCode(118, 114, 98, 111), 'vrbo');
  assert.equal(String.fromCharCode(114, 101, 110, 116, 97, 108), 'rental');
  for (const word of ['ranch', 'lindon', 'airbnb', 'vrbo', 'rental', 'password']) {
    assert.equal(isConstructionSafeText(word), false);
    assert.equal(isConstructionSafeText(`Foundation ${word} pour`), false);
  }
  assert.equal(isConstructionSafeText('Foundation'), true);
  assert.equal(isConstructionSafeText('Unphased'), true);
  assert.equal(isConstructionSafeText('wi-fi alpine'), false);
  assert.equal(isConstructionSafeText('wifi alpine'), false);
  assert.equal(isConstructionSafeText('door code 4455'), false);
  assert.equal(isConstructionSafeText('doorcode 4455'), false);
  for (const phone of ['801-555-0199', '(801) 555-0199', '801.555.0199', '8015550199']) {
    assert.equal(isConstructionSafeText(`Call ${phone}`), false);
  }
  const hostile = summarizeConstructionParity([
    {
      id: '8015550199',
      phase: 'ranch repairs',
      amountCents: 999,
      paidBy: 'todd',
      hasReceipt: false,
      dateIso: '2026-05-01',
      note: 'Call 801-555-0199 about wifi and door code 4455 at the lindon airbnb',
    },
  ]);
  assert.equal(hostile.totalCents, 999);
  assert.equal(hostile.parity.toddCents, 999);
  assert.equal(hostile.entries[0].id, 'row-1');
  assert.equal(hostile.entries[0].phase, CONSTRUCTION_UNPHASED);
  assert.equal(hostile.entries[0].note, undefined);
  const exported = `${constructionParitySummaryText(hostile)}\n${constructionParityCsv(hostile)}`;
  assert.doesNotMatch(exported, /\branch\b/i);
  assert.doesNotMatch(exported, /\blindon\b/i);
  assert.doesNotMatch(exported, /\bairbnb\b/i);
  assert.doesNotMatch(exported, /\bvrbo\b/i);
  assert.doesNotMatch(exported, /\brental\b/i);
  assert.doesNotMatch(exported, /\bwi-?fi\b/i);
  assert.doesNotMatch(exported, /door\s*-?\s*codes?/i);
  assert.doesNotMatch(exported, /801/);
  assert.match(exported, /999/);
  assert.equal(acceptsPartnerParityScope('construction'), true);
  for (const scope of ['river', 'overview', 'report', 'guests', 'ranch', 'lindon', '']) {
    assert.equal(acceptsPartnerParityScope(scope), false, scope);
  }
  assert.equal(isConstructionPayer('todd'), true);
  assert.equal(isConstructionPayer('brandon_stephanie'), true);
  assert.equal(isConstructionPayer('joint'), true);
  assert.equal(isConstructionPayer('brandon'), false);
  assert.match(libSource, /value === 'todd' \|\| value === 'brandon_stephanie' \|\| value === 'joint'/);
  assert.doesNotMatch(libSource, /value === 'brandon'(?!_)/);
  assert.doesNotMatch(libSource, /\bfrom\s+['"]/);
  for (const source of [libSource, deskSource]) {
    assert.doesNotMatch(source, /\branch\b/i);
    assert.doesNotMatch(source, /\blindon\b/i);
    assert.doesNotMatch(source, /\bairbnb\b/i);
    assert.doesNotMatch(source, /\bvrbo\b/i);
    assert.doesNotMatch(source, /\brental\b/i);
    assert.doesNotMatch(source, /\bwi-?fi\b/i);
    assert.doesNotMatch(source, /door\s*-?\s*codes?/i);
    assert.doesNotMatch(source, /doorcode/i);
    assert.doesNotMatch(source, /\d{3}[-.\s]\d{3}[-.\s]\d{4}/);
    assert.doesNotMatch(source, /propertyId/);
  }
});

test('canonical summary text matches the parity figures', () => {
  const summary = summarizeConstructionParity(canonicalRows());
  assert.equal(summary.totalCents, 15102);
  assert.equal(summary.parity.aheadByCents, 5001);
  assert.equal(summary.parity.transferCents, 2500);
  assert.equal(summary.parity.direction, 'brandon_stephanie_to_todd');
  assert.equal(summary.entries[0].note, 'Slab, "north" wall');
  const text = constructionParitySummaryText(summary);
  const expected = [
    'Construction Partner Parity Summary',
    'Construction project only',
    '',
    'Total spend: $151.02',
    'Entries: 3',
    `Receipts documented: 2/3${sep}66.7%`,
    'Todd: $100.01',
    'Brandon & Stephanie: $50.00',
    'Joint: $1.01',
    'Joint neutral split: $0.50 credited to each partner. One joint cent stays unassigned so neither partner is credited the odd cent.',
    'Todd is ahead by $50.01. Equalizing transfer: Brandon & Stephanie pay Todd $25.00. One cent stays with Todd.',
    '',
    'Phases',
    `Foundation: $150.01${sep}Todd $100.01${sep}Brandon & Stephanie $50.00${sep}Joint $0.00${sep}2 entries${sep}1 missing receipt`,
    `Framing: $1.01${sep}Todd $0.00${sep}Brandon & Stephanie $0.00${sep}Joint $1.01${sep}1 entry${sep}0 missing receipts`,
    '',
    'Missing receipts',
    `2026-03-02${sep}f2${sep}Foundation${sep}Brandon & Stephanie${sep}$50.00`,
  ].join('\n');
  assert.equal(text, expected);
  const report = analyzeConstructionParity(canonicalRows());
  assert.equal(report.text, text);
  assert.equal(report.csv, constructionParityCsv(summary));
});

test('desk source and markup stay on the construction project', () => {
  assert.match(deskSource, /data-bot="construction-parity-desk"/);
  assert.match(deskSource, /data-themes="alpine-pine fresh-snow"/);
  assert.match(deskSource, /data-scope="construction"/);
  assert.match(deskSource, /Construction project only/);
  assert.match(deskSource, /Alpine Pine/);
  assert.match(deskSource, /Fresh Snow/);
  assert.match(deskSource, /data-bot="construction-parity-copy"/);
  assert.match(deskSource, /data-bot="construction-parity-csv"/);
  assert.match(deskSource, /data-bot="construction-parity-gauge"/);
  assert.match(deskSource, /data-bot="construction-parity-receipt-meter"/);
  assert.match(deskSource, /data-bot="construction-parity-missing-filter"/);
  assert.match(deskSource, /from '\.\.\/lib\/construction-parity'/);
  assert.doesNotMatch(deskSource, /ConstructionProject/);
  assert.doesNotMatch(deskSource, /from '\.\.\/App'/);
  assert.doesNotMatch(deskSource, /from '\.\.\/lib\/api'/);

  const emptyHtml = renderToStaticMarkup(createElement(ConstructionParityDesk, {}));
  assert.match(emptyHtml, /data-bot="construction-parity-desk"/);
  assert.match(emptyHtml, /data-scope="construction"/);
  assert.match(emptyHtml, /data-themes="alpine-pine fresh-snow"/);
  assert.match(emptyHtml, /data-status="empty"/);
  assert.match(emptyHtml, /data-total-cents="0"/);
  assert.match(emptyHtml, /data-ahead="even"/);
  assert.match(emptyHtml, /data-transfer-cents="0"/);
  assert.match(emptyHtml, /Construction project only/);
  assert.match(emptyHtml, /Alpine Pine and Fresh Snow/);
  assert.match(emptyHtml, /No construction entries loaded/);
  assert.match(emptyHtml, /Copy summary/);
  assert.match(emptyHtml, /Export CSV/);
  assert.equal(emptyHtml.includes('$'), false);
  assert.equal(emptyHtml.includes('Foundation'), false);

  const html = renderToStaticMarkup(createElement(ConstructionParityDesk, { entries: canonicalRows() }));
  assert.match(html, /data-status="ready"/);
  assert.match(html, /data-total-cents="15102"/);
  assert.match(html, /data-ahead="todd"/);
  assert.match(html, /data-transfer-cents="2500"/);
  assert.match(html, /data-bot="construction-parity-gauge"/);
  assert.match(html, /data-bot="construction-parity-receipt-meter"/);
  assert.match(html, /data-bot="construction-parity-missing-filter"/);
  assert.match(html, /data-phase="Foundation"/);
  assert.match(html, /data-phase="Framing"/);
  assert.match(html, /data-cents="15001"/);
  assert.match(html, /data-id="f2"/);
  assert.match(html, /data-receipt="no"/);
  assert.match(html, /Todd is ahead by \$50\.01/);
  assert.match(html, /Brandon &amp; Stephanie pay Todd \$25\.00/);
  assert.match(html, /Missing receipts only/);
  assert.doesNotMatch(html, /No construction entries loaded/);
  assert.doesNotMatch(html, /\branch\b/i);
  assert.doesNotMatch(html, /\blindon\b/i);
  assert.doesNotMatch(html, /\bwi-?fi\b/i);
  assert.doesNotMatch(html, /door\s*-?\s*codes?/i);
  assert.doesNotMatch(html, /\d{3}[-.\s]\d{3}[-.\s]\d{4}/);
});
