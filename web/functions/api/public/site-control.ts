import { corsJson } from '../../_lib/data';
import type { SettingsEnv } from '../../_lib/kv';
import { loadGovernanceState, toPublicSiteControl } from '../../_lib/muse/governance';

/**
 * Public read-only live site control projection governed by Muse and Amanda.
 * Exposes ONLY sanitized storefront copy overrides, design tokens, booking rules, and feature flags.
 * Never exposes worker logs, audit trails, secrets, door codes, Wi-Fi passwords, or phone numbers.
 */
export const onRequestGet: PagesFunction<SettingsEnv> = async ({ request, env }) => {
  try {
    const state = await loadGovernanceState(env);
    const payload = toPublicSiteControl(state);
    return corsJson(request, { ok: true, ...payload }, 200, {
      'Cache-Control': 'public, max-age=15, stale-while-revalidate=60',
    });
  } catch {
    return corsJson(
      request,
      {
        ok: false,
        version: 0,
        liveFlags: {},
      },
      200,
      { 'Cache-Control': 'no-store' },
    );
  }
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
