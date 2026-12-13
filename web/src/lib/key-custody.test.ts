import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { KeyCustodyDesk } from '../components/KeyCustodyDesk.tsx';
import { addDays } from './market/dates.ts';
import {
  KEY_AUDIT_WINDOW_DAYS,
  KEY_CUSTODY_STORAGE_KEY,
  applyKeyPack,
  buildKeyAuditBrief,
  checkOutKey,
  emptyKeyCustody,
  exportKeysCsv,
  exportKeysJson,
  flagKeyMissing,
  keyAmenityForbidden,
  keyPack,
  keyReadiness,
  keyTextHasSecret,
  keyTextViolations,
  loadKeyCustody,
  removeKeyAsset,
  returnKeyToSafe,
  saveKeyAsset,
  saveKeyCustody,
  scrubKeyText,
  verifyKeyToday,
  type KeyAsset,
  type KeyPackResult,
  type KeyResult,
  type KeyStore,
} from './key-custody.ts';

const TODAY = '2026-12-12';
const PHONE = '801-555-0148';

const deskSource = readFileSync(new URL('../components/KeyCustodyDesk.tsx', import.meta.url), 'utf8');
const libSource = readFileSync(new URL('./key-custody.ts', import.meta.url), 'utf8');

function memory(initial?: string): KeyStore & { raw(): string | null } {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(KEY_CUSTODY_STORAGE_KEY, initial);
  return {
    getItem(key: string) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
    raw() {
      return data.get(KEY_CUSTODY_STORAGE_KEY) ?? null;
    },
  };
}

function must(result: KeyResult): { assets: KeyAsset[]; id: string } {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected a saved key');
  return result;
}

function mustPack(result: KeyPackResult): { assets: KeyAsset[]; id: string; added: number } {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected a key pack');
  return result;
}

test('the desk starts empty', () => {
  assert.deepEqual(emptyKeyCustody(), []);
  assert.equal(KEY_AUDIT_WINDOW_DAYS, 90);
  assert.equal(KEY_CUSTODY_STORAGE_KEY, 'uml-key-custody-v1');
  assert.deepEqual(loadKeyCustody(memory()), []);
  assert.deepEqual(loadKeyCustody(memory('')), []);
});

test('starter packs match the houses and stay blank', () => {
  const river = keyPack('river');
  const ranch = keyPack('ranch');
  const lindon = keyPack('lindon');
  assert.equal(river.length, 6);
  assert.equal(ranch.length, 5);
  assert.equal(lindon.length, 4);

  const riverText = river.map((asset) => asset.label).join('\n');
  assert.match(riverText, /Main Lodge physical backup key/);
  assert.match(riverText, /Recreation Wing physical backup key/);
  assert.match(riverText, /Heated game garage remote and door key/);
  assert.match(riverText, /Hot tub cover lock key/);
  assert.match(riverText, /Barrel sauna and exterior mechanical shed key/);
  assert.equal(river.some((asset) => asset.kind === 'spa_cover_key'), true);
  assert.equal(river.some((asset) => asset.kind === 'shed_mechanical_key' && /sauna/i.test(asset.label)), true);
  assert.doesNotMatch(riverText, /fenced yard|pool table/i);

  const ranchText = ranch.map((asset) => asset.label).join('\n');
  assert.match(ranchText, /Main House physical backup key/);
  assert.match(ranchText, /Detached casita physical backup key/);
  assert.match(ranchText, /Pergola hot tub cover lock key/);
  assert.match(ranchText, /Utility and grounds storage key/);
  assert.equal(ranch.some((asset) => asset.kind === 'spa_cover_key'), true);
  assert.doesNotMatch(ranchText, /sauna|septic|ev charger|riverfront|river frontage/i);

  const lindonText = lindon.map((asset) => asset.label).join('\n');
  assert.match(lindonText, /Main entry physical backup key/);
  assert.match(lindonText, /Garage door remote and backup key/);
  assert.match(lindonText, /Mailbox key/);
  assert.equal(lindon.some((asset) => asset.kind === 'garage_remote'), true);
  assert.equal(lindon.some((asset) => asset.kind === 'mailbox_key'), true);
  assert.equal(lindon.some((asset) => asset.kind === 'spa_cover_key'), false);
  assert.doesNotMatch(lindonText, /hot tub|sauna|septic|ev charger/i);

  for (const asset of [...river, ...ranch, ...lindon]) {
    assert.equal(asset.custodyStatus, 'in_owner_safe');
    assert.equal(asset.holderLabel, '');
    assert.equal(asset.dueBackIso, '');
    assert.equal(asset.lastVerifiedIso, '');
    assert.equal(asset.note, '');
    assert.equal(scrubKeyText(asset.label), asset.label);
    assert.equal(keyReadiness(asset, TODAY), 'audit_due');
  }
});

test('packs are idempotent and a hidden session cannot load Lindon', () => {
  const once = mustPack(applyKeyPack([], 'river', { todayIso: TODAY }));
  assert.equal(once.added, 6);
  const id = once.assets.find((asset) => asset.label.includes('Main Lodge'))?.id ?? '';
  const checked = must(
    checkOutKey(
      once.assets,
      id,
      { role: 'cleaner', holderLabel: 'Turnover crew', dueBackIso: addDays(TODAY, 2) },
      { todayIso: TODAY },
    ),
  );
  const twice = mustPack(applyKeyPack(checked.assets, 'river', { todayIso: TODAY }));
  assert.equal(twice.added, 0);
  assert.equal(twice.assets.length, 6);
  assert.equal(twice.assets.find((asset) => asset.id === id)?.custodyStatus, 'checked_out_cleaner');

  const hidden = applyKeyPack(twice.assets, 'lindon', { hideLindon: true, todayIso: TODAY });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
  assert.equal(hidden.added, 0);
  assert.equal(hidden.assets.some((asset) => asset.house === 'lindon'), false);
});

test('spa cover keys and cross-house amenity text are refused', () => {
  const spa = saveKeyAsset([], { house: 'lindon', kind: 'spa_cover_key', label: 'Cover key' });
  assert.equal(spa.ok, false);
  if (!spa.ok) assert.equal(spa.reason, 'amenity');
  assert.deepEqual(spa.assets, []);

  const tub = saveKeyAsset([], { house: 'lindon', kind: 'entry_backup_key', label: 'Hot-tub gate key' });
  assert.equal(tub.ok, false);
  if (!tub.ok) assert.equal(tub.reason, 'amenity');

  const sauna = saveKeyAsset([], { house: 'lindon', kind: 'shed_mechanical_key', label: 'Barrel sauna shed key' });
  assert.equal(sauna.ok, false);
  if (!sauna.ok) assert.equal(sauna.reason, 'amenity');

  const ranchSauna = saveKeyAsset([], { house: 'ranch', kind: 'shed_mechanical_key', label: 'Sauna shed key' });
  assert.equal(ranchSauna.ok, false);
  if (!ranchSauna.ok) assert.equal(ranchSauna.reason, 'amenity');

  const septic = saveKeyAsset([], { house: 'ranch', kind: 'shed_mechanical_key', label: 'Septic lid key' });
  assert.equal(septic.ok, false);
  const ev = saveKeyAsset([], { house: 'lindon', kind: 'shed_mechanical_key', label: 'EV charger closet key' });
  assert.equal(ev.ok, false);
  const front = saveKeyAsset([], { house: 'ranch', kind: 'entry_backup_key', label: 'Riverfront gate key' });
  assert.equal(front.ok, false);
  const yard = saveKeyAsset([], { house: 'river', kind: 'shed_mechanical_key', label: 'Fenced yard gate key' });
  assert.equal(yard.ok, false);
  const table = saveKeyAsset([], { house: 'river', kind: 'entry_backup_key', label: 'Pool table room key' });
  assert.equal(table.ok, false);

  const riverTub = must(
    saveKeyAsset([], { house: 'river', kind: 'spa_cover_key', label: 'Hot tub cover lock key' }, { todayIso: TODAY }),
  );
  assert.equal(riverTub.assets[0]?.kind, 'spa_cover_key');
  const ranchTub = must(
    saveKeyAsset([], { house: 'ranch', kind: 'spa_cover_key', label: 'Pergola hot tub cover lock key' }, { todayIso: TODAY }),
  );
  assert.match(ranchTub.assets[0]?.label ?? '', /hot tub/i);
  const ranchYard = must(
    saveKeyAsset([], { house: 'ranch', kind: 'shed_mechanical_key', label: 'Fenced yard gate key' }, { todayIso: TODAY }),
  );
  assert.match(ranchYard.assets[0]?.label ?? '', /Fenced yard/);
  assert.equal(keyAmenityForbidden('lindon', 'hot tub'), true);
  assert.equal(keyAmenityForbidden('ranch', 'sauna'), true);
  assert.equal(keyAmenityForbidden('river', 'barrel sauna'), false);
});

test('audit readiness uses UTC day thresholds', () => {
  const accounted = must(
    saveKeyAsset(
      [],
      {
        house: 'river',
        kind: 'entry_backup_key',
        label: 'Main Lodge physical backup key',
        lastVerifiedIso: TODAY,
      },
      { todayIso: TODAY },
    ),
  );
  assert.equal(keyReadiness(accounted.assets[0]!, TODAY), 'accounted_for');

  const edge = must(
    saveKeyAsset(
      [],
      {
        house: 'ranch',
        kind: 'entry_backup_key',
        label: 'Main House physical backup key',
        lastVerifiedIso: addDays(TODAY, -90),
      },
      { todayIso: TODAY },
    ),
  );
  assert.equal(keyReadiness(edge.assets[0]!, TODAY), 'accounted_for');

  const stale = must(
    saveKeyAsset(
      [],
      {
        house: 'river',
        kind: 'entry_backup_key',
        label: 'Recreation Wing physical backup key',
        lastVerifiedIso: addDays(TODAY, -91),
      },
      { todayIso: TODAY },
    ),
  );
  assert.equal(keyReadiness(stale.assets[0]!, TODAY), 'audit_due');

  const blank = mustPack(applyKeyPack([], 'lindon', { todayIso: TODAY }));
  const mailbox = blank.assets.find((asset) => asset.kind === 'mailbox_key');
  assert.ok(mailbox);
  assert.equal(keyReadiness(mailbox, TODAY), 'audit_due');
  const verified = must(verifyKeyToday(blank.assets, mailbox.id, { todayIso: TODAY }));
  assert.equal(keyReadiness(verified.assets.find((asset) => asset.id === mailbox.id)!, TODAY), 'accounted_for');
  const missing = must(flagKeyMissing(verified.assets, mailbox.id, { todayIso: TODAY }));
  assert.equal(missing.assets.find((asset) => asset.id === mailbox.id)?.custodyStatus, 'missing_rekey_needed');
  assert.equal(keyReadiness(missing.assets.find((asset) => asset.id === mailbox.id)!, TODAY), 'rekey_alert');

  const overdue = must(
    checkOutKey(
      accounted.assets,
      accounted.id,
      { role: 'vendor', holderLabel: 'Filter vendor', dueBackIso: addDays(TODAY, -1) },
      { todayIso: TODAY },
    ),
  );
  assert.equal(overdue.assets[0]?.custodyStatus, 'checked_out_vendor');
  assert.equal(keyReadiness(overdue.assets[0]!, TODAY), 'return_overdue');

  const dueToday = must(
    checkOutKey(
      accounted.assets,
      accounted.id,
      { role: 'cleaner', holderLabel: 'Turnover crew', dueBackIso: TODAY },
      { todayIso: TODAY },
    ),
  );
  assert.equal(keyReadiness(dueToday.assets[0]!, TODAY), 'accounted_for');

  const returned = must(returnKeyToSafe(dueToday.assets, dueToday.id, { todayIso: TODAY }));
  assert.equal(returned.assets[0]?.custodyStatus, 'in_owner_safe');
  assert.equal(returned.assets[0]?.holderLabel, '');
  assert.equal(returned.assets[0]?.dueBackIso, '');
  assert.equal(returned.assets[0]?.lastVerifiedIso, TODAY);
  assert.equal(keyReadiness(returned.assets[0]!, TODAY), 'accounted_for');

  const lockbox = must(
    saveKeyAsset(
      [],
      {
        house: 'river',
        kind: 'garage_remote',
        label: 'Heated game garage remote and door key',
        custodyStatus: 'on_site_lockbox',
        dueBackIso: addDays(TODAY, -3),
        lastVerifiedIso: TODAY,
      },
      { todayIso: TODAY },
    ),
  );
  assert.equal(keyReadiness(lockbox.assets[0]!, TODAY), 'accounted_for');

  const openEnded: KeyAsset = {
    id: 'river-open-checkout',
    house: 'river',
    kind: 'entry_backup_key',
    label: 'Main Lodge physical backup key',
    custodyStatus: 'checked_out_cleaner',
    holderLabel: 'Turnover crew',
    dueBackIso: '',
    lastVerifiedIso: TODAY,
    note: '',
  };
  assert.equal(keyReadiness(openEnded, TODAY), 'accounted_for');

  const removed = must(removeKeyAsset(returned.assets, returned.id, { todayIso: TODAY }));
  assert.deepEqual(removed.assets, []);
});

test('codes, PINs, phones, prices, and booking lines are scrubbed', () => {
  const messy = [
    'Door code 4491.',
    'Lockbox PIN 5521.',
    'wifi password SummitGuest.',
    'bitting 31425.',
    'SSN 123-45-6789.',
    'card 4111 1111 1111 1111.',
    `Call ${PHONE} or owner@example.com.`,
    'Rekey $450.',
    'Book now.',
    'Instantly book.',
    'pay now.',
    'We will charge.',
  ].join(' ');
  assert.ok(keyTextViolations(messy).includes('phone'));
  assert.ok(keyTextViolations(messy).includes('email'));
  assert.ok(keyTextViolations(messy).includes('price'));
  assert.ok(keyTextViolations(messy).includes('booking'));
  assert.ok(keyTextViolations(messy).includes('code'));
  assert.ok(keyTextViolations(messy).includes('pin'));
  assert.ok(keyTextViolations(messy).includes('wifi'));
  assert.ok(keyTextViolations(messy).includes('bitting'));
  assert.ok(keyTextViolations(messy).includes('ssn'));
  assert.ok(keyTextViolations(messy).includes('card'));
  assert.equal(keyTextHasSecret(messy), true);

  const cleaned = scrubKeyText(`Main Lodge backup. ${messy}`);
  assert.equal(keyTextHasSecret(cleaned), false);
  assert.deepEqual(keyTextViolations(cleaned), []);
  assert.match(cleaned, /Main Lodge/);
  assert.doesNotMatch(cleaned, /4491|5521|SummitGuest|31425|123-45-6789|4111|801-|owner@example|450|Book now|Instantly book|pay now|charge/i);

  assert.equal(scrubKeyText('Book now'), '');
  assert.equal(scrubKeyText('We will charge'), '');
  assert.doesNotMatch(scrubKeyText(`Crew ${PHONE}`), /801/);
  assert.doesNotMatch(scrubKeyText('Rekey $450 today'), /\$|450/);

  const saved = must(
    saveKeyAsset(
      [],
      {
        house: 'river',
        kind: 'entry_backup_key',
        label: 'Book now Main Lodge physical backup key',
        holderLabel: `Crew ${PHONE}`,
        note: 'Rekey quote $450. Instantly book. pay now.',
      },
      { todayIso: TODAY },
    ),
  );
  assert.equal(saved.assets[0]?.label, 'Main Lodge physical backup key');
  assert.equal(saved.assets[0]?.holderLabel, 'Crew');
  assert.doesNotMatch(`${saved.assets[0]?.note}`, /\$|450|book|pay now/i);
  const refused = saveKeyAsset([], { house: 'river', kind: 'entry_backup_key', label: 'Book now' });
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.equal(refused.reason, 'secret');
});

test('a hidden session keeps stored Lindon rows and exports omit them', () => {
  const store = memory();
  const lindon = mustPack(applyKeyPack([], 'lindon', { todayIso: TODAY }));
  saveKeyCustody(store, lindon.assets);
  const raw = JSON.parse(store.raw() ?? '{}') as { assets: Array<Record<string, unknown>> };
  assert.equal(raw.assets.length, 4);
  raw.assets[0]!.ownerMark = 'keep';
  store.setItem(KEY_CUSTODY_STORAGE_KEY, JSON.stringify(raw));

  const partner = loadKeyCustody(store, { hideLindon: true });
  assert.equal(partner.some((asset) => asset.house === 'lindon'), false);
  const packed = mustPack(applyKeyPack(partner, 'river', { hideLindon: true, todayIso: TODAY }));
  saveKeyCustody(store, packed.assets, { hideLindon: true });

  const again = JSON.parse(store.raw() ?? '{}') as { assets: Array<Record<string, unknown>> };
  const kept = again.assets.filter((asset) => asset.house === 'lindon');
  assert.equal(kept.length, 4);
  assert.equal(kept.some((asset) => asset.ownerMark === 'keep'), true);
  assert.equal(again.assets.some((asset) => asset.house === 'river'), true);
  assert.equal(loadKeyCustody(store).some((asset) => asset.house === 'lindon'), true);

  const csv = exportKeysCsv(packed.assets, { hideLindon: true, todayIso: TODAY });
  const json = exportKeysJson(packed.assets, { hideLindon: true, todayIso: TODAY });
  const brief = buildKeyAuditBrief(packed.assets, { hideLindon: true, todayIso: TODAY });
  assert.doesNotMatch(csv, /lindon/i);
  assert.doesNotMatch(json, /lindon/i);
  assert.doesNotMatch(brief, /Lindon|Mailbox key/);
  assert.match(brief, /Hot tub cover lock key/);
  assert.match(brief, /Barrel sauna/);
  assert.equal(JSON.parse(json).partnerView, true);

  const ownerBrief = buildKeyAuditBrief(
    mustPack(applyKeyPack(lindon.assets, 'ranch', { todayIso: TODAY })).assets,
    { todayIso: TODAY },
  );
  assert.match(ownerBrief, /Mailbox key/);
  assert.match(ownerBrief, /Detached casita/);
  assert.match(ownerBrief, /Pergola hot tub/);
});

test('CSV cells are formula-safe and corrupt storage does not wipe a hidden house', () => {
  const formula = must(
    saveKeyAsset(
      [],
      {
        house: 'river',
        kind: 'entry_backup_key',
        label: '=HYPERLINK("http://evil")',
        note: 'say "hi", then turn',
      },
      { todayIso: TODAY },
    ),
  );
  const withLindon = must(
    saveKeyAsset(formula.assets, { house: 'lindon', kind: 'mailbox_key', label: 'Mailbox key' }, { todayIso: TODAY }),
  );
  const csv = exportKeysCsv(withLindon.assets, { hideLindon: true, todayIso: TODAY });
  assert.match(csv, /^id,house,house_label,kind,kind_label,label,custody_status,status_label,readiness,readiness_label,holder,due_back,last_verified,note\n/);
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/evil""\)"/);
  assert.match(csv, /"say ""hi"", then turn"/);
  assert.doesNotMatch(csv, /lindon/i);
  const comma = must(
    saveKeyAsset([], { house: 'ranch', kind: 'entry_backup_key', label: 'Main, spare key' }, { todayIso: TODAY }),
  );
  assert.match(exportKeysCsv(comma.assets, { todayIso: TODAY }), /"Main, spare key"/);

  const corrupt = memory('{');
  assert.deepEqual(loadKeyCustody(corrupt), []);
  saveKeyCustody(corrupt, formula.assets, { hideLindon: true });
  assert.equal(corrupt.raw(), '{');
  assert.deepEqual(loadKeyCustody(memory('not json')), []);
  assert.deepEqual(loadKeyCustody(memory('{"version":1,"assets":{"no":true}}')), []);
  const mixed = memory(
    JSON.stringify({
      version: 1,
      assets: [
        {
          id: 'river-main-lodge-backup',
          house: 'river',
          kind: 'entry_backup_key',
          label: 'Main Lodge physical backup key',
          custodyStatus: 'in_owner_safe',
          holderLabel: '',
          dueBackIso: '',
          lastVerifiedIso: '',
          note: '',
        },
        { id: 'bad', house: 'nope' },
      ],
    }),
  );
  assert.equal(loadKeyCustody(mixed).length, 1);

  const throwing: KeyStore = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  assert.deepEqual(loadKeyCustody(throwing), []);
  assert.doesNotThrow(() => saveKeyCustody(throwing, []));
  assert.doesNotThrow(() => saveKeyCustody(throwing, [], { hideLindon: true }));
});

test('the desk renders for an owner and a hidden session', () => {
  const bare = deskSource.replace(/\$\{/g, '');
  assert.equal(bare.includes('$'), false);
  assert.match(deskSource, /data-bot="key-custody-desk"/);
  assert.match(deskSource, /prefers-reduced-motion/);
  assert.match(deskSource, /:focus-visible/);
  assert.match(deskSource, /--uml-gold/);
  assert.match(deskSource, /--uml-glacier/);
  assert.match(deskSource, /--uml-ink/);
  assert.match(deskSource, /\.select\(\)/);
  assert.match(deskSource, /navigator\.clipboard\?\.writeText/);
  assert.match(deskSource, /saveKeyCustody\(window\.localStorage/);
  assert.match(deskSource, /export type KeyCustodyDeskProps/);
  assert.match(deskSource, /export function KeyCustodyDesk/);
  assert.match(deskSource, /hideLindon\?: boolean/);
  assert.match(deskSource, /todayIso\?: string/);
  assert.doesNotMatch(deskSource, /801-|Book now|Instantly book|pay now|door\s*code|password/i);
  assert.doesNotMatch(`${libSource}\n${deskSource}`, /partner spend|construction split|contribution|50\/50|management fee/i);
  assert.doesNotMatch(libSource, /\bwindow\b|\bdocument\b|\blocalStorage\b/);

  const owner = renderToStaticMarkup(createElement(KeyCustodyDesk, { todayIso: TODAY }));
  assert.match(owner, /data-bot="key-custody-desk"/);
  assert.match(owner, /data-hide-lindon="no"/);
  assert.match(owner, /data-empty="yes"/);
  assert.match(owner, /role="img"/);
  assert.match(owner, /<title>/);
  assert.match(owner, /var\(--uml-gold\)/);
  assert.match(owner, /var\(--uml-glacier\)/);
  assert.match(owner, /Per-house key custody/);
  assert.match(owner, /Load River starter pack/);
  assert.match(owner, /Load Ranch starter pack/);
  assert.match(owner, /Load Lindon starter pack/);
  assert.match(owner, /Rekey Alerts/);
  assert.match(owner, /Overdue Return/);
  assert.match(owner, /Needs 90d Audit/);
  assert.match(owner, /Accounted For/);
  assert.match(owner, /Copy Security &amp; Rekey Audit Brief|Copy Security & Rekey Audit Brief/);
  assert.match(owner, /Download CSV/);
  assert.match(owner, /Hot tub cover lock key/);
  assert.match(owner, /Barrel sauna and exterior mechanical shed key/);
  assert.match(owner, /Recreation Wing physical backup key/);
  assert.match(owner, /Heated game garage remote and door key/);
  assert.match(owner, /Detached casita physical backup key/);
  assert.match(owner, /Pergola hot tub cover lock key/);
  assert.match(owner, /Mailbox key/);
  assert.match(owner, /Main entry physical backup key/);
  assert.match(owner, /data-house="lindon"/);
  assert.equal((owner.match(/data-bot="key-custody-bar"/g) ?? []).length, 3);
  assert.doesNotMatch(owner, /fenced yard|pool table/i);
  assert.doesNotMatch(owner, /801-|Book now|Instantly book|pay now|\$\d|password|door code/i);

  const partner = renderToStaticMarkup(createElement(KeyCustodyDesk, { hideLindon: true, todayIso: TODAY }));
  assert.match(partner, /data-hide-lindon="yes"/);
  assert.match(partner, /data-houses="river,ranch"/);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.match(partner, /Hot tub cover lock key/);
  assert.match(partner, /Barrel sauna/);
  assert.match(partner, /Detached casita/);
  assert.match(partner, /Pergola hot tub/);
  assert.doesNotMatch(partner, /Lindon/);
  assert.doesNotMatch(partner, /data-house="lindon"/);
  assert.doesNotMatch(partner, /Load Lindon starter pack/);
  assert.equal((partner.match(/data-bot="key-custody-bar"/g) ?? []).length, 2);
  assert.doesNotMatch(partner, /fenced yard|pool table|801-|Book now|\$\d/i);
});
