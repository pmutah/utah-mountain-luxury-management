import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson, PROPERTIES } from '../../_lib/data';
import { readJsonBody } from '../../_lib/json-body';
import { findReservationAnyStatus, updateReservation } from '../../_lib/reservations-store';
import { upsertSurveyForStay, markSurveySent } from '../../_lib/survey-store';
import { resolveStayForSurvey } from '../../_lib/survey-bind';
import { gmailSend } from '../../_lib/gmail-store';
import { sendTwilioSms } from '../../_lib/twilio-sms';
import { guideEnabled } from '../../_lib/guest-guide';
import { withPausedGuard } from '../../_lib/read-guard';
import { refuseReadOnly } from '../../_lib/roles';
import { quickSurveyPath } from '../../../src/lib/quick-guest-survey';
import {
  surveyEmailBody,
  surveyEmailSubject,
  surveyPublicUrl,
  surveySmsBody,
} from '../../_lib/survey-copy';
import { surveyVariantForProperty, type SurveyChannel } from '../../_lib/survey-fields';
import type { AgentEnv, PropertyId } from '../../_lib/agent/types';

function isSurveyChannel(value: unknown): value is SurveyChannel {
  return value === 'email' || value === 'sms' || value === 'none';
}

async function sendQuickSurvey(request: Request, env: AgentEnv, reservationId: string, channel: SurveyChannel) {
  const headers = { 'Cache-Control': 'no-store' };
  if (!env.SETTINGS) return corsJson(request, { error: 'Guest survey storage is unavailable.' }, 503, headers);

  return withPausedGuard(request, async () => {
    // A dossier identifies an exact reservation. Never fall back to a name or a different confirmation code.
    const stay = await findReservationAnyStatus(env, reservationId);
    if (!stay) return corsJson(request, { error: 'Reservation not found.' }, 404, headers);
    if (stay.status === 'cancelled' || stay.status === 'blocked') {
      return corsJson(request, { error: 'A survey cannot be sent for this stay.' }, 410, headers);
    }

    const survey = await upsertSurveyForStay(env, stay);
    const link = `${new URL(request.url).origin}${quickSurveyPath(survey.token)}`;
    if (channel === 'email') {
      const email = stay.guestEmail?.trim() ?? '';
      if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) {
        return corsJson(request, { error: 'No valid guest email is on file.', link, token: survey.token }, 400, headers);
      }

      const property = PROPERTIES[stay.propertyId]?.name ?? stay.propertyId;
      const firstName = stay.guestName.trim().split(/\s+/)[0] || 'there';
      const sent = await gmailSend(
        env,
        email,
        `Quick guest survey for ${property}`,
        [
          `Hi ${firstName},`,
          '',
          `Could you fill out a short form before your stay at ${property} (${stay.checkIn} to ${stay.checkOut})? It covers who's coming, arrival and departure, food, plans, and anything we should know.`,
          '',
          link,
          '',
          'Thank you,',
          'Utah Mountain Luxury',
        ].join('\n'),
      ).catch(() => ({ error: 'The guest email could not be sent.' }));
      if (sent.error) {
        return corsJson(request, { error: sent.error, link, token: survey.token }, 502, headers);
      }
    } else if (channel === 'sms') {
      const phone = stay.guestPhone?.trim() ?? '';
      if (!phone) {
        return corsJson(request, { error: 'No guest phone is on file.', link, token: survey.token }, 400, headers);
      }
      const firstName = stay.guestName.trim().split(/\s+/)[0] || 'there';
      const property = PROPERTIES[stay.propertyId]?.name ?? stay.propertyId;
      const sent = await sendTwilioSms(
        env,
        phone,
        `${firstName} — Utah Mountain Luxury. A short form before your stay at ${property}: ${link}`,
      );
      if (sent.error) {
        return corsJson(request, { error: sent.error, link, token: survey.token }, 502, headers);
      }
    }
    // The short survey uses the same stay token, but delivery here does not mark the legacy guest app as sent.
    return corsJson(request, { ok: true, token: survey.token, link, channel, reservationId: stay.id }, 200, headers);
  }, 'This guest survey');
}

export const onRequestPost: PagesFunction<AgentEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const parsed = await readJsonBody<{
    reservationId?: string;
    confirmationCode?: string;
    channel?: SurveyChannel;
    guestEmail?: string;
    guestPhone?: string;
    form?: 'quick';
  }>(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  if (!isSurveyChannel(body.channel)) {
    return corsJson(request, { error: 'channel (email|sms|none) required' }, 400);
  }
  if (body.form === 'quick') {
    if (typeof body.reservationId !== 'string' || !body.reservationId.trim()) {
      return corsJson(request, { error: 'reservationId required' }, 400);
    }
    return sendQuickSurvey(request, env, body.reservationId.trim(), body.channel);
  }
  if (!body.reservationId && !body.confirmationCode) {
    return corsJson(request, { error: 'reservationId or confirmationCode required' }, 400);
  }

  const stay = await resolveStayForSurvey(env, {
    reservationId: body.reservationId,
    confirmationCode: body.confirmationCode,
  });
  if (!stay) return corsJson(request, { error: 'Reservation not found' }, 404);

  const email = (body.guestEmail ?? stay.guestEmail)?.trim();
  const phone = (body.guestPhone ?? stay.guestPhone)?.trim();

  if (body.guestEmail !== undefined || body.guestPhone !== undefined) {
    await updateReservation(env, stay.id, {
      guestEmail: email || stay.guestEmail,
      guestPhone: phone || stay.guestPhone,
    });
  }

  const survey = await upsertSurveyForStay(env, {
    id: stay.id,
    propertyId: stay.propertyId as PropertyId,
    guestName: stay.guestName,
    checkIn: stay.checkIn,
    checkOut: stay.checkOut,
    confirmationCode: stay.confirmationCode || body.confirmationCode,
  });

  const origin = new URL(request.url).origin;
  const link = surveyPublicUrl(origin, survey.token);
  const propertyName = PROPERTIES[stay.propertyId]?.name ?? stay.propertyId;
  const variant = survey.variant ?? surveyVariantForProperty(stay.propertyId);
  const guideOn = await guideEnabled(env, stay.propertyId);

  if (body.channel === 'email') {
    if (!email) return corsJson(request, { error: 'Add an email first.' }, 400);
    const sent = await gmailSend(
      env,
      email,
      surveyEmailSubject(propertyName, guideOn),
      surveyEmailBody({
        guestName: stay.guestName,
        propertyName,
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        link,
        variant,
        guideOn,
      }),
    );
    if (sent.error) {
      /*
       * A failed send must not be a dead end.
       *
       * The link is already built at this point, and the host can copy it or text it. When email is broken on this
       * deployment the raw provider error ("invalid_client") gives a host nothing to do — so the response carries the
       * link and the alternatives, and the desk can act without knowing what OAuth is.
       */
      return corsJson(
        request,
        {
          error: sent.error,
          link,
          canCopy: true,
          alternatives:
            'The link above works. Copy it and send it to the guest yourself, or try the text channel, which uses a different provider.',
        },
        502,
      );
    }
  } else if (body.channel === 'sms') {
    if (!phone) return corsJson(request, { error: 'Add a phone number first.' }, 400);
    const sent = await sendTwilioSms(
      env,
      phone,
      surveySmsBody({ guestName: stay.guestName, propertyName, link, guideOn }),
    );
    if (sent.error) {
      // Same rule for the text channel: the link is the useful part, so it goes back with the failure.
      return corsJson(
        request,
        {
          error: sent.error,
          link,
          canCopy: true,
          alternatives:
            'The link above works. Copy it and send it to the guest yourself, or try email, which uses a different provider.',
        },
        502,
      );
    }
  }

  await markSurveySent(env, survey.token, body.channel);
  await updateReservation(env, stay.id, {
    surveyToken: survey.token,
    surveySentAt: new Date().toISOString(),
    surveyChannel: body.channel,
    guestEmail: email || stay.guestEmail,
    guestPhone: phone || stay.guestPhone,
    confirmationCode: stay.confirmationCode || body.confirmationCode,
  });

  return corsJson(request, {
    ok: true,
    token: survey.token,
    link,
    channel: body.channel,
    reservationId: stay.id,
    confirmationCode: stay.confirmationCode || body.confirmationCode || null,
  });
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
