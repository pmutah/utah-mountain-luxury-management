import { useEffect, useState } from 'react';
import type { OwnerPortalPeriod, OwnerPortalView } from '../lib/owner-portal';
import { halfIsExact, ownerTransferBalanceLine } from '../lib/owner-portal';
import { aheadChannelsLine, aheadLine, gapLine, type OwnerAhead } from '../lib/owner-ahead';
import { addMonths, currentYearMonth } from '../lib/months';
import { CHANNEL_PAYOUT_BASIS_NOTE } from '../lib/channel-payout';

type TransferBlock = {
  stored: boolean;
  items: Array<{ id: string; line: string; status: string }>;
  recordedCents: number | null;
  reason?: string;
  changesBooks?: false;
};

type AheadBlock = OwnerAhead & {
  blocksReady: boolean;
};

type Loaded = OwnerPortalView & {
  period: OwnerPortalPeriod;
  month: string;
  empty: boolean;
  ahead?: AheadBlock;
  transfers?: TransferBlock;
};

const PERIOD_LABELS: Array<{ id: OwnerPortalPeriod; label: string }> = [
  { id: 'ytd', label: 'Year to date' },
  { id: 'ttm', label: 'Trailing 12' },
  { id: 'quarter', label: 'Quarter' },
  { id: 'month', label: 'This month' },
];

function transferMoney(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function money(value: number): string {
  return value.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
}

/**
 * Todd's read-only statement at `/owner/:token`. It names Ranch and River only, has no edit or
 * download control, and does not change a booking or an expense.
 */
export function OwnerPortal({ token }: { token: string }) {
  const [data, setData] = useState<Loaded | null>(null);
  const [period, setPeriod] = useState<OwnerPortalPeriod>('ytd');
  const [anchorMonth, setAnchorMonth] = useState<string>(currentYearMonth);
  const [state, setState] = useState<'loading' | 'ready' | 'invalid' | 'paused' | 'error'>('loading');

  useEffect(() => {
    let cancel = false;
    void fetch(`/api/owner/${encodeURIComponent(token)}?period=${period}&month=${encodeURIComponent(anchorMonth)}`)
      .then(async (res) => {
        const type = res.headers.get('content-type') ?? '';
        if (!type.includes('application/json')) throw new Error('not json');
        const body = (await res.json()) as Loaded & { storageReads?: string; error?: string };
        return { res, body };
      })
      .then(({ res, body }) => {
        if (cancel) return;
        /*
         * Two different refusals mean the same thing to Todd: the link does not work.
         *
         * A token that was minted and then revoked reaches the route, which answers 404. A token that is
         * malformed — truncated by a mail client wrapping the line, or mistyped — never reaches the route,
         * because the middleware's shape check sends it to the host gate, which answers 401. That used to fall
         * through to the generic "could not be read" screen, which reads like the books are broken and invites
         * a second try instead of asking for a new link. Both are "this link is not valid".
         */
        if (res.status === 404 || res.status === 401) {
          setState('invalid');
          return;
        }
        if (body.storageReads === 'paused') {
          setState('paused');
          return;
        }
        if (!res.ok) {
          setState('error');
          return;
        }
        setData(body);
        setState('ready');
      })
      .catch(() => {
        if (!cancel) setState('error');
      });
    return () => {
      cancel = true;
    };
  }, [token, period, anchorMonth]);

  return (
    <div className="mx-auto max-w-3xl px-5 py-10" data-bot="owner-portal" data-state={state}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#8a6f2f]">Utah Mountain Luxury</p>
      <h1 className="mt-2 font-display text-3xl text-[#1d1a15]">Todd’s Ranch and River statement</h1>
      <p className="mt-2 text-sm text-[#5d564b]">
        Read only. This page does not change a booking or a saved expense, and it does not send anything.
      </p>

      {state === 'loading' && (
        <p className="mt-8 text-sm text-[#5d564b]" data-bot="owner-portal-loading">
          Reading the statement…
        </p>
      )}

      {state === 'invalid' && (
        <p className="mt-8 text-sm text-[#5d564b]" data-bot="owner-portal-invalid">
          This owner link is not valid. Ask Brandon for a new one. Nothing was read.
        </p>
      )}

      {state === 'paused' && (
        <p className="mt-8 text-sm text-[#5d564b]" data-bot="owner-portal-paused">
          Saved bookings or expenses could not be read. This page is not using a stand-in statement, and nothing was
          written over them.
        </p>
      )}

      {state === 'error' && (
        <p className="mt-8 text-sm text-[#5d564b]" data-bot="owner-portal-error">
          The statement could not be read just now. It is not empty. Nothing was written.
        </p>
      )}

      {state === 'ready' && data && (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-2" data-bot="owner-portal-controls">
            {PERIOD_LABELS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPeriod(item.id)}
                data-bot={`owner-portal-period-${item.id}`}
                aria-pressed={period === item.id}
                className={`rounded-full border px-4 py-2 text-xs uppercase tracking-[0.16em] ${
                  period === item.id ? 'border-[#8a6f2f] bg-[#8a6f2f] text-white' : 'border-[#cfc6b6] text-[#5d564b]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setAnchorMonth((value) => addMonths(value, -1))}
              data-bot="owner-portal-earlier"
              className="rounded-full border border-[#cfc6b6] px-3 py-2 text-xs uppercase tracking-[0.14em] text-[#5d564b]"
            >
              Earlier
            </button>
            <button
              type="button"
              onClick={() => setAnchorMonth((value) => addMonths(value, 1))}
              data-bot="owner-portal-later"
              className="rounded-full border border-[#cfc6b6] px-3 py-2 text-xs uppercase tracking-[0.14em] text-[#5d564b]"
            >
              Later
            </button>
          </div>

          <section className="mt-6 rounded-3xl border border-[#e2dbcd] bg-white p-6" data-bot="owner-portal-total">
            <p className="text-sm text-[#5d564b]">{data.rangeLabel}</p>
            <p className="mt-2 font-display text-4xl text-[#1d1a15]" data-bot="owner-portal-todd">
              {money(data.todd)}
            </p>
            <p className="mt-1 text-sm text-[#5d564b]" data-bot="owner-portal-fee">
              Todd’s share after the management fee. The fee was {money(data.fee)} of {money(data.feeBasis)} of rent after
              cleaning.
            </p>
            {/*
              A closed-period statement, said out loud.
              Todd opened this on 2026-11-08 and saw the River House at 0 stays and $0 in a "year to date" that runs to
              November — which reads as a dead asset when two confirmed River stays worth $20,733 are already on the
              calendar for December. A settled statement must not include them; that would mix what happened with what
              is booked. Saying where the window ends is what stops the zero being read as the house's whole story.
            */}
            <p className="mt-1 text-xs text-[#5d564b]" data-bot="owner-portal-window">
              This statement covers completed months only, so it ends before the nights already booked later in the year.{' '}
              {CHANNEL_PAYOUT_BASIS_NOTE} A house at $0 here is not an empty house.
            </p>
            {/*
              Only shown when a month had a stay but no cleaning receipt, because the fee basis and the
              costs line both use an assumed figure for it. An estimate presented as a receipt is the
              kind of thing an owner should not have to discover by dividing.
            */}
            {data.houses.some((house) => house.estimatedCleaning > 0) && (
              <p className="mt-2 text-xs text-[#7a7264]" data-bot="owner-portal-estimate">
                {money(data.houses.reduce((total, house) => total + house.estimatedCleaning, 0))} of the cleaning above is
                estimated — a stay was booked but no cleaning receipt was entered for that month. Add the receipt and this
                figure, and the share, update on their own.
              </p>
            )}
          </section>

          {data.empty && (
            <p className="mt-6 text-sm text-[#5d564b]" data-bot="owner-portal-empty">
              There is no Ranch or River statement for this period yet. That is not a zero.
            </p>
          )}

          {!data.empty && (
            <section className="mt-6 rounded-3xl border border-[#e2dbcd] bg-white p-6" data-bot="owner-portal-houses">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8a6f2f]">By house</p>
              <table className="mt-3 w-full text-left text-sm">
                <thead className="text-[#5d564b]">
                  <tr>
                    <th className="py-2 font-normal">House</th>
                    <th className="py-2 font-normal">Stays</th>
                    <th className="py-2 font-normal">Host payout</th>
                    <th className="py-2 font-normal">Costs</th>
                    <th className="py-2 font-normal">Todd</th>
                  </tr>
                </thead>
                <tbody>
                  {data.houses.map((house) => (
                    <tr key={house.id} data-bot="owner-portal-house" data-house={house.id} className="border-t border-[#efe9dd]">
                      <td className="py-2 align-top">
                        {house.name}
                        {/*
                          The working, so the share can be checked by hand. Cleaning sits inside the
                          costs column and is also taken off before the fee; showing both is what makes
                          the row add up instead of looking a few thousand light.

                          The half is the figure that is paid, not an arithmetic identity. `leftover / 2` and the published share
                          differ by a cent or two because the share is rounded to cents **per month** and then summed, so the year
                          agrees with the monthly column. This page said "Half is $3,236.18" beside "-$6,472.33 left", which does
                          not halve — measured on production 2026-11-10. The host-side `OwnerStatement` was fixed for this; this
                          is the page the owner actually receives, and it had the same sentence.
                        */}
                        <span className="mt-1 block text-xs text-[#7a7264]" data-bot="owner-portal-working">
                          {money(house.leftover)} after the {money(house.fee)} fee and costs.{' '}
                          {halfIsExact(house.leftover, house.todd)
                            ? `Half is ${money(house.todd)}.`
                            : `Todd's half is ${money(house.todd)}, rounded to the cent in each month.`}
                        </span>
                        {/*
                          The cleaning figure itself. The line above says "after the fee and costs" and the header says the
                          fee is charged on rent after cleaning, but the number was never shown — so an owner checking the
                          arithmetic by hand had to take it on trust. The route has always sent it; nothing drew it.
                        */}
                        {house.cleaning > 0 && (
                          <span className="mt-1 block text-xs text-[#7a7264]" data-bot="owner-portal-cleaning">
                            Cleaning {money(house.cleaning)} is inside the costs and is taken off before the fee.
                          </span>
                        )}
                      </td>
                      <td className="py-2 align-top">{house.stays}</td>
                      <td className="py-2 align-top">{money(house.revenue)}</td>
                      <td className="py-2 align-top">{money(house.costs)}</td>
                      <td className="py-2 align-top">{money(house.todd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {data.months.length > 0 && (
            <section className="mt-6 rounded-3xl border border-[#e2dbcd] bg-white p-6" data-bot="owner-portal-months">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8a6f2f]">By month</p>
              <ul className="mt-3 space-y-1 text-sm">
                {data.months.map((row) => (
                  <li key={row.month} data-bot="owner-portal-month" className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-[#efe9dd] py-2">
                    <span>{row.label}</span>
                    <span className="text-xs text-[#7a7264]">
                      Ranch {money(row.ranch)} · River {money(row.river)}
                    </span>
                    <span className="font-medium text-[#1d1a15]">{money(row.todd)}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {data.ahead && (
            <section className="mt-6 rounded-3xl border border-[#e2dbcd] bg-white p-6" data-bot="owner-portal-ahead">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8a6f2f]">On the books ahead</p>
              <p className="mt-2 text-sm text-[#5d564b]">
                Upcoming Ranch and River stays that still have nights ahead. Guest names stay off this page, and future
                stays are separate from the settled share above until their month closes.
              </p>
              <ul className="mt-3 space-y-1.5 text-sm text-[#1d1a15]">
                {data.ahead.houses.map((house) => (
                  <li key={house.id} data-bot={`owner-portal-ahead-${house.id}`}>
                    {aheadLine(house)}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-[#5d564b]" data-bot="owner-portal-ahead-channels">
                {aheadChannelsLine(data.ahead)}
              </p>
              {!data.ahead.blocksReady ? (
                <p className="mt-3 text-xs text-[#7a7264]" data-bot="owner-portal-blocks-unread">
                  Calendar blocks could not be read, so open stretches are not listed.
                </p>
              ) : (
                <ul className="mt-3 space-y-1 text-xs text-[#5d564b]" data-bot="owner-portal-gaps">
                  {data.ahead.houses.flatMap((house) =>
                    house.gaps.map((gap) => (
                      <li key={`${house.id}-${gap.start}`} data-bot={`owner-portal-gap-${house.id}`}>
                        {gapLine(house.name, gap)}
                      </li>
                    )),
                  )}
                </ul>
              )}
            </section>
          )}

          <section className="mt-6 rounded-3xl border border-[#e2dbcd] bg-white p-6" data-bot="owner-portal-transfers">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#8a6f2f]">Recorded transfers</p>
            <p className="mt-2 text-sm text-[#5d564b]">
              Money recorded as sent or returned. It does not change the share above, and this page cannot add or void one.
            </p>
            {!data.transfers ? (
              <p className="mt-3 text-sm text-[#5d564b]" data-bot="owner-portal-transfers-off">
                Recorded transfers could not be read. That does not mean none were sent.
              </p>
            ) : data.transfers.stored ? (
              <>
                <p className="mt-3 text-sm" data-bot="owner-portal-transfers-total">
                  {transferMoney(data.transfers.recordedCents ?? 0)} recorded. The share above is unchanged.
                </p>
                <p className="mt-1 text-xs text-[#7a7264]" data-bot="owner-portal-transfer-reconcile">
                  {ownerTransferBalanceLine(data.todd, data.transfers.recordedCents ?? 0)}
                </p>
                <ul className="mt-3 space-y-2 text-sm">
                  {data.transfers.items.length === 0 ? (
                    <li>Nothing is recorded as sent. That is not the same as nothing being owed.</li>
                  ) : (
                    data.transfers.items.map((item) => (
                      <li key={item.id} data-bot="owner-portal-transfer" data-status={item.status}>
                        {item.line}
                      </li>
                    ))
                  )}
                </ul>
              </>
            ) : (
              <p className="mt-3 text-sm text-[#5d564b]" data-bot="owner-portal-transfers-off">
                {data.transfers.reason ?? 'Recorded transfers could not be read.'} That does not mean none were sent.
              </p>
            )}
          </section>

          <section className="mt-6 rounded-3xl border border-[#e2dbcd] bg-[#faf7f1] p-6" data-bot="owner-portal-notes">
            <ul className="space-y-2 text-sm text-[#5d564b]">
              {data.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
