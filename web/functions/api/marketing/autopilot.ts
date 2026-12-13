/**
 * Host, Muse, Amanda, and cron control for the autonomous marketing loop.
 *
 * A cron bearer can run the tick. A signed-in host can read and write. An owner
 * session can read and is refused on writes. There is no per-campaign approval step.
 */

import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import type { MarketingEnv } from '../../_lib/marketing-engine';
import {
  addAudienceSegment,
  addCustomEvent,
  createCustomCampaign,
  readMarketingDesk,
  recordCampaignAttribution,
  runAutonomousMarketingTick,
  saveMarketingPolicy,
  toggleCampaignStatus,
} from '../../_lib/marketing-engine';
import { cronAuthorized, refuseReadOnly } from '../../_lib/roles';
import type { GlobalMarketingPolicy, MarketingChannel } from '../../../src/lib/marketing-types';

function refuseHostWrite(request: Request, env: MarketingEnv, cron: boolean): Response | null {
  if (cron) return null;
  return refuseReadOnly(request, env, corsJson);
}

function asText(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);

export const onRequestGet: PagesFunction<MarketingEnv> = async ({ request, env }) => {
  const cron = cronAuthorized(request, env);
  if (!cron && !hostOnly(request, env)) return hostDenied(request, env);
  try {
    const asOf = new URL(request.url).searchParams.get('asOf') ?? undefined;
    const snapshot = await readMarketingDesk(env, asOf ? { asOf } : undefined);
    return corsJson(request, snapshot);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'The marketing desk could not be read.';
    return corsJson(request, { ok: false, error: message }, 500);
  }
};

export const onRequestPost: PagesFunction<MarketingEnv> = async ({ request, env }) => {
  const cron = cronAuthorized(request, env);
  if (!cron && !hostOnly(request, env)) return hostDenied(request, env);
  const refused = refuseHostWrite(request, env, cron);
  if (refused) return refused;
  const read = await readJsonBody<Record<string, unknown>>(request);
  if (!read.ok) return read.response;
  const body = read.body;
  const action = asText(body.action);
  try {
    if (action === 'run_tick') {
      const asOf = asText(body.asOf);
      const result = await runAutonomousMarketingTick(env, asOf ? { asOf } : undefined);
      return corsJson(request, result, result.ok ? 200 : 400);
    }
    if (action === 'launch_campaign') {
      const propertyId = asText(body.propertyId);
      const checkIn = asText(body.checkIn);
      const checkOut = asText(body.checkOut);
      if (!propertyId || !checkIn || !checkOut) {
        return corsJson(request, { ok: false, error: 'A campaign needs a house, check-in, and check-out.' }, 400);
      }
      const channels = Array.isArray(body.channels)
        ? body.channels.filter((channel): channel is MarketingChannel =>
            channel === 'google_ads' ||
            channel === 'meta_ads' ||
            channel === 'email_outreach' ||
            channel === 'social_organic' ||
            channel === 'landing_offer',
          )
        : undefined;
      const result = await createCustomCampaign(env, {
        title: asText(body.title),
        propertyId,
        checkIn,
        checkOut,
        audienceSegment: asText(body.audienceSegment),
        dailyBudgetCents: typeof body.dailyBudgetCents === 'number' ? body.dailyBudgetCents : undefined,
        channels,
        eventId: asText(body.eventId),
      });
      return corsJson(request, result, result.ok ? 200 : 400);
    }
    if (action === 'pause_campaign' || action === 'resume_campaign') {
      const campaignId = asText(body.campaignId);
      if (!campaignId) return corsJson(request, { ok: false, error: 'Name the campaign.' }, 400);
      const result = await toggleCampaignStatus(env, campaignId, action === 'pause_campaign' ? 'paused' : 'learning');
      return corsJson(request, result, result.ok ? 200 : 400);
    }
    if (action === 'record_attribution') {
      const campaignId = asText(body.campaignId);
      const variantId = asText(body.variantId);
      const type = asText(body.type);
      if (!campaignId || !variantId || (type !== 'impression' && type !== 'click' && type !== 'quote' && type !== 'booking')) {
        return corsJson(request, { ok: false, error: 'Attribution needs a campaign, a variant, and a type.' }, 400);
      }
      const result = await recordCampaignAttribution(env, campaignId, variantId, {
        type,
        count: typeof body.count === 'number' ? body.count : undefined,
        revenueCents: typeof body.revenueCents === 'number' ? body.revenueCents : undefined,
      });
      return corsJson(request, result, result.ok ? 200 : 400);
    }
    if (action === 'add_event') {
      const result = await addCustomEvent(env, body.event);
      return corsJson(request, result, result.ok ? 200 : 400);
    }
    if (action === 'add_audience_segment') {
      const result = await addAudienceSegment(env, body.segment);
      return corsJson(request, result, result.ok ? 200 : 400);
    }
    return corsJson(request, { ok: false, error: 'Unknown marketing action.' }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'The marketing action failed.';
    return corsJson(request, { ok: false, error: message }, 500);
  }
};

export const onRequestPut: PagesFunction<MarketingEnv> = async ({ request, env }) => {
  const cron = cronAuthorized(request, env);
  if (!cron && !hostOnly(request, env)) return hostDenied(request, env);
  const refused = refuseHostWrite(request, env, cron);
  if (refused) return refused;
  const read = await readJsonBody<Record<string, unknown>>(request);
  if (!read.ok) return read.response;
  const body = read.body;
  const patch: Partial<GlobalMarketingPolicy> = {};
  if ('monthlySpendCapCents' in body) patch.monthlySpendCapCents = Number(body.monthlySpendCapCents);
  if ('dailySpendCapCents' in body) patch.dailySpendCapCents = Number(body.dailySpendCapCents);
  if ('autonomousMode' in body) patch.autonomousMode = body.autonomousMode === true;
  if ('autoReinvestWinners' in body) patch.autoReinvestWinners = body.autoReinvestWinners === true;
  if ('autoPauseBelowRoas' in body) patch.autoPauseBelowRoas = Number(body.autoPauseBelowRoas);
  if ('targetRoas' in body) patch.targetRoas = Number(body.targetRoas);
  if (body.channelWeights && typeof body.channelWeights === 'object' && !Array.isArray(body.channelWeights)) {
    patch.channelWeights = body.channelWeights as GlobalMarketingPolicy['channelWeights'];
  }
  try {
    const policy = await saveMarketingPolicy(env, patch, { announce: true });
    return corsJson(request, {
      ok: true,
      policy,
      approvalGateRequired: false,
      approvalGates: 'off',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'The marketing policy could not be saved.';
    return corsJson(request, { ok: false, error: message }, 500);
  }
};
