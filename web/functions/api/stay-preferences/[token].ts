import { corsJson } from '../../_lib/data';
import { PROPERTIES } from '../../_lib/data';
import {
  findSurveyByToken,
  saveQuickSurveyAnswers,
  saveSurveyAnswers,
  type GuestSurveyRecord,
  type GuestPreferenceAnswers,
} from '../../_lib/survey-store';
import { findReservationAnyStatus, updateReservation } from '../../_lib/reservations-store';
import { buildStayCard, formatStayCardText } from '../../_lib/survey-stay-card';
import { staffNotifyRecipients, staffSurveyNotifyBody, staffSurveyNotifySubject } from '../../_lib/survey-copy';
import { surveyVariantForProperty } from '../../_lib/survey-fields';
import { gmailSend } from '../../_lib/gmail-store';
import { readOrRefuse, withPausedGuard } from '../../_lib/read-guard';
import { guestPartySize, validateQuickSurvey, type PublicQuickSurvey } from '../../../src/lib/quick-guest-survey';
import type { AgentEnv } from '../../_lib/agent/types';

const PRIVATE = { 'Cache-Control': 'no-store' };

async function quickSurvey(request: Request, env: AgentEnv, survey: GuestSurveyRecord): Promise<Response> {
  return withPausedGuard(request, async () => {
    const stay = await findReservationAnyStatus(env, survey.reservationId);
    if (!stay || stay.propertyId !== survey.propertyId || stay.status === 'cancelled' || stay.status === 'blocked') {
      return corsJson(request, { error: 'This survey is no longer available for that stay.' }, 410, PRIVATE);
    }

    if (request.method === 'GET') {
      const body: PublicQuickSurvey = {
        guestName: stay.guestName,
        propertyName: PROPERTIES[stay.propertyId]?.name ?? stay.propertyId,
        checkIn: stay.checkIn,
        checkOut: stay.checkOut,
        partySize: guestPartySize(survey.quickSurvey, survey.answers, stay.note),
        completed: Boolean(survey.quickSurvey),
      };
      return corsJson(request, body, 200, PRIVATE);
    }

    if (survey.quickSurvey) return corsJson(request, { ok: true }, 200, PRIVATE);
    const parsed = validateQuickSurvey(await request.json().catch(() => null));
    if ('error' in parsed) return corsJson(request, parsed, 400, PRIVATE);
    const saved = await saveQuickSurveyAnswers(env, survey.token, parsed.answers);
    if (!saved) return corsJson(request, { error: 'This link is not valid.' }, 404, PRIVATE);
    return corsJson(request, { ok: true }, 200, PRIVATE);
  }, 'This guest survey');
}

export const onRequestGet: PagesFunction<AgentEnv> = async ({ request, env, params }) => {
  const token = String(params.token ?? '');
  const read = await readOrRefuse(request, () => findSurveyByToken(env, token), 'This preference form');
  if (!read.ok) return read.response;
  const survey = read.value;
  if (!survey) return corsJson(request, { error: 'This link is not valid.' }, 404);
  if (new URL(request.url).searchParams.get('form') === 'quick') return quickSurvey(request, env, survey);
  const property = PROPERTIES[survey.propertyId];
  const variant = survey.variant ?? surveyVariantForProperty(survey.propertyId);
  return corsJson(request, {
    guestName: survey.guestName,
    propertyId: survey.propertyId,
    propertyName: property?.name ?? survey.propertyId,
    checkIn: survey.checkIn,
    checkOut: survey.checkOut,
    confirmationCode: survey.confirmationCode ?? null,
    variant,
    completed: Boolean(survey.completedAt),
    answers: survey.answers ?? null,
  });
};

export const onRequestPost: PagesFunction<AgentEnv> = async ({ request, env, params }) => {
  const token = String(params.token ?? '');
  const found = await readOrRefuse(request, () => findSurveyByToken(env, token), 'This preference form');
  if (!found.ok) return found.response;
  const survey = found.value;
  if (!survey) return corsJson(request, { error: 'This link is not valid.' }, 404);
  if (new URL(request.url).searchParams.get('form') === 'quick') return quickSurvey(request, env, survey);

  let answers: GuestPreferenceAnswers;
  try {
    answers = (await request.json()) as GuestPreferenceAnswers;
  } catch {
    return corsJson(request, { error: 'Invalid form data.' }, 400);
  }

  const variant = answers.surveyVariant ?? survey.variant ?? surveyVariantForProperty(survey.propertyId);
  const saved = await saveSurveyAnswers(env, token, { ...answers, surveyVariant: variant });
  if (saved?.completedAt) {
    await updateReservation(env, survey.reservationId, { surveyCompletedAt: saved.completedAt });
  }

  const propertyName = PROPERTIES[survey.propertyId]?.name ?? survey.propertyId;
  const card = buildStayCard({
    guestName: survey.guestName,
    propertyName,
    checkIn: survey.checkIn,
    checkOut: survey.checkOut,
    confirmationCode: survey.confirmationCode,
    propertyId: survey.propertyId,
    variant,
    answers: { ...answers, surveyVariant: variant },
  });
  const cardText = formatStayCardText(card);
  const subject = staffSurveyNotifySubject(survey.guestName, propertyName);
  const body = staffSurveyNotifyBody({
    guestName: survey.guestName,
    propertyName,
    checkIn: survey.checkIn,
    checkOut: survey.checkOut,
    cardText,
  });
  await Promise.all(
    staffNotifyRecipients(env).map((to) => gmailSend(env, to, subject, body).catch(() => ({ error: 'notify failed' }))),
  );

  return corsJson(request, { ok: true, completedAt: saved?.completedAt });
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
