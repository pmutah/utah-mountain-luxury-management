import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  fetchLiveOffers,
  formatOfferWindow,
  HOLD_DATES_CTA,
  houseFromPropertyId,
  offerHoldHref,
  parsePublicOffers,
  PUBLIC_OFFERS_PATH,
  sanitizeOfferText,
  type LiveOfferCard,
  type OfferHouseFilter,
} from './live-offers-client.ts';

const TODAY = '2026-12-12';

function offer(overrides: Record<string, unknown> = {}) {
  return {
    slug: 'river-ski-week',
    propertyId: 'river',
    eyebrow: 'Ski powder',
    headline: 'Canyon ski week at the River House',
    subheadline: 'A direct stay for the powder window.',
    eventContext: 'Canyon ski week · Sundance Mountain Resort · 2026-12-26 to 2027-01-02',
    targetCheckIn: '2026-12-26',
    targetCheckOut: '2027-01-02',
    highlights: ['The River House', 'Canyon ski week'],
    promoLabel: 'Canyon ski week — rate held for demand',
    active: true,
    createdAt: '2026-12-01T15:00:00.000Z',
    ...overrides,
  };
}

function envelope(offers: unknown[]) {
  return { ok: true as const, offers };
}

function slugs(cards: readonly LiveOfferCard[]): string[] {
  return cards.map((card) => card.slug);
}

test('parses a live list into a house link, nights, and a Utah window', () => {
  const [card] = parsePublicOffers(envelope([offer({ createdAt: 'yesterday' })]), { today: TODAY });
  assert.ok(card);
  assert.equal(card.house, 'river');
  assert.equal(card.propertyId, 'river');
  assert.equal(card.wing, '');
  assert.equal(card.checkIn, '2026-12-26');
  assert.equal(card.checkOut, '2027-01-02');
  assert.equal(card.nights, 7);
  assert.equal(card.href, '/houses/river/?in=2026-12-26&out=2027-01-02');
  assert.equal(card.createdAt, '');
  assert.equal(card.promoLabel, 'Canyon ski week — rate held for demand');
  assert.equal(formatOfferWindow('2026-12-26', '2027-01-02'), 'Dec 26, 2026 – Jan 2, 2027');
  assert.equal(formatOfferWindow('2027-03-04', '2027-03-07'), 'Mar 4 – Mar 7, 2027');
  assert.equal(formatOfferWindow('2027-03-07', '2027-03-04'), '');
  assert.equal(offerHoldHref('ranch', '2027-03-04', '2027-03-07'), '/houses/ranch/?in=2027-03-04&out=2027-03-07');
  assert.equal(HOLD_DATES_CTA, 'Hold these dates · No card upfront');
  assert.doesNotMatch(HOLD_DATES_CTA, /\bbook now\b|\bpay now\b|\bwe will charge\b|\binstantly book\b/i);
});

test('parses the single-offer slug envelope and ignores a list when offers is present', () => {
  const lindon = parsePublicOffers(
    { ok: true, offer: offer({ propertyId: 'Lindon', slug: 'lindon-weekend', headline: 'A quiet Lindon weekend' }) },
    { house: 'lindon', today: TODAY },
  );
  assert.deepEqual(slugs(lindon), ['lindon-weekend']);
  assert.equal(lindon[0]?.house, 'lindon');
  assert.equal(lindon[0]?.href, '/houses/lindon/?in=2026-12-26&out=2027-01-02');

  const listed = parsePublicOffers(
    { ok: true, offers: [], offer: offer({ slug: 'should-stay-hidden', headline: 'Do not invent this' }) },
    { today: TODAY },
  );
  assert.deepEqual(listed, []);

  const missing = parsePublicOffers({ ok: false, error: 'No active offer with that slug.' }, { today: TODAY });
  assert.deepEqual(missing, []);
});

test('filters by river, ranch, lindon, and all, including known river wings', () => {
  const rows = [
    offer(),
    offer({
      slug: 'river-main-lodge-week',
      propertyId: 'River:Main-Lodge',
      headline: 'Main lodge for the film week',
    }),
    offer({ slug: 'ranch-weekend', propertyId: ' ranch ', headline: 'Ranch weekend' }),
    offer({ slug: 'lindon-campus', propertyId: 'lindon', headline: 'Lindon campus week' }),
    offer({ slug: 'not-a-wing', propertyId: 'river:east-bunk', headline: 'Unknown wing' }),
    offer({ slug: 'lindon-wing', propertyId: 'lindon:cottage', headline: 'Invented cottage' }),
  ];
  const all = parsePublicOffers(envelope(rows), { today: TODAY });
  assert.deepEqual(slugs(all), ['river-main-lodge-week', 'river-ski-week', 'ranch-weekend', 'lindon-campus']);

  const river = parsePublicOffers(envelope(rows), { house: 'river', today: TODAY });
  assert.deepEqual(slugs(river), ['river-main-lodge-week', 'river-ski-week']);
  const lodge = river.find((card) => card.slug === 'river-main-lodge-week');
  assert.equal(lodge?.wing, 'River Main Lodge');
  assert.equal(lodge?.href, '/houses/river/?in=2026-12-26&out=2027-01-02');

  assert.deepEqual(slugs(parsePublicOffers(envelope(rows), { house: 'ranch', today: TODAY })), ['ranch-weekend']);
  assert.deepEqual(slugs(parsePublicOffers(envelope(rows), { house: 'lindon', today: TODAY })), ['lindon-campus']);
  assert.deepEqual(houseFromPropertyId('river:garage-suite'), {
    house: 'river',
    propertyId: 'river:garage-suite',
    wing: 'River Garage Suite',
  });
  assert.equal(houseFromPropertyId('river:not-a-unit'), null);
  assert.deepEqual(
    parsePublicOffers(envelope(rows), { house: 'cabin' as OfferHouseFilter, today: TODAY }),
    [],
  );
});

test('drops unknown properties, inactive rows, bad flags, and impossible dates', () => {
  const cards = parsePublicOffers(
    envelope([
      offer({ slug: 'inactive', active: false, headline: 'Inactive week' }),
      offer({ slug: 'string-flag', active: 'true', headline: 'String flag' }),
      offer({ slug: 'hotel', propertyId: 'hotel', headline: 'Some other hotel' }),
      offer({ slug: 'bad-day', targetCheckIn: '2027-02-29', targetCheckOut: '2027-03-02', headline: 'Not a leap day' }),
      offer({ slug: 'backwards', targetCheckIn: '2027-04-08', targetCheckOut: '2027-04-05', headline: 'Backwards' }),
      offer({ slug: 'same-day', targetCheckIn: '2027-04-08', targetCheckOut: '2027-04-08', headline: 'No night' }),
      offer({ slug: 'no-slug', slug: '', headline: 'Missing slug' }),
      offer({ slug: 'book-now-slug', slug: 'Book now', headline: 'Phrase slug' }),
      offer({
        slug: 'leap-week',
        targetCheckIn: '2028-02-29',
        targetCheckOut: '2028-03-02',
        headline: 'Leap week at the river',
      }),
    ]),
    { today: TODAY },
  );
  assert.deepEqual(slugs(cards), ['leap-week']);
  assert.equal(cards[0]?.nights, 2);
});

test('sorts by soonest check-in, then house, then departure, then slug', () => {
  const cards = parsePublicOffers(
    envelope([
      offer({
        slug: 'late-ranch',
        propertyId: 'ranch',
        headline: 'Ranch later',
        targetCheckIn: '2027-04-02',
        targetCheckOut: '2027-04-05',
      }),
      offer({
        slug: 'lindon-same',
        propertyId: 'lindon',
        headline: 'Lindon same',
        targetCheckIn: '2027-03-04',
        targetCheckOut: '2027-03-07',
      }),
      offer({
        slug: 'zeta',
        propertyId: 'river',
        headline: 'Zeta window',
        targetCheckIn: '2027-03-04',
        targetCheckOut: '2027-03-07',
      }),
      offer({
        slug: 'ranch-same',
        propertyId: 'ranch',
        headline: 'Ranch same',
        targetCheckIn: '2027-03-04',
        targetCheckOut: '2027-03-08',
      }),
      offer({
        slug: 'alpha',
        propertyId: 'river',
        headline: 'Alpha window',
        targetCheckIn: '2027-03-04',
        targetCheckOut: '2027-03-07',
      }),
      offer({
        slug: 'river-same',
        propertyId: 'river',
        headline: 'River same',
        targetCheckIn: '2027-03-04',
        targetCheckOut: '2027-03-09',
      }),
    ]),
    { today: TODAY },
  );
  assert.deepEqual(slugs(cards), ['alpha', 'zeta', 'river-same', 'ranch-same', 'lindon-same', 'late-ranch']);
});

test('hides a window that already started and keeps a check-in today', () => {
  const cards = parsePublicOffers(
    envelope([
      offer({
        slug: 'in-progress',
        headline: 'Already started',
        targetCheckIn: '2026-12-10',
        targetCheckOut: '2026-12-14',
      }),
      offer({
        slug: 'finished',
        headline: 'Already left',
        targetCheckIn: '2026-12-09',
        targetCheckOut: '2026-12-12',
      }),
      offer({
        slug: 'arrives-today',
        headline: 'Arrives today',
        targetCheckIn: '2026-12-12',
        targetCheckOut: '2026-12-14',
      }),
      offer({
        slug: 'tomorrow',
        headline: 'Arrives tomorrow',
        targetCheckIn: '2026-12-13',
        targetCheckOut: '2026-12-16',
      }),
    ]),
    { today: TODAY },
  );
  assert.deepEqual(slugs(cards), ['arrives-today', 'tomorrow']);
  assert.equal(cards[0]?.nights, 2);
});

test('an empty list, a failed envelope, and junk payloads stay empty', () => {
  const junk: unknown[] = [
    undefined,
    null,
    0,
    '',
    'offers',
    true,
    [],
    { ok: true },
    { ok: true, offers: null },
    { ok: true, offers: [null, 1, 'x', {}] },
    { ok: false, offers: [offer()] },
    { offers: [offer()] },
    { ok: true, offer: null },
    envelope([]),
  ];
  for (const payload of junk) {
    assert.deepEqual(parsePublicOffers(payload, { today: TODAY }), []);
  }
});

test('does not invent a discount, a card, or a price from extra fields', () => {
  const naked = parsePublicOffers(
    envelope([
      offer({
        headline: '',
        subheadline: '',
        eventContext: '',
        promoLabel: '20% off',
        discountPct: 20,
      }),
    ]),
    { today: TODAY },
  );
  assert.deepEqual(naked, []);

  const [card] = parsePublicOffers(
    envelope([
      offer({
        promoLabel: '',
        highlights: ['The River House'],
        discountPct: 40,
        nightlyCents: 25000,
        estimatedDemandBoostPct: 60,
        guestName: 'Secret Guest',
        phone: '801-555-0100',
        spendCents: 999,
      }),
    ]),
    { today: TODAY },
  );
  assert.ok(card);
  assert.equal(card.promoLabel, '');
  assert.equal('discountPct' in card, false);
  assert.equal('nightlyCents' in card, false);
  const packed = JSON.stringify(card);
  assert.doesNotMatch(packed, /40|25000|60|999|discount|nightly|Secret Guest|801-555/);
  assert.doesNotMatch(packed, /%/);

  const [kept] = parsePublicOffers(
    envelope([offer({ promoLabel: 'Shoulder week, 8% courtesy, still above the floor' })]),
    { today: TODAY },
  );
  assert.equal(kept?.promoLabel, 'Shoulder week, 8% courtesy, still above the floor');
});

test('strips forbidden booking phrases without replacing them', () => {
  assert.equal(sanitizeOfferText('Please Book now'), 'Please');
  assert.equal(sanitizeOfferText('Pay now for the canyon'), 'for the canyon');
  assert.equal(sanitizeOfferText('See the canyon. We will charge'), 'See the canyon.');
  assert.equal(sanitizeOfferText('Instantly book.'), '');
  assert.equal(sanitizeOfferText('InStAnTlY   BoOk this weekend'), 'this weekend');
  assert.equal(sanitizeOfferText('<b>Book now</b> at the river'), 'at the river');
  assert.equal(sanitizeOfferText('Book now. Pay now. Instantly book. We will charge.'), '');
  assert.equal(sanitizeOfferText('Book\u200b now at dusk'), 'at dusk');
  assert.equal(sanitizeOfferText(12), '');
  assert.equal(sanitizeOfferText(null), '');
  assert.equal(sanitizeOfferText(''), '');
});

test('strips 801 numbers in the formats a leak actually uses', () => {
  assert.equal(sanitizeOfferText('Call 801-787-4722 tonight'), 'Call tonight');
  assert.equal(sanitizeOfferText('Call (801) 787-4722 tonight'), 'Call tonight');
  assert.equal(sanitizeOfferText('Call 801.787.4722 tonight'), 'Call tonight');
  assert.equal(sanitizeOfferText('Call 801 787 4722 tonight'), 'Call tonight');
  assert.equal(sanitizeOfferText('Call +1 801-787-4722 tonight'), 'Call tonight');
  assert.equal(sanitizeOfferText('Call +1 (801) 787-4722 tonight'), 'Call tonight');
  assert.equal(sanitizeOfferText('Call 801\u2014787\u20144722 tonight'), 'Call tonight');
  assert.equal(sanitizeOfferText('text 801-555-0100.'), 'text.');
  assert.equal(sanitizeOfferText('1801 guests arrived'), '1801 guests arrived');
  assert.equal(sanitizeOfferText('Call 801-21'), 'Call 801-21');
  assert.doesNotMatch(sanitizeOfferText('Ring 801-210-0096 from the drive'), /801/);
});

test('strips emails, bearer tokens, and assigned secrets', () => {
  assert.equal(sanitizeOfferText('Arrive for guest@example.com after lunch'), 'Arrive for after lunch');
  assert.equal(sanitizeOfferText('Token Bearer supersecretvalue stays off the page'), 'Token stays off the page');
  assert.equal(
    sanitizeOfferText('Drop eyJaaaaaaaa.bbbbbbbb.cccccccc from the line'),
    'Drop from the line',
  );
  assert.equal(sanitizeOfferText('Key sk_live_abc12345 is not copy'), 'Key is not copy');
  assert.equal(sanitizeOfferText('Note api_key=abcdef123456 at the end'), 'Note at the end');
  assert.equal(sanitizeOfferText('A door code: 4491 is private'), 'A is private');
  assert.equal(sanitizeOfferText('The wifi password: alpine-trail is private'), 'The is private');
  assert.doesNotMatch(sanitizeOfferText('Hash aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa leaked'), /a{32}/);
});

test('leaves honest editorial copy unchanged, including a secret canyon and an em dash', () => {
  const sentence = 'A quiet week between ski weekends at the River House.';
  assert.equal(sanitizeOfferText(sentence), sentence);
  assert.equal(sanitizeOfferText('A secret canyon path'), 'A secret canyon path');
  assert.equal(sanitizeOfferText('The Wi-Fi is in the binder.'), 'The Wi-Fi is in the binder.');
  assert.equal(
    sanitizeOfferText('Canyon ski week — rate held for demand'),
    'Canyon ski week — rate held for demand',
  );
});

test('a phrase hidden behind a phone number is still removed', () => {
  assert.equal(sanitizeOfferText('book 801-555-0100 now'), '');
  assert.equal(sanitizeOfferText('Come book 801-555-0100 now this week'), 'Come this week');
});

test('highlights that are only a phrase, a phone, or a non-string are dropped', () => {
  const [card] = parsePublicOffers(
    envelope([
      offer({
        highlights: ['Book now', '801-555-0199', 'Vivian Park', 'Vivian Park', 4, { line: 'nope' }, 'Pay now'],
        headline: 'Write guest@example.com or 801-555-0199. Book now for the canyon',
      }),
    ]),
    { today: TODAY },
  );
  assert.deepEqual(card?.highlights, ['Vivian Park']);
  assert.equal(card?.headline, 'Write or for the canyon');
  assert.doesNotMatch(card?.headline ?? '', /801|@|book now/i);

  const [noList] = parsePublicOffers(envelope([offer({ highlights: 'The River House' })]), { today: TODAY });
  assert.deepEqual(noList?.highlights, []);
});

test('exact duplicates collapse and two windows with the same slug both remain', () => {
  const may = offer({
    slug: 'river-repeat',
    headline: 'May window',
    targetCheckIn: '2027-05-01',
    targetCheckOut: '2027-05-04',
  });
  const cards = parsePublicOffers(
    envelope([
      may,
      { ...may },
      offer({
        slug: 'river-repeat',
        headline: 'June window',
        targetCheckIn: '2027-06-01',
        targetCheckOut: '2027-06-04',
      }),
    ]),
    { today: TODAY },
  );
  assert.deepEqual(
    cards.map((card) => card.checkIn),
    ['2027-05-01', '2027-06-01'],
  );
});

test('a fetch that fails, returns an error, or is not JSON yields no offers', async () => {
  const body = JSON.stringify(envelope([offer()]));
  assert.deepEqual(await fetchLiveOffers({ today: TODAY, fetchImpl: async () => { throw new Error('offline'); } }), []);
  assert.deepEqual(
    await fetchLiveOffers({
      today: TODAY,
      fetchImpl: async () => new Response(body, { status: 500 }),
    }),
    [],
  );
  assert.deepEqual(
    await fetchLiveOffers({
      today: TODAY,
      fetchImpl: async () => new Response('<html>no offers</html>', { status: 200 }),
    }),
    [],
  );
  assert.deepEqual(
    await fetchLiveOffers({
      today: TODAY,
      fetchImpl: async () => new Response('null', { status: 200, headers: { 'Content-Type': 'application/json' } }),
    }),
    [],
  );
  const empty = await fetchLiveOffers({
    today: TODAY,
    fetchImpl: async () =>
      new Response(JSON.stringify({ ok: true, offers: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
  });
  assert.deepEqual(empty, []);
});

test('fetch reads GET /api/public/offers and filters on the client', async () => {
  let seenUrl = '';
  let seenMethod = '';
  let seenAccept = '';
  let seenCredentials = '';
  const cards = await fetchLiveOffers({
    house: 'ranch',
    today: TODAY,
    fetchImpl: async (input, init) => {
      seenUrl = String(input);
      seenMethod = init?.method ?? '';
      seenAccept = new Headers(init?.headers).get('accept') ?? '';
      seenCredentials = init?.credentials ?? '';
      return new Response(
        JSON.stringify(
          envelope([
            offer(),
            offer({ slug: 'ranch-weekend', propertyId: 'ranch', headline: 'Ranch weekend' }),
          ]),
        ),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    },
  });
  assert.equal(seenUrl, PUBLIC_OFFERS_PATH);
  assert.equal(seenUrl, '/api/public/offers');
  assert.equal(new URL(seenUrl, 'https://utahmountainluxury.com').search, '');
  assert.equal(seenMethod, 'GET');
  assert.equal(seenAccept, 'application/json');
  assert.equal(seenCredentials, 'same-origin');
  assert.deepEqual(slugs(cards), ['ranch-weekend']);
  assert.equal(cards[0]?.href, '/houses/ranch/?in=2026-12-26&out=2027-01-02');
});

test('far-future offers survive when today is omitted and past ones do not', () => {
  const cards = parsePublicOffers({
    ok: true,
    offers: [
      offer({ slug: 'ancient', headline: 'Ancient week', targetCheckIn: '2001-01-01', targetCheckOut: '2001-01-04' }),
      offer({ slug: 'far', headline: 'Far window', targetCheckIn: '2099-06-01', targetCheckOut: '2099-06-06' }),
    ],
  });
  assert.deepEqual(slugs(cards), ['far']);

  const fallback = parsePublicOffers(
    {
      ok: true,
      offers: [
        offer({ slug: 'ancient', headline: 'Ancient week', targetCheckIn: '2001-01-01', targetCheckOut: '2001-01-04' }),
        offer({ slug: 'far', headline: 'Far window', targetCheckIn: '2099-06-01', targetCheckOut: '2099-06-06' }),
      ],
    },
    { today: '2026-02-31' },
  );
  assert.deepEqual(slugs(fallback), ['far']);
  assert.equal(fallback.length, 1);
});

test('the hold line and the strip source stay honest', () => {
  const lib = readFileSync(new URL('./live-offers-client.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/LiveEventOffersStrip.tsx', import.meta.url), 'utf8');
  assert.match(lib, /Hold these dates · No card upfront/);
  assert.match(lib, /\/houses\/\$\{house\}\/\?in=/);
  assert.match(lib, /return \[\]/);
  assert.match(ui, /data-bot="live-event-offers-strip"/);
  assert.match(ui, /HOLD_DATES_CTA/);
  assert.match(ui, /fetchLiveOffers/);
  assert.match(ui, /if \(offers\.length === 0\) return null/);
  assert.match(ui, /--uml-/);
  assert.doesNotMatch(ui, /\bbook now\b|\binstantly book\b|\bpay now\b|\bwe will charge\b/i);
  assert.doesNotMatch(ui, /801-\d{3}/);
  assert.doesNotMatch(ui, /#[0-9a-fA-F]{3,8}\b/);
  assert.doesNotMatch(ui, /20\d{2}-\d{2}-\d{2}/);
  assert.doesNotMatch(lib, /UTAH_DEMAND_EVENTS|sample offer|placeholder offer/i);
});
