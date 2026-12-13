import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  AUDIENCE_TAGS,
  BLUEPRINT_IDS,
  BLUEPRINT_LABEL,
  CAMPAIGN_STATUSES,
  GALLERY_SHARE_URL,
  PROMO_HOUSES,
  PROMO_STORAGE_KEY,
  archiveCampaign,
  campaignBlueprints,
  campaignCopy,
  campaignCounts,
  campaignIssues,
  channelText,
  copySafetyIssues,
  createCampaign,
  createCampaignId,
  deleteCampaign,
  emptyCampaigns,
  exportCampaignCsv,
  exportCampaignJson,
  filterCampaigns,
  galleryShareUrl,
  housesForScope,
  isIsoDate,
  loadCampaigns,
  nightsBetween,
  previewCampaign,
  saveCampaigns,
  scrubPerkNote,
  scrubPromoNote,
  startBlueprint,
  updateCampaign,
  visibleHouses,
  type CampaignInput,
  type CampaignWriteResult,
  type PromoCampaignState,
  type PromoStore,
} from './promo-campaign.ts';

const TODAY = '2026-06-01';
const BANNED = /\bbook\s+now\b|\binstantly\s+book\b|\bpay\s+now\b|\bwe\s+will\s+charge\b|door\s*codes?|wi-?fi|\bwifi\b|\bpasswords?\b|\b801[-.\s(]|utahmountainluxury\.com|properties\/river-house/i;

function memory(initial?: string): PromoStore & { snapshot(): string | null } {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(PROMO_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
    snapshot() {
      return mem.get(PROMO_STORAGE_KEY) ?? null;
    },
  };
}

function must<T extends CampaignWriteResult>(result: T): Extract<T, { ok: true }> {
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function draftInput(patch: CampaignInput = {}): CampaignInput {
  return {
    title: 'June cousins',
    houses: ['river'],
    audience: ['returning_guests'],
    arriveOn: '',
    departOn: '',
    minNights: null,
    perkNote: '',
    ownerNote: '',
    ...patch,
  };
}

test('storage starts empty and blueprints invent no discounts', () => {
  assert.equal(PROMO_STORAGE_KEY, 'uml-promo-campaigns-v1');
  assert.deepEqual(loadCampaigns(memory()), emptyCampaigns());
  assert.deepEqual(emptyCampaigns(), { version: 1, campaigns: [] });
  assert.deepEqual(BLUEPRINT_IDS, [
    'early_ski_hold',
    'spring_canyon_midweek',
    'summer_reunion_anchor',
    'fall_aspens_hearth',
    'valley_event_block',
    'returning_guest_note',
  ]);
  assert.deepEqual(CAMPAIGN_STATUSES, ['draft', 'ready', 'live', 'archived']);
  assert.deepEqual(AUDIENCE_TAGS, ['returning_guests', 'ski_groups', 'family_reunions', 'wedding_blocks', 'corporate_retreats']);
  assert.deepEqual(PROMO_HOUSES, ['river', 'ranch', 'lindon']);
  const blob = JSON.stringify(campaignBlueprints()) + JSON.stringify(emptyCampaigns());
  assert.equal(blob.includes('$'), false);
  assert.equal(blob.includes('%'), false);
  assert.doesNotMatch(blob, /coupon|discount|promo code|book now/i);
  assert.equal(loadCampaigns(memory('{"version":2,"campaigns":[]}')).campaigns.length, 0);
  assert.equal(loadCampaigns(memory('not json')).campaigns.length, 0);
});

test('gallery links are the live pages.dev houses', () => {
  assert.equal(galleryShareUrl('river'), 'https://wilhite-portfolio.pages.dev/properties/river/');
  assert.equal(galleryShareUrl('ranch'), 'https://wilhite-portfolio.pages.dev/properties/ranch/');
  assert.equal(galleryShareUrl('lindon'), 'https://wilhite-portfolio.pages.dev/properties/lindon/');
  assert.equal(GALLERY_SHARE_URL.river, galleryShareUrl('river'));
  assert.equal(GALLERY_SHARE_URL.ranch, galleryShareUrl('ranch'));
  assert.equal(GALLERY_SHARE_URL.lindon, galleryShareUrl('lindon'));
  assert.equal(galleryShareUrl('lindon', { hideLindon: true }), null);
  assert.equal(galleryShareUrl('river', { hideLindon: true }), GALLERY_SHARE_URL.river);
  assert.equal(galleryShareUrl('nope' as 'river'), null);
});

test('blueprint houses follow canyon, pair, valley, and returning-guest scope', () => {
  assert.deepEqual(housesForScope('canyon'), ['river']);
  assert.deepEqual(housesForScope('canyon_pair'), ['river', 'ranch']);
  assert.deepEqual(housesForScope('valley'), ['ranch', 'lindon']);
  assert.deepEqual(housesForScope('valley', { hideLindon: true }), ['ranch']);
  assert.deepEqual(housesForScope('visible'), ['river', 'ranch', 'lindon']);
  assert.deepEqual(housesForScope('visible', { hideLindon: true }), ['river', 'ranch']);
  assert.deepEqual(visibleHouses(true), ['river', 'ranch']);
  assert.deepEqual(visibleHouses(false), ['river', 'ranch', 'lindon']);

  const owner = campaignBlueprints();
  const partner = campaignBlueprints({ hideLindon: true });
  assert.equal(owner.length, 6);
  assert.equal(partner.length, 6);
  for (const id of ['early_ski_hold', 'spring_canyon_midweek', 'fall_aspens_hearth'] as const) {
    assert.deepEqual(owner.find((item) => item.id === id)?.houses, ['river']);
    assert.equal(owner.find((item) => item.id === id)?.scope, 'canyon');
  }
  assert.deepEqual(owner.find((item) => item.id === 'summer_reunion_anchor')?.houses, ['river', 'ranch']);
  assert.equal(owner.find((item) => item.id === 'summer_reunion_anchor')?.audience[0], 'family_reunions');
  assert.deepEqual(owner.find((item) => item.id === 'valley_event_block')?.houses, ['ranch', 'lindon']);
  assert.deepEqual(partner.find((item) => item.id === 'valley_event_block')?.houses, ['ranch']);
  assert.deepEqual(owner.find((item) => item.id === 'returning_guest_note')?.houses, ['river', 'ranch', 'lindon']);
  assert.deepEqual(partner.find((item) => item.id === 'returning_guest_note')?.houses, ['river', 'ranch']);
  assert.equal(owner.find((item) => item.id === 'early_ski_hold')?.audience[0], 'ski_groups');
  assert.match(owner.find((item) => item.id === 'valley_event_block')?.summary ?? '', /Lindon House/);
  assert.equal(JSON.stringify(partner).toLowerCase().includes('lindon'), false);
});

test('dates, nights, and minimum nights stay blank until entered', () => {
  assert.equal(isIsoDate('2024-02-29'), true);
  assert.equal(isIsoDate('2025-02-29'), false);
  assert.equal(isIsoDate('2026-13-01'), false);
  assert.equal(isIsoDate('2026-06-31'), false);
  assert.equal(nightsBetween('2026-07-01', '2026-07-06'), 5);
  assert.equal(nightsBetween('2026-07-01', '2026-07-01'), null);
  const started = must(startBlueprint(emptyCampaigns(), 'early_ski_hold', { todayIso: TODAY, id: 'ski-1' }));
  assert.equal(started.campaign.status, 'draft');
  assert.equal(started.campaign.arriveOn, '');
  assert.equal(started.campaign.departOn, '');
  assert.equal(started.campaign.minNights, null);
  assert.equal(started.campaign.perkNote, '');
  assert.equal(started.campaign.title, BLUEPRINT_LABEL.early_ski_hold);
  assert.deepEqual(campaignIssues(started.campaign), []);
  const blank = emptyCampaigns();
  const ready = createCampaign(blank, draftInput({ status: 'ready' }), { todayIso: TODAY, id: 'ready-1' });
  assert.equal(ready.ok, false);
  if (!ready.ok) {
    assert.equal(ready.reason, 'dates_required');
    assert.equal(ready.state, blank);
  }
  const backwards = createCampaign(emptyCampaigns(), draftInput({ arriveOn: '2026-07-06', departOn: '2026-07-01', status: 'draft' }), { id: 'back' });
  assert.equal(backwards.ok, false);
  if (!backwards.ok) assert.equal(backwards.reason, 'date_order');
  const tight = createCampaign(
    emptyCampaigns(),
    draftInput({ arriveOn: '2026-07-01', departOn: '2026-07-04', minNights: 5, status: 'live' }),
    { id: 'tight' },
  );
  assert.equal(tight.ok, false);
  if (!tight.ok) assert.equal(tight.reason, 'min_nights');
  const fitted = must(
    createCampaign(emptyCampaigns(), draftInput({ arriveOn: '2026-07-01', departOn: '2026-07-06', minNights: 5, status: 'live' }), {
      todayIso: TODAY,
      id: 'fit',
    }),
  );
  assert.equal(fitted.campaign.minNights, 5);
  assert.equal(fitted.campaign.status, 'live');
});

test('create, update, archive, and delete keep the lifecycle', () => {
  const original = emptyCampaigns();
  const snapshot = structuredClone(original);
  const created = must(createCampaign(original, draftInput({ houses: ['lindon', 'river'], audience: ['wedding_blocks', 'ski_groups'] }), { todayIso: TODAY, id: 'stay-1' }));
  assert.deepEqual(original, snapshot);
  assert.notEqual(created.state, original);
  assert.deepEqual(created.campaign.houses, ['river', 'lindon']);
  assert.deepEqual(created.campaign.audience, ['ski_groups', 'wedding_blocks']);
  assert.equal(created.campaign.createdOn, TODAY);
  const renamed = must(updateCampaign(created.state, 'stay-1', { title: 'Cousins in December', status: 'ready', arriveOn: '2026-12-10', departOn: '2026-12-14' }, { todayIso: '2026-06-02' }));
  assert.equal(renamed.campaign.title, 'Cousins in December');
  assert.equal(renamed.campaign.status, 'ready');
  assert.equal(renamed.campaign.updatedOn, '2026-06-02');
  assert.equal(created.campaign.title, 'June cousins');
  const archived = must(archiveCampaign(renamed.state, 'stay-1', { todayIso: '2026-06-03' }));
  assert.equal(archived.campaign.status, 'archived');
  assert.equal(archived.campaign.arriveOn, '2026-12-10');
  const removed = deleteCampaign(archived.state, 'stay-1');
  assert.equal(removed.ok, true);
  if (removed.ok) assert.equal(removed.state.campaigns.length, 0);
  const missing = deleteCampaign(original, 'nope');
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'missing');
  const again = must(createCampaign(emptyCampaigns(), draftInput(), { id: 'same' }));
  const duplicate = createCampaign(again.state, draftInput(), { id: 'same' });
  assert.equal(duplicate.ok, false);
  if (!duplicate.ok) assert.equal(duplicate.reason, 'duplicate');
  const generated = must(createCampaign(emptyCampaigns(), draftInput(), { id: 'bad id' }));
  const generatedToo = must(createCampaign(generated.state, draftInput({ title: 'Second note' })));
  assert.match(generated.campaign.id, /^promo-/);
  assert.notEqual(generated.campaign.id, generatedToo.campaign.id);
  assert.equal(createCampaignId('keep-me'), 'keep-me');
});

test('notes lose secrets, phones, urgency, and untyped discounts', () => {
  const perk = scrubPerkNote('Book now for 10% off. door code 4491. Wi-Fi password: Alpine-Trail. Call 801-555-0199. Last chance.');
  assert.match(perk, /10%/);
  assert.doesNotMatch(perk, BANNED);
  assert.doesNotMatch(perk, /4491|Alpine-Trail|last chance/i);
  assert.equal(scrubPerkNote('A welcome basket on arrival'), 'A welcome basket on arrival');
  assert.equal(scrubPerkNote('(801) 555-0199'), '');
  assert.equal(scrubPerkNote('8015550199'), '');
  assert.equal(scrubPromoNote('Owner approved 10% and $40'), 'Owner approved and');
  assert.equal(scrubPromoNote('door code is 9999'), '');
  const titled = must(createCampaign(emptyCampaigns(), draftInput({ title: 'Summer 10% note', blueprint: 'custom' }), { id: 'title-1' }));
  assert.equal(titled.campaign.title.includes('%'), false);
  assert.equal(titled.campaign.title, 'Summer note');
  const fallback = must(createCampaign(emptyCampaigns(), draftInput({ title: 'Book now', blueprint: 'early_ski_hold' }), { id: 'title-2' }));
  assert.equal(fallback.campaign.title, BLUEPRINT_LABEL.early_ski_hold);
  assert.doesNotMatch(fallback.campaign.title, /book\s+now/i);
});

test('three channels stay calm, link the gallery, and allow a typed perk', () => {
  const expectations: Record<(typeof BLUEPRINT_IDS)[number], RegExp> = {
    early_ski_hold: /Vivian Park|Sundance/,
    spring_canyon_midweek: /Bridal Veil|runoff/,
    summer_reunion_anchor: /reunion/,
    fall_aspens_hearth: /Alpine Loop|aspens/,
    valley_event_block: /Utah Valley/,
    returning_guest_note: /stayed with us before/,
  };
  for (const id of BLUEPRINT_IDS) {
    for (const hideLindon of [false, true]) {
      const started = must(startBlueprint(emptyCampaigns(), id, { hideLindon, todayIso: TODAY, id: `${id}-${hideLindon ? 'p' : 'o'}` }));
      const copy = campaignCopy(started.campaign, { hideLindon, todayIso: TODAY });
      assert.ok(copy);
      if (!copy) continue;
      const email = channelText(copy, 'email');
      const sms = channelText(copy, 'sms');
      const brief = channelText(copy, 'brief');
      assert.match(email, expectations[id]);
      assert.match(email, /It does not hold a date\./);
      assert.match(email, /reply to this note and we will see whether the house is open/);
      assert.match(brief, /Concierge offer brief/);
      assert.match(brief, /Checklist/);
      assert.match(brief, /Minimum nights: not entered/);
      assert.match(brief, /Audience:/);
      assert.match(brief, /Scope:/);
      assert.match(sms, /not a hold/);
      assert.equal(sms.includes('Subject:'), false);
      assert.match(email, /^Subject: /);
      assert.ok(sms.trim().length <= 320);
      assert.equal(email.includes('!'), false);
      assert.equal(sms.includes('!'), false);
      assert.equal(brief.includes('!'), false);
      for (const house of started.campaign.houses) {
        assert.match(email, new RegExp(GALLERY_SHARE_URL[house].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
      }
      assert.deepEqual(copySafetyIssues(email, started.campaign.perkNote), []);
      assert.deepEqual(copySafetyIssues(sms, started.campaign.perkNote), []);
      assert.deepEqual(copySafetyIssues(brief, started.campaign.perkNote), []);
      assert.equal(email.includes('%') || sms.includes('%') || brief.includes('%'), false);
      assert.equal(email.includes('$') || brief.includes('$'), false);
      if (hideLindon) {
        assert.equal(`${email}${sms}${brief}`.toLowerCase().includes('lindon'), false);
        assert.equal(copy.galleryUrls.includes(GALLERY_SHARE_URL.lindon), false);
      }
    }
  }

  const ski = must(
    createCampaign(
      emptyCampaigns(),
      draftInput({
        blueprint: 'early_ski_hold',
        title: BLUEPRINT_LABEL.early_ski_hold,
        houses: ['river'],
        audience: ['ski_groups'],
        arriveOn: '2026-12-10',
        departOn: '2026-12-13',
        perkNote: '10% courtesy on a direct stay',
      }),
      { todayIso: TODAY, id: 'perk-1' },
    ),
  );
  const copy = campaignCopy(ski.campaign, { todayIso: TODAY });
  assert.ok(copy);
  if (!copy) return;
  assert.match(copy.email.body, /10%/);
  assert.match(copy.email.body, /A note from us:/);
  assert.match(copy.sms, /10%/);
  assert.match(copy.brief, /Scope: Canyon house/);
  assert.match(copy.brief, /Nights in the window: 3/);
  assert.match(copy.brief, /Minimum nights: not entered/);
  assert.match(copy.email.body, new RegExp(GALLERY_SHARE_URL.river.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(copy.email.body.includes(GALLERY_SHARE_URL.ranch), false);
  assert.deepEqual(copySafetyIssues(channelText(copy, 'email'), ski.campaign.perkNote), []);
  assert.equal(copy.sms.trim().length <= 320, true);

  const longPerk = `Orchard basket. ${'lavender '.repeat(40)}`;
  const long = must(createCampaign(emptyCampaigns(), draftInput({ perkNote: longPerk, blueprint: 'early_ski_hold' }), { id: 'long-1' }));
  const longCopy = campaignCopy(long.campaign);
  assert.ok(longCopy);
  if (!longCopy) return;
  assert.match(longCopy.email.body, /Orchard basket/);
  assert.equal(longCopy.sms.includes('Orchard'), false);
  assert.ok(longCopy.sms.trim().length <= 320);

  const past = must(
    createCampaign(emptyCampaigns(), draftInput({ arriveOn: '2026-01-01', departOn: '2026-01-04', minNights: 3 }), { id: 'past-1' }),
  );
  const pastCopy = campaignCopy(past.campaign, { todayIso: TODAY });
  assert.match(pastCopy?.brief ?? '', /The departure date is earlier than 2026-06-01\./);
  const future = campaignCopy(ski.campaign, { todayIso: '2026-01-01' });
  assert.equal((future?.brief ?? '').includes('earlier than'), false);

  const poisoned = must(
    createCampaign(
      emptyCampaigns(),
      draftInput({
        perkNote: 'Photos at utahmountainluxury.com/properties/river-house/ and call 801-555-0100. wifi password summit.',
      }),
      { id: 'poison' },
    ),
  );
  const safe = campaignCopy(poisoned.campaign);
  assert.ok(safe);
  if (!safe) return;
  const joined = `${safe.email.subject}\n${safe.email.body}\n${safe.sms}\n${safe.brief}`;
  assert.doesNotMatch(joined, BANNED);
  assert.match(joined, /wilhite-portfolio\.pages\.dev\/properties\/river\//);
  assert.equal(campaignCopy({ ...ski.campaign, houses: ['lindon'] }, { hideLindon: true }), null);
});

test('a partner save leaves Lindon campaigns on disk untouched', () => {
  const seeded = {
    version: 1,
    campaigns: [
      {
        id: 'lindon-grad',
        blueprint: 'valley_event_block',
        title: 'Family weekend',
        status: 'draft',
        houses: ['lindon'],
        audience: ['family_reunions'],
        arriveOn: '',
        departOn: '',
        minNights: null,
        perkNote: 'City file, not a secret.',
        ownerNote: '',
        createdOn: '2026-01-01',
        updatedOn: '2026-01-01',
        source: 'owner',
      },
      {
        id: 'river-ski',
        blueprint: 'early_ski_hold',
        title: 'Old river title',
        status: 'draft',
        houses: ['river'],
        audience: ['ski_groups'],
        arriveOn: '',
        departOn: '',
        minNights: null,
        perkNote: '',
        ownerNote: '',
        createdOn: '2026-01-01',
        updatedOn: '2026-01-01',
      },
    ],
  };
  const store = memory(JSON.stringify(seeded));
  const partner = loadCampaigns(store, { hideLindon: true });
  assert.equal(JSON.stringify(partner).toLowerCase().includes('lindon'), false);
  assert.equal(JSON.stringify(partner).includes('City file'), false);
  assert.equal(JSON.stringify(partner).includes('"source"'), false);
  const hidden = createCampaign(partner, draftInput({ houses: ['lindon'], title: 'should not stick', audience: ['family_reunions'] }), { hideLindon: true, id: 'nope' });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
  assert.equal(hidden.state, partner);
  const edited = must(updateCampaign(partner, 'river-ski', { title: 'Powder window' }, { hideLindon: true, todayIso: TODAY }));
  assert.equal(saveCampaigns(store, edited.state, { hideLindon: true }), true);
  const raw = JSON.parse(store.snapshot() ?? '{}') as { campaigns: Array<Record<string, unknown>> };
  const lindon = raw.campaigns.find((campaign) => campaign.id === 'lindon-grad');
  assert.ok(lindon);
  assert.equal(lindon?.perkNote, 'City file, not a secret.');
  assert.equal(lindon?.source, 'owner');
  assert.deepEqual(lindon?.houses, ['lindon']);
  const river = raw.campaigns.find((campaign) => campaign.id === 'river-ski');
  assert.equal(river?.title, 'Powder window');
  assert.equal(store.snapshot()?.includes('should not stick'), false);
  const owner = loadCampaigns(store);
  assert.equal(owner.campaigns.find((campaign) => campaign.id === 'lindon-grad')?.perkNote, 'City file, not a secret.');
  assert.equal(loadCampaigns(store, { hideLindon: true }).campaigns.some((campaign) => campaign.houses.includes('lindon')), false);

  const forgotten = memory(JSON.stringify(seeded));
  saveCampaigns(forgotten, loadCampaigns(forgotten, { hideLindon: true }));
  const kept = JSON.parse(forgotten.snapshot() ?? '{}') as { campaigns: Array<Record<string, unknown>> };
  assert.equal(kept.campaigns.find((campaign) => campaign.id === 'lindon-grad')?.source, 'owner');
  assert.equal(kept.campaigns.find((campaign) => campaign.id === 'lindon-grad')?.perkNote, 'City file, not a secret.');

  const counts = campaignCounts(owner.campaigns, { hideLindon: true });
  assert.deepEqual(Object.keys(counts.byHouse), ['river', 'ranch']);
  assert.equal(exportCampaignCsv(owner, { hideLindon: true }).toLowerCase().includes('lindon'), false);
  assert.equal(exportCampaignJson(owner, { hideLindon: true, house: 'lindon' }).toLowerCase().includes('lindon'), false);
  const partnerJson = JSON.parse(exportCampaignJson(owner, { hideLindon: true })) as { partnerView: boolean; campaigns: unknown[] };
  assert.equal(partnerJson.partnerView, true);
  assert.equal(partnerJson.campaigns.length, 1);
});

test('an owner save can keep or remove Lindon', () => {
  const store = memory();
  const saved = must(
    startBlueprint(emptyCampaigns(), 'valley_event_block', { hideLindon: false, todayIso: TODAY, id: 'valley-1' }),
  );
  assert.deepEqual(saved.campaign.houses, ['ranch', 'lindon']);
  assert.equal(saveCampaigns(store, saved.state, { hideLindon: false }), true);
  const owner = loadCampaigns(store);
  assert.equal(owner.campaigns[0]?.houses.includes('lindon'), true);
  const copy = campaignCopy(owner.campaigns[0]!, { hideLindon: false });
  assert.match(copy?.email.body ?? '', /Lindon House/);
  assert.match(copy?.email.body ?? '', /properties\/lindon\//);
  assert.equal(loadCampaigns(store, { hideLindon: true }).campaigns.length, 0);
  const removed = deleteCampaign(owner, 'valley-1', { hideLindon: false });
  assert.equal(removed.ok, true);
  if (!removed.ok) return;
  assert.equal(saveCampaigns(store, removed.state, { hideLindon: false }), true);
  const after = JSON.parse(store.snapshot() ?? '{}') as { campaigns: Array<{ houses: string[] }> };
  assert.equal(after.campaigns.some((campaign) => campaign.houses.includes('lindon')), false);
});

test('filters, counts, and preview follow the visible houses', () => {
  let state = emptyCampaigns();
  state = must(startBlueprint(state, 'early_ski_hold', { id: 'ski', todayIso: TODAY })).state;
  state = must(
    createCampaign(state, draftInput({ title: 'Live ranch weekend', houses: ['ranch'], audience: ['family_reunions'], status: 'live', arriveOn: '2026-08-01', departOn: '2026-08-05' }), {
      id: 'ranch-live',
      todayIso: TODAY,
    }),
  ).state;
  state = must(startBlueprint(state, 'valley_event_block', { id: 'valley', todayIso: TODAY })).state;
  assert.equal(filterCampaigns(state, { house: 'ranch' }).length, 2);
  assert.equal(filterCampaigns(state, { hideLindon: true, house: 'ranch' }).length, 1);
  assert.equal(filterCampaigns(state, { status: 'live' }).length, 1);
  assert.equal(filterCampaigns(state, { hideLindon: true, house: 'lindon' }).length, 0);
  const counts = campaignCounts(filterCampaigns(state, { hideLindon: false }), { hideLindon: false });
  assert.equal(counts.byStatus.draft, 2);
  assert.equal(counts.byStatus.live, 1);
  assert.equal(counts.byHouse.lindon, 1);
  assert.equal(counts.byHouse.river, 1);
  const preview = previewCampaign({ title: '', houses: ['river'], audience: ['ski_groups'], status: 'ready' }, { todayIso: TODAY });
  assert.equal(preview.ok, true);
  if (preview.ok) assert.deepEqual(campaignIssues(preview.campaign), ['dates_required']);
  const emptyHouses = previewCampaign({ houses: [], audience: ['ski_groups'] });
  assert.equal(emptyHouses.ok, false);
  if (!emptyHouses.ok) assert.equal(emptyHouses.reason, 'no_house');
  const noAudience = createCampaign(emptyCampaigns(), { houses: ['river'], audience: [] }, { id: 'none' });
  assert.equal(noAudience.ok, false);
  if (!noAudience.ok) assert.equal(noAudience.reason, 'no_audience');
});

test('csv escapes formula cells and json stays on the filtered view', () => {
  const made = must(
    createCampaign(
      emptyCampaigns(),
      draftInput({
        title: 'Hello, cousins',
        perkNote: '=1,2',
        ownerNote: '@morning',
        arriveOn: '2026-07-01',
        departOn: '2026-07-06',
        minNights: 4,
      }),
      { id: 'sheet', todayIso: TODAY },
    ),
  );
  const withPlus = must(createCampaign(made.state, draftInput({ title: 'Plus note', perkNote: '+follow', ownerNote: '-ledger' }), { id: 'plus', todayIso: TODAY }));
  const csv = exportCampaignCsv(withPlus.state, { hideLindon: true });
  assert.match(csv, /"'=1,2"/);
  assert.match(csv, /"Hello, cousins"/);
  assert.match(csv, /'@morning/);
  assert.match(csv, /'\+follow/);
  assert.match(csv, /'-ledger/);
  assert.match(csv, /wilhite-portfolio\.pages\.dev\/properties\/river\//);
  assert.equal(csv.toLowerCase().includes('lindon'), false);
  const parsed = JSON.parse(exportCampaignJson(withPlus.state, { house: 'river', todayIso: TODAY })) as {
    house: string;
    campaigns: Array<{ galleryUrls: string[]; minNights: number }>;
  };
  assert.equal(parsed.house, 'river');
  assert.equal(parsed.campaigns.length, 2);
  assert.deepEqual(parsed.campaigns[0]?.galleryUrls, [GALLERY_SHARE_URL.river]);
  const broken = memory('{');
  assert.equal(loadCampaigns(broken).campaigns.length, 0);
  assert.equal(saveCampaigns(broken, withPlus.state), false);
  assert.equal(broken.snapshot(), '{');
  let wrote = false;
  const throwing: PromoStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      wrote = true;
    },
  };
  assert.doesNotThrow(() => loadCampaigns(throwing));
  assert.equal(saveCampaigns(throwing, emptyCampaigns()), false);
  assert.equal(wrote, false);
});

test('the engine stays free of the DOM and the bad gallery hosts', () => {
  const lib = readFileSync(new URL('./promo-campaign.ts', import.meta.url), 'utf8');
  assert.equal(/\blocalStorage\b/.test(lib), false);
  assert.equal(/\bdocument\b/.test(lib), false);
  assert.doesNotMatch(lib, /utahmountainluxury\.com/);
  assert.doesNotMatch(lib, /river-house/);
  assert.match(lib, /https:\/\/wilhite-portfolio\.pages\.dev\/properties\/river\//);
  assert.match(lib, /https:\/\/wilhite-portfolio\.pages\.dev\/properties\/ranch\//);
  assert.match(lib, /https:\/\/wilhite-portfolio\.pages\.dev\/properties\/lindon\//);
  assert.match(lib, /Pick<Storage, 'getItem' \| 'setItem'>/);
});

test('the desk is the seasonal studio and stays off the shared hub', () => {
  const desk = readFileSync(new URL('../components/PromoCampaignDesk.tsx', import.meta.url), 'utf8');
  assert.match(desk, /data-bot="promo-campaign-desk"/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /todayIso\?: string/);
  assert.match(desk, /export function PromoCampaignDesk/);
  assert.match(desk, /\.select\(/);
  assert.match(desk, /prefers-reduced-motion/);
  assert.match(desk, /font-display/);
  assert.match(desk, /--uml-/);
  assert.match(desk, /focus-visible/);
  assert.match(desk, /data-bot="promo-export-csv"/);
  assert.match(desk, /data-bot="promo-export-json"/);
  assert.match(desk, /data-bot="promo-copy-button"/);
  assert.match(desk, /data-bot="promo-copy-text"/);
  assert.match(desk, /data-bot=\{`promo-copy-\$\{tab\.id\}`\}/);
  assert.match(desk, /id: 'email'/);
  assert.match(desk, /id: 'sms'/);
  assert.match(desk, /id: 'brief'/);
  assert.match(desk, /data-bot=\{`promo-blueprint-\$\{blueprint\.id\}`\}/);
  assert.match(desk, /visibleHouses\(hideLindon\)/);
  assert.match(desk, /data-bot="promo-save"/);
  assert.match(desk, /data-bot="promo-archive"/);
  assert.match(desk, /data-bot="promo-delete"/);
  assert.match(desk, /saveCampaigns\(window\.localStorage, state, \{ hideLindon \}\)/);
  assert.doesNotMatch(desk, /AgentsHub/);
  assert.doesNotMatch(desk, /utahmountainluxury/);
  assert.doesNotMatch(desk, /river-house/);
  assert.doesNotMatch(desk, /from ['"].*App['"]/);
});
