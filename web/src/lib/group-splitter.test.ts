import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  HASH_KEY,
  NO_RATE_LINE,
  SPLIT_DISCLAIMER,
  allocateCents,
  blankWorksheet,
  centsToInput,
  decodeSplitHash,
  dollarsToCents,
  encodeSplitHash,
  formatCents,
  formatSplitLedger,
  normalizeWorksheet,
  readTotalCents,
  removeHousehold,
  splitShareLink,
  splitWorksheet,
  type Household,
  type SplitHouse,
  type SplitWorksheet,
} from './group-splitter.ts';

const LIB = readFileSync(new URL('./group-splitter.ts', import.meta.url), 'utf8');
const UI = readFileSync(new URL('../components/GroupExpenseSplitter.tsx', import.meta.url), 'utf8');

function family(id: string, patch: Partial<Household> = {}): Household {
  return {
    id,
    name: patch.name ?? `Family ${id.slice(1)}`,
    adults: patch.adults ?? 2,
    kids: patch.kids ?? 0,
    bedrooms: patch.bedrooms ?? 1,
    nights: patch.nights ?? 1,
  };
}

function makeSheet(
  overrides: Partial<Omit<SplitWorksheet, 'households'>> & { households?: Household[] } = {},
): SplitWorksheet {
  const base = blankWorksheet(overrides.house ?? 'river');
  return normalizeWorksheet({
    ...base,
    ...overrides,
    version: 1,
    households: overrides.households ?? base.households,
  });
}

function listedCents(text: string): number[] {
  return (text.match(/\$[\d,]+\.\d{2}/g) ?? []).map((token) => {
    const [whole, frac] = token.slice(1).split('.');
    return Number(whole?.replace(/,/g, '')) * 100 + Number(frac);
  });
}

function assertConserved(total: number, weights: number[]): void {
  const shares = allocateCents(total, weights);
  const positive = weights.some((weight) => weight > 0);
  if (total > 0 && !positive) {
    assert.equal(shares, null);
    return;
  }
  assert.ok(shares, `expected shares for ${total} / [${weights.join(',')}]`);
  assert.equal(
    shares.reduce((sum, share) => sum + share, 0),
    total,
  );
  for (let index = 0; index < weights.length; index += 1) {
    const share = shares[index] ?? 0;
    assert.ok(share >= 0);
    if (weights[index] === 0) assert.equal(share, 0);
  }
  for (let left = 0; left < weights.length; left += 1) {
    for (let right = 0; right < weights.length; right += 1) {
      const a = shares[left] ?? 0;
      const b = shares[right] ?? 0;
      if ((weights[left] ?? 0) > (weights[right] ?? 0)) assert.ok(a >= b);
      if (weights[left] === weights[right]) assert.ok(Math.abs(a - b) <= 1);
    }
  }
}

function hashPayload(value: unknown): string {
  return `#${HASH_KEY}=${Buffer.from(JSON.stringify(value), 'utf8').toString('base64url')}`;
}

test('empty and zero quotes stay honest', () => {
  const houses: SplitHouse[] = ['river', 'ranch', 'lindon', 'together'];
  for (const house of houses) {
    const blank = blankWorksheet(house);
    assert.equal(blank.totalCents, null);
    assert.deepEqual(normalizeWorksheet(blank), blank);
    const pending = splitWorksheet(blank);
    assert.equal(pending.pending, true);
    assert.equal(pending.exact, false);
    assert.equal(pending.totalCents, null);
    assert.equal(pending.sumCents, null);
    assert.ok(pending.shares.every((share) => share.shareCents === null && share.moneyLabel === null));
    const text = formatSplitLedger(blank);
    assert.equal(text.includes('$'), false);
    assert.equal(text.includes(NO_RATE_LINE), true);
    assert.equal(text.includes(SPLIT_DISCLAIMER), true);
    assert.equal(text.includes('Quote total: not entered'), true);
  }

  const zero = splitWorksheet(makeSheet({ totalCents: 0, households: [family('h1'), family('h2'), family('h3')] }));
  assert.equal(zero.exact, true);
  assert.equal(zero.pending, false);
  assert.equal(zero.sumCents, 0);
  assert.deepEqual(
    zero.shares.map((share) => share.shareCents),
    [0, 0, 0],
  );
  const zeroText = formatSplitLedger(makeSheet({ totalCents: 0, households: [family('h1'), family('h2')] }));
  assert.equal(zeroText.includes('$0.00'), true);
  assert.equal(/\$[1-9]/.test(zeroText), false);
  assert.equal(readTotalCents(null), null);
  assert.equal(readTotalCents(undefined), null);
  assert.equal(readTotalCents(12.5), null);
  assert.equal(readTotalCents(0), 0);
});

test('$10,000.01 splits across 3 households to the penny', () => {
  const sheet = makeSheet({
    totalCents: 1_000_001,
    mode: 'equal-households',
    households: [family('h1', { name: 'North' }), family('h2', { name: 'South' }), family('h3', { name: 'East' })],
  });
  const ledger = splitWorksheet(sheet);
  assert.equal(ledger.exact, true);
  assert.deepEqual(
    ledger.shares.map((share) => share.shareCents),
    [333_334, 333_334, 333_333],
  );
  assert.equal(ledger.sumCents, 1_000_001);
  assert.equal(formatCents(1_000_001), '$10,000.01');
  const text = formatSplitLedger(sheet);
  assert.equal(text.includes('These shares add to $10,000.01.'), true);
  assert.equal(text.includes(SPLIT_DISCLAIMER), true);
  const amounts = listedCents(text);
  assert.deepEqual(amounts[0], 1_000_001);
  assert.deepEqual(amounts[amounts.length - 1], 1_000_001);
  assert.equal(
    amounts.slice(1, -1).reduce((sum, cents) => sum + cents, 0),
    1_000_001,
  );
});

test('$10,000.01 splits across 7 households to the penny', () => {
  const households = Array.from({ length: 7 }, (_, index) => family(`h${index + 1}`, { name: `Family ${index + 1}` }));
  const ledger = splitWorksheet(makeSheet({ totalCents: 1_000_001, mode: 'equal-households', households }));
  assert.equal(ledger.exact, true);
  assert.deepEqual(
    ledger.shares.map((share) => share.shareCents),
    [142_858, 142_858, 142_857, 142_857, 142_857, 142_857, 142_857],
  );
  assert.equal(ledger.sumCents, 1_000_001);
  assert.equal(formatCents(142_858), '$1,428.58');
  assert.equal(formatCents(142_857), '$1,428.57');
  const text = formatSplitLedger(makeSheet({ totalCents: 1_000_001, mode: 'equal-households', households }));
  const amounts = listedCents(text);
  assert.equal(
    amounts.slice(1, -1).reduce((sum, cents) => sum + cents, 0),
    1_000_001,
  );
});

test('bedrooms times nights uses the hand-checked shares', () => {
  const sheet = makeSheet({
    house: 'together',
    totalCents: 1_000_001,
    mode: 'by-bedrooms-and-nights',
    tripLabel: 'Cousin weekend',
    households: [
      family('h1', { name: 'Park City cousins', bedrooms: 2, nights: 7 }),
      family('h2', { name: 'SLC cousins', bedrooms: 1, nights: 7 }),
      family('h3', { name: 'Weekend cousins', bedrooms: 1, nights: 3 }),
    ],
  });
  const ledger = splitWorksheet(sheet);
  assert.deepEqual(
    ledger.shares.map((share) => share.weightUnits),
    [14, 7, 3],
  );
  assert.deepEqual(
    ledger.shares.map((share) => share.shareCents),
    [583_334, 291_667, 125_000],
  );
  assert.equal(ledger.sumCents, 1_000_001);
  assert.equal(ledger.exact, true);
  const text = formatSplitLedger(sheet);
  assert.equal(text.includes('$5,833.34'), true);
  assert.equal(text.includes('$2,916.67'), true);
  assert.equal(text.includes('$1,250.00'), true);
  assert.equal(text.includes('River + Ranch'), true);
  assert.equal(text.includes('Cousin weekend'), true);
  const amounts = listedCents(text);
  assert.equal(
    amounts.slice(1, -1).reduce((sum, cents) => sum + cents, 0),
    1_000_001,
  );
});

test('kid weights of 0, 1/2, and 1 change the adult split', () => {
  const households = [
    family('h1', { name: 'Parents', adults: 2, kids: 1 }),
    family('h2', { name: 'Uncles', adults: 2, kids: 0 }),
    family('h3', { name: 'Nieces', adults: 1, kids: 2 }),
  ];
  const half = splitWorksheet(
    makeSheet({ totalCents: 1_000_001, mode: 'by-adults', kidWeight: 0.5, households }),
  );
  assert.deepEqual(
    half.shares.map((share) => share.weightUnits),
    [5, 4, 4],
  );
  assert.deepEqual(
    half.shares.map((share) => share.shareCents),
    [384_616, 307_693, 307_692],
  );
  assert.equal(half.sumCents, 1_000_001);
  assert.equal(formatCents(384_616), '$3,846.16');
  assert.equal(formatCents(307_693), '$3,076.93');
  assert.equal(formatCents(307_692), '$3,076.92');

  const kidsFree = splitWorksheet(makeSheet({ totalCents: 1_000_001, mode: 'by-adults', kidWeight: 0, households }));
  const kidsFull = splitWorksheet(makeSheet({ totalCents: 1_000_001, mode: 'by-adults', kidWeight: 1, households }));
  assert.equal(kidsFree.exact, true);
  assert.equal(kidsFull.exact, true);
  assert.equal(kidsFree.sumCents, 1_000_001);
  assert.equal(kidsFull.sumCents, 1_000_001);
  assert.deepEqual(
    kidsFree.shares.map((share) => share.weightUnits),
    [4, 4, 2],
  );
  assert.deepEqual(
    kidsFull.shares.map((share) => share.weightUnits),
    [6, 4, 6],
  );
  const freeNieces = kidsFree.shares[2]?.shareCents ?? 0;
  const fullNieces = kidsFull.shares[2]?.shareCents ?? 0;
  const halfNieces = half.shares[2]?.shareCents ?? 0;
  assert.ok(fullNieces > halfNieces);
  assert.ok(halfNieces > freeNieces);
});

test('a zero-weight household stays at zero cents', () => {
  const ledger = splitWorksheet(
    makeSheet({
      totalCents: 10_000,
      mode: 'by-bedrooms-and-nights',
      households: [
        family('h1', { bedrooms: 2, nights: 7 }),
        family('h2', { bedrooms: 1, nights: 0 }),
        family('h3', { bedrooms: 1, nights: 3 }),
      ],
    }),
  );
  assert.equal(ledger.exact, true);
  assert.equal(ledger.sumCents, 10_000);
  assert.equal(ledger.shares[1]?.shareCents, 0);
  assert.equal(ledger.shares[1]?.weightUnits, 0);
  const first = ledger.shares[0]?.shareCents ?? 0;
  const third = ledger.shares[2]?.shareCents ?? 0;
  assert.ok(first > third);
  assert.equal(first + third, 10_000);
});

test('prime denominators conserve every penny', () => {
  const totals = [0, 1, 2, 3, 1_000_001, 104_729];
  const heads = [3, 7, 11];
  for (const total of totals) {
    for (const count of heads) {
      assertConserved(
        total,
        Array.from({ length: count }, () => 1),
      );
      assertConserved(
        total,
        Array.from({ length: count }, (_, index) => index + 1),
      );
    }
  }
  assertConserved(1_000_001, [14, 7, 3]);
  assertConserved(1_000_001, [5, 4, 4, 0]);
  assertConserved(1_000_001, [0, 0, 0]);
  assert.equal(allocateCents(1_000_001, []), null);

  for (const count of [3, 7, 11]) {
    const households = Array.from({ length: count }, (_, index) => family(`h${index + 1}`));
    const ledger = splitWorksheet(makeSheet({ totalCents: 1_000_001, mode: 'equal-households', households }));
    assert.equal(ledger.exact, true);
    assert.equal(ledger.sumCents, 1_000_001);
    const shares = ledger.shares.map((share) => share.shareCents ?? 0);
    assert.ok(Math.max(...shares) - Math.min(...shares) <= 1);
  }
});

test('one household keeps the whole quote and a single cent is not lost', () => {
  const alone = splitWorksheet(
    makeSheet({ totalCents: 1_000_001, households: [family('h1', { name: 'Hosts' })] }),
  );
  assert.equal(alone.exact, true);
  assert.deepEqual(
    alone.shares.map((share) => share.shareCents),
    [1_000_001],
  );
  assert.deepEqual(allocateCents(1, [1, 1, 1, 1, 1, 1, 1]), [1, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(allocateCents(10, [1, 1, 1]), [4, 3, 3]);
  assert.equal(allocateCents(-1, [1]), null);
  assert.equal(allocateCents(1.5, [1]), null);
});

test('typed dollars convert without float drift', () => {
  assert.equal(dollarsToCents('10000.01'), 1_000_001);
  assert.equal(dollarsToCents('$10,000.01'), 1_000_001);
  assert.equal(dollarsToCents('10,000.01'), 1_000_001);
  assert.equal(dollarsToCents('10000.1'), 1_000_010);
  assert.equal(dollarsToCents('0'), 0);
  assert.equal(dollarsToCents('0.00'), 0);
  assert.equal(dollarsToCents(''), null);
  assert.equal(dollarsToCents('10000.015'), null);
  assert.equal(dollarsToCents('10.015'), null);
  assert.equal(dollarsToCents('-5'), null);
  assert.equal(centsToInput(1_000_001), '10000.01');
  assert.equal(dollarsToCents(centsToInput(1_000_001)), 1_000_001);
  assert.equal(centsToInput(null), '');
});

test('equal households ignore bedrooms and nights', () => {
  const ledger = splitWorksheet(
    makeSheet({
      totalCents: 100,
      mode: 'equal-households',
      households: [
        family('h1', { bedrooms: 1, nights: 1 }),
        family('h2', { bedrooms: 4, nights: 9 }),
      ],
    }),
  );
  assert.deepEqual(
    ledger.shares.map((share) => share.shareCents),
    [50, 50],
  );
  const weighted = splitWorksheet(
    makeSheet({
      totalCents: 100,
      mode: 'by-bedrooms-and-nights',
      households: [
        family('h1', { bedrooms: 1, nights: 1 }),
        family('h2', { bedrooms: 4, nights: 9 }),
      ],
    }),
  );
  assert.equal(weighted.exact, true);
  assert.equal(weighted.sumCents, 100);
  assert.ok((weighted.shares[1]?.shareCents ?? 0) > (weighted.shares[0]?.shareCents ?? 0));
});

test('the hash round-trips a worksheet', () => {
  const original = makeSheet({
    house: 'together',
    mode: 'by-adults',
    kidWeight: 0.5,
    totalCents: 1_000_001,
    tripLabel: 'García ski week',
    households: [
      family('h1', { name: "O'Brien-Smith", adults: 2, kids: 1, bedrooms: 2, nights: 7 }),
      family('h2', { name: 'José García', adults: 2, kids: 0, bedrooms: 1, nights: 4 }),
      family('h3', { name: 'Weekend cousins', adults: 1, kids: 2, bedrooms: 1, nights: 3 }),
    ],
  });
  const hash = encodeSplitHash(original);
  assert.ok(hash);
  assert.match(hash, /^#ges1=[A-Za-z0-9_-]+$/);
  assert.equal(hash.length < 2_000, true);
  assert.equal(encodeSplitHash(original), hash);
  const decoded = decodeSplitHash(hash);
  assert.deepEqual(decoded, original);
  assert.deepEqual(decodeSplitHash(encodeSplitHash(decoded!)), original);
  const page = `https://wilhite-portfolio.pages.dev/properties/river/${hash}`;
  assert.deepEqual(decodeSplitHash(page), original);
  assert.deepEqual(decodeSplitHash(encodeURIComponent(hash)), original);
  const link = splitShareLink(original, 'https://wilhite-portfolio.pages.dev/properties/river/');
  assert.ok(link);
  assert.equal(link.startsWith('https://wilhite-portfolio.pages.dev/properties/river/#'), true);
  assert.deepEqual(decodeSplitHash(link), original);
  const fromNode = hashPayload({
    v: 1,
    h: 'ranch',
    m: 'equal-households',
    k: 0,
    q: 1_000_001,
    t: 'Ranch week',
    f: [
      ['h1', 'Family 1', 2, 0, 1, 2],
      ['h2', 'Family 2', 2, 1, 1, 2],
      ['h3', 'Family 3', 1, 0, 1, 2],
    ],
  });
  const nodeSheet = decodeSplitHash(fromNode);
  assert.ok(nodeSheet);
  assert.equal(nodeSheet.house, 'ranch');
  assert.equal(nodeSheet.kidWeight, 0);
  assert.equal(splitWorksheet(nodeSheet).sumCents, 1_000_001);
});

test('corrupt hashes and route hashes do not throw', () => {
  const valid = encodeSplitHash(makeSheet({ totalCents: 1_000_001 })) ?? '';
  const samples = [
    null,
    undefined,
    '',
    '#/river',
    '#/river/build',
    '#/guests',
    '#/overview',
    '#group=abc',
    '#ges1=',
    '#ges1=!!!!',
    '#ges1=%ZZ',
    `%23ges1%3D${'%%%'}`,
    `#ges1=${'a'.repeat(9_000)}`,
    'x'.repeat(20_000),
    valid.slice(0, 12),
    `${valid.slice(0, -1)}${valid.endsWith('a') ? 'b' : 'a'}`,
    `#ges1=${Buffer.from('{', 'utf8').toString('base64url')}`,
    `#ges1=${Buffer.from('not-json', 'utf8').toString('base64url')}`,
    hashPayload({ v: 2 }),
    hashPayload({ v: 1, h: 'motel', m: 'equal-households', k: 0, q: null, t: '', f: [] }),
    hashPayload({ v: 1, h: 'river', m: 'by-rooms', k: 0, q: null, t: '', f: [] }),
    hashPayload({ v: 1, h: 'river', m: 'equal-households', k: 3, q: null, t: '', f: [] }),
    hashPayload({ v: 1, h: 'river', m: 'equal-households', k: 0, q: -5, t: '', f: [] }),
    hashPayload({ v: 1, h: 'river', m: 'equal-households', k: 0, q: 1.5, t: '', f: [] }),
    hashPayload({
      v: 1,
      h: 'river',
      m: 'equal-households',
      k: 0,
      q: 100,
      t: '',
      f: [
        ['h1', 'A', 2, 0, 1, 1],
        ['h1', 'B', 2, 0, 1, 1],
      ],
    }),
    hashPayload({
      v: 1,
      h: 'lindon',
      m: 'by-adults',
      k: 1,
      q: 100,
      t: 'Too many',
      f: Array.from({ length: 17 }, (_, index) => [`h${index + 1}`, `Family ${index + 1}`, 1, 0, 1, 1]),
    }),
  ];
  for (const sample of samples) {
    assert.doesNotThrow(() => decodeSplitHash(sample as string | null | undefined));
    const decoded = decodeSplitHash(sample as string | null | undefined);
    if (!decoded) continue;
    const ledger = splitWorksheet(decoded);
    if (ledger.totalCents === null) {
      assert.equal(ledger.pending, true);
      assert.ok(ledger.shares.every((share) => share.shareCents === null));
      continue;
    }
    if (ledger.exact) assert.equal(ledger.sumCents, ledger.totalCents);
    else assert.equal(ledger.sumCents, null);
  }
  assert.equal(decodeSplitHash('#/river/build'), null);
  assert.equal(decodeSplitHash(hashPayload({ v: 2 })), null);
  assert.equal(decodeSplitHash(null), null);
  assert.equal(decodeSplitHash(undefined), null);
});

test('phone numbers and secret tokens are stripped', () => {
  const dirty = blankWorksheet('ranch');
  dirty.households[0] = { ...dirty.households[0]!, name: 'Aunt 801-555-0199' };
  dirty.tripLabel = 'Call 801-555-0199';
  const decoded = decodeSplitHash(encodeSplitHash(dirty));
  assert.ok(decoded);
  assert.equal(decoded.households[0]?.name, 'Aunt');
  assert.equal(decoded.tripLabel, 'Call');
  assert.equal(/801/.test(formatSplitLedger(dirty)), false);

  const hostile = decodeSplitHash(
    hashPayload({
      v: 1,
      h: 'lindon',
      m: 'equal-households',
      k: 0,
      q: null,
      t: 'note sk_live_abcdef',
      f: [['h1', 'sk_test_abcdef', 2, 0, 1, 0]],
    }),
  );
  assert.ok(hostile);
  assert.equal(hostile.tripLabel, 'note');
  assert.equal(hostile.households[0]?.name, '');
  assert.equal(hostile.totalCents, null);
  const text = formatSplitLedger(hostile);
  assert.equal(/sk_live|sk_test|801/.test(text), false);
  assert.equal(text.includes('$'), false);
  assert.equal(text.includes(SPLIT_DISCLAIMER), true);
});

test('ledgers include the disclaimer and no collection language', () => {
  const priced = formatSplitLedger(
    makeSheet({
      totalCents: 1_000_001,
      mode: 'by-bedrooms-and-nights',
      households: [
        family('h1', { bedrooms: 2, nights: 7, name: 'Park City cousins' }),
        family('h2', { bedrooms: 1, nights: 3, name: 'Weekend cousins' }),
      ],
    }),
  );
  const blob = [formatSplitLedger(blankWorksheet()), priced, SPLIT_DISCLAIMER, NO_RATE_LINE].join('\n');
  assert.equal(blob.includes(SPLIT_DISCLAIMER), true);
  assert.equal(priced.includes('These shares add to $10,000.01.'), true);
  assert.equal(
    /book now|instant(?:ly)? book|pay now|we will charge|we'll charge|add to cart|checkout/i.test(blob),
    false,
  );
  assert.equal(/sk_live|sk_test|password|passcode|door code|tel:/i.test(blob), false);
  assert.equal(/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(blob), false);
});

test('missing weights do not invent shares', () => {
  const ledger = splitWorksheet(
    makeSheet({
      totalCents: 5_000,
      mode: 'by-bedrooms-and-nights',
      households: [
        family('h1', { bedrooms: 1, nights: 0 }),
        family('h2', { bedrooms: 0, nights: 4 }),
      ],
    }),
  );
  assert.equal(ledger.exact, false);
  assert.equal(ledger.pending, false);
  assert.equal(ledger.sumCents, null);
  assert.ok(ledger.shares.every((share) => share.shareCents === null));
  const text = formatSplitLedger(
    makeSheet({
      totalCents: 5_000,
      mode: 'by-bedrooms-and-nights',
      households: [family('h1', { bedrooms: 1, nights: 0 })],
    }),
  );
  assert.equal(text.includes('$50.00'), true);
  assert.equal(text.includes('not set'), true);
  assert.equal(text.includes('These shares add to'), false);

  const emptied = removeHousehold(makeSheet({ totalCents: 100, households: [family('h1')] }), 'h1');
  const emptyLedger = splitWorksheet(emptied);
  assert.equal(emptyLedger.shares.length, 0);
  assert.equal(emptyLedger.exact, false);
  assert.equal(emptyLedger.sumCents, null);
});

test('source files do not leak booking, secrets, or a default price', () => {
  const source = `${LIB}\n${UI}`;
  assert.equal(blankWorksheet().totalCents, null);
  assert.equal(/book now|instant(?:ly)? book|pay now|we will charge|we'll charge|add to cart|checkout/i.test(source), false);
  assert.equal(/sk_live|sk_test|api_key|api-key|password|passcode|door code|tel:/i.test(source), false);
  assert.equal(/\b\d{3}[-.\s]\d{3}[-.\s]\d{4}\b/.test(source), false);
  assert.equal(/totalCents:\s*[1-9]/.test(LIB), false);
  assert.equal(/NIGHTLY_RATE|perNight\s*[:=]\s*\d/.test(source), false);
  assert.equal(LIB.includes('totalCents: null'), true);
  assert.equal(/\$\d/.test(LIB), false);
  assert.equal(/\$\d/.test(UI), false);
});

test('the worksheet component exposes the organizer contract', () => {
  assert.match(UI, /data-bot="group-expense-splitter"/);
  assert.match(UI, /quotedTotalCents = null/);
  assert.match(UI, /HouseId/);
  assert.match(UI, /SPLIT_MODES/);
  assert.match(UI, /KID_WEIGHTS/);
  assert.match(UI, /data-bot="group-split-mode"/);
  assert.match(UI, /data-bot="group-split-kid-weight"/);
  assert.match(UI, /data-bot="group-split-table"/);
  assert.match(UI, /data-bot="group-split-quote"/);
  assert.match(UI, /data-bot="group-split-copy"/);
  assert.match(UI, /data-bot="group-split-share"/);
  assert.match(UI, /data-bot="group-split-add"/);
  assert.match(UI, /data-bot="group-split-disclaimer"/);
  assert.match(UI, /splitShareLink/);
  assert.match(UI, /SPLIT_DISCLAIMER/);
  assert.match(UI, /Alpine Pine/);
  assert.match(UI, /Fresh Snow/);
  assert.match(UI, /data-theme="snow"/);
  assert.match(UI, /var\(--uml-ink\)/);
  assert.match(UI, /var\(--uml-gold\)/);
  assert.match(UI, /var\(--uml-card\)/);
  assert.match(UI, /var\(--uml-line\)/);
  assert.match(UI, /var\(--uml-muted\)/);
  assert.match(LIB, /equal-households/);
  assert.match(LIB, /by-adults/);
  assert.match(LIB, /by-bedrooms-and-nights/);
  assert.match(LIB, /export function encodeSplitHash/);
  assert.match(LIB, /export function decodeSplitHash/);
  assert.equal(/#[0-9a-fA-F]{3,8}/.test(UI), false);
  assert.equal(
    /\b(bg|text|border|fill|stroke)-(white|black|slate|gray|zinc|neutral|emerald|red|green|blue|amber|yellow)-/.test(UI),
    false,
  );
});
