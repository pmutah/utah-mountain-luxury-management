import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { readHospitablePayouts, syncHospitablePayouts, type HospitablePayoutEnv } from '../../_lib/hospitable-payout-sync';
import type { HospitablePayoutSnapshot } from '../../../src/lib/hospitable-financials';
import { storageReadPaused } from '../../_lib/kv-json';
import { allowedHouses, refuseReadOnly, resolveCaller } from '../../_lib/roles';

/** Lindon stays and Lindon dollars stay on the server for an owner. */
function payoutsForCaller(request: Request, env: HospitablePayoutEnv, snapshot: HospitablePayoutSnapshot): HospitablePayoutSnapshot {
  const caller = resolveCaller(request, env);
  if (caller.kind !== 'host') return snapshot;
  const allowed = allowedHouses(caller.role);
  if (allowed === null || allowed.includes('lindon')) return snapshot;
  const stays = snapshot.stays.filter((stay) => stay.house !== 'lindon');
  const lindonGross = snapshot.byHouse.lindon?.grossCents ?? 0;
  const lindonCount = snapshot.byHouse.lindon?.reservations ?? 0;
  return {
    ...snapshot,
    stays,
    reservations: Math.max(0, snapshot.reservations - lindonCount),
    grossCents: snapshot.grossCents - lindonGross,
    withMoney: stays.filter((stay) => stay.grossCents != null).length,
    withoutMoney: stays.filter((stay) => stay.grossCents == null).length,
    byHouse: {
      ...snapshot.byHouse,
      lindon: { reservations: 0, grossCents: 0 },
    },
  };
}

/** The saved 2026 Hospitable host-revenue pull. Nothing is fetched on a read. */
export const onRequestGet: PagesFunction<HospitablePayoutEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  try {
    const snapshot = payoutsForCaller(request, env, await readHospitablePayouts(env));
    return corsJson(request, snapshot, 200, { 'Cache-Control': 'no-store' });
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { ok: false, error: 'Saved payouts could not be read. Nothing was written.' }, 503);
    }
    const message = err instanceof Error ? err.message : 'Saved payouts could not be read.';
    return corsJson(request, { ok: false, error: message }, 500);
  }
};

/** Pull every 2026 check-in and checkout from Hospitable financials. */
export const onRequestPost: PagesFunction<HospitablePayoutEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  try {
    const snapshot = await syncHospitablePayouts(env);
    const status = snapshot.ok ? 200 : snapshot.error?.includes('not connected') ? 503 : snapshot.error ? 502 : 200;
    return corsJson(request, snapshot, status, { 'Cache-Control': 'no-store' });
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { ok: false, error: 'Saved bookings could not be read. Nothing was written over them.' }, 503);
    }
    const message = err instanceof Error ? err.message : 'Hospitable financials could not be read.';
    return corsJson(request, { ok: false, error: message }, 500);
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
