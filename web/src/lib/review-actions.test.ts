import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { houseProfile } from './house-catalog.ts';
import {
  REVIEW_ACTION_LOG_VERSION,
  REVIEW_ACTION_STORAGE_KEY,
  REVIEW_HOUSES,
  REVIEW_THEMES,
  advanceReviewStatus,
  deleteReviewAction,
  emptyReviewLog,
  escapeReviewCsvCell,
  houseImprovementGrounds,
  improvementActionBrief,
  loadReviewActions,
  publishesEvChargers,
  publishesHotTub,
  publishesSauna,
  reviewActionsCsv,
  reviewActionsJson,
  reviewAnalytics,
  reviewDeskLead,
  reviewTextFitsHouse,
  saveReviewActions,
  scrubReviewText,
  selectReviewActions,
  themeHotspots,
  upsertReviewAction,
  visibleReviewHouses,
  type ReviewAction,
  type ReviewActionDraft,
  type ReviewActionLog,
  type ReviewHouseId,
  type ReviewWriteOptions,
} from './review-actions.ts';

const TODAY = '2026-12-12';
const LATER = '2026-12-20';

class MemoryStorage {
  private readonly map = new Map<string, string>();

  get length(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
  }

  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) ?? null) : null;
  }

  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

function profileBlob(house: ReviewHouseId): string {
  const profile = houseProfile(house);
  return [
    profile.tagline,
    profile.scale,
    profile.setting,
    ...profile.story,
    ...profile.highlights.flatMap((item) => [item.title, item.detail]),
    ...profile.amenityGroups.flatMap((group) => [group.title, ...group.items]),
    ...profile.rooms.flatMap((room) => [room.name, room.beds, room.where, room.note ?? '']),
  ].join('\n');
}

function draft(partial: Partial<ReviewActionDraft> & Pick<ReviewActionDraft, 'house' | 'feedbackSummary'>): ReviewActionDraft {
  return {
    theme: 'sleep_comfort',
    source: 'direct_note',
    priority: 'medium',
    status: 'logged',
    loggedDateIso: TODAY,
    actionPlan: '',
    ...partial,
  };
}

function mustUpsert(log: ReviewActionLog, input: ReviewActionDraft, opts?: ReviewWriteOptions): { log: ReviewActionLog; item: ReviewAction } {
  const result = upsertReviewAction(log, input, opts);
  if (!result.ok) assert.fail(result.reason);
  return result;
}

test('amenity flags follow the published profile and unpublished spa or charger notes are refused', () => {
  for (const house of REVIEW_HOUSES) {
    const blob = profileBlob(house);
    assert.equal(publishesHotTub(house), /\bhot tub\b/i.test(blob));
    assert.equal(publishesSauna(house), /\bsauna\b/i.test(blob));
    assert.equal(publishesEvChargers(house), /\bev chargers?\b/i.test(blob));
  }
  assert.equal(publishesHotTub('river') && publishesSauna('river') && publishesEvChargers('river'), true);
  assert.equal(publishesHotTub('ranch'), true);
  assert.equal(publishesSauna('ranch') || publishesEvChargers('ranch'), false);
  assert.equal(publishesHotTub('lindon') || publishesSauna('lindon') || publishesEvChargers('lindon'), false);

  const river = houseImprovementGrounds('river');
  assert.match(river, /Provo River frontage/);
  assert.match(river, /Hot tub/);
  assert.match(river, /Barrel sauna/);
  assert.match(river, /Three EV chargers/);
  assert.match(river, /Heated game garage/);
  assert.match(river, /Main Lodge/);
  assert.match(river, /Recreation Wing/);
  assert.match(river, /Garage Suite/);

  const ranch = houseImprovementGrounds('ranch');
  assert.match(ranch, /hot tub under a pergola/i);
  assert.match(ranch, /game room/i);
  assert.match(ranch, /casita/i);
  assert.match(ranch, /detached/i);
  assert.match(ranch, /fenced yard and lawn/i);
  assert.match(ranch, /pack/i);
  assert.match(ranch, /high chair/i);
  assert.doesNotMatch(ranch, /sauna/i);
  assert.doesNotMatch(ranch, /ev charger/i);

  const lindon = houseImprovementGrounds('lindon');
  assert.match(lindon, /stone fireplace in the living room/i);
  assert.match(lindon, /covered front porch/i);
  assert.match(lindon, /balcony/i);
  assert.match(lindon, /barbecue grill/i);
  assert.match(lindon, /fenced yard/i);
  assert.doesNotMatch(lindon, /sauna|hot tub|ev charger/i);

  const ranchSauna = upsertReviewAction(emptyReviewLog(), draft({ house: 'ranch', theme: 'spa_outdoors', feedbackSummary: 'The barrel sauna was smoky.' }), { todayIso: TODAY });
  assert.equal(ranchSauna.ok, false);
  if (!ranchSauna.ok) assert.equal(ranchSauna.reason, 'amenity');
  assert.equal(ranchSauna.log.actions.length, 0);

  const ranchEv = upsertReviewAction(emptyReviewLog(), draft({ house: 'ranch', theme: 'wifi_tech', feedbackSummary: 'An EV charger tripped the breaker.' }), { todayIso: TODAY });
  assert.equal(ranchEv.ok, false);
  if (!ranchEv.ok) assert.equal(ranchEv.reason, 'amenity');

  const lindonTub = upsertReviewAction(emptyReviewLog(), draft({ house: 'lindon', theme: 'spa_outdoors', feedbackSummary: 'The hot tub was cold.' }), { todayIso: TODAY });
  assert.equal(lindonTub.ok, false);
  if (!lindonTub.ok) assert.equal(lindonTub.reason, 'amenity');

  const lindonSauna = upsertReviewAction(emptyReviewLog(), draft({ house: 'lindon', theme: 'spa_outdoors', feedbackSummary: 'Please heat the barrel sauna.' }), { todayIso: TODAY });
  assert.equal(lindonSauna.ok, false);
  if (!lindonSauna.ok) assert.equal(lindonSauna.reason, 'amenity');

  const lindonEv = upsertReviewAction(emptyReviewLog(), draft({ house: 'lindon', feedbackSummary: 'The electric vehicle charger is new.' }), { todayIso: TODAY });
  assert.equal(lindonEv.ok, false);
  if (!lindonEv.ok) assert.equal(lindonEv.reason, 'amenity');

  const hidden = upsertReviewAction(emptyReviewLog(), draft({ house: 'lindon', feedbackSummary: 'The fireplace draft was loud.' }), { hideLindon: true, todayIso: TODAY });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');

  const ranchTub = mustUpsert(emptyReviewLog(), draft({ house: 'ranch', theme: 'spa_outdoors', feedbackSummary: 'The pergola hot tub cover was left off.', actionPlan: 'Remind the next host to latch the cover.' }));
  assert.match(ranchTub.item.feedbackSummary, /hot tub/i);
  assert.doesNotMatch(ranchTub.item.feedbackSummary, /sauna/i);
  assert.equal(reviewTextFitsHouse('ranch', ranchTub.item.feedbackSummary), true);

  const riverSpa = mustUpsert(emptyReviewLog(), draft({ house: 'river', theme: 'spa_outdoors', feedbackSummary: 'The barrel sauna door stuck and one EV charger was dark.', actionPlan: 'Check the sauna latch and the charger breaker.' }));
  assert.match(riverSpa.item.feedbackSummary, /sauna/i);
  assert.match(riverSpa.item.feedbackSummary, /EV charger/i);

  const lindonGrill = mustUpsert(emptyReviewLog(), draft({ house: 'lindon', theme: 'spa_outdoors', feedbackSummary: 'The barbecue grill grate was rusty.', actionPlan: 'Scrub the grate before the next stay.' }));
  assert.match(lindonGrill.item.feedbackSummary, /grill/i);
  assert.doesNotMatch(`${lindonGrill.item.feedbackSummary} ${houseImprovementGrounds('lindon')}`, /sauna|hot tub|ev charger/i);
});

test('a new log is an empty action list and invents no reviews, ratings, or prices', () => {
  const log = emptyReviewLog();
  assert.equal(log.version, REVIEW_ACTION_LOG_VERSION);
  assert.deepEqual(log.actions, []);
  assert.equal(REVIEW_ACTION_STORAGE_KEY, 'uml-review-actions-v1');
  assert.deepEqual(visibleReviewHouses(false), ['river', 'ranch', 'lindon']);
  assert.deepEqual(visibleReviewHouses(true), ['river', 'ranch']);
  assert.match(reviewDeskLead(false), /River House/);
  assert.match(reviewDeskLead(false), /Lindon House/);
  assert.match(reviewDeskLead(false), /starts empty/i);
  assert.doesNotMatch(reviewDeskLead(true), /Lindon/);
  const analytics = reviewAnalytics(log);
  assert.equal(analytics.openCount, 0);
  assert.equal(analytics.highPriorityOpenCount, 0);
  assert.equal(analytics.completedVerifiedCount, 0);
  assert.deepEqual(themeHotspots(log).map((spot) => spot.theme), [...REVIEW_THEMES]);
  assert.deepEqual(themeHotspots(log).map((spot) => spot.rank), [1, 2, 3, 4, 5, 6, 7]);
  const brief = improvementActionBrief(log, { todayIso: TODAY });
  assert.match(brief, /Owner Property-Improvement Action Brief/);
  assert.match(brief, /None yet/);
  assert.doesNotMatch(brief, /\$\d|@|801-|435-/);
  const priced = upsertReviewAction(log, draft({ house: 'river', feedbackSummary: '$40' }), { todayIso: TODAY });
  assert.equal(priced.ok, false);
  if (!priced.ok) assert.equal(priced.reason, 'invalid');
});

test('free text drops door codes, PINs, Wi-Fi passwords, emails, phones, SSNs, and dollar amounts', () => {
  const raw = [
    'Pillows in the loft were thin.',
    'Call 801-555-0100 or (435) 555-0199 or 8015550148 or +1 801-555-0166 or 435.555.0177.',
    'Email guest@example.com.',
    'SSN 123-45-6789.',
    'The door code is 48219.',
    'PIN 4412.',
    'The wifi password is Canyon-Night.',
    'Budget $1,250.50 and USD 80.',
  ].join(' ');
  const clean = scrubReviewText(raw);
  assert.match(clean, /Pillows in the loft were thin/);
  for (const secret of ['801-555-0100', '435) 555-0199', '8015550148', '801-555-0166', '435.555.0177', 'guest@example.com', '123-45-6789', '48219', '4412', 'Canyon-Night', '1,250', '250.50', '$', 'USD 80']) {
    assert.equal(clean.includes(secret), false, secret);
  }
  const saved = mustUpsert(emptyReviewLog(), draft({ house: 'river', theme: 'wifi_tech', feedbackSummary: raw, actionPlan: 'Password is Alpine-Night and the loft needs another pillow.' }));
  assert.match(saved.item.feedbackSummary, /Pillows/);
  assert.equal(saved.item.feedbackSummary.includes('Canyon-Night'), false);
  assert.equal(saved.item.actionPlan.includes('Alpine-Night'), false);
  assert.match(saved.item.actionPlan, /pillow/i);
  assert.equal(saved.item.feedbackSummary.includes('$'), false);
  const brief = improvementActionBrief(saved.log, { todayIso: TODAY });
  assert.equal(brief.includes('guest@example.com'), false);
  assert.equal(brief.includes('$'), false);
  assert.match(brief, /Wi-Fi in the loft dropped|Pillows/);
});

test('status advances from logged to verified and stamps completion only once', () => {
  const created = mustUpsert(emptyReviewLog(), draft({ house: 'river', feedbackSummary: 'The king pillows were thin.', priority: 'high' }), { todayIso: TODAY });
  assert.equal(created.item.status, 'logged');
  assert.equal(created.item.completedDateIso, null);
  const started = advanceReviewStatus(created.log, created.item.id);
  assert.equal(started.ok, true);
  if (!started.ok) return;
  assert.equal(started.item.status, 'in_progress');
  assert.equal(started.item.completedDateIso, null);
  const blocked = advanceReviewStatus(started.log, started.item.id);
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'invalid');
  assert.equal(blocked.log.actions[0]?.status, 'in_progress');
  const done = advanceReviewStatus(started.log, started.item.id, { todayIso: TODAY });
  assert.equal(done.ok, true);
  if (!done.ok) return;
  assert.equal(done.item.status, 'completed');
  assert.equal(done.item.completedDateIso, TODAY);
  const verified = advanceReviewStatus(done.log, done.item.id, { todayIso: LATER });
  assert.equal(verified.ok, true);
  if (!verified.ok) return;
  assert.equal(verified.item.status, 'verified');
  assert.equal(verified.item.completedDateIso, TODAY);
  const terminal = advanceReviewStatus(verified.log, verified.item.id, { todayIso: LATER });
  assert.equal(terminal.ok, false);
  if (!terminal.ok) assert.equal(terminal.reason, 'terminal');
  const reopened = mustUpsert(verified.log, { ...verified.item, status: 'logged' }, { todayIso: LATER });
  assert.equal(reopened.item.status, 'logged');
  assert.equal(reopened.item.completedDateIso, null);
  const jumped = mustUpsert(emptyReviewLog(), draft({ house: 'ranch', feedbackSummary: 'The yard gate latch sticks.', status: 'completed' }), { todayIso: TODAY });
  assert.equal(jumped.item.completedDateIso, TODAY);
  const early = upsertReviewAction(emptyReviewLog(), draft({ house: 'ranch', feedbackSummary: 'The yard gate latch sticks.', status: 'completed', completedDateIso: '2026-01-01' }), { todayIso: TODAY });
  assert.equal(early.ok, false);
  if (!early.ok) assert.equal(early.reason, 'invalid');
});

test('theme hotspots rank open notes on visible houses and ignore list filters', () => {
  let log = emptyReviewLog();
  log = mustUpsert(log, draft({ house: 'river', theme: 'kitchen_dining', priority: 'high', feedbackSummary: 'The island stools wobble.' })).log;
  log = mustUpsert(log, draft({ house: 'ranch', theme: 'kitchen_dining', priority: 'medium', feedbackSummary: 'The dining chairs scrape.' })).log;
  log = mustUpsert(log, draft({ house: 'river', theme: 'sleep_comfort', priority: 'polish', feedbackSummary: 'A king room needs a second pillow.' })).log;
  log = mustUpsert(log, draft({ house: 'lindon', theme: 'sleep_comfort', priority: 'high', feedbackSummary: 'The living room futon is firm.' })).log;
  log = mustUpsert(log, draft({ house: 'river', theme: 'spa_outdoors', priority: 'medium', status: 'completed', feedbackSummary: 'The fire pit cover was stored wet.' }), { todayIso: TODAY }).log;

  const all = reviewAnalytics(log);
  assert.equal(all.openCount, 4);
  assert.equal(all.highPriorityOpenCount, 2);
  assert.equal(all.completedVerifiedCount, 1);
  assert.deepEqual(all.hotspots.map((spot) => [spot.theme, spot.openCount, spot.rank]), [
    ['sleep_comfort', 2, 1],
    ['kitchen_dining', 2, 2],
    ['spa_outdoors', 0, 3],
    ['arrival_access', 0, 4],
    ['cleanliness_linens', 0, 5],
    ['wifi_tech', 0, 6],
    ['family_gear', 0, 7],
  ]);
  assert.deepEqual(reviewAnalytics(log), reviewAnalytics(log));

  const shared = reviewAnalytics(log, { hideLindon: true });
  assert.equal(shared.openCount, 3);
  assert.equal(shared.highPriorityOpenCount, 1);
  assert.equal(shared.completedVerifiedCount, 1);
  assert.equal(shared.hotspots[0]?.theme, 'kitchen_dining');
  assert.equal(shared.hotspots[0]?.openCount, 2);
  assert.equal(shared.hotspots.find((spot) => spot.theme === 'sleep_comfort')?.openCount, 1);

  const filtered = reviewAnalytics(log, { status: 'completed', theme: 'spa_outdoors' });
  assert.equal(filtered.openCount, all.openCount);
  const shown = selectReviewActions(log, { status: 'completed' });
  assert.equal(shown.length, 1);
  assert.equal(shown[0]?.theme, 'spa_outdoors');
  const ranked = selectReviewActions(log, { house: 'river' }).map((action) => action.priority);
  assert.deepEqual(ranked, ['high', 'polish', 'medium']);
});

test('filters, briefs, csv, and json omit a hidden house', () => {
  let log = emptyReviewLog();
  log = mustUpsert(log, draft({ house: 'river', theme: 'arrival_access', feedbackSummary: 'The lodge entry light was out.', source: 'host_walkthrough' })).log;
  log = mustUpsert(log, draft({ house: 'ranch', theme: 'family_gear', feedbackSummary: 'The pack n play sheet was short.', source: 'stay_survey' })).log;
  log = mustUpsert(log, draft({ house: 'lindon', theme: 'kitchen_dining', priority: 'high', feedbackSummary: 'The kitchen window shade stuck.', source: 'airbnb_private' })).log;

  assert.equal(selectReviewActions(log, { hideLindon: true }).some((action) => action.house === 'lindon'), false);
  assert.deepEqual(selectReviewActions(log, { hideLindon: true, house: 'lindon' }), []);
  const hiddenBrief = improvementActionBrief(log, { hideLindon: true, house: 'lindon', todayIso: TODAY });
  assert.match(hiddenBrief, /not on this desk/);
  assert.doesNotMatch(hiddenBrief, /Lindon/);

  const brief = improvementActionBrief(log, { hideLindon: true, todayIso: TODAY });
  assert.match(brief, /Owner Property-Improvement Action Brief/);
  assert.match(brief, /River House/);
  assert.match(brief, /Ranch House/);
  assert.doesNotMatch(brief, /Lindon/);
  assert.match(brief, /Theme hotspot ranking/);
  assert.equal(brief.includes('$'), false);

  const ranchBrief = improvementActionBrief(log, { house: 'ranch', todayIso: TODAY });
  assert.match(ranchBrief, /pergola|hot tub under a pergola/i);
  assert.match(ranchBrief, /game room/i);
  assert.doesNotMatch(ranchBrief, /sauna/i);
  assert.doesNotMatch(ranchBrief, /ev charger/i);
  assert.doesNotMatch(ranchBrief, /Lindon/);

  const csv = reviewActionsCsv(log, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /^id,house,theme,source,priority,status,feedback_summary,action_plan,logged_date,completed_date\n/);
  assert.equal(csv.includes(',lindon,'), false);
  assert.match(csv, /,river,/);
  assert.match(csv, /,ranch,/);
  assert.equal(csv.includes('$'), false);

  const parsed = JSON.parse(reviewActionsJson(log, { hideLindon: true, todayIso: TODAY })) as {
    hideLindon: boolean;
    actions: Array<{ house: string }>;
    bounds: Array<{ house: string }>;
    analytics: { openCount: number };
  };
  assert.equal(parsed.hideLindon, true);
  assert.equal(parsed.actions.some((action) => action.house === 'lindon'), false);
  assert.equal(parsed.bounds.some((bound) => bound.house === 'lindon'), false);
  assert.equal(parsed.analytics.openCount, 2);

  const themeOnly = selectReviewActions(log, { theme: 'family_gear', priority: 'medium' });
  assert.equal(themeOnly.length, 1);
  assert.equal(themeOnly[0]?.house, 'ranch');
});

test('a hidden-house save keeps existing lindon rows on disk', () => {
  const store = new MemoryStorage();
  const lindon = {
    id: 'lindon-keep',
    house: 'lindon',
    theme: 'sleep_comfort',
    source: 'direct_note',
    priority: 'medium',
    status: 'logged',
    feedbackSummary: 'The fireplace draft was loud.',
    actionPlan: 'Check the damper.',
    loggedDateIso: TODAY,
    completedDateIso: null,
    ownerNote: 'keep-me',
  };
  store.setItem(
    REVIEW_ACTION_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      actions: [
        lindon,
        {
          id: 'river-keep',
          house: 'river',
          theme: 'wifi_tech',
          source: 'host_walkthrough',
          priority: 'polish',
          status: 'logged',
          feedbackSummary: 'Loft Wi-Fi dropped once.',
          actionPlan: 'Reset the access point.',
          loggedDateIso: TODAY,
          completedDateIso: null,
        },
      ],
    }),
  );
  const partner = loadReviewActions(store, { hideLindon: true });
  assert.equal(partner.actions.some((action) => action.house === 'lindon'), false);
  assert.equal(partner.actions.length, 1);
  const added = mustUpsert(partner, draft({ house: 'ranch', theme: 'family_gear', feedbackSummary: 'The high chair tray is loose.' }), { hideLindon: true, todayIso: TODAY });
  saveReviewActions(store, { version: 1, actions: [...added.log.actions, { ...lindon, feedbackSummary: 'Changed fireplace note.' }] }, { hideLindon: true });
  const raw = JSON.parse(store.getItem(REVIEW_ACTION_STORAGE_KEY) ?? '{}') as { actions: Array<Record<string, unknown>> };
  const kept = raw.actions.find((action) => action.house === 'lindon');
  assert.equal(kept?.feedbackSummary, 'The fireplace draft was loud.');
  assert.equal(kept?.ownerNote, 'keep-me');
  assert.equal(raw.actions.some((action) => action.house === 'ranch'), true);
  assert.equal(raw.actions.some((action) => action.house === 'river'), true);
  const owner = loadReviewActions(store, { hideLindon: false });
  assert.deepEqual(owner.actions.map((action) => action.house).sort(), ['lindon', 'ranch', 'river']);
});

test('csv cells escape formulas, quotes, and line breaks', () => {
  assert.equal(escapeReviewCsvCell('plain'), 'plain');
  assert.equal(escapeReviewCsvCell('=cmd'), "'=cmd");
  assert.equal(escapeReviewCsvCell('=1,2'), `"'=1,2"`);
  assert.equal(escapeReviewCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeReviewCsvCell('a\nb'), '"a\nb"');
  assert.equal(escapeReviewCsvCell('+plus'), "'+plus");
  assert.equal(escapeReviewCsvCell('-minus'), "'-minus");
  assert.equal(escapeReviewCsvCell('@at'), "'@at");
  assert.equal(escapeReviewCsvCell('\tcmd'), "'\tcmd");
  const saved = mustUpsert(emptyReviewLog(), draft({ house: 'river', feedbackSummary: '=1,2', actionPlan: 'say "hi"' }));
  const csv = reviewActionsCsv(saved.log, { todayIso: TODAY });
  assert.match(csv, /"'=1,2"/);
  assert.match(csv, /"say ""hi"""/);
  assert.equal(csv.includes('$'), false);
});

test('storage ignores corrupt envelopes, scrubs reloads, and survives a blocked store', () => {
  const store = new MemoryStorage();
  assert.deepEqual(loadReviewActions(store).actions, []);
  store.setItem(REVIEW_ACTION_STORAGE_KEY, '{');
  assert.deepEqual(loadReviewActions(store).actions, []);
  store.setItem(REVIEW_ACTION_STORAGE_KEY, JSON.stringify({ version: 1 }));
  assert.deepEqual(loadReviewActions(store).actions, []);
  store.setItem(
    REVIEW_ACTION_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      actions: [
        {
          id: 'ranch-sauna-note',
          house: 'ranch',
          theme: 'spa_outdoors',
          source: 'direct_note',
          priority: 'high',
          status: 'logged',
          feedbackSummary: 'The barrel sauna was cold.',
          actionPlan: '',
          loggedDateIso: TODAY,
          completedDateIso: null,
        },
        {
          id: 'ranch-tub-note',
          house: 'ranch',
          theme: 'spa_outdoors',
          source: 'direct_note',
          priority: 'medium',
          status: 'logged',
          feedbackSummary: 'The pergola hot tub cover was off. Email guest@example.com about $40.',
          actionPlan: '',
          loggedDateIso: TODAY,
          completedDateIso: null,
        },
      ],
    }),
  );
  const loaded = loadReviewActions(store);
  assert.equal(loaded.actions.length, 1);
  assert.match(loaded.actions[0]?.feedbackSummary ?? '', /hot tub/i);
  assert.equal(JSON.stringify(loaded).includes('sauna'), false);
  assert.equal(loaded.actions[0]?.feedbackSummary.includes('guest@example.com'), false);
  assert.equal(loaded.actions[0]?.feedbackSummary.includes('$'), false);
  const first = mustUpsert(emptyReviewLog(), draft({ house: 'river', feedbackSummary: 'The king pillows were thin.' }));
  const second = mustUpsert(first.log, draft({ house: 'river', feedbackSummary: 'The king pillows were thin.' }));
  assert.notEqual(first.item.id, second.item.id);
  assert.match(second.item.id, /-2$/);
  const removed = deleteReviewAction(second.log, second.item.id);
  assert.equal(removed.ok, true);
  if (removed.ok) assert.equal(removed.log.actions.some((action) => action.id === second.item.id), false);
  const missing = deleteReviewAction(emptyReviewLog(), 'missing-note');
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'missing');
  const blocked = {
    getItem(): string | null {
      throw new Error('blocked');
    },
    setItem(): void {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadReviewActions(blocked).actions, []);
  assert.doesNotThrow(() => saveReviewActions(blocked, emptyReviewLog()));
});

test('updates reject a bad id, a missing row, and a completion dated before the note', () => {
  const created = mustUpsert(emptyReviewLog(), draft({ house: 'ranch', feedbackSummary: 'The casita lamp flickered.', source: 'vrbo_note' }));
  const badId = upsertReviewAction(created.log, draft({ id: 'Not An Id', house: 'ranch', feedbackSummary: 'The casita lamp flickered.' }));
  assert.equal(badId.ok, false);
  if (!badId.ok) assert.equal(badId.reason, 'invalid');
  const missing = upsertReviewAction(created.log, draft({ id: 'ranch-missing', house: 'ranch', feedbackSummary: 'The casita lamp flickered.' }));
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'missing');
  const badDate = upsertReviewAction(created.log, draft({ house: 'ranch', feedbackSummary: 'The casita lamp flickered.', loggedDateIso: '2026-13-40' }));
  assert.equal(badDate.ok, false);
  if (!badDate.ok) assert.equal(badDate.reason, 'invalid');
  const updated = mustUpsert(created.log, { ...created.item, actionPlan: 'Replace the bulb.', priority: 'high' }, { todayIso: TODAY });
  assert.equal(updated.item.id, created.item.id);
  assert.match(updated.item.actionPlan, /bulb/i);
  assert.equal(updated.item.priority, 'high');
  const concealed = deleteReviewAction(created.log, created.item.id, { hideLindon: true });
  assert.equal(concealed.ok, true);
});

test('the desk source stays on uml tokens and does not seed reviews or prices', () => {
  const lib = readFileSync(new URL('./review-actions.ts', import.meta.url), 'utf8');
  const ui = readFileSync(new URL('../components/ReviewActionDesk.tsx', import.meta.url), 'utf8');
  assert.match(lib, /uml-review-actions-v1/);
  assert.equal(/\blocalStorage\b|document\.|window\./.test(lib), false);
  assert.equal(/50\/50|contribution|partner split/i.test(lib), false);
  assert.equal(/50\/50|contribution|partner split/i.test(ui), false);
  assert.equal(lib.includes('@example.com'), false);
  assert.equal(lib.includes('801-555'), false);
  assert.equal(/\$\d{2,}/.test(lib), false);
  assert.equal(/\b[1-5]\s*stars?\b/i.test(lib), false);
  assert.match(ui, /data-bot="review-action-desk"/);
  assert.match(ui, /hideLindon\?: boolean/);
  assert.match(ui, /todayIso\?: string/);
  assert.match(ui, /font-display/);
  assert.match(ui, /focus-visible/);
  assert.match(ui, /prefers-reduced-motion/);
  assert.match(ui, /\.select\(\)/);
  assert.match(ui, /--uml-/);
  assert.match(ui, /Owner Property-Improvement Action Brief/);
  assert.match(ui, /visibleReviewHouses\(hideLindon\)/);
  assert.equal(ui.includes('Lindon House'), false);
  assert.equal(/\$\d{2,}/.test(ui), false);
  assert.equal(/\b[1-5]\s*stars?\b/i.test(ui), false);
});
