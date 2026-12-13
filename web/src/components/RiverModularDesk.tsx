/**
 * River House modular wing desk for the owner dashboard.
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Color comes from the shared `--uml-*` tokens.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Copy } from 'lucide-react';
import type { Reservation } from '../lib/api';
import { scanRiverModular, type ModularAlertKind } from '../lib/river-modular';

const DESK_CSS = `
[data-bot="river-modular-desk"] .river-modular-copy {
  transition: background-color 160ms linear, color 160ms linear;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="river-modular-desk"] * {
    transition: none !important;
    animation: none !important;
  }
}
`;

export type RiverModularDeskProps = {
  reservations: Reservation[];
  todayIso?: string;
};

function countLabel(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function alertTitle(kind: ModularAlertKind, wings: readonly string[]): string {
  if (kind === 'whole_collision') return 'Whole house overlap';
  if (kind === 'wing_share') return 'Divider check';
  if (wings.length === 0) return 'Whole house overlap';
  return 'Same wing overlap';
}

function alertTone(kind: ModularAlertKind): string {
  if (kind === 'wing_share') return 'var(--uml-gold)';
  return 'var(--uml-danger)';
}

export function RiverModularDesk({ reservations, todayIso }: RiverModularDeskProps) {
  const report = useMemo(() => scanRiverModular(reservations, { todayIso }), [reservations, todayIso]);
  const [copied, setCopied] = useState(false);
  const [copyNote, setCopyNote] = useState('');
  const briefRef = useRef<HTMLPreElement>(null);

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  async function copyBrief() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(report.brief);
      setCopyNote('');
      setCopied(true);
    } catch {
      const node = briefRef.current;
      const selection = window.getSelection();
      if (node && selection) {
        const range = document.createRange();
        range.selectNodeContents(node);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      setCopied(false);
      setCopyNote('Clipboard was blocked. The brief is selected.');
    }
  }

  return (
    <section
      data-bot="river-modular-desk"
      data-property="river"
      data-from={report.from}
      data-until={report.until}
      className="uml-panel w-full rounded-3xl p-6 text-[var(--uml-ink)] sm:p-8"
      aria-label="River House modular wing desk"
    >
      <style>{DESK_CSS}</style>
      <p className="uml-kicker">River House</p>
      <h2 className="mt-2 font-display text-4xl">Wing split and divider</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">
        Alpine Pine and Fresh Snow both read this desk. Sleep counts come from the published wing table. Rates stay off
        the page.
      </p>
      <p className="mt-3 text-sm text-[var(--uml-muted)]">{report.place}</p>
      <p
        className="mt-4 text-sm"
        data-bot="river-modular-stats"
        data-whole-nights={report.wholeNights}
        data-wing-nights={report.wingSplitNights}
        data-cosell-nights={report.coSellNights}
        data-alert-nights={report.alertNights}
      >
        {report.from} to {report.lastNight}
        {' · '}
        {countLabel(report.wholeNights, 'whole-house night')}
        {' · '}
        {countLabel(report.wingSplitNights, 'wing-split night')}
        {' · '}
        {countLabel(report.coSellNights, 'open co-sell night')}
        {' · '}
        {countLabel(report.alertNights, 'overlap night')}
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {report.units.map((unit) => {
          const booked = report.occupancy.find((row) => row.unit === unit.id);
          const nights = booked?.nights ?? 0;
          const stays = booked?.reservationIds.length ?? 0;
          return (
            <article
              key={unit.id}
              data-bot="river-modular-unit"
              data-unit={unit.id}
              data-role={unit.role}
              data-sleeps={unit.sleeps}
              data-nights={nights}
              data-catalog={unit.catalogId ?? 'whole'}
              className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4"
            >
              <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--uml-gold)]">
                {unit.role === 'whole' ? 'Whole house' : 'Independent wing'}
              </p>
              <h3 className="mt-2 font-display text-2xl">{unit.name}</h3>
              <p className="mt-3 font-display text-4xl text-[var(--uml-gold)]">{unit.sleeps}</p>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Sleeps</p>
              <p className="mt-3 text-sm text-[var(--uml-muted)]">
                {countLabel(unit.bedrooms, 'bedroom')}
                {' · '}
                {countLabel(unit.beds, 'bed')}
                {' · '}
                {countLabel(unit.baths, 'bath')}
              </p>
              <p className="mt-3 text-sm">
                {countLabel(nights, 'night')} booked
                {stays > 0 ? ` · ${countLabel(stays, 'stay')}` : ''}
              </p>
              {booked && booked.dates.length > 0 && booked.dates.length <= 8 ? (
                <p className="mt-2 text-xs leading-5 text-[var(--uml-muted)]">{booked.dates.join(', ')}</p>
              ) : null}
            </article>
          );
        })}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="font-display text-2xl">Open co-sell wings</h3>
          {report.opportunities.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="river-modular-opportunity-empty">
              No open wing is sitting beside a booked wing in this window.
            </p>
          ) : (
            <ul className="mt-3 max-h-96 space-y-3 overflow-auto">
              {report.opportunities.map((window) => (
                <li
                  key={`${window.from}-${window.booked.join('-')}`}
                  data-bot="river-modular-opportunity"
                  data-from={window.from}
                  data-until={window.until}
                  data-nights={window.nights}
                  data-booked={window.booked.join(',')}
                  data-open={window.open.join(',')}
                  className="rounded-2xl border p-4"
                  style={{ borderColor: 'var(--uml-glacier)' }}
                >
                  <p className="text-sm leading-6">{window.summary}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {window.openNames.map((name) => (
                      <span
                        key={name}
                        className="rounded-full border border-[var(--uml-line)] px-2 py-1 text-[11px] uppercase tracking-[0.14em] text-[var(--uml-glacier)]"
                      >
                        {name} open
                      </span>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="font-display text-2xl">Divider and overlap checks</h3>
          {report.alerts.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="river-modular-alert-empty">
              No whole-house collision and no shared-wing night in this window.
            </p>
          ) : (
            <ul className="mt-3 max-h-96 space-y-3 overflow-auto">
              {report.alerts.map((alert) => (
                <li
                  key={`${alert.kind}-${alert.from}-${alert.wings.join('-')}`}
                  data-bot="river-modular-alert"
                  data-kind={alert.kind}
                  data-from={alert.from}
                  data-until={alert.until}
                  data-nights={alert.nights}
                  className="rounded-2xl border p-4"
                  style={{ borderColor: alertTone(alert.kind) }}
                >
                  <p className="flex items-center gap-2 text-[11px] uppercase tracking-[0.16em]" style={{ color: alertTone(alert.kind) }}>
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    {alertTitle(alert.kind, alert.wings)}
                  </p>
                  <p className="mt-2 text-sm leading-6">{alert.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl">Ops brief</h3>
          <button
            type="button"
            data-bot="river-modular-copy"
            data-copied={copied ? 'yes' : 'no'}
            onClick={() => void copyBrief()}
            className="river-modular-copy inline-flex items-center gap-2 rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-4 py-2 text-xs uppercase tracking-[0.16em] text-[var(--uml-gold-ink)]"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            {copied ? 'Copied' : 'Copy ops brief'}
          </button>
        </div>
        {copyNote ? (
          <p className="mt-2 text-sm text-[var(--uml-muted)]" aria-live="polite">
            {copyNote}
          </p>
        ) : null}
        <pre
          ref={briefRef}
          data-bot="river-modular-brief"
          tabIndex={0}
          aria-label="River modular ops brief"
          className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-sm leading-6 text-[var(--uml-ink)]"
        >
          {report.brief}
        </pre>
      </div>
    </section>
  );
}
