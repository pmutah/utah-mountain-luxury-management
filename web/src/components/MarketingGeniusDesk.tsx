/**
 * Autonomous CMO desk.
 *
 * Alpine Pine and Fresh Snow both come from the shared tokens (`--uml-*`),
 * so this screen does not carry a second palette.
 */

import { useEffect, useRef, useState, type FormEvent } from 'react';
import type {
  ChannelSyncHealth,
  HouseForecast,
  MarketingCampaign,
  MarketingDeskSnapshot,
  OccupancyGap,
} from '../lib/marketing-types';

type DeskState = MarketingDeskSnapshot;

const HOUSES = [
  { id: 'river', label: 'River House', bot: 'marketing-forecast-river' },
  { id: 'ranch', label: 'Ranch House', bot: 'marketing-forecast-ranch' },
  { id: 'lindon', label: 'Lindon House', bot: 'marketing-forecast-lindon' },
] as const;

const SYNC_CHANNELS = [
  { channel: 'airbnb', bot: 'marketing-sync-airbnb' },
  { channel: 'vrbo', bot: 'marketing-sync-vrbo' },
  { channel: 'booking_com', bot: 'marketing-sync-booking_com' },
  { channel: 'direct', bot: 'marketing-sync-direct' },
] as const;

function money(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
}

function pct(spent: number, cap: number): number {
  if (cap <= 0) return spent > 0 ? 100 : 0;
  return Math.max(0, Math.min(100, Math.round((spent / cap) * 100)));
}

async function call(method: string, body?: unknown): Promise<DeskState & { error?: string; ok?: boolean }> {
  const response = await fetch('/api/marketing/autopilot', {
    method,
    credentials: 'include',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await response.json().catch(() => ({}))) as DeskState & { error?: string; ok?: boolean };
  if (!response.ok) throw new Error(data.error || `The desk could not be reached (${response.status}).`);
  return data;
}

function Bar({ label, spent, cap, bot }: { label: string; spent: number; cap: number; bot: string }) {
  const width = pct(spent, cap);
  return (
    <div data-bot={bot}>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="uml-num text-[var(--uml-muted)]">
          {money(spent)} / {money(cap)}
        </span>
      </div>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--uml-surface-2)]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={cap}
        aria-valuenow={spent}
        aria-label={label}
      >
        <div className="h-full rounded-full bg-[var(--uml-gold)]" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

function syncLabel(sync: ChannelSyncHealth[keyof ChannelSyncHealth]): string {
  if (sync.state === 'live') return 'Live';
  if (sync.state === 'fresh') return 'Fresh';
  if (sync.state === 'stale') return 'Stale';
  return 'Not connected';
}

export function MarketingGeniusDesk() {
  const [data, setData] = useState<DeskState | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [running, setRunning] = useState(false);
  const [monthly, setMonthly] = useState('1500');
  const [daily, setDaily] = useState('100');
  const [targetRoas, setTargetRoas] = useState('2');
  const dirty = useRef(false);
  const [title, setTitle] = useState('Canyon weekend');
  const [propertyId, setPropertyId] = useState('river');
  const [checkIn, setCheckIn] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [audience, setAudience] = useState('Visiting families');
  const [budget, setBudget] = useState('40');

  async function load() {
    const next = await call('GET');
    setData(next);
    setError('');
    if (!dirty.current && next.policy) {
      setMonthly(String(next.policy.monthlySpendCapCents / 100));
      setDaily(String(next.policy.dailySpendCapCents / 100));
      setTargetRoas(String(next.policy.targetRoas));
    }
  }

  useEffect(() => {
    let cancel = false;
    load().catch((err: unknown) => {
      if (!cancel) setError(err instanceof Error ? err.message : 'The marketing desk could not be read.');
    });
    const timer = window.setInterval(() => {
      load().catch(() => undefined);
    }, 60_000);
    return () => {
      cancel = true;
      window.clearInterval(timer);
    };
  }, []);

  async function runTick() {
    setRunning(true);
    setNotice('');
    try {
      await call('POST', { action: 'run_tick' });
      setNotice('Demand and campaign tick finished. Muse and Amanda have the report.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The tick failed.');
    } finally {
      setRunning(false);
    }
  }

  async function saveCaps() {
    setNotice('');
    try {
      await call('PUT', {
        monthlySpendCapCents: Math.round(Number(monthly) * 100),
        dailySpendCapCents: Math.round(Number(daily) * 100),
        targetRoas: Number(targetRoas),
        autonomousMode: true,
        approvalGateRequired: false,
      });
      dirty.current = false;
      setNotice('Spend caps saved. Approval gates stay off.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The caps could not be saved.');
    }
  }

  async function setStatus(campaign: MarketingCampaign, action: 'pause_campaign' | 'resume_campaign') {
    setNotice('');
    try {
      await call('POST', { action, campaignId: campaign.id });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The campaign could not be updated.');
    }
  }

  async function launchCustom(event: FormEvent) {
    event.preventDefault();
    setNotice('');
    try {
      await call('POST', {
        action: 'launch_campaign',
        title,
        propertyId,
        checkIn,
        checkOut,
        audienceSegment: audience,
        dailyBudgetCents: Math.round(Number(budget) * 100),
      });
      setNotice('Custom campaign launched under the owner cap.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The campaign could not be launched.');
    }
  }

  const forecast = (id: HouseForecast['propertyId']) => data?.forecast.find((house) => house.propertyId === id);

  return (
    <section className="space-y-6" data-bot="marketing-genius-desk" data-theme-aware="alpine-pine-fresh-snow">
      <div className="uml-panel rounded-3xl p-5 sm:p-6">
        <p className="uml-kicker">Autonomous CMO</p>
        <h2 className="mt-1 font-display text-4xl leading-none">Occupancy command</h2>
        <p className="mt-3 text-sm tracking-[0.14em] text-[var(--uml-gold)]" data-bot="marketing-autonomous-status">
          {data?.policy.autonomousMode === false
            ? 'AUTONOMOUS PAUSED BY OWNER — APPROVAL GATES STAY OFF'
            : 'AUTONOMOUS 24/7 — ZERO APPROVAL GATES'}
        </p>
        <p className="mt-2 max-w-3xl text-sm text-[var(--uml-muted)]">
          The loop launches event campaigns, shifts budget, and publishes offers on its own. The brakes are the owner spend cap and each house&apos;s rate floor. External ad charges stay at zero until Google or Meta actually reports them.
        </p>
        {data && (
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <Bar
              label="Monthly spend cap"
              spent={data.spendMonthCents}
              cap={data.policy.monthlySpendCapCents}
              bot="marketing-spend-month"
            />
            <Bar
              label="Daily spend cap"
              spent={data.spendTodayCents}
              cap={data.policy.dailySpendCapCents}
              bot="marketing-spend-day"
            />
          </div>
        )}
        <div className="mt-5 flex flex-wrap items-end gap-3">
          <label className="text-xs text-[var(--uml-muted)]">
            Monthly cap ($)
            <input
              className="mt-1 block w-28 rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
              data-bot="marketing-cap-month"
              value={monthly}
              onChange={(event) => {
                dirty.current = true;
                setMonthly(event.target.value);
              }}
            />
          </label>
          <label className="text-xs text-[var(--uml-muted)]">
            Daily cap ($)
            <input
              className="mt-1 block w-28 rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
              data-bot="marketing-cap-day"
              value={daily}
              onChange={(event) => {
                dirty.current = true;
                setDaily(event.target.value);
              }}
            />
          </label>
          <label className="text-xs text-[var(--uml-muted)]">
            Target ROAS
            <input
              className="mt-1 block w-24 rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
              data-bot="marketing-target-roas"
              value={targetRoas}
              onChange={(event) => {
                dirty.current = true;
                setTargetRoas(event.target.value);
              }}
            />
          </label>
          <button type="button" className="uml-gold-btn rounded-full px-4 py-2 text-xs uppercase tracking-[0.14em]" data-bot="marketing-save-caps" onClick={saveCaps}>
            Save caps
          </button>
          <button
            type="button"
            className="uml-gold-btn rounded-full px-4 py-2 text-xs uppercase tracking-[0.14em] disabled:opacity-60"
            data-bot="marketing-run-tick"
            onClick={runTick}
            disabled={running}
          >
            {running ? 'Running tick…' : 'Run Demand & Campaign Tick Now'}
          </button>
        </div>
        {!data && !error && (
          <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="marketing-loading">
            Reading the occupancy book…
          </p>
        )}
        {notice && (
          <p className="mt-3 text-sm text-[var(--uml-success)]" data-bot="marketing-notice">
            {notice}
          </p>
        )}
        {error && (
          <p className="mt-3 text-sm text-[var(--uml-danger)]" data-bot="marketing-error">
            {error}
          </p>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {HOUSES.map((house) => {
          const card = forecast(house.id);
          const month = card?.windows.find((window) => window.days === 30);
          return (
            <article key={house.id} className="uml-panel rounded-3xl p-5" data-bot={house.bot}>
              <p className="uml-kicker">{house.label}</p>
              <h3 className="mt-1 font-display text-3xl leading-none">{month ? `${month.occupancyPct}%` : '—'}</h3>
              <p className="mt-1 text-xs text-[var(--uml-muted)]">30-day occupancy</p>
              <ul className="mt-4 space-y-2 text-sm">
                {(card?.windows ?? []).map((window) => (
                  <li key={window.days} className="flex justify-between gap-3">
                    <span>{window.days} days</span>
                    <span className="uml-num text-right">
                      {window.occupancyPct}% · {money(window.projectedRevenueCents)}
                    </span>
                  </li>
                ))}
              </ul>
              {card?.windows[0]?.note && <p className="mt-3 text-xs text-[var(--uml-muted)]">{card.windows[0].note}</p>}
            </article>
          );
        })}
      </div>

      {data && (
        <div className="uml-panel rounded-3xl p-5" data-bot="marketing-sync-health">
          <p className="uml-kicker">Channel sync</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            {SYNC_CHANNELS.map(({ channel, bot }) => {
              const row = data.sync[channel];
              return (
                <div key={channel} className="rounded-2xl border border-[var(--uml-line)] px-3 py-3" data-bot={bot}>
                  <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">{channel.replace('_', '.')}</p>
                  <p className="mt-1 text-sm">{syncLabel(row)}</p>
                  <p className="mt-1 text-xs text-[var(--uml-muted)]">{row.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="uml-panel rounded-3xl p-5" data-bot="marketing-event-radar">
          <p className="uml-kicker">Local event radar</p>
          <ul className="mt-3 space-y-3">
            {(data?.upcomingEvents ?? []).slice(0, 8).map((event) => (
              <li key={event.id} className="text-sm">
                <p>
                  <span className="text-[var(--uml-gold)]">{event.name}</span>
                  {` · ${event.startDate}`}
                </p>
                <p className="text-[var(--uml-muted)]">
                  {event.category.replace('_', ' ')} · {event.estimatedDemandBoostPct}% demand
                  {event.fanbaseOrigin ? ` · ${event.fanbaseOrigin}` : ''}
                </p>
              </li>
            ))}
            {data && data.upcomingEvents.length === 0 && <li className="text-sm text-[var(--uml-muted)]">No catalysts in the next 90 days.</li>}
          </ul>
        </div>
        <div className="uml-panel rounded-3xl p-5" data-bot="marketing-gaps">
          <p className="uml-kicker">Empty-night matcher</p>
          <ul className="mt-3 space-y-3">
            {(data?.gaps ?? []).slice(0, 8).map((gap: OccupancyGap) => (
              <li key={`${gap.propertyId}-${gap.checkIn}-${gap.matchedEvent?.id ?? gap.recommendedStrategy}`} className="text-sm">
                <p>
                  {gap.propertyId} · {gap.checkIn} to {gap.checkOut} · {gap.nights} nights
                </p>
                <p className="text-[var(--uml-muted)]">
                  {gap.riskLevel} · {gap.recommendedStrategy.replaceAll('_', ' ')}
                  {gap.matchedEvent ? ` · ${gap.matchedEvent.name}` : ''}
                </p>
              </li>
            ))}
            {data && data.gaps.length === 0 && <li className="text-sm text-[var(--uml-muted)]">No open nights in the window.</li>}
          </ul>
        </div>
      </div>

      <div data-bot="marketing-campaigns">
        <p className="uml-kicker">Active autonomous campaigns</p>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          {(data?.campaigns ?? []).map((campaign) => (
            <article key={campaign.id} className="uml-panel rounded-3xl p-5" data-bot="marketing-campaign" data-campaign={campaign.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-2xl leading-tight">{campaign.title}</h3>
                  <p className="mt-1 text-xs text-[var(--uml-muted)]">
                    {campaign.propertyId} · {campaign.targetDates.checkIn} to {campaign.targetDates.checkOut} · {campaign.status}
                  </p>
                </div>
                <p className="text-xs uppercase tracking-[0.12em] text-[var(--uml-gold)]" data-bot="marketing-connector-status">
                  {campaign.connectorStatus.replaceAll('_', ' ')}
                </p>
              </div>
              <p className="mt-2 text-sm text-[var(--uml-muted)]">{campaign.audienceSegment}</p>
              <p className="mt-2 text-sm uml-num">
                {money(campaign.spentCents)} committed · {money(campaign.dailyBudgetCents)} / day
              </p>
              <ul className="mt-3 space-y-2">
                {campaign.variants.map((variant) => (
                  <li key={variant.id} className="rounded-2xl border border-[var(--uml-line)] px-3 py-2 text-sm">
                    <p>
                      {variant.id}. {variant.headline}
                      {variant.status === 'winner' && (
                        <span className="ml-2 text-[var(--uml-gold)]" data-bot="marketing-variant-winner">
                          Winner
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[var(--uml-muted)]">
                      {variant.impressions} impressions · {variant.clicks} clicks · {variant.quotes} quotes · {variant.bookings} bookings · ROAS {variant.roas} · {variant.status}
                    </p>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex gap-2">
                {campaign.status === 'paused' ? (
                  <button type="button" className="uml-nav" data-bot="marketing-resume" onClick={() => setStatus(campaign, 'resume_campaign')}>
                    Resume
                  </button>
                ) : (
                  <button type="button" className="uml-nav" data-bot="marketing-pause" onClick={() => setStatus(campaign, 'pause_campaign')}>
                    Pause
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>

      <form className="uml-panel rounded-3xl p-5" data-bot="marketing-launch-custom" onSubmit={launchCustom}>
        <p className="uml-kicker">Custom campaign</p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <input className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" data-bot="marketing-custom-title" value={title} onChange={(event) => setTitle(event.target.value)} aria-label="Campaign title" />
          <select className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" data-bot="marketing-custom-house" value={propertyId} onChange={(event) => setPropertyId(event.target.value)} aria-label="House">
            <option value="river">The River House</option>
            <option value="river:main-lodge">River Main Lodge</option>
            <option value="river:recreation-wing">River Recreation Wing</option>
            <option value="river:garage-suite">River Garage Suite</option>
            <option value="ranch">The Ranch House</option>
            <option value="lindon">The Lindon House</option>
          </select>
          <input className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" data-bot="marketing-custom-audience" value={audience} onChange={(event) => setAudience(event.target.value)} aria-label="Audience" />
          <input className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" data-bot="marketing-custom-in" type="date" value={checkIn} onChange={(event) => setCheckIn(event.target.value)} aria-label="Check in" />
          <input className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" data-bot="marketing-custom-out" type="date" value={checkOut} onChange={(event) => setCheckOut(event.target.value)} aria-label="Check out" />
          <input className="rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm" data-bot="marketing-custom-budget" value={budget} onChange={(event) => setBudget(event.target.value)} aria-label="Daily budget dollars" />
        </div>
        <button type="submit" className="uml-gold-btn mt-3 rounded-full px-4 py-2 text-xs uppercase tracking-[0.14em]" data-bot="marketing-custom-launch">
          Launch under the cap
        </button>
      </form>

      <div className="uml-panel rounded-3xl p-5" data-bot="marketing-feed">
        <p className="uml-kicker">Muse & Amanda</p>
        <ul className="mt-3 space-y-3" aria-live="polite">
          {(data?.feed ?? []).slice(-12).reverse().map((entry) => (
            <li key={entry.id} className="text-sm" data-bot="marketing-feed-entry">
              <p className="text-[var(--uml-gold)]">{entry.title}</p>
              <p className="text-[var(--uml-muted)]">{entry.body}</p>
            </li>
          ))}
          {data && data.feed.length === 0 && <li className="text-sm text-[var(--uml-muted)]">No autonomous decisions yet.</li>}
        </ul>
      </div>
    </section>
  );
}
