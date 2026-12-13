import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ShutoffVaultDesk } from '../components/ShutoffVaultDesk.tsx';
import {
  SHUTOFF_STORAGE_KEY,
  VERIFY_WINDOW_DAYS,
  addCustomShutoff,
  applyHouseStarters,
  buildShutoffEmergencyCard,
  deleteCustomShutoff,
  emptyShutoffVault,
  escapeCsvCell,
  exportShutoffsCsv,
  exportShutoffsJson,
  houseReadiness,
  loadShutoffVault,
  markShutoffVerified,
  saveShutoffVault,
  scrubShutoffText,
  shutoffStatus,
  shutoffStarters,
  summarizeShutoffs,
  updateShutoffPoint,
  type ShutoffStore,
  type ShutoffVault,
  type ShutoffWriteResult,
} from './shutoff-vault.ts';

const DAY = '2026-12-12';
const PLACE = 'East mechanical closet behind water heater';

const deskSource = readFileSync(new URL('../components/ShutoffVaultDesk.tsx', import.meta.url), 'utf8');

function memory(initial?: string): ShutoffStore & { raw(): string | null } {
  const mem = new Map<string, string>();
  if (initial != null) mem.set(SHUTOFF_STORAGE_KEY, initial);
  return {
    getItem(key) {
      return mem.get(key) ?? null;
    },
    setItem(key, value) {
      mem.set(key, value);
    },
    raw() {
      return mem.get(SHUTOFF_STORAGE_KEY) ?? null;
    },
  };
}

function must(result: ShutoffWriteResult): ShutoffVault {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error('expected the shutoff vault to save');
  return result.vault;
}

function shiftDay(iso: string, days: number): string {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function labels(house: 'river' | 'ranch' | 'lindon'): string[] {
  return shutoffStarters({ house }).map((starter) => starter.label);
}

test('river starters name the canyon systems and stay unmapped', () => {
  const starters = shutoffStarters({ house: 'river' });
  const text = labels('river').join('\n');
  assert.equal(starters.length, 12);
  assert.equal(starters.filter((starter) => /EV charger/.test(starter.label)).length, 3);
  assert.match(text, /Barrel sauna dedicated breaker/);
  assert.match(text, /Hot tub GFCI disconnect/);
  assert.match(text, /Septic tank lid and cleanout cap/);
  assert.match(text, /Canyon snow-melt and heat-tape breaker/);
  assert.match(text, /Heated game garage heater disconnect/);
  assert.match(text, /Exterior frost-free hose bibs/);
  assert.match(text, /Propane and gas shutoff/);
  assert.doesNotMatch(text, /fenced yard/i);
  assert.equal(starters.every((starter) => starter.house === 'river'), true);
  const vault = must(applyHouseStarters(emptyShutoffVault(), { todayIso: DAY, house: 'river' }));
  assert.equal(vault.points.length, 12);
  for (const point of vault.points) {
    assert.equal(point.locationNote, '');
    assert.equal(point.toolNeeded, '');
    assert.equal(point.labelTagInstalled, false);
    assert.equal(point.photoLogged, false);
    assert.equal(point.lastVerifiedIso, null);
    assert.equal(shutoffStatus(point, DAY), 'unmapped');
  }
  const again = must(applyHouseStarters(vault, { todayIso: DAY, house: 'river' }));
  assert.equal(again.points.length, 12);
  const septic = vault.points.find((point) => point.id === 'river-septic');
  assert.equal(septic?.category, 'septic_drain');
  assert.equal(vault.points.find((point) => point.id === 'river-sauna')?.category, 'spa_sauna');
  assert.equal(vault.points.filter((point) => point.category === 'electrical' && /EV charger/.test(point.label)).length, 3);
});

test('ranch starters keep the casita and pergola hot tub, and leave out canyon systems', () => {
  const text = labels('ranch').join('\n');
  assert.equal(shutoffStarters({ house: 'ranch' }).length, 7);
  assert.match(text, /Detached casita subpanel/);
  assert.match(text, /Pergola hot tub GFCI disconnect/);
  assert.match(text, /Irrigation manifold shutoff/);
  assert.match(text, /Game room and HVAC disconnect/);
  assert.doesNotMatch(text, /sauna|septic|EV charger|riverfront|river frontage|fenced yard/i);
  const vault = must(applyHouseStarters(emptyShutoffVault(), { house: 'ranch' }));
  assert.equal(vault.points.some((point) => point.category === 'septic_drain' || point.category === 'spa_sauna' && /sauna/i.test(point.label)), false);
  assert.equal(vault.points.find((point) => point.id === 'ranch-hot-tub')?.category, 'spa_sauna');
  assert.equal(vault.points.find((point) => point.id === 'ranch-casita')?.category, 'electrical');
});

test('lindon starters name city water, gas, the fireplace, and the grill', () => {
  const text = labels('lindon').join('\n');
  assert.equal(shutoffStarters({ house: 'lindon' }).length, 7);
  assert.match(text, /Municipal water shutoff and meter curb key/);
  assert.match(text, /Natural gas meter valve/);
  assert.match(text, /Stone fireplace gas and damper control/);
  assert.match(text, /Outdoor grill shutoff valve/);
  assert.match(text, /Furnace and HVAC disconnect/);
  assert.match(text, /Yard irrigation shutoff/);
  assert.doesNotMatch(text, /hot tub|sauna|septic|EV charger/i);
  const vault = must(applyHouseStarters(emptyShutoffVault(), { house: 'lindon' }));
  assert.equal(vault.points.some((point) => point.category === 'spa_sauna' || point.category === 'septic_drain'), false);
  assert.equal(vault.points.find((point) => point.id === 'lindon-fireplace')?.category, 'gas');
  assert.equal(vault.points.find((point) => point.id === 'lindon-water')?.category, 'water');
});

test('a mapped spot needs a check, stays verified through day 180, and goes stale on day 181', () => {
  assert.equal(VERIFY_WINDOW_DAYS, 180);
  assert.equal(shutoffStatus({ locationNote: '', lastVerifiedIso: DAY }, DAY), 'unmapped');
  assert.equal(shutoffStatus({ locationNote: '   ', lastVerifiedIso: DAY }, DAY), 'unmapped');
  assert.equal(shutoffStatus({ locationNote: PLACE, lastVerifiedIso: null }, DAY), 'needs_verification');
  assert.equal(shutoffStatus({ locationNote: PLACE, lastVerifiedIso: DAY }, DAY), 'verified');
  assert.equal(shutoffStatus({ locationNote: PLACE, lastVerifiedIso: shiftDay(DAY, -180) }, DAY), 'verified');
  assert.equal(shutoffStatus({ locationNote: PLACE, lastVerifiedIso: shiftDay(DAY, -181) }, DAY), 'needs_verification');
  assert.equal(shutoffStatus({ locationNote: PLACE, lastVerifiedIso: shiftDay(DAY, 1) }, DAY), 'needs_verification');

  const empty = houseReadiness(emptyShutoffVault(), { todayIso: DAY });
  assert.deepEqual(
    empty.map((row) => row.readinessPct),
    [null, null, null],
  );

  let vault = must(applyHouseStarters(emptyShutoffVault(), { house: 'river', todayIso: DAY }));
  const unmapped = markShutoffVerified(vault, 'river-water-main', { todayIso: DAY });
  assert.equal(unmapped.ok, false);
  if (!unmapped.ok) assert.equal(unmapped.reason, 'unmapped');

  vault = must(updateShutoffPoint(vault, 'river-water-main', { locationNote: PLACE }, { todayIso: DAY }));
  assert.equal(shutoffStatus(vault.points.find((point) => point.id === 'river-water-main')!, DAY), 'needs_verification');
  vault = must(markShutoffVerified(vault, 'river-water-main', { todayIso: DAY }));
  const verified = vault.points.find((point) => point.id === 'river-water-main');
  assert.equal(verified?.lastVerifiedIso, DAY);
  assert.equal(shutoffStatus(verified!, DAY), 'verified');
  assert.equal(houseReadiness(vault, { todayIso: DAY }).find((row) => row.house === 'river')?.readinessPct, Math.round((1 / 12) * 100));

  vault = must(updateShutoffPoint(vault, 'river-water-main', { locationNote: '' }, { todayIso: DAY }));
  assert.equal(shutoffStatus(vault.points.find((point) => point.id === 'river-water-main')!, DAY), 'unmapped');

  let pair = must(
    addCustomShutoff(emptyShutoffVault(), { house: 'ranch', category: 'water', label: 'North hose bib', locationNote: 'North wall' }, { todayIso: DAY }),
  );
  pair = must(
    addCustomShutoff(pair, { house: 'ranch', category: 'water', label: 'South hose bib', locationNote: 'South wall' }, { todayIso: DAY }),
  );
  const north = pair.points.find((point) => point.label === 'North hose bib');
  assert.ok(north);
  pair = must(markShutoffVerified(pair, north!.id, { todayIso: DAY }));
  assert.equal(houseReadiness(pair, { todayIso: DAY }).find((row) => row.house === 'ranch')?.readinessPct, 50);
  assert.equal(houseReadiness(pair, { todayIso: DAY }).find((row) => row.house === 'river')?.readinessPct, null);
});

test('owner text drops codes, PINs, passwords, phones, emails, prices, and booking lines', () => {
  const dirty = `${PLACE}. Door code 4491. PIN 1234. Wi-Fi password Alpine-Trail. lock combination 4-8-15. 801-555-0199. (435) 555-0100. host@example.com. Book now. Instantly book. Pay now. We will charge $40 dollars.`;
  const clean = scrubShutoffText(dirty);
  assert.equal(clean, PLACE);
  assert.equal(scrubShutoffText(PLACE), PLACE);
  assert.equal(scrubShutoffText(scrubShutoffText(dirty)), clean);
  assert.equal(scrubShutoffText('Book now'), '');
  assert.equal(scrubShutoffText('call 801-'), 'call');
  assert.equal(scrubShutoffText('Municipal water shutoff and meter curb key'), 'Municipal water shutoff and meter curb key');

  const saved = must(
    addCustomShutoff(
      emptyShutoffVault(),
      {
        house: 'river',
        category: 'water',
        label: 'North bib Book now',
        locationNote: dirty,
        toolNeeded: 'Crescent wrench. password is secret. 801-555-0100',
      },
      { todayIso: DAY },
    ),
  );
  const point = saved.points[0];
  assert.equal(point?.label, 'North bib');
  assert.equal(point?.locationNote, PLACE);
  assert.equal(point?.toolNeeded, 'Crescent wrench');
  assert.equal(addCustomShutoff(emptyShutoffVault(), { house: 'river', category: 'water', label: 'Book now' }, { todayIso: DAY }).ok, false);
});

test('hideLindon drops Lindon from starters, counts, the card, and exports', () => {
  const vault = must(applyHouseStarters(emptyShutoffVault(), { todayIso: DAY }));
  assert.equal(vault.points.length, 26);
  const partnerStarters = shutoffStarters({ hideLindon: true });
  assert.equal(partnerStarters.some((starter) => starter.house === 'lindon'), false);
  const summary = summarizeShutoffs(vault, { hideLindon: true, todayIso: DAY });
  assert.equal(summary.total, 19);
  assert.equal(summary.partnerView, true);
  assert.deepEqual(
    summary.byHouse.map((row) => row.house),
    ['river', 'ranch'],
  );
  assert.equal(summary.alerts, 19);
  const card = buildShutoffEmergencyCard(vault, { hideLindon: true, todayIso: DAY });
  assert.match(card, /Barrel sauna dedicated breaker/);
  assert.match(card, /Pergola hot tub GFCI disconnect/);
  assert.match(card, /Detached casita subpanel/);
  assert.doesNotMatch(card, /Lindon House|stone fireplace|Municipal water|Outdoor grill/);
  assert.doesNotMatch(card, /fenced yard|801-|Book now|\$/i);
  const csv = exportShutoffsCsv(vault, { hideLindon: true, todayIso: DAY });
  const json = exportShutoffsJson(vault, { hideLindon: true, todayIso: DAY });
  assert.equal(csv.includes('lindon'), false);
  assert.equal(json.includes('lindon'), false);
  assert.equal(JSON.parse(json).points.length, 19);
  const ownerCard = buildShutoffEmergencyCard(vault, { todayIso: DAY });
  assert.match(ownerCard, /Lindon House/);
  assert.match(ownerCard, /Stone fireplace gas and damper control/);
  assert.match(ownerCard, /not recorded/);
});

test('a partner save keeps Lindon rows already on disk and ignores corrupt storage', () => {
  assert.equal(SHUTOFF_STORAGE_KEY, 'uml-shutoff-vault-v1');
  const store = memory();
  let vault = must(applyHouseStarters(emptyShutoffVault(), { todayIso: DAY }));
  vault = must(updateShutoffPoint(vault, 'lindon-water', { locationNote: 'Curb box at the meter' }, { todayIso: DAY }));
  saveShutoffVault(store, vault, { todayIso: DAY });
  const parsed = JSON.parse(store.raw() ?? '{}') as { points: Array<Record<string, unknown>> };
  const row = parsed.points.find((point) => point.id === 'lindon-water');
  assert.ok(row);
  row.keeper = 'lindon-row';
  store.setItem(SHUTOFF_STORAGE_KEY, JSON.stringify(parsed));

  const partner = loadShutoffVault(store, { hideLindon: true });
  assert.equal(partner.points.some((point) => point.house === 'lindon'), false);
  const edited = must(
    updateShutoffPoint(partner, 'river-water-main', { locationNote: 'South wall of the canyon pump alcove' }, { hideLindon: true, todayIso: DAY }),
  );
  saveShutoffVault(store, edited, { hideLindon: true });
  const again = JSON.parse(store.raw() ?? '{}') as { points: Array<Record<string, unknown>> };
  const kept = again.points.find((point) => point.id === 'lindon-water');
  assert.equal(kept?.locationNote, 'Curb box at the meter');
  assert.equal(kept?.keeper, 'lindon-row');
  assert.equal(again.points.find((point) => point.id === 'river-water-main')?.locationNote, 'South wall of the canyon pump alcove');
  const owner = loadShutoffVault(store, { todayIso: DAY });
  assert.equal(owner.points.find((point) => point.id === 'lindon-water')?.locationNote, 'Curb box at the meter');

  const corrupt = memory('{');
  assert.equal(loadShutoffVault(corrupt).points.length, 0);
  saveShutoffVault(corrupt, edited, { hideLindon: true });
  assert.equal(corrupt.raw(), '{');

  const wrongVersion = memory(JSON.stringify({ version: 2, points: [{ house: 'lindon', id: 'lindon-water' }] }));
  saveShutoffVault(wrongVersion, edited, { hideLindon: true });
  assert.match(wrongVersion.raw() ?? '', /"version":2/);
});

test('custom points can be removed, starters cannot, and a house cannot record a system it does not have', () => {
  let vault = must(applyHouseStarters(emptyShutoffVault(), { house: 'ranch', todayIso: DAY }));
  const added = must(
    addCustomShutoff(vault, { house: 'ranch', category: 'water', label: 'Garden hose valve', locationNote: 'By the spigot' }, { todayIso: DAY }),
  );
  const custom = added.points.find((point) => point.starterId === null);
  assert.ok(custom);
  const blocked = deleteCustomShutoff(added, 'ranch-casita', { todayIso: DAY });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.reason, 'starter');
  assert.equal(blocked.ok ? 0 : blocked.vault.points.length, added.points.length);
  vault = must(deleteCustomShutoff(added, custom!.id, { todayIso: DAY }));
  assert.equal(vault.points.some((point) => point.id === custom!.id), false);

  assert.equal(addCustomShutoff(vault, { house: 'ranch', category: 'septic_drain', label: 'Cleanout cap' }).ok, false);
  assert.equal(addCustomShutoff(vault, { house: 'lindon', category: 'spa_sauna', label: 'Hot tub GFCI disconnect' }, { todayIso: DAY }).ok, false);
  const ev = addCustomShutoff(vault, { house: 'ranch', category: 'electrical', label: 'EV charger subpanel' }, { todayIso: DAY });
  assert.equal(ev.ok, false);
  if (!ev.ok) assert.equal(ev.reason, 'amenity');
  const yard = addCustomShutoff(emptyShutoffVault(), { house: 'river', category: 'water', label: 'Fenced yard valve' }, { todayIso: DAY });
  assert.equal(yard.ok, false);
  if (!yard.ok) assert.equal(yard.reason, 'amenity');
  const hidden = addCustomShutoff(emptyShutoffVault(), { house: 'lindon', category: 'water', label: 'Curb stop' }, { hideLindon: true, todayIso: DAY });
  assert.equal(hidden.ok, false);
  if (!hidden.ok) assert.equal(hidden.reason, 'hidden');
});

test('csv cells quote commas and prefix formula text', () => {
  assert.equal(escapeCsvCell('plain'), 'plain');
  assert.equal(escapeCsvCell('a,b'), '"a,b"');
  assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvCell('a\nb'), '"a\nb"');
  assert.equal(escapeCsvCell('=cmd'), "'=cmd");
  assert.equal(escapeCsvCell('+1'), "'+1");
  assert.equal(escapeCsvCell('-1'), "'-1");
  assert.equal(escapeCsvCell('@sum'), "'@sum");
  assert.equal(escapeCsvCell('=a,b'), `"'=a,b"`);
  assert.equal(escapeCsvCell('\tcmd'), "'\tcmd");

  const vault = must(
    addCustomShutoff(
      emptyShutoffVault(),
      { house: 'river', category: 'electrical', label: 'Formula panel', locationNote: '=HYPERLINK("http://evil")', toolNeeded: 'say "hi", then turn' },
      { todayIso: DAY },
    ),
  );
  const csv = exportShutoffsCsv(vault, { todayIso: DAY });
  assert.match(csv, /^id,house,houseLabel,category,categoryLabel,label,locationNote,toolNeeded,labelTagInstalled,photoLogged,lastVerifiedIso,status,starterId\n/);
  assert.match(csv, /"'=HYPERLINK\(""http:\/\/evil""\)"/);
  assert.doesNotMatch(csv, /lindon/i);
});

test('the desk renders for an owner and a partner session', () => {
  assert.match(deskSource, /data-bot="shutoff-vault-desk"/);
  assert.match(deskSource, /prefers-reduced-motion/);
  assert.match(deskSource, /:focus-visible/);
  assert.match(deskSource, /--uml-gold/);
  assert.match(deskSource, /--uml-glacier/);
  assert.match(deskSource, /--uml-ink/);
  assert.match(deskSource, /--uml-surface-2/);
  assert.match(deskSource, /\.select\(\)/);
  assert.match(deskSource, /navigator\.clipboard\?\.writeText/);
  assert.match(deskSource, /saveShutoffVault\(window\.localStorage/);
  assert.match(deskSource, /export type ShutoffVaultDeskProps/);
  assert.match(deskSource, /export function ShutoffVaultDesk/);
  assert.doesNotMatch(deskSource, /801-|Book now|Instantly book|pay now|door\s*code|password/i);
  assert.doesNotMatch(deskSource, /partner spend|construction split|contribution/i);

  const owner = renderToStaticMarkup(createElement(ShutoffVaultDesk, { todayIso: DAY }));
  assert.match(owner, /data-bot="shutoff-vault-desk"/);
  assert.match(owner, /data-hide-lindon="no"/);
  assert.match(owner, /role="img"/);
  assert.match(owner, /House shutoff readiness/);
  assert.match(owner, /data-bot="shutoff-load-starters"/);
  assert.match(owner, /data-bot="shutoff-emergency-card"/);
  assert.match(owner, /data-bot="shutoff-download-csv"/);
  assert.match(owner, /Barrel sauna dedicated breaker/);
  assert.match(owner, /Subpanel breaker for EV charger 1/);
  assert.match(owner, /Subpanel breaker for EV charger 2/);
  assert.match(owner, /Subpanel breaker for EV charger 3/);
  assert.match(owner, /Septic tank lid and cleanout cap/);
  assert.match(owner, /Pergola hot tub GFCI disconnect/);
  assert.match(owner, /Detached casita subpanel/);
  assert.match(owner, /Municipal water shutoff and meter curb key/);
  assert.match(owner, /Stone fireplace gas and damper control/);
  assert.match(owner, /Outdoor grill shutoff valve/);
  assert.match(owner, /Lindon House/);
  assert.equal((owner.match(/data-readiness="none"/g) ?? []).length, 3);
  assert.doesNotMatch(owner, /fenced yard/i);
  assert.doesNotMatch(owner, /801-|Book now|Instantly book|pay now|\$\d|password/i);

  const partner = renderToStaticMarkup(createElement(ShutoffVaultDesk, { hideLindon: true, todayIso: DAY }));
  assert.match(partner, /data-hide-lindon="yes"/);
  assert.match(partner, /data-houses="river,ranch"/);
  assert.match(partner, /Provo Canyon River House/);
  assert.match(partner, /Utah Mountain Ranch/);
  assert.match(partner, /Barrel sauna dedicated breaker/);
  assert.match(partner, /Detached casita subpanel/);
  assert.doesNotMatch(partner, /Lindon House/);
  assert.doesNotMatch(partner, /data-house="lindon"/);
  assert.doesNotMatch(partner, /Municipal water|stone fireplace|Outdoor grill/i);
  assert.equal((partner.match(/data-readiness="none"/g) ?? []).length, 2);
  assert.doesNotMatch(partner, /fenced yard|801-|Book now|\$\d/i);
});
