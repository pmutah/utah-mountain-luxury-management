import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { propertyShareUrl } from '../content/properties.ts';
import { houseProfile } from './house-catalog.ts';
import { addDays, denverToday } from './market/dates.ts';
import {
  CRM_STORAGE_KEY,
  CRM_VERSION,
  MAX_LABEL,
  MAX_TYPICAL_GUESTS,
  REPEAT_HOUSES,
  REPEAT_REFUSALS,
  STAY_TYPES,
  composeReinvite,
  emptyRoster,
  formatReinvite,
  listGroups,
  loadRoster,
  markOutreachSent,
  rebookingStatus,
  rebookingSummary,
  refusalMessage,
  reinviteSafetyIssues,
  removeGroup,
  repeatGalleryUrls,
  resolveCrmToday,
  rosterToCsv,
  rosterToJson,
  sanitizeRoster,
  saveRoster,
  stripRepeatSecrets,
  upsertGroup,
  visibleRepeatHouses,
  type RepeatDraft,
  type RepeatGroup,
  type RepeatOptions,
  type RepeatRoster,
  type RepeatStore,
} from './repeat-guest-crm.ts';
import { sleepsLine, togetherLine } from './vip-loyalty.ts';

const TODAY = '2026-06-15';
const AT = '2026-06-15T15:04:00.000Z';
const RIVER_URL = 'https://wilhite-portfolio.pages.dev/properties/river/';
const RANCH_URL = 'https://wilhite-portfolio.pages.dev/properties/ranch/';
const LINDON_URL = 'https://wilhite-portfolio.pages.dev/properties/lindon/';
const PHONE = '801-555-0100';

function memory(): RepeatStore & { raw(): string | null } {
  const bag = new Map<string, string>();
  return {
    getItem: (key) => bag.get(key) ?? null,
    setItem: (key, value) => {
      bag.set(key, value);
    },
    raw: () => bag.get(CRM_STORAGE_KEY) ?? null,
  };
}

function draft(partial: Partial<RepeatDraft> = {}): RepeatDraft {
  return {
    groupLabel: 'Canyon reunion',
    house: 'river',
    stayType: 'reunion',
    targetMonth: 8,
    lastCheckoutIso: '2026-01-02',
    lastOutreachIso: '',
    typicalGuests: 16,
    contactChannel: 'email',
    notes: 'They like the bunk room.',
    ...partial,
  };
}

function mustSave(roster: RepeatRoster, partial: Partial<RepeatDraft> = {}, opts?: RepeatOptions) {
  const result = upsertGroup(roster, draft(partial), { todayIso: TODAY, at: AT, ...opts });
  assert.equal(result.ok, true, result.ok ? '' : result.reason);
  if (!result.ok) throw new Error(result.reason);
  return result;
}

function statusOf(
  partial: Partial<Pick<RepeatGroup, 'targetMonth' | 'lastCheckoutIso' | 'lastOutreachIso'>>,
  today = TODAY,
) {
  return rebookingStatus(
    {
      targetMonth: 8,
      lastCheckoutIso: '2026-01-02',
      lastOutreachIso: '',
      ...partial,
    },
    today,
  );
}

test('the roster starts empty and does not share its array', () => {
  assert.equal(CRM_STORAGE_KEY, 'uml-repeat-guest-crm-v1');
  assert.equal(CRM_VERSION, 1);
  const first = emptyRoster();
  const second = emptyRoster();
  assert.equal(first.version, 1);
  assert.deepEqual(first.groups, []);
  first.groups.push({} as never);
  assert.equal(second.groups.length, 0);
  assert.deepEqual(visibleRepeatHouses(false), ['river', 'ranch', 'together', 'lindon']);
  assert.deepEqual(visibleRepeatHouses(true), ['river', 'ranch', 'together']);
  assert.deepEqual(visibleRepeatHouses(), [...REPEAT_HOUSES]);
});

test('source stays free of seeded guests, bad gallery hosts, and booking calls', () => {
  const lib = readFileSync(new URL('./repeat-guest-crm.ts', import.meta.url), 'utf8');
  const desk = readFileSync(new URL('../components/RepeatGuestCrmDesk.tsx', import.meta.url), 'utf8');
  for (const source of [lib, desk]) {
    assert.doesNotMatch(source, /book now/i);
    assert.doesNotMatch(source, /instantly book/i);
    assert.doesNotMatch(source, /pay now/i);
    assert.doesNotMatch(source, /@gmail/i);
    assert.doesNotMatch(source, /example\.com/i);
    assert.doesNotMatch(source, /801-/);
    assert.doesNotMatch(source, /utahmountainluxury\.com\/properties/i);
    assert.doesNotMatch(source, /\/properties\/river-house\//);
    assert.doesNotMatch(source, /partner contribution/i);
    assert.doesNotMatch(source, /50\s*\/\s*50/);
    assert.doesNotMatch(source, /\bTodd\b/);
  }
  assert.doesNotMatch(lib, /localStorage|document\.|window\./);
  assert.match(desk, /localStorage/);
  assert.match(desk, /data-bot="repeat-guest-crm-desk"/);
  assert.match(desk, /hideLindon\?: boolean/);
  assert.match(desk, /todayIso\?: string/);
  assert.match(desk, /Mark Outreach Sent Today/);
  assert.match(desk, /Copy Re-Invite Draft/);
  assert.match(desk, /Export CSV/);
  assert.match(desk, /Export JSON/);
  assert.match(desk, /\.select\(\)/);
  assert.match(desk, /font-display/);
  assert.match(desk, /--uml-/);
  assert.match(desk, /prefers-reduced-motion:\s*reduce/);
  assert.match(desk, /:focus-visible/);
});

test('gallery links are the live pages host', () => {
  assert.equal(propertyShareUrl('river'), RIVER_URL);
  assert.equal(propertyShareUrl('ranch'), RANCH_URL);
  assert.equal(propertyShareUrl('lindon'), LINDON_URL);
  assert.deepEqual(repeatGalleryUrls('river'), [RIVER_URL]);
  assert.deepEqual(repeatGalleryUrls('ranch'), [RANCH_URL]);
  assert.deepEqual(repeatGalleryUrls('lindon'), [LINDON_URL]);
  assert.deepEqual(repeatGalleryUrls('together'), [RIVER_URL, RANCH_URL]);
  assert.deepEqual(repeatGalleryUrls('lindon', { hideLindon: true }), []);
  assert.deepEqual(repeatGalleryUrls('together', { hideLindon: true }), [RIVER_URL, RANCH_URL]);
  for (const urls of [repeatGalleryUrls('river'), repeatGalleryUrls('ranch'), repeatGalleryUrls('lindon'), repeatGalleryUrls('together')]) {
    for (const url of urls) {
      assert.equal(url.includes('utahmountainluxury.com'), false);
      assert.equal(url.includes('/properties/river-house/'), false);
    }
  }
});

test('secrets leave the note and an ordinary sentence stays', () => {
  const clean = 'They like the bunk room and the long table.';
  assert.equal(stripRepeatSecrets(clean), clean);
  assert.equal(stripRepeatSecrets(stripRepeatSecrets(clean)), clean);
  const scrubbed = stripRepeatSecrets(
    `Kids liked the yard. Door code is 4455. Wi-Fi password Alpine1. Call ${PHONE} tomorrow. Card 4111 1111 1111 1111.`,
  );
  assert.match(scrubbed, /Kids liked the yard/i);
  assert.doesNotMatch(scrubbed, /4455|Alpine1|801|4111|door code|wi-?fi|password/i);
  const priced = stripRepeatSecrets('They paid $400 and wanted 10% off. Write Ada at ada@example.com about July.');
  assert.equal(priced.includes('$'), false);
  assert.equal(priced.includes('%'), false);
  assert.equal(priced.includes('@'), false);
  assert.match(priced, /July/);
  assert.match(priced, /Ada/);
});

test('upsert rejects incomplete or impossible drafts', () => {
  const opts = { todayIso: TODAY, at: AT };
  assert.equal(upsertGroup(emptyRoster(), draft({ house: 'cabin' }), opts).ok, false);
  assert.equal(upsertGroup(emptyRoster(), draft({ house: 'cabin' }), opts).reason, 'house');
  assert.equal(upsertGroup(emptyRoster(), draft({ stayType: 'party' }), opts).reason, 'stay_type');
  assert.equal(upsertGroup(emptyRoster(), draft({ groupLabel: '   ' }), opts).reason, 'label');
  assert.equal(upsertGroup(emptyRoster(), draft({ groupLabel: PHONE }), opts).reason, 'label');
  assert.equal(upsertGroup(emptyRoster(), draft({ targetMonth: 0 }), opts).reason, 'month');
  assert.equal(upsertGroup(emptyRoster(), draft({ targetMonth: 13 }), opts).reason, 'month');
  assert.equal(upsertGroup(emptyRoster(), draft({ lastCheckoutIso: '2026-02-31' }), opts).reason, 'date');
  assert.equal(upsertGroup(emptyRoster(), draft({ lastCheckoutIso: '2026-07-01' }), opts).reason, 'date');
  assert.equal(upsertGroup(emptyRoster(), draft({ lastOutreachIso: '2026-06-16' }), opts).reason, 'date');
  assert.equal(upsertGroup(emptyRoster(), draft({ typicalGuests: 0 }), opts).reason, 'guests');
  assert.equal(upsertGroup(emptyRoster(), draft({ typicalGuests: MAX_TYPICAL_GUESTS + 1 }), opts).reason, 'guests');
  assert.equal(upsertGroup(emptyRoster(), draft({ typicalGuests: '8.5' }), opts).reason, 'guests');
  assert.equal(upsertGroup(emptyRoster(), draft({ contactChannel: 'fax' }), opts).reason, 'channel');
  const hidden = upsertGroup(emptyRoster(), draft({ house: 'lindon', groupLabel: 'Quiet house' }), {
    ...opts,
    hideLindon: true,
  });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
  assert.equal(hidden.roster.groups.length, 0);
});

test('upsert keeps a clean group and updates it in place', () => {
  const saved = mustSave(emptyRoster(), {
    house: 'River',
    stayType: 'SKI_WEEK',
    groupLabel: `  Ada ${PHONE}  `,
    notes: `They like the fire pit. Door code is 4455. Wi-Fi password Alpine1.`,
    typicalGuests: '16',
    targetMonth: '08',
  });
  assert.equal(saved.group.house, 'river');
  assert.equal(saved.group.stayType, 'ski_week');
  assert.equal(saved.group.groupLabel, 'Ada');
  assert.equal(saved.group.targetMonth, 8);
  assert.equal(saved.group.typicalGuests, 16);
  assert.equal(saved.group.updatedAt, AT);
  assert.match(saved.group.notes, /fire pit/i);
  assert.doesNotMatch(saved.group.notes, /4455|Alpine1|door code|password/i);
  assert.equal(saved.group.id, 'repeat-river-1');
  const renamed = mustSave(saved.roster, { id: saved.group.id, groupLabel: 'Ada family' });
  assert.equal(renamed.roster.groups.length, 1);
  assert.equal(renamed.group.id, saved.group.id);
  assert.equal(renamed.group.groupLabel, 'Ada family');
  const clipped = mustSave(emptyRoster(), { groupLabel: 'A'.repeat(MAX_LABEL + 10) });
  assert.equal(clipped.group.groupLabel.length, MAX_LABEL);
  const duplicated = sanitizeRoster({
    version: 1,
    groups: [
      { ...saved.group, groupLabel: 'First' },
      { ...saved.group, groupLabel: 'Second' },
    ],
  });
  assert.equal(duplicated.groups.length, 1);
  assert.equal(duplicated.groups[0]?.groupLabel, 'Second');
});

test('the re-booking window matches the month bands', () => {
  assert.equal(resolveCrmToday(TODAY), TODAY);
  assert.equal(resolveCrmToday(`  ${TODAY}  `), TODAY);
  assert.equal(resolveCrmToday('2026-02-31'), denverToday());
  assert.equal(resolveCrmToday('nope'), denverToday());
  const bands: Array<[number, string]> = [
    [6, 'reach_out_now'],
    [7, 'reach_out_now'],
    [8, 'reach_out_now'],
    [11, 'reach_out_now'],
    [12, 'upcoming'],
    [2, 'upcoming'],
    [3, 'upcoming'],
    [5, 'upcoming'],
  ];
  for (const [month, expected] of bands) {
    assert.equal(statusOf({ targetMonth: month }), expected, `month ${month}`);
  }
  assert.equal(statusOf({ targetMonth: null }), 'unscheduled');
  assert.equal(statusOf({ lastCheckoutIso: '' }), 'unscheduled');
  assert.equal(statusOf({ targetMonth: null, lastCheckoutIso: '' }), 'unscheduled');
  assert.equal(statusOf({ targetMonth: null, lastCheckoutIso: '2024-01-01' }), 'winback');
});

test('outreach age uses a 90-day inclusive window', () => {
  assert.equal(statusOf({ lastOutreachIso: addDays(TODAY, -90) }), 'recently_contacted');
  assert.equal(statusOf({ lastOutreachIso: TODAY }), 'recently_contacted');
  assert.equal(statusOf({ lastOutreachIso: addDays(TODAY, -91) }), 'reach_out_now');
  assert.equal(statusOf({ lastOutreachIso: addDays(TODAY, 1), targetMonth: 8 }), 'reach_out_now');
  assert.equal(
    statusOf({ lastOutreachIso: addDays(TODAY, -10), targetMonth: null, lastCheckoutIso: '' }),
    'recently_contacted',
  );
});

test('recent outreach outranks win-back and the open window', () => {
  assert.equal(statusOf({ lastCheckoutIso: '2025-04-14', lastOutreachIso: addDays(TODAY, -10) }), 'recently_contacted');
  assert.equal(statusOf({ lastCheckoutIso: '2024-01-01', targetMonth: null, lastOutreachIso: TODAY }), 'recently_contacted');
  assert.equal(statusOf({ lastCheckoutIso: '2025-04-14', lastOutreachIso: '' }), 'winback');
});

test('win-back starts the day after 14 calendar months', () => {
  assert.equal(statusOf({ lastCheckoutIso: '2025-04-15' }), 'reach_out_now');
  assert.equal(statusOf({ lastCheckoutIso: '2025-04-14' }), 'winback');
  assert.equal(statusOf({ lastCheckoutIso: '2025-04-16' }), 'reach_out_now');
  assert.equal(statusOf({ lastCheckoutIso: '2024-02-29', targetMonth: null }, '2025-04-29'), 'unscheduled');
  assert.equal(statusOf({ lastCheckoutIso: '2024-02-29', targetMonth: 8 }, '2025-04-30'), 'winback');
  assert.equal(statusOf({ lastCheckoutIso: '2025-01-31', targetMonth: 8 }, '2026-03-31'), 'reach_out_now');
  assert.equal(statusOf({ lastCheckoutIso: '2025-01-31', targetMonth: 8 }, '2026-04-01'), 'winback');
});

test('filters and summary counts stay inside the visible houses', () => {
  let roster = emptyRoster();
  roster = mustSave(roster, { groupLabel: 'River reunion', house: 'river', stayType: 'reunion', targetMonth: 8 }).roster;
  roster = mustSave(roster, { groupLabel: 'Ranch ski', house: 'ranch', stayType: 'ski_week', targetMonth: 12 }).roster;
  roster = mustSave(roster, {
    groupLabel: 'Both houses',
    house: 'together',
    stayType: 'wedding_family',
    targetMonth: 8,
    lastCheckoutIso: '2025-04-14',
  }).roster;
  roster = mustSave(roster, {
    groupLabel: 'Quiet house',
    house: 'lindon',
    stayType: 'other',
    targetMonth: '',
    lastCheckoutIso: '2026-01-02',
  }).roster;
  roster = mustSave(roster, {
    groupLabel: 'River team',
    house: 'river',
    stayType: 'corporate_retreat',
    targetMonth: 8,
    lastOutreachIso: TODAY,
  }).roster;

  const summary = rebookingSummary(roster, { todayIso: TODAY });
  assert.equal(summary.asOf, TODAY);
  assert.equal(summary.total, 5);
  assert.equal(summary.reach_out_now, 1);
  assert.equal(summary.upcoming, 1);
  assert.equal(summary.winback, 1);
  assert.equal(summary.unscheduled, 1);
  assert.equal(summary.recently_contacted, 1);
  assert.equal(
    summary.total,
    summary.reach_out_now + summary.upcoming + summary.recently_contacted + summary.winback + summary.unscheduled,
  );

  const hidden = rebookingSummary(roster, { todayIso: TODAY, hideLindon: true });
  assert.equal(hidden.total, 4);
  assert.equal(hidden.unscheduled, 0);
  assert.equal(listGroups(roster, { todayIso: TODAY, hideLindon: true }).some((group) => group.house === 'lindon'), false);
  assert.equal(listGroups(roster, { todayIso: TODAY, hideLindon: true, house: 'together' }).length, 1);
  assert.deepEqual(listGroups(roster, { todayIso: TODAY, hideLindon: true, house: 'lindon' }), []);

  const river = rebookingSummary(roster, { todayIso: TODAY, house: 'river' });
  assert.equal(river.total, 2);
  assert.equal(river.reach_out_now, 1);
  assert.equal(river.recently_contacted, 1);
  assert.equal(listGroups(roster, { todayIso: TODAY, stayType: 'ski_week' }).map((group) => group.groupLabel).join(), 'Ranch ski');
  assert.equal(listGroups(roster, { todayIso: TODAY, status: 'winback' }).length, 1);
  const ordered = listGroups(roster, { todayIso: TODAY }).map((group) => group.status);
  assert.ok(ordered.indexOf('reach_out_now') < ordered.indexOf('upcoming'));
  assert.deepEqual(listGroups(roster, { todayIso: TODAY, house: 'cabin' as 'river' }), []);
  assert.deepEqual(listGroups(roster, { todayIso: TODAY, stayType: 'party' as 'reunion' }), []);
  assert.deepEqual(listGroups(roster, { todayIso: TODAY, status: 'later' as 'winback' }), []);
});

test('partner mode hides Lindon and preserves it on save', () => {
  const store = memory();
  store.setItem(
    CRM_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      groups: [
        {
          id: 'repeat-lindon-1',
          house: 'lindon',
          stayType: 'reunion',
          groupLabel: 'Keep Lindon',
          targetMonth: 7,
          lastCheckoutIso: '2026-01-02',
          lastOutreachIso: '',
          typicalGuests: 4,
          contactChannel: 'email',
          notes: `gate note ${PHONE}`,
          updatedAt: AT,
        },
        { house: 'lindon', notes: 'partial-row' },
      ],
    }),
  );
  const partner = loadRoster(store, { hideLindon: true });
  assert.equal(partner.groups.length, 0);
  const added = mustSave(partner, { groupLabel: 'River week', house: 'river' }, { hideLindon: true });
  saveRoster(store, added.roster, { hideLindon: true });
  const raw = JSON.parse(store.raw() ?? '{}') as { groups: Array<Record<string, unknown>> };
  const lindon = raw.groups.filter((group) => group.house === 'lindon');
  assert.equal(lindon.length, 2);
  assert.equal(lindon.find((group) => group.id === 'repeat-lindon-1')?.notes, `gate note ${PHONE}`);
  assert.equal(lindon.find((group) => group.notes === 'partial-row')?.notes, 'partial-row');
  assert.equal(raw.groups.some((group) => group.house === 'river' && group.groupLabel === 'River week'), true);
  const riverGroup = added.group;
  const earlyInvite = composeReinvite(riverGroup, { hideLindon: true, todayIso: TODAY });
  assert.ok(earlyInvite);
  assert.equal(earlyInvite.body.includes(LINDON_URL), false);
  assert.equal(earlyInvite.galleryUrls.includes(LINDON_URL), false);

  saveRoster(
    store,
    {
      version: 1,
      groups: [
        ...added.roster.groups,
        {
          id: 'repeat-lindon-1',
          groupLabel: 'Changed',
          house: 'lindon',
          stayType: 'reunion',
          targetMonth: 7,
          lastCheckoutIso: '2026-01-02',
          lastOutreachIso: '',
          typicalGuests: 4,
          contactChannel: 'email',
          notes: 'replaced',
          updatedAt: AT,
        },
      ],
    },
    { hideLindon: true },
  );
  const after = JSON.parse(store.raw() ?? '{}') as { groups: Array<Record<string, unknown>> };
  assert.equal(after.groups.find((group) => group.id === 'repeat-lindon-1')?.groupLabel, 'Keep Lindon');
  assert.equal(after.groups.find((group) => group.id === 'repeat-lindon-1')?.notes, `gate note ${PHONE}`);

  const owner = loadRoster(store);
  const kept = owner.groups.find((group) => group.id === 'repeat-lindon-1');
  assert.ok(kept);
  assert.equal(kept?.groupLabel, 'Keep Lindon');
  assert.equal(kept?.notes.includes('801'), false);
  assert.equal(kept?.notes.includes('gate note'), true);
  const packet = `${rosterToCsv(owner, { hideLindon: true, todayIso: TODAY })}\n${rosterToJson(owner, { hideLindon: true, todayIso: TODAY })}`;
  assert.equal(packet.includes(LINDON_URL), false);
  assert.equal(packet.includes(PHONE), false);
  assert.equal(packet.includes('Keep Lindon'), false);
  assert.equal(composeReinvite(kept, { hideLindon: true, todayIso: TODAY }), null);
  const visible = owner.groups.find((group) => group.house === 'river');
  assert.ok(visible);
  assert.equal(visible.groupLabel, 'River week');
});

test('a colliding id does not overwrite a preserved Lindon row', () => {
  const store = memory();
  store.setItem(
    CRM_STORAGE_KEY,
    JSON.stringify({
      version: 1,
      groups: [
        {
          id: 'repeat-shared',
          house: 'lindon',
          stayType: 'other',
          groupLabel: 'Keep Lindon',
          targetMonth: 4,
          lastCheckoutIso: '2026-01-02',
          lastOutreachIso: '',
          typicalGuests: null,
          contactChannel: 'sms',
          notes: 'leave this row',
          updatedAt: AT,
        },
      ],
    }),
  );
  const river = mustSave(emptyRoster(), { id: 'repeat-shared', groupLabel: 'River week', house: 'river' });
  saveRoster(store, river.roster, { hideLindon: true });
  const raw = JSON.parse(store.raw() ?? '{}') as { groups: Array<{ id?: string; house?: string; groupLabel?: string }> };
  const lindon = raw.groups.find((group) => group.house === 'lindon');
  const moved = raw.groups.find((group) => group.house === 'river');
  assert.equal(lindon?.id, 'repeat-shared');
  assert.equal(lindon?.groupLabel, 'Keep Lindon');
  assert.notEqual(moved?.id, 'repeat-shared');
  assert.equal(moved?.groupLabel, 'River week');
});

test('storage failures and corrupt JSON stay safe', () => {
  const boom: RepeatStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadRoster(boom), emptyRoster());
  assert.doesNotThrow(() => saveRoster(boom, emptyRoster()));
  const store = memory();
  store.setItem(CRM_STORAGE_KEY, '{');
  assert.deepEqual(loadRoster(store), emptyRoster());
  const saved = mustSave(emptyRoster(), { groupLabel: 'Recovered' });
  saveRoster(store, saved.roster);
  assert.equal(loadRoster(store).groups[0]?.groupLabel, 'Recovered');
  const removed = removeGroup(saved.roster, saved.group.id);
  assert.equal(removed.groups.length, 0);
  const missing = markOutreachSent(emptyRoster(), 'repeat-river-9', { todayIso: TODAY, at: AT });
  assert.equal(missing.ok, false);
  if (!missing.ok) assert.equal(missing.reason, 'missing');
});

test('csv cells are formula-safe and json stays on the visible houses', () => {
  const saved = mustSave(emptyRoster(), {
    groupLabel: '=HYPERLINK("http://evil.test")',
    notes: 'They said "hello", and stayed.',
    house: 'ranch',
  });
  const csv = rosterToCsv(saved.roster, { todayIso: TODAY });
  assert.match(csv, /'=HYPERLINK\(""http:\/\/evil\.test""\)/);
  assert.match(csv, /They said ""hello"", and stayed\./);
  assert.match(csv, new RegExp(RANCH_URL.replace(/\//g, '\\/')));
  assert.equal(csv.includes(LINDON_URL), false);
  assert.equal(csv.split('\n')[0], rosterToCsv(emptyRoster(), { todayIso: TODAY }));
  const plus = mustSave(emptyRoster(), { groupLabel: '+Ada' });
  assert.match(rosterToCsv(plus.roster, { todayIso: TODAY }), /'\+Ada/);
  const at = mustSave(emptyRoster(), { groupLabel: '@SUM' });
  assert.match(rosterToCsv(at.roster, { todayIso: TODAY }), /'@SUM/);
  const json = JSON.parse(rosterToJson(saved.roster, { todayIso: TODAY })) as {
    version: number;
    asOf: string;
    summary: { total: number };
    groups: Array<{ galleryUrls: string[]; reinviteSubject: string; notes: string }>;
  };
  assert.equal(json.version, 1);
  assert.equal(json.asOf, TODAY);
  assert.equal(json.summary.total, 1);
  assert.deepEqual(json.groups[0]?.galleryUrls, [RANCH_URL]);
  assert.match(json.groups[0]?.reinviteSubject ?? '', /Ranch House/);
  assert.equal(JSON.stringify(json).includes('$'), false);
  assert.equal(JSON.stringify(json).includes(LINDON_URL), false);
});

test('re-invites stay honest for every house and stay type', () => {
  const benefits = ['no third-party platform fee', 'guest service fee', 'no card', '30 minutes', 'Brandon', 'Stephanie', 'Nora', 'does not confirm'];
  for (const house of ['river', 'ranch', 'lindon', 'together'] as const) {
    for (const stayType of STAY_TYPES) {
      const saved = mustSave(emptyRoster(), {
        house,
        stayType,
        groupLabel: 'Canyon reunion',
        targetMonth: house === 'lindon' ? 9 : 8,
      });
      const invite = composeReinvite(saved.group, { todayIso: TODAY });
      assert.ok(invite, `${house} ${stayType}`);
      if (!invite) continue;
      const text = `${invite.subject}\n${invite.body}`;
      assert.deepEqual(reinviteSafetyIssues(text), [], `${house} ${stayType} ${reinviteSafetyIssues(text).join(',')}`);
      for (const benefit of benefits) assert.equal(text.includes(benefit), true, `${house} ${stayType} ${benefit}`);
      assert.equal(/https?:/.test(invite.subject), false);
      const urls = invite.body.match(/https?:\/\/\S+/g) ?? [];
      assert.deepEqual(urls, [...invite.galleryUrls]);
      assert.equal(formatReinvite(invite).startsWith(`Subject: ${invite.subject}`), true);
      if (house === 'together') {
        assert.deepEqual(invite.galleryUrls, [RIVER_URL, RANCH_URL]);
        assert.equal(invite.body.includes(LINDON_URL), false);
        const together = togetherLine();
        assert.ok(together);
        assert.equal(invite.body.includes(together ?? ''), true);
      } else {
        assert.deepEqual(invite.galleryUrls, [house === 'river' ? RIVER_URL : house === 'ranch' ? RANCH_URL : LINDON_URL]);
        const sleeps = sleepsLine(house);
        assert.ok(sleeps);
        assert.equal(invite.body.includes(sleeps ?? ''), true);
        assert.equal(invite.body.includes(houseProfile(house).tagline), true);
      }
    }
  }
  const reunion = composeReinvite(mustSave(emptyRoster(), { stayType: 'reunion', house: 'river' }).group, { todayIso: TODAY });
  assert.ok(reunion);
  assert.equal(reunion?.body.includes('Sundance'), false);
  assert.match(reunion?.body ?? '', /August is the month/);
  assert.match(reunion?.body ?? '', /2026-01-02/);
  assert.match(reunion?.body ?? '', /Hello, Canyon reunion\./);
  const ski = composeReinvite(mustSave(emptyRoster(), { stayType: 'ski_week', house: 'river' }).group, { todayIso: TODAY });
  assert.match(ski?.body ?? '', /Sundance/);
  const ranchSki = composeReinvite(mustSave(emptyRoster(), { stayType: 'ski_week', house: 'ranch' }).group, { todayIso: TODAY });
  assert.equal(ranchSki?.body.includes('Sundance'), false);
  const lindonSki = composeReinvite(mustSave(emptyRoster(), { stayType: 'ski_week', house: 'lindon', targetMonth: 9 }).group, {
    todayIso: TODAY,
  });
  assert.match(lindonSki?.body ?? '', /Sundance/);
  const lindonReunion = composeReinvite(
    mustSave(emptyRoster(), { stayType: 'reunion', house: 'lindon', targetMonth: 9 }).group,
    { todayIso: TODAY },
  );
  assert.equal(lindonReunion?.body.includes('Sundance'), false);
});

test('a risky group name stays out of the re-invite', () => {
  const saved = mustSave(emptyRoster(), { groupLabel: 'Book now please', notes: `Door code is 4455. Call ${PHONE}.` });
  const invite = composeReinvite(saved.group, { todayIso: TODAY });
  assert.ok(invite);
  const text = formatReinvite(invite);
  assert.equal(text.includes('Book now'), false);
  assert.equal(text.includes('4455'), false);
  assert.equal(text.includes('801'), false);
  assert.match(text, /^Subject: Another reunion at /);
  assert.match(invite?.body ?? '', /^Hello\./);
  const priced = mustSave(emptyRoster(), { groupLabel: 'Canyon 20% off', notes: 'Budget $400.' });
  assert.equal(priced.group.groupLabel.includes('%'), false);
  assert.equal(priced.group.notes.includes('$'), false);
  const pricedInvite = composeReinvite(priced.group, { todayIso: TODAY });
  assert.equal(`${pricedInvite?.subject ?? ''}\n${pricedInvite?.body ?? ''}`.includes('%'), false);
  assert.equal(`${pricedInvite?.subject ?? ''}\n${pricedInvite?.body ?? ''}`.includes('$'), false);
});

test('mark outreach sent today moves the group to recently contacted', () => {
  const saved = mustSave(emptyRoster());
  assert.equal(rebookingStatus(saved.group, TODAY), 'reach_out_now');
  const marked = markOutreachSent(saved.roster, saved.group.id, { todayIso: TODAY, at: AT });
  assert.equal(marked.ok, true);
  if (!marked.ok) return;
  assert.equal(marked.group.lastOutreachIso, TODAY);
  assert.equal(marked.group.updatedAt, AT);
  assert.equal(rebookingStatus(marked.group, TODAY), 'recently_contacted');
  assert.equal(marked.roster.groups.length, 1);
  const hidden = markOutreachSent(
    mustSave(emptyRoster(), { house: 'lindon', groupLabel: 'Quiet house', targetMonth: 9 }).roster,
    'repeat-lindon-1',
    { hideLindon: true, todayIso: TODAY },
  );
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
});

test('remove drops one group and leaves the rest', () => {
  const first = mustSave(emptyRoster(), { groupLabel: 'River reunion' });
  const second = mustSave(first.roster, { groupLabel: 'Ranch ski', house: 'ranch', stayType: 'ski_week', targetMonth: 12 });
  const removed = removeGroup(second.roster, first.group.id);
  assert.deepEqual(removed.groups.map((group) => group.groupLabel), ['Ranch ski']);
  const lindon = mustSave(second.roster, { groupLabel: 'Quiet house', house: 'lindon', targetMonth: 9 });
  const partnerRemove = removeGroup(lindon.roster, lindon.group.id, { hideLindon: true });
  assert.equal(partnerRemove.groups.some((group) => group.house === 'lindon'), false);
  assert.equal(partnerRemove.groups.some((group) => group.groupLabel === 'River reunion'), true);
  const ownerRemove = removeGroup(lindon.roster, lindon.group.id);
  assert.equal(ownerRemove.groups.some((group) => group.id === lindon.group.id), false);
});

test('refusal copy covers every reason', () => {
  const seen = new Set<string>();
  for (const reason of REPEAT_REFUSALS) {
    const message = refusalMessage(reason);
    assert.equal(message.length > 0, true, reason);
    assert.equal(seen.has(message), false, message);
    seen.add(message);
    assert.equal(message.includes('$'), false);
    assert.equal(message.includes('%'), false);
    assert.doesNotMatch(message, /801|book now|pay now/i);
  }
  assert.equal(REPEAT_REFUSALS.length, 10);
});
