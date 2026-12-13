import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_ORDER_CAP_CENTS,
  DEFAULT_PROPERTY_BUDGETS,
  DEFAULT_STAY_CAP_CENTS,
  type ConciergeOrderRecord,
} from './concierge-budget-types';
import {
  computeStayBudgetStatus,
  confirmGuestOrder,
  declineGuestOrder,
  listConciergeOrders,
  loadBudgetConfig,
  noteOrderFulfilled,
  proposeConciergeOrder,
  refundConciergeOrder,
  savePropertyBudgetPolicy,
  setStayBudgetOverride,
  spentCentsForStay,
  summarizeConciergeSpend,
  type PurchasingEnv,
} from '../../functions/_lib/concierge-purchasing';
import {
  NORA_FEW_SHOT_EXAMPLES,
  buildProactiveCues,
  buildUltimateNoraPrompt,
  detectNoraTone,
  detectStayPhase,
  loadGuestMemory,
  sanitizeMemoryNote,
  saveGuestMemory,
} from '../../functions/_lib/nora-persona';

function memoryEnv(extra: Record<string, string> = {}) {
  const store = new Map<string, string>();
  const env = {
    ...extra,
    SETTINGS: {
      async get(key: string) {
        return store.get(key) ?? null;
      },
      async put(key: string, value: string) {
        store.set(key, value);
      },
    },
  };
  return { env: env as PurchasingEnv, store };
}

function priced(cents: number, name = 'Hot chocolate') {
  return [{ name, quantity: 1, unitPriceCents: cents }];
}

test('conservative defaults are $150 per stay and $75 per order at every house', async () => {
  assert.equal(DEFAULT_STAY_CAP_CENTS, 15_000);
  assert.equal(DEFAULT_ORDER_CAP_CENTS, 7_500);
  for (const propertyId of ['river', 'ranch', 'lindon'] as const) {
    assert.equal(DEFAULT_PROPERTY_BUDGETS[propertyId].stayCapCents, 15_000);
    assert.equal(DEFAULT_PROPERTY_BUDGETS[propertyId].perOrderCapCents, 7_500);
    assert.equal(DEFAULT_PROPERTY_BUDGETS[propertyId].merchants.amazon, true);
  }
  const { env } = memoryEnv();
  const config = await loadBudgetConfig(env);
  assert.equal(config.properties.river.stayCapCents, 15_000);
  assert.equal(config.properties.ranch.perOrderCapCents, 7_500);
  assert.equal(config.properties.lindon.stayCapCents, 15_000);
  const status = await computeStayBudgetStatus(env, { stayKey: 'stay-river-1', propertyId: 'river' });
  assert.equal(status.remainingCents, 15_000);
  assert.equal(status.perOrderCapCents, 7_500);
  assert.equal(status.spentCents, 0);
});

test('an order over the per-order cap, the remaining stay credit, or a disabled merchant is refused', async () => {
  const { env } = memoryEnv();
  const overOrder = await proposeConciergeOrder(env, {
    stayKey: 'stay-river-1',
    propertyId: 'river',
    merchant: 'amazon',
    items: priced(7_501),
  });
  assert.equal(overOrder.ok, false);
  if (!overOrder.ok) assert.equal(overOrder.code, 'over_order_cap');
  assert.equal((await listConciergeOrders(env)).length, 0);

  const disabled = await savePropertyBudgetPolicy(env, {
    propertyId: 'river',
    stayCapCents: 15_000,
    perOrderCapCents: 7_500,
    merchants: { amazon: false },
  });
  assert.equal(disabled.ok, true);
  const amazon = await proposeConciergeOrder(env, {
    stayKey: 'stay-river-1',
    propertyId: 'river',
    merchant: 'amazon',
    items: priced(2_000),
  });
  assert.equal(amazon.ok, false);
  if (!amazon.ok) assert.equal(amazon.code, 'merchant_disabled');

  const opened = await proposeConciergeOrder(env, {
    stayKey: 'stay-river-1',
    propertyId: 'river',
    merchant: 'walmart',
    items: priced(2_000),
  });
  assert.equal(opened.ok, true);
  if (!opened.ok) return;
  await savePropertyBudgetPolicy(env, {
    propertyId: 'river',
    stayCapCents: 15_000,
    perOrderCapCents: 7_500,
    merchants: { walmart: false },
  });
  const blockedConfirm = await confirmGuestOrder(env, {
    orderId: opened.order.id,
    stayKey: 'stay-river-1',
    guestConfirmed: true,
  });
  assert.equal(blockedConfirm.ok, false);
  if (!blockedConfirm.ok) assert.equal(blockedConfirm.code, 'merchant_disabled');
  const stillProposed = await listConciergeOrders(env, { stayKey: 'stay-river-1' });
  assert.equal(stillProposed.length, 1);
  assert.equal(stillProposed[0]?.status, 'proposed');
  assert.equal(stillProposed[0]?.charged, false);

  await savePropertyBudgetPolicy(env, {
    propertyId: 'river',
    stayCapCents: 15_000,
    perOrderCapCents: 10_000,
    merchants: { walmart: true, amazon: true },
  });
  const first = await proposeConciergeOrder(env, {
    stayKey: 'stay-cap',
    propertyId: 'river',
    merchant: 'uber_eats',
    items: priced(8_000, 'Dinner'),
  });
  const second = await proposeConciergeOrder(env, {
    stayKey: 'stay-cap',
    propertyId: 'river',
    merchant: 'grocery_delivery',
    items: priced(8_000, 'Breakfast'),
  });
  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  if (!first.ok || !second.ok) return;
  const confirmed = await confirmGuestOrder(env, { orderId: first.order.id, stayKey: 'stay-cap', guestConfirmed: true });
  assert.equal(confirmed.ok, true);
  const tooMuch = await confirmGuestOrder(env, { orderId: second.order.id, stayKey: 'stay-cap', guestConfirmed: true });
  assert.equal(tooMuch.ok, false);
  if (!tooMuch.ok) assert.equal(tooMuch.code, 'over_stay_budget');
  const rows = await listConciergeOrders(env, { stayKey: 'stay-cap' });
  const waiting = rows.find((row) => row.id === second.order.id);
  assert.equal(waiting?.status, 'proposed');
  assert.equal(spentCentsForStay(rows, 'stay-cap'), 8_000);

  const tight = await proposeConciergeOrder(env, {
    stayKey: 'stay-cap',
    propertyId: 'river',
    merchant: 'local_outfitter',
    items: priced(7_100, 'Waders'),
  });
  assert.equal(tight.ok, false);
  if (!tight.ok) assert.equal(tight.code, 'over_stay_budget');
});

test('a proposal cannot be marked submitted unless the guest explicitly confirms', async () => {
  const { env, store } = memoryEnv();
  const proposed = await proposeConciergeOrder(env, {
    stayKey: 'stay-gate',
    propertyId: 'ranch',
    guestName: 'Alex Morgan',
    merchant: 'uber_eats',
    items: priced(6_400, 'Hearth chicken'),
    deliveryEstimateCents: 500,
    tipCents: 300,
    deliveryWindow: 'Tonight 6–7',
  });
  assert.equal(proposed.ok, true);
  if (!proposed.ok) return;
  assert.equal(proposed.order.status, 'proposed');
  assert.equal(proposed.order.totalCents, 7_200);
  assert.equal(proposed.order.charged, false);
  assert.equal(proposed.order.executionMode, undefined);

  const skipped = await confirmGuestOrder(env, {
    orderId: proposed.order.id,
    stayKey: 'stay-gate',
    guestConfirmed: false,
  });
  assert.equal(skipped.ok, false);
  if (!skipped.ok) assert.equal(skipped.code, 'confirmation_required');
  const untouched = await listConciergeOrders(env, { stayKey: 'stay-gate' });
  assert.equal(untouched[0]?.status, 'proposed');
  assert.equal(untouched[0]?.charged, false);
  assert.equal(JSON.stringify(untouched).includes('submitted'), false);

  const placed = await confirmGuestOrder(env, {
    orderId: proposed.order.id,
    stayKey: 'stay-gate',
    guestConfirmed: true,
  });
  assert.equal(placed.ok, true);
  if (!placed.ok) return;
  assert.equal(placed.charged, false);
  assert.equal(placed.order.charged, false);
  assert.equal(placed.order.status, 'submitted');
  assert.equal(placed.order.executionMode, 'queued_for_card_rail');
  assert.equal(placed.order.sandbox, true);
  assert.match(placed.order.adapterDetail ?? '', /sandbox/i);
  assert.match(placed.order.adapterDetail ?? '', /nothing was charged/i);
  const fulfilled = await noteOrderFulfilled(env, placed.order.id);
  assert.equal(fulfilled.ok, false);
  if (!fulfilled.ok) assert.equal(fulfilled.code, 'not_charged');
  assert.equal((await listConciergeOrders(env, { stayKey: 'stay-gate' }))[0]?.status, 'submitted');

  const secret = 'sk_live_super_secret_value';
  const live = memoryEnv({ STRIPE_ISSUING_KEY: secret });
  const cardOrder = await proposeConciergeOrder(live.env, {
    stayKey: 'stay-card',
    propertyId: 'lindon',
    merchant: 'amazon',
    items: priced(4_000, 'Trail mix'),
  });
  assert.equal(cardOrder.ok, true);
  if (!cardOrder.ok) return;
  const handed = await confirmGuestOrder(live.env, {
    orderId: cardOrder.order.id,
    stayKey: 'stay-card',
    guestConfirmed: true,
  });
  assert.equal(handed.ok, true);
  if (!handed.ok) return;
  assert.equal(handed.order.charged, false);
  assert.equal(handed.order.sandbox, false);
  assert.equal(handed.order.executionMode, 'cart_handoff');
  assert.equal(JSON.stringify(handed.order).includes(secret), false);
  assert.equal(JSON.stringify([...live.store.values()]).includes(secret), false);
  assert.equal(store.size > 0, true);
});

test('a host override changes one stay, and the ledger totals follow voids and declines', async () => {
  const { env } = memoryEnv();
  const house = await savePropertyBudgetPolicy(env, {
    propertyId: 'ranch',
    stayCapCents: 20_000,
    perOrderCapCents: 9_000,
  });
  assert.equal(house.ok, true);
  const override = await setStayBudgetOverride(env, {
    stayKey: 'stay-anniv',
    propertyId: 'ranch',
    stayCapCents: 25_000,
    perOrderCapCents: 10_000,
    note: 'Anniversary stay',
  });
  assert.equal(override.ok, true);
  if (!override.ok) return;
  assert.equal(override.status.capCents, 25_000);
  assert.equal(override.status.perOrderCapCents, 10_000);
  assert.equal(override.status.overrideActive, true);
  const other = await computeStayBudgetStatus(env, { stayKey: 'stay-other', propertyId: 'ranch' });
  assert.equal(other.capCents, 20_000);
  assert.equal(other.perOrderCapCents, 9_000);
  assert.equal(other.overrideActive, false);
  const river = await computeStayBudgetStatus(env, { stayKey: 'stay-river', propertyId: 'river' });
  assert.equal(river.capCents, 15_000);
  assert.equal(river.perOrderCapCents, 7_500);

  const kept = await proposeConciergeOrder(env, {
    stayKey: 'stay-anniv',
    propertyId: 'ranch',
    merchant: 'grocery_delivery',
    items: priced(4_000, 'Berries'),
  });
  const passed = await proposeConciergeOrder(env, {
    stayKey: 'stay-anniv',
    propertyId: 'ranch',
    merchant: 'local_outfitter',
    items: priced(2_000, 'Fly box'),
  });
  assert.equal(kept.ok, true);
  assert.equal(passed.ok, true);
  if (!kept.ok || !passed.ok) return;
  assert.equal((await confirmGuestOrder(env, { orderId: kept.order.id, stayKey: 'stay-anniv', guestConfirmed: true })).ok, true);
  assert.equal((await declineGuestOrder(env, { orderId: passed.order.id, stayKey: 'stay-anniv' })).ok, true);
  const voided = await refundConciergeOrder(env, { orderId: kept.order.id, note: 'Guest changed their mind' });
  assert.equal(voided.ok, true);
  if (!voided.ok) return;
  assert.equal(voided.order.status, 'refunded');
  assert.match(voided.order.audit.at(-1)?.note ?? '', /nothing was charged/i);
  const summary = summarizeConciergeSpend(await listConciergeOrders(env, { stayKey: 'stay-anniv' }));
  assert.equal(summary.committedCents, 0);
  assert.equal(summary.refundedCents, 4_000);
  assert.equal(summary.declinedCount, 1);
  assert.equal(summary.proposedCents, 0);
  assert.equal(summary.byStatus.refunded.count, 1);
  assert.equal(summary.byStatus.declined.count, 1);

  const handBuilt = [
    { stayKey: 's', status: 'fulfilled', totalCents: 100 },
    { stayKey: 's', status: 'confirmed', totalCents: 40 },
    { stayKey: 's', status: 'refunded', totalCents: 50 },
    { stayKey: 's', status: 'declined', totalCents: 25 },
    { stayKey: 's', status: 'proposed', totalCents: 10 },
    { stayKey: 'other', status: 'submitted', totalCents: 999 },
  ] as ConciergeOrderRecord[];
  assert.equal(spentCentsForStay(handBuilt, 's'), 140);
});

test('Nora’s prompt adapts tone, anticipates the stay, recovers with discretion, and memory never keeps a secret', async () => {
  assert.equal(detectNoraTone({ children: 2, purpose: 'family ski' }).id, 'family');
  assert.match(detectNoraTone({ children: 2 }).voice, /warm and playful/i);
  assert.equal(detectNoraTone({ purpose: 'executive offsite' }).id, 'executive');
  assert.match(detectNoraTone({ tags: ['wedding'] }).voice, /crisp and proactive/i);
  assert.equal(detectNoraTone({ occasion: 'honeymoon', purpose: 'luxury retreat' }).id, 'luxury');
  assert.match(detectNoraTone({ purpose: 'quiet anniversary' }).voice, /understated elegance/i);
  assert.equal(detectStayPhase('2026-12-20', '2026-12-24', '2026-12-18'), 'pre_arrival');
  assert.equal(detectStayPhase('2026-12-20', '2026-12-24', '2026-12-20'), 'arrival_day');
  assert.equal(detectStayPhase('2026-12-20', '2026-12-24', '2026-12-21'), 'in_stay');
  assert.equal(detectStayPhase('2026-12-20', '2026-12-24', '2026-12-23'), 'checkout_eve');
  assert.equal(detectStayPhase('2026-12-20', '2026-12-24', '2026-12-25'), 'post_stay');

  const cues = buildProactiveCues({
    phase: 'in_stay',
    propertyId: 'river',
    weather: 'Snow showers in the canyon',
    snowInches: 6,
    riverCfs: 420,
  });
  assert.ok(cues.some((cue) => cue.id === 'snow-canyon' && cue.instinct === 'propose'));
  assert.ok(cues.some((cue) => cue.id === 'river-flow'));
  const eve = buildProactiveCues({ phase: 'checkout_eve', propertyId: 'ranch' });
  assert.equal(eve.find((cue) => cue.id === 'checkout-quiet')?.instinct, 'stay_available');

  const dirty = 'Please remember door code 4821 and the wifi password AlpineGold and card 4111111111111111. Other guest Jane Doe is in the loft. We love oat milk.';
  const cleaned = sanitizeMemoryNote(dirty);
  assert.equal(cleaned.includes('4821'), false);
  assert.equal(cleaned.includes('AlpineGold'), false);
  assert.equal(cleaned.includes('4111'), false);
  assert.equal(cleaned.includes('Jane Doe'), false);
  assert.match(cleaned, /oat milk/i);

  const { env, store } = memoryEnv();
  const saved = await saveGuestMemory(env, {
    key: 'alvarez',
    displayName: 'The Alvarez family',
    coffee: 'oat milk latte',
    pillows: 'two extra soft',
    dietary: ['nut allergy'],
    interests: ['skiing', 'fishing'],
    notes: [
      'door code 4821',
      'wifi password AlpineGold',
      'card 4111111111111111',
      'Other guest Jane Doe is in the loft',
      'extra pillows and oat milk',
    ],
  });
  assert.equal(saved.ok, true);
  assert.equal(store.has('uml:guestMemory:alvarez'), true);
  const raw = store.get('uml:guestMemory:alvarez') ?? '';
  assert.equal(raw.includes('4821'), false);
  assert.equal(raw.includes('AlpineGold'), false);
  assert.equal(raw.includes('4111'), false);
  assert.equal(raw.includes('Jane Doe'), false);
  assert.match(raw, /oat milk/i);
  const loaded = await loadGuestMemory(env, 'alvarez');
  assert.match(JSON.stringify(loaded), /nut allergy/);
  assert.equal(JSON.stringify(loaded).includes('4821'), false);

  const prompt = buildUltimateNoraPrompt({
    guestName: 'The Alvarez family',
    propertyName: 'The River House',
    propertyId: 'river',
    checkIn: '2026-12-20',
    checkOut: '2026-12-24',
    today: '2026-12-18',
    party: { adults: 2, children: 2, purpose: 'family ski' },
    weather: 'Snow showers. door code 4821',
    snowInches: 6,
    riverCfs: 180,
    remainingCents: 15_000,
    perOrderCapCents: 7_500,
    memory: {
      key: 'alvarez',
      displayName: 'The Alvarez family',
      pillows: 'two extra soft',
      coffee: 'oat milk latte. wifi password AlpineGold',
      pantryFavorites: [],
      dietary: ['nut allergy'],
      interests: ['fishing'],
      occasions: [],
      notes: ['door code 4821', 'card 4111111111111111', 'Other guest Jane Doe likes the east room', 'We love oat milk'],
      stayCount: 2,
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
  });

  assert.match(prompt, /never robotic, never scripted, never pushy/i);
  assert.match(prompt, /unhurried/i);
  assert.match(prompt, /tone adaptation/i);
  assert.match(prompt, /warm and playful/i);
  assert.match(prompt, /understated elegance/i);
  assert.match(prompt, /crisp and proactive/i);
  assert.match(prompt, /proactive anticipation/i);
  assert.match(prompt, /pre_arrival/);
  assert.match(prompt, /snow/i);
  assert.match(prompt, /quietly take care/i);
  assert.match(prompt, /propose an option/i);
  assert.match(prompt, /stay warmly available/i);
  assert.match(prompt, /five-star/i);
  assert.match(prompt, /discretion/i);
  assert.match(prompt, /Confirm & Place Order/);
  assert.match(prompt, /\$150\.00/);
  assert.match(prompt, /\$75\.00/);
  assert.match(prompt, /Alvarez/);
  assert.match(prompt, /oat milk/i);
  assert.equal(prompt.includes('4821'), false);
  assert.equal(prompt.includes('AlpineGold'), false);
  assert.equal(prompt.includes('4111111111111111'), false);
  assert.equal(prompt.includes('Jane Doe'), false);
  assert.equal(NORA_FEW_SHOT_EXAMPLES.length, 5);
  for (const example of NORA_FEW_SHOT_EXAMPLES) {
    assert.ok(prompt.includes(example.title), example.title);
    assert.ok(prompt.includes(example.nora.slice(0, 24)), example.id);
  }
});
