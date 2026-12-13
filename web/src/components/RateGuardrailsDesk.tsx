/**
 * Owner desk for rate floors, River wing hierarchy, and holiday minimums.
 *
 * Alpine Pine and Fresh Snow both come from the shared tokens (`--uml-*`).
 * The desk only reads. Copying the summary does not post a rate.
 */

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Copy, Leaf, Snowflake } from 'lucide-react';
import { auditRateGuardrails } from '../lib/rate-guardrails';
import type { HouseGuardrail, WingSanity } from '../lib/rate-guardrails';
import type { RateWeekCalendar } from '../lib/rate-week';

function dollars(value: number): string {
  return `$${Math.round(value)}`;
}

function houseTone(status: HouseGuardrail['status']): string {
  if (status === 'clear') return 'text-[var(--uml-success)]';
  if (status === 'floor' || status === 'minimum') return 'text-[var(--uml-danger)]';
  return 'text-[var(--uml-muted)]';
}

function wingTone(status: WingSanity['status']): string {
  if (status === 'holds') return 'text-[var(--uml-success)]';
  if (status === 'short') return 'text-[var(--uml-danger)]';
  if (status === 'unset') return 'text-[var(--uml-gold)]';
  return 'text-[var(--uml-muted)]';
}

export function RateGuardrailsDesk({
  calendar = null,
  hideLindon = false,
}: {
  calendar?: RateWeekCalendar | null;
  hideLindon?: boolean;
}) {
  const audit = useMemo(() => auditRateGuardrails({ calendar, hideLindon }), [calendar, hideLindon]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [audit.summary]);

  useEffect(() => {
    if (!copied) return undefined;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  function copySummary() {
    const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
    if (!clipboard?.writeText) return;
    void clipboard.writeText(audit.summary).then(
      () => setCopied(true),
      () => setCopied(false),
    );
  }

  return (
    <section
      className="uml-panel rounded-3xl p-5 sm:p-6"
      data-bot="rate-guardrails-desk"
      data-themes="alpine-pine fresh-snow"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-empty={audit.empty ? 'yes' : 'no'}
      data-read-only="yes"
      aria-label="Rate guardrails"
    >
      <p className="uml-kicker flex items-center gap-2">
        <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
        <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
        Alpine Pine & Fresh Snow
      </p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-3xl">Rate guardrails</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
            Floors, River wings, and holiday minimums. Read-only. Nothing is raised. Nothing is posted.
          </p>
        </div>
        <button
          type="button"
          className="uml-nav border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]"
          data-bot="rate-guardrail-copy"
          data-copied={copied ? 'yes' : 'no'}
          onClick={copySummary}
        >
          <Copy className="mr-1.5 inline h-3.5 w-3.5" aria-hidden="true" />
          {copied ? 'Copied' : 'Copy Audit Summary'}
        </button>
      </div>

      <p className="mt-4 text-sm text-[var(--uml-ink)]" data-bot="rate-guardrail-note" data-empty={audit.empty ? 'yes' : 'no'}>
        {audit.note}
      </p>

      {audit.houses.length > 0 ? (
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {audit.houses.map((house) => (
            <article
              key={house.house}
              className="rounded-2xl border border-[var(--uml-line)] p-4"
              data-bot="rate-guardrail-house"
              data-house={house.house}
              data-status={house.status}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-display text-xl">{house.label}</h3>
                <span className={`inline-flex items-center gap-1 text-xs ${houseTone(house.status)}`}>
                  {house.status === 'clear' ? (
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {house.statusLabel}
                </span>
              </div>
              <p className="mt-2 text-sm text-[var(--uml-muted)]">{house.tagline}</p>
              {house.sleeps ? <p className="mt-1 text-sm text-[var(--uml-ink)]">{house.sleeps}</p> : null}
              <p className="mt-3 text-sm text-[var(--uml-ink)]">{house.bookedLine}</p>
              <p className="mt-2 text-sm text-[var(--uml-ink)]">{house.spreadLabel}</p>
              <p className="mt-2 text-sm text-[var(--uml-ink)]">{house.floorLine}</p>
              {house.alerts.some((alert) => alert.severity !== 'hierarchy') ? (
                <ul className="mt-3 space-y-1 text-sm text-[var(--uml-ink)]">
                  {house.alerts
                    .filter((alert) => alert.severity !== 'hierarchy')
                    .map((alert) => (
                      <li key={alert.id} data-severity={alert.severity}>
                        {alert.message}
                      </li>
                    ))}
                </ul>
              ) : null}
              {house.reminders.length > 0 ? (
                <ul className="mt-3 space-y-1 text-sm text-[var(--uml-muted)]">
                  {house.reminders.map((reminder) => (
                    <li key={reminder}>{reminder}</li>
                  ))}
                </ul>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}

      <div className="mt-5 rounded-2xl border border-[var(--uml-line)] p-4" data-bot="rate-guardrail-wings" data-status={audit.wings.status}>
        <h3 className="font-display text-xl">River whole house and wings</h3>
        <p className={`mt-2 text-sm ${wingTone(audit.wings.status)}`}>{audit.wings.statusLabel}</p>
        <p className="mt-2 text-sm text-[var(--uml-ink)]">{audit.wings.message}</p>
        {audit.wings.wings.length > 0 ? (
          <ul className="mt-3 space-y-2 text-sm text-[var(--uml-ink)]">
            {audit.wings.wings.map((wing) => (
              <li key={wing.key} className="flex flex-wrap items-baseline justify-between gap-2" data-bot={`rate-guardrail-wing-${wing.key}`}>
                <span>{wing.name}</span>
                <span className="uml-num text-[var(--uml-muted)]">
                  {wing.nightly == null ? 'Unset' : dollars(wing.nightly)}
                  {wing.nightly == null ? '' : ` · ${wing.source}`}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="mt-5" data-bot="rate-guardrail-peaks">
        <h3 className="font-display text-xl">Peak and holiday minimums</h3>
        <ul className="mt-3 space-y-2">
          {audit.peaks.map((peak) => (
            <li key={peak.id} className="rounded-2xl border border-[var(--uml-line)] px-4 py-3 text-sm text-[var(--uml-ink)]" data-on-calendar={peak.onCalendar ? 'yes' : 'no'}>
              <span className="text-[var(--uml-muted)]">{peak.name}. </span>
              {peak.detail}
            </li>
          ))}
        </ul>
      </div>

      <pre
        className="mt-5 max-h-96 overflow-auto whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 text-sm leading-relaxed text-[var(--uml-ink)]"
        data-bot="rate-guardrail-summary"
        aria-label="Rate Guardrails Audit Summary"
      >
        {audit.summary}
      </pre>
    </section>
  );
}
