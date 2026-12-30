import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { storageReadPaused } from '../../_lib/kv-json';
import { buildPortfolioSnapshot } from '../../_lib/snapshot';
import { resolveCaller, stripHouses } from '../../_lib/roles';
import { currentYearMonth } from '../../_lib/months';
import type { SettingsEnv } from '../../_lib/kv';

type Env = SettingsEnv & { DASHBOARD_PASSWORD?: string };

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const url = new URL(request.url);
  const month = url.searchParams.get('month') ?? currentYearMonth();
  try {
    const snapshot = await buildPortfolioSnapshot(env, month);
    const caller = resolveCaller(request, env);
    if (caller.kind === 'denied') return hostDenied(request, env);
    const upcoming = Array.isArray(snapshot.upcomingReservations)
      ? stripHouses(snapshot.upcomingReservations as Array<{ propertyId?: string }>, caller.role)
      : [];
    const riverProperties = Array.isArray(snapshot.riverProperties)
      ? stripHouses(snapshot.riverProperties as Array<{ propertyId?: string }>, caller.role)
      : [];
    const billsDue = Array.isArray(snapshot.billsDue)
      ? stripHouses(snapshot.billsDue as Array<{ propertyId?: string }>, caller.role)
      : [];
    const billsOverdue = Array.isArray(snapshot.billsOverdue)
      ? stripHouses(snapshot.billsOverdue as Array<{ propertyId?: string }>, caller.role)
      : [];
    const outgoingQueue = Array.isArray(snapshot.outgoingQueue)
      ? stripHouses(snapshot.outgoingQueue as Array<{ propertyId?: string }>, caller.role)
      : [];
    const rent =
      snapshot.rent && typeof snapshot.rent === 'object' ? { ...(snapshot.rent as Record<string, unknown>) } : undefined;
    if (caller.role === 'owner' && rent?.byProperty && typeof rent.byProperty === 'object') {
      const byProperty = { ...(rent.byProperty as Record<string, unknown>) };
      delete byProperty.lindon;
      rent.byProperty = byProperty;
    }
    return corsJson(
      request,
      {
        ...snapshot,
        upcomingReservations: upcoming,
        riverProperties,
        billsDue,
        billsOverdue,
        outgoingQueue,
        rent,
        ...(caller.role === 'owner' ? { houses: ['ranch', 'river'] } : {}),
      },
      200,
      { 'Cache-Control': 'no-store' },
    );
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { error: 'The snapshot could not be read. Nothing was written over the books.' }, 503);
    }
    const message = err instanceof Error ? err.message : 'Snapshot failed';
    return corsJson(request, { error: message }, 500);
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
