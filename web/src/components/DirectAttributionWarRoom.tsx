import { useId, useMemo } from 'react';
import type { Reservation } from '../lib/api';
import { denverToday } from '../lib/market/dates';
import {
  attributeChannels,
  type AttributionChannel,
  type ChannelMixRow,
  type DirectAttribution,
  type WaterfallBar,
  type WingYieldRow,
} from '../lib/direct-attribution';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Chart chrome uses those tokens, so the board follows whichever theme is on.
 */
const ROOM_CSS = `
[data-bot="direct-attribution-war-room"] {
  color: var(--uml-ink);
  background:
    radial-gradient(880px 200px at 0% 0%, var(--uml-bg-glow), transparent 58%),
    var(--uml-card);
}
[data-bot="direct-attribution-war-room"] .daw-num {
  font-variant-numeric: tabular-nums;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="direct-attribution-war-room"] * {
    transition: none !important;
    animation: none !important;
  }
}
`;

const CHANNEL_FILL: Record<AttributionChannel, string> = {
  direct: 'var(--uml-gold)',
  airbnb: 'var(--uml-danger)',
  vrbo: 'var(--uml-glacier)',
  hospitable_other: 'var(--uml-muted)',
};

const TONE_FILL: Record<WaterfallBar['tone'], string> = {
  gross: 'var(--uml-ink)',
  fee: 'var(--uml-danger)',
  kept: 'var(--uml-glacier)',
  direct: 'var(--uml-gold)',
  avoided: 'var(--uml-success)',
};

function formatMoney(value: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatPercent(rate: number | null): string {
  if (rate == null || !Number.isFinite(rate)) return '—';
  return `${(rate * 100).toFixed(1)}%`;
}

function formatLos(value: number | null): string {
  if (value == null) return '—';
  return `${value.toFixed(2)} nights`;
}

function feeLine(row: ChannelMixRow): string {
  const paid = row.commissionPaid;
  if (row.channel === 'direct') {
    return row.estimatedCommissionSaved > 0
      ? `Airbnb fee avoided ${formatMoney(row.estimatedCommissionSaved)}`
      : 'No platform fee';
  }
  if (paid.basis === 'withheld' || paid.amount == null) return 'Fee withheld until a guest total or a known rate exists';
  if (paid.basis === 'recorded') return `Recorded fee ${formatMoney(paid.amount)}`;
  if (paid.basis === 'estimated') return `Estimated fee ${formatMoney(paid.amount)}`;
  if (paid.basis === 'mixed') return `Known fee ${formatMoney(paid.amount)} · some stays withheld`;
  return 'No fee';
}

export function DirectAttributionWarRoom({
  reservations,
  hideLindon = false,
}: {
  reservations: Reservation[];
  hideLindon?: boolean;
}) {
  const mixClip = useId().replace(/:/g, '');
  const asOf = useMemo(() => denverToday(), []);
  const report = useMemo(
    () => attributeChannels(reservations, { hideLindon, asOf }),
    [reservations, hideLindon, asOf],
  );

  return (
    <section
      className="uml-panel rounded-3xl p-5 sm:p-6"
      data-bot="direct-attribution-war-room"
      data-themes="alpine-pine fresh-snow"
      data-hide-lindon={hideLindon ? 'true' : 'false'}
      data-houses={report.houses.join(',')}
      data-received={report.receivedRevenue}
      data-pending-stays={report.pendingStays}
      aria-labelledby={`${mixClip}-title`}
    >
      <style>{ROOM_CSS}</style>
      <header>
        <p className="uml-kicker">Yield war room</p>
        <h2 id={`${mixClip}-title`} className="font-display mt-1 text-3xl">
          Direct and OTA
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--uml-muted)]">
          Verified host payout by channel, the fee between the guest price and that payout, and the shoulder nights a direct booking can still fill.
        </p>
        {hideLindon ? (
          <p className="mt-2 text-sm text-[var(--uml-gold)]" data-bot="direct-attribution-partner-scope">
            Ranch and River partnership view.
          </p>
        ) : null}
      </header>

      <KpiRow report={report} />
      <ChannelMix report={report} clipId={mixClip} />
      <Waterfall report={report} />
      <WingStrip report={report} />
      <RepeatCards report={report} />
      <Recommendations report={report} />
    </section>
  );
}

function KpiRow({ report }: { report: DirectAttribution }) {
  const tiles = [
    { label: 'Received payout', value: formatMoney(report.receivedRevenue), hint: 'Verified host payout' },
    { label: 'ADR', value: formatMoney(report.adr), hint: 'Received payout per received night' },
    { label: 'RevPAR', value: formatMoney(report.revpar), hint: `${report.availableNights} house-nights` },
    { label: 'Average stay', value: formatLos(report.averageLos), hint: `${report.stays} confirmed stays` },
    { label: 'Repeat guests', value: formatPercent(report.repeatGuestRate), hint: report.averageRepeatLtv == null ? 'No second stay yet' : `LTV ${formatMoney(report.averageRepeatLtv)}` },
    { label: 'Pending stays', value: String(report.pendingStays), hint: report.pendingQuotedExcluded > 0 ? `${formatMoney(report.pendingQuotedExcluded)} held aside` : 'Quotes stay out of revenue' },
  ];
  return (
    <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {tiles.map((tile) => (
        <div key={tile.label} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-3">
          <dt className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{tile.label}</dt>
          <dd className="daw-num mt-1 text-lg text-[var(--uml-ink)]">{tile.value}</dd>
          <dd className="mt-1 text-[11px] text-[var(--uml-muted)]">{tile.hint}</dd>
        </div>
      ))}
    </dl>
  );
}

function ChannelMix({ report, clipId }: { report: DirectAttribution; clipId: string }) {
  const total = report.receivedRevenue;
  let cursor = 0;
  const segments = report.channels
    .filter((row) => row.receivedRevenue > 0)
    .map((row) => {
      const width = total > 0 ? (row.receivedRevenue / total) * 640 : 0;
      const segment = { row, x: cursor, width };
      cursor += width;
      return segment;
    });

  return (
    <div className="mt-6" data-bot="direct-attribution-channel-mix">
      <h3 className="font-display text-2xl">Channel mix</h3>
      <p className="mt-1 text-sm text-[var(--uml-muted)]">
        The bar is verified payout only. {report.pendingStays > 0 ? `${report.pendingStays} payout-pending ${report.pendingStays === 1 ? 'stay is' : 'stays are'} held aside` : 'No payout is waiting on verification'}.
        {report.pendingQuotedExcluded > 0 ? ` Unverified quotes of ${formatMoney(report.pendingQuotedExcluded)} stay out of this mix.` : ''}
      </p>
      {total <= 0 ? (
        <p className="mt-4 text-sm text-[var(--uml-muted)]">No verified payout in this window.</p>
      ) : (
        <svg viewBox="0 0 640 36" className="mt-4 w-full" role="img" aria-label="Verified payout by channel">
          <title>Verified payout by channel</title>
          <clipPath id={`${clipId}-mix`}>
            <rect width="640" height="28" rx="8" />
          </clipPath>
          <g clipPath={`url(#${clipId}-mix)`}>
            {segments.map((segment) => (
              <rect
                key={segment.row.channel}
                x={segment.x}
                y="0"
                width={Math.max(segment.width, 0)}
                height="28"
                fill={CHANNEL_FILL[segment.row.channel]}
              >
                <title>{`${segment.row.label}: ${formatMoney(segment.row.receivedRevenue)}`}</title>
              </rect>
            ))}
          </g>
        </svg>
      )}
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {report.channels.map((row) => (
          <li key={row.channel} className="rounded-2xl border border-[var(--uml-line)] px-3 py-2 text-sm" data-channel={row.channel}>
            <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: CHANNEL_FILL[row.channel] }} />
            <span className="text-[var(--uml-ink)]">{row.label}</span>
            <span className="daw-num float-right">{formatMoney(row.receivedRevenue)}</span>
            <p className="mt-1 text-xs text-[var(--uml-muted)]">
              {row.stays} stays · {row.bookedNights} nights · ADR {formatMoney(row.adr)} · {feeLine(row)}
            </p>
            {row.pendingStays > 0 ? (
              <p className="mt-1 text-xs text-[var(--uml-danger)]">
                {row.pendingStays} pending · {row.pendingQuotedExcluded > 0 ? `${formatMoney(row.pendingQuotedExcluded)} quote held aside` : 'no verified quote'}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Waterfall({ report }: { report: DirectAttribution }) {
  const bars = report.waterfall;
  const peak = Math.max(1, ...bars.map((bar) => bar.floating + bar.span));
  const plotH = 150;
  const top = 28;
  const width = 720;
  const slot = width / Math.max(bars.length, 1);

  return (
    <div className="mt-6" data-bot="direct-attribution-waterfall">
      <h3 className="font-display text-2xl">Fee waterfall</h3>
      <p className="mt-1 max-w-2xl text-sm text-[var(--uml-muted)]">{report.shift20.note}</p>
      {bars.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--uml-muted)]">No verified payout to walk from guest price down to host payout.</p>
      ) : (
        <svg viewBox={`0 0 ${width} 230`} className="mt-4 w-full" role="img" aria-label="Direct and OTA fee waterfall">
          <title>Direct and OTA fee waterfall</title>
          {bars.map((bar, index) => {
            const barH = bar.span <= 0 ? 2 : (bar.span / peak) * plotH;
            const y = top + plotH - ((bar.floating + bar.span) / peak) * plotH;
            const x = index * slot + 16;
            return (
              <g key={bar.id}>
                <rect x={x} y={y} width={Math.max(slot - 28, 8)} height={Math.max(barH, 2)} rx="4" fill={TONE_FILL[bar.tone]}>
                  <title>{`${bar.label}: ${formatMoney(bar.amount)}`}</title>
                </rect>
                <text x={x} y="214" fill="var(--uml-muted)" fontSize="10">
                  {formatMoney(bar.amount)}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {bars.map((bar) => (
          <li key={bar.id} className="text-xs text-[var(--uml-muted)]" data-waterfall={bar.id}>
            <span className="text-[var(--uml-ink)]">{bar.label}.</span> {formatMoney(bar.amount)}
          </li>
        ))}
      </ul>
      <div className="mt-3 grid gap-3 sm:grid-cols-2" data-bot="direct-attribution-shift-20">
        <p className="rounded-2xl border border-[var(--uml-line)] px-3 py-3 text-sm">
          <span className="block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">House keeps, at the OTA guest price</span>
          <span className="daw-num mt-1 block text-xl">{formatMoney(report.shift20.windowRecoveryAtGuestPrice)}</span>
        </p>
        <p className="rounded-2xl border border-[var(--uml-line)] px-3 py-3 text-sm">
          <span className="block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Guest keeps, at the host-net direct rate</span>
          <span className="daw-num mt-1 block text-xl">{formatMoney(report.shift20.windowGuestSavingsAtHostNet)}</span>
        </p>
      </div>
      <p className="mt-2 text-xs text-[var(--uml-muted)]">
        {report.shift20.annualizedBecause === 'window-covers-365-days'
          ? `Annual figure ${formatMoney(report.shift20.annualizedRecoveryAtGuestPrice)}.`
          : 'This window is shorter than a year, so the fee is left as a window total.'}
      </p>
    </div>
  );
}

function WingStrip({ report }: { report: DirectAttribution }) {
  const rows: WingYieldRow[] = [report.riverWings.whole, ...report.riverWings.wings];
  const max = Math.max(1, ...rows.map((row) => row.yieldPerUnitNight ?? 0));
  const modular = report.riverWings.modular.yieldPerUnitNight;
  const whole = report.riverWings.whole.yieldPerUnitNight;

  return (
    <div className="mt-6" data-bot="direct-attribution-wing-strip">
      <h3 className="font-display text-2xl">River wing yield</h3>
      <p className="mt-1 text-sm text-[var(--uml-muted)]">
        Per unit-night. A whole-house night occupies all three wings. {report.inventoryBasis}
      </p>
      <svg viewBox="0 0 640 168" className="mt-4 w-full" role="img" aria-label="River wing yield per unit night">
        <title>River wing yield per unit night</title>
        {rows.map((row, index) => {
          const yieldValue = row.yieldPerUnitNight ?? 0;
          const width = row.yieldPerUnitNight == null ? 0 : (yieldValue / max) * 430;
          const y = 12 + index * 40;
          return (
            <g key={row.product}>
              <text x="0" y={y + 14} fill="var(--uml-muted)" fontSize="12">
                {row.label}
              </text>
              <rect x="190" y={y} width="430" height="16" rx="8" fill="var(--uml-surface-2)" />
              <rect x="190" y={y} width={width} height="16" rx="8" fill={row.product === 'whole-house' ? 'var(--uml-gold)' : 'var(--uml-glacier)'}>
                <title>{`${row.label}: ${formatMoney(row.yieldPerUnitNight)} per unit-night`}</title>
              </rect>
            </g>
          );
        })}
      </svg>
      <p className="text-sm text-[var(--uml-muted)]">
        Whole house {formatMoney(whole)} per unit-night. Wings together {formatMoney(modular)} per unit-night.
        Received on the whole house {formatMoney(report.riverWings.whole.receivedRevenue)}. Received on wings {formatMoney(report.riverWings.modular.receivedRevenue)}.
      </p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map((row) => (
          <li key={row.product} className="rounded-2xl border border-[var(--uml-line)] px-3 py-2 text-xs text-[var(--uml-muted)]" data-wing={row.product}>
            <span className="block text-sm text-[var(--uml-ink)]">{row.label}</span>
            {row.stays} stays · {row.nights} nights · ADR {formatMoney(row.adr)}
            {row.pendingStays > 0 ? ` · ${row.pendingStays} pending` : ''}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RepeatCards({ report }: { report: DirectAttribution }) {
  return (
    <div className="mt-6" data-bot="direct-attribution-repeat-ltv">
      <h3 className="font-display text-2xl">Repeat guest value</h3>
      <p className="mt-1 text-sm text-[var(--uml-muted)]">
        {formatPercent(report.repeatGuestRate)} of guests have a second confirmed stay. {formatPercent(report.repeatStayShare)} of stays belong to them. Value is verified payout only.
      </p>
      {report.repeatGuests.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--uml-muted)]">No guest has a second confirmed stay in this view.</p>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {report.repeatGuests.map((guest) => (
            <li key={`${guest.name}-${guest.lastCheckIn}`} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-3" data-bot="direct-attribution-repeat-card">
              <p className="text-sm text-[var(--uml-ink)]">{guest.name}</p>
              <p className="daw-num mt-1 text-xl">{formatMoney(guest.receivedRevenue)}</p>
              <p className="mt-1 text-xs text-[var(--uml-muted)]">
                {guest.stays} stays · {guest.nights} nights · last {guest.lastCheckIn}
              </p>
              <p className="mt-1 text-xs text-[var(--uml-muted)]">{guest.houses.join(', ')}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Recommendations({ report }: { report: DirectAttribution }) {
  return (
    <div className="mt-6" data-bot="direct-attribution-recommendations">
      <h3 className="font-display text-2xl">Moves</h3>
      <ul className="mt-3 space-y-3">
        {report.recommendations.map((note) => (
          <li key={note.id} className="rounded-2xl border border-[var(--uml-line)] px-3 py-3" data-bot="direct-attribution-recommendation" data-recommendation={note.id}>
            <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">{note.severity}</p>
            <p className="mt-1 text-sm text-[var(--uml-ink)]">
              {note.title}
              {note.dollars != null ? <span className="daw-num"> · {formatMoney(note.dollars)}</span> : null}
            </p>
            <p className="mt-1 text-sm text-[var(--uml-muted)]">{note.detail}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
