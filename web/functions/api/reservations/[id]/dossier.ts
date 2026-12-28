import { hostDenied, hostOnly } from '../../../_lib/auth';
import { corsJson } from '../../../_lib/data';
import { findReservationAnyStatus } from '../../../_lib/reservations-store';
import { loadSurveys } from '../../../_lib/survey-store';
import { listStayRequests } from '../../../_lib/platform/stay-request-store';
import { receivedPayoutView } from '../../../../src/lib/channel-payout';
import { readOrRefuse } from '../../../_lib/read-guard';
import type { AgentEnv } from '../../../_lib/agent/types';
import { mayReadHouse, resolveCaller } from '../../../_lib/roles';

const NO_STORE = { 'Cache-Control': 'no-store' };

/** Full guest dossier for one stay: the booking, surveys, payout provenance, and stay requests. */
export const onRequestGet: PagesFunction<AgentEnv> = async ({ request, env, params }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  const id = String(params.id ?? '').trim();
  if (!id) return corsJson(request, { error: 'id required' }, 400, NO_STORE);
  const read = await readOrRefuse(request, () => findReservationAnyStatus(env, id), 'Saved bookings');
  if (!read.ok) return read.response;
  const stay = read.value;
  const caller = resolveCaller(request, env);
  if (caller.kind === 'denied') return hostDenied(request, env);
  if (!stay || (stay.propertyId && !mayReadHouse(caller.role, stay.propertyId))) {
    return corsJson(request, { error: 'Not found' }, 404, NO_STORE);
  }
  const surveys = (await loadSurveys(env)).filter((survey) => survey.reservationId === id);
  const requests = await listStayRequests(env, id);
  const view = stay.status === 'cancelled' ? stay : receivedPayoutView(stay);
  return corsJson(
    request,
    {
      reservation: view,
      surveys,
      payout: {
        amount: view.payout,
        pending: view.channelPayoutPending === true,
        channelPayout: view.channelPayout ?? null,
      },
      stayRequests: requests.ok ? requests.items : [],
      stayRequestsError: requests.ok ? undefined : requests.reason,
    },
    200,
    NO_STORE,
  );
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);
