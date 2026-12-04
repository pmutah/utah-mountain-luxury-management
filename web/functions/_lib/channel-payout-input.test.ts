import assert from 'node:assert/strict';
import test from 'node:test';
import { parseAirbnbPayoutNotice, parseChannelPayoutCsv } from './channel-payout-input.ts';

const AS_OF = '2026-12-04';
const CODE_A = 'HMSAMPLE01';
const CODE_B = 'HMMOCK002';
const REFERENCE = 'M-EXAMPLE7';
type CsvFields = Readonly<Record<string, string>>;

function csv(headers: readonly string[], rows: readonly CsvFields[], newline = '\n'): string {
  const quote = (value: string) => /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
  return [headers, ...rows.map((row) => headers.map((header) => row[header] ?? ''))]
    .map((row) => row.map(quote).join(',')).join(newline);
}

const VRBO = [
  'RefID', 'Reservation ID', 'Payout ID', 'Check In', 'Check Out', 'Payment Date', 'Disbursement Date',
  'Property ID', 'Payment Type', 'Payout Status', 'Currency', 'Paid By Guest', 'Your Revenue',
  'Deposit Amount', 'Refundable Deposit', 'Payout', 'Guest Name',
];
const vrboPaid: CsvFields = {
  RefID: 'ref-01', 'Reservation ID': 'ha-test01', 'Payout ID': 'batch-101', 'Check In': '10/8/2026',
  'Check Out': '2026-10-12', 'Payment Date': '7/19/2026', 'Disbursement Date': '10/9/2026',
  'Property ID': '100001', 'Payment Type': 'Rent payment', 'Currency': 'USD',
  'Payout Status': 'Disbursed',
  'Paid By Guest': '1579.55', 'Your Revenue': '1487.25', 'Deposit Amount': '1338.74',
  'Refundable Deposit': '50.00', 'Payout': '$1,234.50', 'Guest Name': 'Test "Guest",\r\nnot part of the output',
};

function batchFor(detail: CsvFields, amount = detail.Payout): CsvFields {
  return {
    'Payout ID': detail['Payout ID']!, 'Disbursement Date': detail['Disbursement Date']!,
    'Payment Type': 'Batch Payout', Currency: 'USD', Payout: amount!,
  };
}

test('Vrbo reconciles disbursed net amounts by booking and payout batch', () => {
  const refund = { ...vrboPaid, RefID: 'ref-02', 'Payout ID': 'batch-102', Payout: '($24.35)', 'Payment Type': 'Refund' };
  const extra = { ...vrboPaid, RefID: 'ref-03', 'Payout ID': 'batch-103', Payout: '+10.2', 'Check In': '', 'Check Out': '' };
  const statement = '\uFEFF' + csv(VRBO, [
    vrboPaid, batchFor(vrboPaid),
    refund, batchFor(refund),
    extra, batchFor(extra),
  ], '\r\n') + '\r\n';
  const result = parseChannelPayoutCsv('vrbo', statement, AS_OF);
  assert.deepEqual(result, {
    lines: [
      { confirmationCode: 'HA-TEST01', reference: 'BATCH-101', paidOn: '2026-10-09', amountCents: 123450,
        checkIn: '2026-10-08', checkOut: '2026-10-12', listingId: '100001' },
      { confirmationCode: 'HA-TEST01', reference: 'BATCH-102', paidOn: '2026-10-09', amountCents: -2435,
        checkIn: '2026-10-08', checkOut: '2026-10-12', listingId: '100001' },
      { confirmationCode: 'HA-TEST01', reference: 'BATCH-103', paidOn: '2026-10-09', amountCents: 1020, listingId: '100001' },
    ],
    skipped: 0,
    errors: [],
  });
});

test('Vrbo skips future, pending, nondisbursed, and escrow deposit transactions', () => {
  const cutoff = { ...vrboPaid, RefID: 'cutoff', 'Disbursement Date': AS_OF, Payout: '-$7.23' };
  const result = parseChannelPayoutCsv('vrbo', csv(VRBO, [
    { ...vrboPaid, RefID: 'pending', 'Payout Status': 'Pending' },
    { ...vrboPaid, RefID: 'future', 'Disbursement Date': '12/5/2026' },
    { ...vrboPaid, RefID: 'no-batch', 'Payout ID': '' },
    { ...vrboPaid, RefID: 'no-disbursement', 'Disbursement Date': '' },
    { ...vrboPaid, RefID: 'deposit', 'Payment Type': 'Refundable Damage Deposit' },
    { ...vrboPaid, RefID: 'deposit-refund', 'Payment Type': 'Refund - RDD', Payout: '-100.00' },
    cutoff, batchFor(cutoff),
  ]), AS_OF);
  assert.deepEqual(result.lines.map((line) => [line.reference, line.amountCents]), [['BATCH-101', -723]]);
  assert.equal(result.skipped, 6);
  assert.deepEqual(result.errors, []);
});

test('Vrbo requires the official disbursement and payout columns, not guest or deposit amounts', () => {
  for (const column of ['Reservation ID', 'RefID', 'Payout ID', 'Disbursement Date', 'Payout', 'Currency', 'Property ID']) {
    const result = parseChannelPayoutCsv('vrbo', csv(VRBO.filter((field) => field !== column), [vrboPaid]), AS_OF);
    assert.deepEqual(result.lines, []);
    assert.match(result.errors[0]!, new RegExp(column, 'i'));
  }
});

test('Vrbo repeats ignore identical RefIDs and refuse conflicting RefIDs', () => {
  const repeat = parseChannelPayoutCsv('vrbo', csv(VRBO, [vrboPaid, vrboPaid, batchFor(vrboPaid)]), AS_OF);
  assert.equal(repeat.lines.length, 1);
  assert.equal(repeat.skipped, 1);
  assert.deepEqual(repeat.errors, []);
  const conflict = parseChannelPayoutCsv('vrbo', csv(VRBO, [
    { ...vrboPaid, RefID: 'other', 'Reservation ID': 'ha-test99' },
    vrboPaid,
    { ...vrboPaid, 'Reservation ID': 'ha-test02', Payout: '-12.56' },
    vrboPaid,
    batchFor(vrboPaid, '2469.00'),
  ]), AS_OF);
  assert.deepEqual(conflict.lines.map((line) => line.confirmationCode), ['HA-TEST99']);
  assert.equal(conflict.skipped, 3);
  assert.match(conflict.errors[0]!, /refid.*conflict/i);
});

test('dates and cents are exact: invalid dates, currencies, numeric formats and overflow are refused', () => {
  const changes: CsvFields[] = [
    { 'Disbursement Date': '2/29/2025' }, { 'Check Out': '2026-10-07' }, { 'Check In': '04/31/2026' },
    { 'Property ID': '' }, { 'Reservation ID': 'two codes' }, { 'Currency': 'CAD' },
    ...['', '12,34.00', '1.234,56', '2.345', '1e3', '--1.00', '(-$2.00)', '€12.00', '12.00 EUR',
      '90071992547409.92'].map((Payout) => ({ Payout })),
  ];
  for (const change of changes) {
    const result = parseChannelPayoutCsv('vrbo', csv(VRBO, [{ ...vrboPaid, ...change }]), AS_OF);
    assert.deepEqual(result.lines, [], JSON.stringify(change));
    assert.equal(result.errors.length, 1, JSON.stringify(change));
  }
  const large = { ...vrboPaid, 'Disbursement Date': '2/29/2024', Payout: '90071992547409.91' };
  const cent = { ...vrboPaid, RefID: 'other', 'Payout ID': 'batch-102', Payout: '$-0.01' };
  const valid = parseChannelPayoutCsv('vrbo', csv(VRBO, [large, batchFor(large), cent, batchFor(cent)]), AS_OF);
  assert.deepEqual(valid.lines.map((line) => [line.paidOn, line.amountCents]), [
    ['2024-02-29', Number.MAX_SAFE_INTEGER], ['2026-10-09', -1],
  ]);
});

const vrboBatch = {
  'Payout ID': 'batch-101', 'Disbursement Date': 'Oct 9, 2026', 'Payment Type': 'Batch Payout',
  Currency: 'USD', Payout: '$900.00',
};

test('Vrbo treats the batch as the real transfer and reconciles older grossed-up rows', () => {
  const headers = [...VRBO, 'Commission', 'Stay Tax We Remit'];
  const detail = {
    ...vrboPaid, 'Payout Status': '', 'Property ID': '="100001"', 'Payment Type': 'Rent',
    'Check In': 'Oct 8, 2026', 'Check Out': 'Oct 12, 2026', Payout: '$1000.00',
    Commission: '($60.00)', 'Stay Tax We Remit': '-40.00',
  };
  const refunds = {
    ...detail, 'Payment Type': 'Refund', Payout: '-100.00', Commission: '0.00', 'Stay Tax We Remit': '0.00',
  };
  const paid = parseChannelPayoutCsv('vrbo', csv(headers, [refunds, detail, { ...vrboBatch, Payout: '$800.00' }]), AS_OF);
  assert.deepEqual(paid.errors, []);
  assert.equal(paid.lines[0]?.amountCents, 80000);
  assert.equal(paid.lines[0]?.listingId, '100001');
  const ambiguous = parseChannelPayoutCsv('vrbo', csv(headers, [refunds, detail, { ...vrboBatch, Payout: '$850.00' }]), AS_OF);
  assert.deepEqual(ambiguous.lines, []);
  assert.match(ambiguous.warnings?.[0] ?? '', /could not be tied to the disbursement/);
  const withoutProof = parseChannelPayoutCsv('vrbo', csv(headers, [{ ...detail, 'Payout Status': 'Disbursed' }]), AS_OF);
  assert.deepEqual(withoutProof.lines, []);
  assert.match(withoutProof.warnings?.[0] ?? '', /no amount was inferred/i);
});

test('Vrbo refuses two different per-booking allocations that tie to the same batch', () => {
  const headers = [...VRBO, 'Commission', 'Stay Tax We Remit'];
  const first = { ...vrboPaid, Payout: '500', Commission: '-10', 'Stay Tax We Remit': '0' };
  const second = { ...first, RefID: 'refund-other', 'Reservation ID': 'ha-test02', Payout: '400', Commission: '10' };
  const result = parseChannelPayoutCsv('vrbo', csv(headers, [first, second, batchFor(first, '900')]), AS_OF);
  assert.deepEqual(result.lines, []);
  assert.match(result.warnings?.[0] ?? '', /no amount was inferred/i);
});

test('malformed CSV quoting, extra columns and duplicate equivalent headings cannot misalign money', () => {
  const valid = csv(VRBO, [vrboPaid]);
  for (const bad of [valid.slice(0, -1), valid + 'x', valid + ',extra', csv([...VRBO, ' payout '], [vrboPaid])]) {
    const result = parseChannelPayoutCsv('vrbo', bad, AS_OF);
    assert.deepEqual(result.lines, []);
    assert.match(result.errors[0]!, /unterminated|after a quoted field|column count|duplicate/i);
  }
  const shape = csv(VRBO, [vrboPaid], '\r\n') + '\r\nbad,columns';
  assert.match(parseChannelPayoutCsv('vrbo', shape, AS_OF).errors[0]!, /line 4:/i);
});

const AIRBNB = [
  'Date', 'Arriving by date', 'Type', 'Confirmation code', 'Booking date', 'Start date', 'End date', 'Nights',
  'Guest', 'Listing', 'Details', 'Reference code', 'Currency', 'Amount', 'Paid out', 'Service fee',
  'Fast pay fee', 'Cleaning fee', 'Pet fee', 'Gross earnings', 'Occupancy taxes', 'Earnings year', 'Listing ID',
];
const transfer: CsvFields = {
  Date: '10/15/2026', 'Arriving by date': '10/23/2026', Type: 'Payout', 'Reference code': REFERENCE,
  Currency: 'USD', 'Paid out': '123.45',
};
const reservation: CsvFields = {
  Date: '10/15/2026', Type: 'Reservation', 'Confirmation code': CODE_A, 'Booking date': '9/21/2026',
  'Start date': '10/14/2026', 'End date': '10/18/2026', Currency: 'USD', 'Amount': '123.45',
  'Gross earnings': '240.01', 'Listing ID': '100001', 'Listing': '"Example", House',
};

test('Airbnb assigns USD Amount by confirmation code and transfer, not transfer totals or gross', () => {
  const result = parseChannelPayoutCsv('airbnb', csv(AIRBNB, [
    { ...transfer, 'Paid out': '172.40' },
    reservation,
    { Date: '10/15/2026', Type: 'Adjustment', 'Confirmation code': CODE_A, Currency: 'USD', Amount: '-$21.33' },
    { Date: '10/15/2026', Type: 'Resolution Payout', 'Confirmation code': CODE_B, Currency: 'USD', Amount: '70.28' },
    { ...transfer, Date: '2026-11-02', 'Reference code': 'M-LATER7', 'Paid out': '4.21' },
    { ...reservation, Date: '2026-11-01', Amount: '4.21' },
  ]), AS_OF);
  assert.deepEqual(result, {
    lines: [
      { confirmationCode: CODE_A, reference: REFERENCE, paidOn: '2026-10-15', amountCents: 10212,
        listingId: '100001', checkIn: '2026-10-14', checkOut: '2026-10-18' },
      { confirmationCode: CODE_B, reference: REFERENCE, paidOn: '2026-10-15', amountCents: 7028 },
      { confirmationCode: CODE_A, reference: 'M-LATER7', paidOn: '2026-11-02', amountCents: 421,
        listingId: '100001', checkIn: '2026-10-14', checkOut: '2026-10-18' },
    ],
    skipped: 0,
    errors: [],
  });
});

test('Airbnb stays without posted proof and future transfers do not inherit an older payout', () => {
  const result = parseChannelPayoutCsv('airbnb', csv([...AIRBNB, 'Payout Status'], [
    { ...reservation, Date: '2026-12-05' }, // Upcoming export rows have no paid header.
    transfer,
    reservation,
    { ...reservation, Date: '2026-12-05' },
    { ...transfer, Date: '2026-12-01', 'Reference code': 'M-PENDING', 'Payout Status': 'Scheduled' },
    { ...reservation, Date: '2026-12-01' },
    { ...transfer, Date: '2026-12-05', 'Reference code': 'M-FUTURE' },
    { ...reservation, Date: '2026-12-05' },
    { ...transfer, Date: '2026-12-02', 'Reference code': 'M-ZERO', 'Paid out': '0.00' },
    { ...reservation, Date: '2026-12-02' },
  ]), AS_OF);
  assert.deepEqual(result.lines.map((line) => line.reference), [REFERENCE]);
  assert.equal(result.skipped, 5);
  assert.deepEqual(result.errors, []);
  const ungrouped = parseChannelPayoutCsv('airbnb', csv(AIRBNB, [reservation]), AS_OF);
  assert.deepEqual(ungrouped.lines, []);
  assert.match(ungrouped.errors[0]!, /no preceding/i);
});

test('Airbnb never substitutes transfer, gross, or a booking quote for a malformed paid component', () => {
  for (const [header, row] of [
    [{ ...transfer, 'Reference code': '' }, reservation],
    [{ ...transfer, Currency: 'EUR' }, reservation],
    [{ ...transfer, 'Paid out': '' }, reservation],
    [transfer, { ...reservation, Currency: 'CAD' }],
    [transfer, { ...reservation, Amount: '' }],
    [transfer, { ...reservation, 'Paid out': '2', Amount: '' }],
    [transfer, { ...reservation, 'Confirmation code': '' }],
    [transfer, { ...reservation, Date: '2026-10-16' }],
    [transfer, { ...reservation, 'End date': '10/1/2026' }],
  ] as const) {
    const result = parseChannelPayoutCsv('airbnb', csv(AIRBNB, [header, row]), AS_OF);
    assert.deepEqual(result.lines, []);
    assert.equal(result.errors.length, 1);
  }
});

test('Airbnb refuses repeated transfer headers, indistinguishable components and metadata conflicts', () => {
  for (const [rows, expected] of [
    [[transfer, reservation, transfer, reservation], /reference appears more than once/i],
    [[transfer, reservation, reservation], /repeated Airbnb transaction/i],
    [[transfer, reservation, { ...reservation, Amount: '1.23', 'Listing ID': '200001' }], /disagree on stay metadata/i],
  ] as const) {
    const result = parseChannelPayoutCsv('airbnb', csv(AIRBNB, rows), AS_OF);
    assert.deepEqual(result.lines, []);
    assert.match(result.errors[0]!, expected);
  }
});

test('Airbnb rejects a child reference that names a different transfer in the same statement', () => {
  const result = parseChannelPayoutCsv('airbnb', csv(AIRBNB, [
    transfer,
    { ...reservation, 'Reference code': 'M-OTHER7' },
    { ...transfer, 'Reference code': 'M-OTHER7' },
  ]), AS_OF);
  assert.deepEqual(result.lines, []);
  assert.match(result.errors[0]!, /reference identifies a different transfer/i);
});

test('Airbnb refuses an itemized amount that does not match the posted transfer total', () => {
  const result = parseChannelPayoutCsv('airbnb', csv(AIRBNB, [{ ...transfer, 'Paid out': '112.21' }, reservation]), AS_OF);
  assert.deepEqual(result.lines, []);
  assert.match(result.warnings?.[0] ?? '', /do not add up to Paid out/);
});

const DETAIL = [
  'Example Guest   $123.45 USD',
  'Home • 10/14/2026 - 10/18/2026',
  'Example House (100001)',
  CODE_A,
].join('\n');

function notice({
  details = DETAIL, sent = 'October 15', arrive = 'October 23, 2026',
  headline = '$123.45 USD', total = headline,
}: { details?: string; sent?: string; arrive?: string; headline?: string; total?: string } = {}): string {
  return `${headline} was sent today
Your money was sent on ${sent} and should arrive by ${arrive}.

Payout ID
${REFERENCE}

Details

${details}

Total paid:   ${total}

Example footer`;
}

test('Airbnb payout receipt uses sent date, the native transfer ID, and the same exact code as CSV', () => {
  const result = parseAirbnbPayoutNotice(notice().replaceAll('\n', '\r\n'), AS_OF);
  assert.deepEqual(result, {
    lines: [{
      confirmationCode: CODE_A, reference: REFERENCE, paidOn: '2026-10-15', amountCents: 12345,
      listingId: '100001', checkIn: '2026-10-14', checkOut: '2026-10-18',
    }],
    skipped: 0,
    errors: [],
  });
  assert.deepEqual(result.lines, parseChannelPayoutCsv('airbnb', csv(AIRBNB, [transfer, reservation]), AS_OF).lines);
  const older = parseAirbnbPayoutNotice(notice().replace(REFERENCE, 'G-OLDREFERENCE'), AS_OF);
  assert.equal(older.lines[0]?.reference, 'G-OLDREFERENCE');
});

test('Airbnb receipt supports grouped reservations and code-attributed signed adjustments', () => {
  const details = [
    DETAIL,
    ['Adjustment', '−$10.20\u00a0USD', `Confirmation code: ${CODE_A}`].join('\n'),
    ['Example Guest   $24.35 USD', 'Home · 2026-10-11 – 2026-10-15', 'Example Cabin (200001)', CODE_B].join('\n'),
    ['Resolution Center   $3.00 USD', CODE_B].join('\n'),
  ].join('\n\n');
  const result = parseAirbnbPayoutNotice(notice({ details, headline: '$140.60 USD' }), AS_OF);
  assert.deepEqual(result.errors, []);
  assert.equal(result.skipped, 0);
  assert.deepEqual(result.lines.map((line) => [line.confirmationCode, line.amountCents, line.listingId]), [
    [CODE_A, 11325, '100001'], [CODE_B, 2735, '200001'],
  ]);
  assert.ok(result.lines.every((line) => line.reference === REFERENCE));
});

test('Airbnb notice is atomic when the transfer total or any detail cannot be reconciled', () => {
  for (const mail of [
    notice({ total: '$123.46 USD' }),
    notice({ headline: '$123.46 USD' }),
    notice({ headline: '$123.45 CAD' }),
    notice({ details: DETAIL.replace('123.45 USD', '123.45 CAD') }),
    notice({ details: DETAIL.replace('$123.45 USD', '$123.45 CAD $123.45 USD') }),
    notice({ details: DETAIL.replace(CODE_A, `some text ${CODE_A}`) }),
    notice({ details: DETAIL.replace('10/18/2026', '10/32/2026') }),
    notice({ details: `${DETAIL}\nAdjustment -$1.23 USD\nAdjustment $1.23 USD` }),
    notice({ details: `${DETAIL}\n${DETAIL.replace('100001', '200001')}`, headline: '$246.90 USD' }),
    notice().replace('Total paid:', 'Expected payout:'),
    notice().replace(`${REFERENCE}\n`, ''),
    `${notice()}\n\n${notice()}`,
  ]) {
    const result = parseAirbnbPayoutNotice(mail, AS_OF);
    assert.deepEqual(result.lines, []);
    assert.equal(result.skipped, 1);
    assert.equal(result.errors.length, 1);
  }
});

test('Airbnb does not misread the expected arrival year across New Year or ingest a future sent date', () => {
  for (const input of [
    { sent: 'December 30', arrive: 'January 6, 2027' },
    { sent: 'December 30, 2026', arrive: 'January 6' },
    { sent: 'December 30, 2026', arrive: 'January 6, 2027' },
  ]) {
    const mail = notice(input);
    assert.equal(parseAirbnbPayoutNotice(mail, '2026-12-30').lines[0]?.paidOn, '2026-12-30');
    assert.deepEqual(parseAirbnbPayoutNotice(mail, '2026-12-29'), { lines: [], skipped: 1, errors: [] });
  }
});

test('yearless Airbnb notices require a trusted message date, not the import date', () => {
  const mail = notice({ sent: 'December 31', arrive: 'January 6' });
  assert.match(parseAirbnbPayoutNotice(mail, '2026-12-31').errors[0]!, /year/i);
  assert.equal(parseAirbnbPayoutNotice(mail, '2027-01-03', '2027-01-01').lines[0]?.paidOn, '2026-12-31');
  assert.deepEqual(parseAirbnbPayoutNotice(mail, '2027-01-04', '2027-01-03').lines, []);
  assert.match(parseAirbnbPayoutNotice(notice(), AS_OF, '2026-10-32').errors[0]!, /invalid.*date/i);
  assert.equal(parseAirbnbPayoutNotice(notice({ sent: 'February 29', arrive: 'March 5, 2024' }), AS_OF).lines[0]?.paidOn,
    '2024-02-29');
});

test('Airbnb rejects invalid actual dates and ambiguous inferred year rollovers', () => {
  for (const input of [
    { sent: 'February 29', arrive: 'March 1, 2026' },
    { sent: 'October 29', arrive: 'October 23, 2026' },
    { sent: 'October 15, 2027', arrive: 'October 23, 2026' },
    { sent: 'October 15', arrive: 'October 32, 2026' },
  ]) {
    const result = parseAirbnbPayoutNotice(notice(input), AS_OF);
    assert.deepEqual(result.lines, []);
    assert.match(result.errors[0]!, /sent date/i);
  }
  assert.match(parseChannelPayoutCsv('vrbo', csv(VRBO, [vrboPaid]), '2026-02-29').errors[0]!, /cutoff/i);
});
