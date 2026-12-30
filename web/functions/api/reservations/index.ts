import { hostDenied, hostOnly } from '../../_lib/auth';
import { corsJson } from '../../_lib/data';
import { RIVER_UNITS } from '../../../src/lib/river-units';
import { receivedPayoutView, usesChannelPayout } from '../../../src/lib/channel-payout';
import { readJsonBody } from '../../_lib/json-body';
import { storageReadPaused } from '../../_lib/kv-json';
import {
  getAllReservations,
  createReservation,
  filterReservations,
} from '../../_lib/reservations-store';
import type { AgentEnv } from '../../_lib/agent/types';
import { readOrRefuse } from '../../_lib/read-guard';
import { allowedHouses, refuseReadOnly, resolveCaller, stripHouses } from '../../_lib/roles';
import { isStayProperty } from '../../_lib/data';
import { audit, auditActorFor } from '../../_lib/platform/audit-store';

/** A booking list is a live read. A cached copy is how version 1 and version 2 take turns. */
const NO_STORE = { 'Cache-Control': 'no-store' };

export const onRequestGet: PagesFunction<AgentEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  /*
   * A read does not import. The iCal pull writes stays, and doing that from GET is how two edge
   * copies of the reservation list kept replacing each other. Import runs from POST /api/calendar/sync.
   */
  const url = new URL(request.url);
  const propertyId = url.searchParams.get('propertyId');
  const when = url.searchParams.get('when') as 'upcoming' | 'current' | 'past' | null;
  const wantCancelled = url.searchParams.get('status') === 'cancelled';

  let list;
  try {
    list = await getAllReservations(env, wantCancelled ? { reconciliation: true } : {});
  } catch (err) {
    if (storageReadPaused(err)) {
      return corsJson(
        request,
        {
          reservations: [],
          storageReads: 'paused',
          error: 'Saved bookings could not be read. Nothing was written over them.',
        },
        200,
        NO_STORE,
      );
    }
    const message = err instanceof Error ? err.message : 'Bookings failed';
    return corsJson(request, { error: message }, 500, NO_STORE);
  }
  if (wantCancelled) {
    /*
     * The default book drops cancelled rows so calendars and turnovers never treat them as stays.
     * An audit list is the one read that needs those rows back, including a stay that earned nothing.
     * `filterReservations` also drops cancelled rows, so house and date filters are applied here by hand.
     */
    list = list.filter((row) => row.status === 'cancelled');
    if (propertyId === 'river') {
      list = list.filter((row) => row.propertyId === 'river' || row.propertyId === 'river-main' || row.propertyId === 'river-wing' || row.propertyId === 'river-suite');
    } else if (propertyId) list = list.filter((row) => row.propertyId === propertyId);
  } else if (propertyId || when) {
    list = filterReservations(list, {
      propertyId: (propertyId as 'ranch' | 'lindon' | 'river' | 'river-main' | 'river-wing' | 'river-suite' | null) ?? undefined,
      when: when ?? undefined,
    });
  }
  /*
   * The owner reads Ranch and River only. A `propertyId=lindon` request from an owner is answered with an empty list and a
   * line naming the allowed houses, rather than with Lindon's stays — the plan's requirement is that Todd does not see that
   * house, so it must not leave the server.
   */
  const caller = resolveCaller(request, env);
  if (caller.kind === 'denied') return hostDenied(request, env);
  return corsJson(
    request,
    {
      reservations: stripHouses(list, caller.role),
      storageReads: 'ok',
      ...(caller.role === 'owner' ? { houses: allowedHouses(caller.role), readOnly: true } : {}),
    },
    200,
    NO_STORE,
  );
};

export const onRequestPost: PagesFunction<AgentEnv> = async ({ request, env }) => {
  if (!hostOnly(request, env)) return hostDenied(request, env);
  // An owner reads the book. The middleware refuses the method too, and the route says so for itself.
  const readOnly = refuseReadOnly(request, env, corsJson);
  if (readOnly) return readOnly;
  const parsed = await readJsonBody<{
    guestName: string;
    propertyId: 'ranch' | 'lindon' | 'river' | 'river-main' | 'river-wing' | 'river-suite';
    checkIn: string;
    checkOut: string;
    payout?: number;
    /** What the guest paid for this house, before tax. Absent when it is not known. */
    guestTotal?: number;
    source?: string;
    note?: string;
    status?: 'confirmed' | 'blocked' | 'cancelled';
    /**
     * Money a stay still earned on cancellation, when the channel kept a fee. Only meaningful with
     * `status: "cancelled"`, where it is the row's entire income — never `payout`, which stays what the booking
     * would have paid.
     */
    cancellationIncome?: number;
    guestEmail?: string;
    guestPhone?: string;
    confirmationCode?: string;
    /**
     * Which parts of the Riverhouse this stay occupies.
     *
     * Absent means the whole house — the conservative reading every existing stay relies on. But a host who is
     * recording a part sale has to be able to say which part, because a booking with no `units` blocks all three.
     */
    units?: string[];
  }>(request);
  if (!parsed.ok) return parsed.response;
  const body = parsed.body;

  if (!body.propertyId || !body.checkIn || !body.checkOut) {
    return corsJson(request, { error: 'propertyId, checkIn, checkOut required' }, 400);
  }
  if (!isStayProperty(body.propertyId)) {
    return corsJson(request, { error: 'propertyId must be ranch, lindon, river, river-main, river-wing, or river-suite' }, 400);
  }
  if (usesChannelPayout(body.source) &&
      ((body.payout !== undefined && Number(body.payout) !== 0) || body.cancellationIncome !== undefined)) {
    return corsJson(request, { error: 'Save the booking first, then import the paid statement or record a verified payout in its dossier.' }, 400);
  }

  /*
   * A cancellation fee is only income on a cancelled row. Recording one on a confirmed stay would count the same
   * money twice — `payout` is already the money there — so it is refused rather than silently carried.
   */
  if (body.cancellationIncome !== undefined) {
    if (body.status !== 'cancelled') {
      return corsJson(
        request,
        { error: 'cancellationIncome applies only to a cancelled stay. A confirmed stay earns its payout.' },
        400,
      );
    }
    if (typeof body.cancellationIncome !== 'number' || !Number.isFinite(body.cancellationIncome) || body.cancellationIncome <= 0) {
      return corsJson(request, { error: 'cancellationIncome must be a number greater than 0' }, 400);
    }
  }

  const read = await readOrRefuse(
    request,
    () =>
      createReservation(env, {
        guestName: body.guestName ?? 'Guest',
        propertyId: body.propertyId,
        checkIn: body.checkIn,
        checkOut: body.checkOut,
        payout: Number(body.payout ?? 0),
        // Only when it is a real figure. A missing or zero value records nothing rather than
        // claiming the guest paid nothing.
        ...(typeof body.guestTotal === 'number' && Number.isFinite(body.guestTotal) && body.guestTotal > 0
          ? { guestTotal: body.guestTotal }
          : {}),
        ...(typeof body.cancellationIncome === 'number' && Number.isFinite(body.cancellationIncome) && body.cancellationIncome > 0
          ? { cancellationIncome: Math.round(body.cancellationIncome * 100) / 100 }
          : {}),
        source: body.source ?? 'Direct',
        note: body.note,
        status: body.status ?? 'confirmed',
        guestEmail: body.guestEmail,
        guestPhone: body.guestPhone,
        confirmationCode: body.confirmationCode,
        /*
         * Parts, when the host names real ones and this is the Riverhouse. A stray unit on the Ranch would be a
         * booking for a part that does not exist, so only names we actually sell survive. An empty list is omitted
         * entirely, because absent is what "the whole house" means everywhere else — and dropping the field silently
         * is how a part sale used to block all three parts.
         */
        ...(body.propertyId === 'river' && Array.isArray(body.units)
          ? {
              units: body.units.filter((unit): unit is string => RIVER_UNITS.includes(unit as never)),
            }
          : {}),
      }),
    'Saved bookings',
  );
  if (!read.ok) return read.response;
  /*
   * A booking is a change to the book, so it is recorded. The entry names the row and the house only — not the guest, not the
   * money, because both live in the booking itself and an audit log is not a second copy of it.
   */
  const created = read.value as { id?: string; propertyId?: string };
  const logged = await audit(env, {
    actor: auditActorFor(request, env),
    action: 'reservation.create',
    target: String(created?.id ?? 'a booking'),
    note: `${created?.propertyId ?? 'a house'}, ${body.checkIn} to ${body.checkOut}.`,
  });
  return corsJson(request, { ...receivedPayoutView(read.value), ...(logged.ok ? {} : { auditFailed: logged.reason }) }, 201);
};

export const onRequestOptions: PagesFunction = async ({ request }) => corsJson(request, null, 204);

