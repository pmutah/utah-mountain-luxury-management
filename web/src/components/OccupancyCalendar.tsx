import { houseRollingUpCombos, riverCombo } from '../lib/stay-properties';
import { formatCurrency, PROPERTIES, type Reservation } from '../lib/api';
import { guestDossierHash } from '../lib/bot-nav';
import { postsRevenue, revenueOf } from '../lib/cancellation-income';
import { payoutPlatform } from '../lib/channel-payout';
import { currentDayIso } from '../lib/months';

function nightsBetween(checkIn: string, checkOut: string): number {
  const start = new Date(`${checkIn}T00:00:00`);
  const end = new Date(`${checkOut}T00:00:00`);
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
}

function dayNumber(iso: string): number {
  return Number(iso.slice(8, 10));
}

function isActiveStay(r: Reservation): boolean {
  return r.status !== 'cancelled' && r.status !== 'blocked';
}

function sourceLabel(source: string): string {
  const s = source.trim();
  if (/airbnb/i.test(s)) return 'Airbnb';
  if (/vrbo|homeaway/i.test(s)) return 'VRBO';
  if (/booking/i.test(s)) return 'Booking.com';
  if (/direct/i.test(s)) return 'Direct';
  return s || 'Hospitable';
}

function sourceClass(source: string): string {
  const label = sourceLabel(source);
  if (label === 'Airbnb') return 'bg-red-600 border-red-400/60 text-white';
  if (label === 'VRBO') return 'bg-blue-600 border-blue-400/60 text-white';
  if (label === 'Booking.com') return 'bg-indigo-600 border-indigo-400/60 text-white';
  if (label === 'Direct') return 'bg-amber-600 border-amber-400/60 text-white';
  return 'bg-slate-600 border-slate-400/50 text-white';
}

function sourceBadgeClass(source: string): string {
  const label = sourceLabel(source);
  if (label === 'Airbnb') return 'bg-red-800/90 text-white';
  if (label === 'VRBO') return 'bg-blue-800/90 text-white';
  if (label === 'Booking.com') return 'bg-indigo-800/90 text-white';
  if (label === 'Direct') return 'bg-amber-800/90 text-white';
  return 'bg-black/40 text-white';
}

function occupyingNights(res: Reservation, yearMonth: string): Set<number> {
  const [y, m] = yearMonth.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const booked = new Set<number>();
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${yearMonth}-${String(d).padStart(2, '0')}`;
    if (iso >= res.checkIn && iso < res.checkOut) booked.add(d);
  }
  return booked;
}

function StayCard({ res }: { res: Reservation }) {
  const nights = nightsBetween(res.checkIn, res.checkOut);
  const source = sourceLabel(res.source);
  const payout = res.channelPayoutPending ? 'Not yet verified' : formatCurrency(res.payout);
  return (
    <div
      className="mt-0.5 rounded-md bg-black/25 backdrop-blur-[2px] px-1 py-0.5 text-left leading-tight"
      title={`${res.guestName} · ${nights} night${nights === 1 ? '' : 's'} · ${payout} · ${source}`}
    >
      <p className="text-[9px] sm:text-[10px] font-black text-white truncate">{res.guestName}</p>
      <p className="text-[8px] sm:text-[9px] font-bold text-white/95 tabular-nums">
        {res.channelPayoutPending || res.channelPayout || res.payout > 0 ? payout : 'TBD'}
      </p>
      <p className="text-[8px] font-bold text-white/80">
        {nights} {nights === 1 ? 'night' : 'nights'}
      </p>
      <span
        className={`inline-block mt-0.5 rounded px-1 py-px text-[7px] font-black uppercase tracking-wide ${sourceBadgeClass(res.source)}`}
      >
        {source}
      </span>
    </div>
  );
}

export function OccupancyCalendar({
  propertyId,
  month,
  reservations,
}: {
  propertyId: string;
  month: string;
  reservations: Reservation[];
}) {
  const [y, m] = month.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const firstDow = new Date(y, m - 1, 1).getDay();
  const todayIso = currentDayIso();
  const todayDay = todayIso.startsWith(month) ? Number(todayIso.slice(8, 10)) : null;
  const stays = reservations.filter((r) => houseRollingUpCombos(r.propertyId) === propertyId && isActiveStay(r));

  const nightsByDay = new Map<number, Reservation[]>();
  const checkInByDay = new Map<number, Reservation[]>();

  for (const res of stays) {
    const nights = occupyingNights(res, month);
    nights.forEach((d) => {
      const list = nightsByDay.get(d) ?? [];
      list.push(res);
      nightsByDay.set(d, list);
    });
    const checkInDay =
      res.checkIn.startsWith(month) ? dayNumber(res.checkIn) : nights.has(1) ? 1 : null;
    if (checkInDay != null && nights.has(checkInDay)) {
      const list = checkInByDay.get(checkInDay) ?? [];
      list.push(res);
      checkInByDay.set(checkInDay, list);
    }
  }

  const cells: (number | null)[] = [
    ...Array.from({ length: firstDow }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="bg-slate-900 rounded-[40px] border border-slate-800 overflow-hidden">
      <div className="p-6 border-b border-slate-800 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h4 className="text-sm font-black uppercase tracking-widest">Occupancy calendar</h4>
          <p className="text-[10px] text-slate-500 font-bold mt-1">{PROPERTIES[propertyId]?.name}</p>
        </div>
        <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wide">
          Check-in shows guest and host net. Channel payouts appear once verified.
        </p>
      </div>
      <div className="p-3 sm:p-4">
        <div className="grid grid-cols-7 gap-1 text-[9px] font-bold text-slate-600 uppercase text-center mb-2">
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((day, i) => {
            if (day === null) return <div key={`e-${i}`} className="min-h-[4.5rem] sm:min-h-[6.5rem]" />;
            const occupying = nightsByDay.get(day) ?? [];
            const checkIns = checkInByDay.get(day) ?? [];
            const occupied = occupying.length > 0;
            const isToday = todayDay === day;
            const toneSource = (checkIns[0] ?? occupying[0])?.source ?? '';
            return (
              <div
                key={day}
                data-bot={isToday ? 'calendar-today' : undefined}
                aria-current={isToday ? 'date' : undefined}
                className={`min-h-[4.5rem] sm:min-h-[6.5rem] rounded-lg border p-1 flex flex-col ${
                  occupied
                    ? `${sourceClass(toneSource)}${checkIns.length && !isToday ? ' ring-1 ring-white/30' : ' opacity-90'}`
                    : 'bg-slate-950/50 text-slate-600 border-slate-800/50'
                }${isToday ? ' ring-2 ring-amber-400' : ''}`}
              >
                <span
                  className={`text-[10px] font-black leading-none ${
                    isToday
                      ? 'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-slate-950'
                      : occupied
                        ? 'text-white/90'
                        : 'text-slate-500'
                  }`}
                  title={isToday ? 'Today' : undefined}
                >
                  {day}
                </span>
                {checkIns.map((res) => (
                  <StayCard key={res.id} res={res} />
                ))}
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 mt-4 text-[9px] font-bold text-slate-500 uppercase">
          <span>
            {nightsByDay.size} booked nights · {((nightsByDay.size / daysInMonth) * 100).toFixed(0)}% of
            month
          </span>
          <span className="hidden sm:inline text-slate-700">·</span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-red-600" /> Airbnb
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-2.5 h-2.5 rounded-sm bg-blue-600" /> VRBO
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-2 h-2 rounded-sm bg-indigo-500" /> Booking.com
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-amber-400" /> Today
          </span>
        </div>
      </div>
    </div>
  );
}

export function RevenueLog({
  propertyId,
  month,
  reservations,
}: {
  propertyId: string;
  month: string;
  reservations: Reservation[];
}) {
  /*
   * A cancelled stay normally has no row here: the guest never arrived, so there is no money to show.
   *
   * A cancellation with a paid fee or a verified net refund belongs here, but it does not count as a stay.
   * `revenueOf` keeps that figure separate from the booked stay's payout.
   */
  const list = reservations.filter(
    (r) => houseRollingUpCombos(r.propertyId) === propertyId && r.checkIn.startsWith(month) && postsRevenue(r),
  );

  if (!list.length) {
    return null;
  }

  return (
    <div className="p-4 space-y-2">
      {list.map((res) => {
        const nights = nightsBetween(res.checkIn, res.checkOut);
        const cancelled = res.status === 'cancelled';
        const payoutPending = !cancelled && res.channelPayoutPending;
        const payoutVerified = !res.channelPayoutPending && Boolean(res.channelPayout);
        const earned = revenueOf(res);
        const payout = payoutPending ? 'Not yet verified' : payoutVerified || earned > 0 ? formatCurrency(earned) : 'TBD';
        const canOpenPayoutDossier = !cancelled && payoutPlatform(res.source) && (payoutPending || payoutVerified);
        return (
          <div
            key={res.id}
            data-bot="revenue-row"
            data-status={res.status ?? 'confirmed'}
            className="flex justify-between items-center p-4 bg-slate-950/50 rounded-2xl border border-slate-800/50"
          >
            <div className="min-w-0">
              {canOpenPayoutDossier ? (
                <a className="block font-black text-sm text-white truncate underline underline-offset-2" href={guestDossierHash(res.id)}>{res.guestName}</a>
              ) : (
                <p className="font-black text-sm text-white truncate">{res.guestName}</p>
              )}
              <p className="text-[9px] text-slate-500 font-bold uppercase tracking-tighter">
                {res.checkIn.slice(5)} to {res.checkOut.slice(5)} · {nights}{' '}
                {nights === 1 ? 'night' : 'nights'} · {sourceLabel(res.source)}
                {riverCombo(res.propertyId) ? ` · ${riverCombo(res.propertyId)!.shortName}` : ''}
                {cancelled ? ' · cancelled' : ''}
              </p>
            </div>
            <div className="text-right shrink-0 ml-2">
              <p className="font-black text-sm text-slate-300">
                {payout}
              </p>
              <p className="text-[8px] text-slate-600 font-bold uppercase">
                {cancelled ? earned < 0 ? 'Cancellation refund' : 'Cancellation fee' : 'Host-net'}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
