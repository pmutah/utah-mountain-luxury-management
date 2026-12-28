import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { storageReadPaused } from '../../_lib/kv-json';
import { loadBaseNightlyRates } from '../../_lib/pricing-store';
import type { AgentEnv } from '../../_lib/agent/types';

export const onRequestGet: PagesFunction<AgentEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const url = new URL(request.url);
  const house = url.searchParams.get('house') ?? url.searchParams.get('propertyId');
  try {
    const rates = await loadBaseNightlyRates(env);
    const slice = house && rates[house] ? { [house]: rates[house] } : rates;
    return corsJson(request, { rates: slice, storageReads: 'ok' }, 200, { 'Cache-Control': 'no-store' });
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(request, { rates: null, storageReads: 'paused' }, 503, { 'Cache-Control': 'no-store' });
    }
    const message = err instanceof Error ? err.message : 'The base rates failed';
    return corsJson(request, { error: message }, 500, { 'Cache-Control': 'no-store' });
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
