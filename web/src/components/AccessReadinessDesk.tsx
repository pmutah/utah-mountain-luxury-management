/**
 * Side 1 owner desk for the 14-day pre-arrival access check.
 *
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the shared --uml-* tokens.
 *
 * A partner session passes `hideLindon` and never sees Lindon. Lindon checkmarks
 * already in localStorage stay put when that session saves.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, Copy } from 'lucide-react';
import type { Reservation } from '../lib/api';
import { denverToday, isRealDay } from '../lib/market/dates';
import {
  ACCESS_HOUSE_LABEL,
  ACCESS_READINESS_STORAGE_KEY,
  isOwnerStepId,
  loadAccessLog,
  projectAccessAudit,
  readinessStatusLabel,
  saveAccessLog,
  visibleAccessHouses,
  withAccessStep,
  buildAccessAudit,
  type AccessArrival,
  type AccessHouseId,
  type AccessLog,
  type OwnerStepId,
  type ReadinessStatus,
} from '../lib/access-readiness';

function readInitial(hideLindon: boolean): AccessLog {
  if (typeof window === 'undefined') return { version: 1, marks: [] };
  return loadAccessLog(window.localStorage, { hideLindon });
}

function chipClass(active: boolean): string {
  return active
    ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
    : 'border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

function statusClass(status: ReadinessStatus): string {
  if (status === 'ready') return 'text-[var(--uml-glacier)]';
  if (status === 'attention_24h') return 'text-[var(--uml-danger)]';
  return 'text-[var(--uml-gold)]';
}

export function AccessReadinessDesk({
  reservations,
  hideLindon = false,
  todayIso,
}: {
  reservations: Reservation[];
  hideLindon?: boolean;
  todayIso?: string;
}) {
  const today = useMemo(() => (todayIso && isRealDay(todayIso) ? todayIso : denverToday()), [todayIso]);
  const [house, setHouse] = useState<AccessHouseId | 'all'>('all');
  const [log, setLog] = useState<AccessLog>(() => readInitial(hideLindon));
  const [notice, setNotice] = useState('');
  const hideRef = useRef(hideLindon);
  const houses = visibleAccessHouses({ hideLindon });
  const active: AccessHouseId | 'all' = hideLindon && house === 'lindon' ? 'all' : house;

  useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('all');
  }, [hideLindon, house]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (hideRef.current !== hideLindon) {
      hideRef.current = hideLindon;
      setLog(loadAccessLog(window.localStorage, { hideLindon }));
      return;
    }
    saveAccessLog(window.localStorage, log, { hideLindon });
  }, [log, hideLindon]);

  const audit = useMemo(
    () => buildAccessAudit({ reservations, todayIso: today, hideLindon, log }),
    [reservations, today, hideLindon, log],
  );
  const view = useMemo(() => projectAccessAudit(audit, active), [audit, active]);

  function toggle(arrival: AccessArrival, stepId: OwnerStepId) {
    const current = arrival.steps.find((step) => step.id === stepId);
    setLog((prev) =>
      withAccessStep(
        prev,
        { stayId: arrival.stayId, house: arrival.house, stepId, done: !current?.done },
        { hideLindon },
      ),
    );
  }

  function copySummary() {
    const text = view.summary;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).then(
        () => setNotice('Ops summary copied.'),
        () => setNotice('Copy failed. Select the summary below.'),
      );
      return;
    }
    setNotice('Copy is unavailable in this browser. Select the summary below.');
  }

  return (
    <section
      className="uml-panel rounded-3xl p-5 text-[var(--uml-ink)] sm:p-6"
      data-bot="access-readiness-desk"
      data-themes="alpine-pine fresh-snow"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={audit.todayIso}
      data-through={audit.throughIso}
      data-house={active}
      data-arrivals={view.counts.arrivals}
      data-ready={view.counts.ready}
      data-urgent={view.counts.attention24h}
      data-pending={view.counts.pending}
      data-storage-key={ACCESS_READINESS_STORAGE_KEY}
      aria-label="Pre-arrival access readiness"
    >
      <p className="uml-kicker">Alpine Pine · Fresh Snow</p>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl">Pre-arrival access</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
            Confirmed check-ins for the next {audit.windowDays} days. Verify the stay link, the lock battery, the path
            lighting, a River wing divider when one wing is booked, and pre-heat only where the house publishes it.
          </p>
        </div>
        <button
          type="button"
          data-bot="access-readiness-copy"
          onClick={copySummary}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]"
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy ops summary
        </button>
      </div>
      <p className="mt-3 max-w-3xl text-sm text-[var(--uml-muted)]">
        Checkmarks stay in this browser. Entry details and guest contact stay off this desk.
      </p>
      {notice ? (
        <p data-bot="access-readiness-notice" className="mt-3 text-sm text-[var(--uml-glacier)]" aria-live="polite">
          {notice}
        </p>
      ) : null}

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4" data-bot="access-readiness-counts">
        <div className="rounded-2xl border border-[var(--uml-line)] px-3 py-2">
          <dt className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Arrivals</dt>
          <dd data-bot="access-readiness-count-arrivals" className="font-display text-2xl">
            {view.counts.arrivals}
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] px-3 py-2">
          <dt className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Ready</dt>
          <dd data-bot="access-readiness-count-ready" className="font-display text-2xl text-[var(--uml-glacier)]">
            {view.counts.ready}
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] px-3 py-2">
          <dt className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">24h attention</dt>
          <dd data-bot="access-readiness-count-urgent" className="font-display text-2xl text-[var(--uml-danger)]">
            {view.counts.attention24h}
          </dd>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] px-3 py-2">
          <dt className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Pending</dt>
          <dd data-bot="access-readiness-count-pending" className="font-display text-2xl text-[var(--uml-gold)]">
            {view.counts.pending}
          </dd>
        </div>
      </dl>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House" data-bot="access-readiness-houses">
        <button
          type="button"
          data-bot="access-readiness-house-all"
          aria-pressed={active === 'all'}
          className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.14em] ${chipClass(active === 'all')}`}
          onClick={() => setHouse('all')}
        >
          All
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`access-readiness-house-${id}`}
            aria-pressed={active === id}
            className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.14em] ${chipClass(active === id)}`}
            onClick={() => setHouse(id)}
          >
            {ACCESS_HOUSE_LABEL[id]}
          </button>
        ))}
      </div>

      <div className="mt-5" data-bot="access-readiness-alerts" data-count={view.alerts.length}>
        <h3 className="flex items-center gap-2 text-sm uppercase tracking-[0.14em] text-[var(--uml-danger)]">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          Next 24 hours
        </h3>
        {view.alerts.length === 0 ? (
          <p data-bot="access-readiness-alerts-clear" className="mt-2 text-sm text-[var(--uml-muted)]">
            No check-in needs attention in the next 24 hours.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {view.alerts.map((arrival) => (
              <li
                key={arrival.stayId}
                data-bot="access-readiness-alert"
                data-stay={arrival.stayId}
                data-house={arrival.house}
                data-status={arrival.status}
                className="rounded-2xl border border-[var(--uml-danger)]/40 px-3 py-2 text-sm"
              >
                <span className="font-medium">{arrival.place}</span>
                <span className="text-[var(--uml-muted)]">
                  {' '}
                  · {arrival.checkIn} · {arrival.guestLabel} · {arrival.verified} of {arrival.total} verified
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-6 space-y-4" data-bot="access-readiness-arrivals">
        {view.arrivals.length === 0 ? (
          <p data-bot="access-readiness-empty" className="text-sm text-[var(--uml-muted)]">
            No confirmed check-ins in this window.
          </p>
        ) : (
          view.arrivals.map((arrival) => (
            <article
              key={arrival.stayId}
              data-bot="access-readiness-arrival"
              data-stay={arrival.stayId}
              data-house={arrival.house}
              data-status={arrival.status}
              data-wing={arrival.wingKind}
              data-within-24h={arrival.within24h ? 'yes' : 'no'}
              data-verified={arrival.verified}
              data-total={arrival.total}
              className="rounded-3xl border border-[var(--uml-line)] p-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-display text-2xl">{arrival.place}</h3>
                <p data-bot="access-readiness-status" className={`text-xs uppercase tracking-[0.14em] ${statusClass(arrival.status)}`}>
                  {readinessStatusLabel(arrival.status)}
                </p>
              </div>
              <p className="mt-1 text-sm text-[var(--uml-muted)]">
                {arrival.guestLabel} · in {arrival.checkIn} · out {arrival.checkOut} · {arrival.verified} of {arrival.total}{' '}
                verified
              </p>
              <ul className="mt-4 space-y-3">
                {arrival.steps.map((step) => {
                  const ownerStep = isOwnerStepId(step.id) ? step.id : null;
                  if (ownerStep) {
                    return (
                      <li key={step.id}>
                        <label
                          data-bot={`access-readiness-step-${ownerStep}`}
                          data-done={step.done ? 'yes' : 'no'}
                          className="flex cursor-pointer gap-3 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={step.done}
                            onChange={() => toggle(arrival, ownerStep)}
                            className="mt-1 h-4 w-4 accent-[var(--uml-gold)]"
                          />
                          <span>
                            <span className="font-medium">{step.label}</span>
                            <span className="mt-0.5 block text-[var(--uml-muted)]">{step.detail}</span>
                          </span>
                        </label>
                      </li>
                    );
                  }
                  return (
                    <li
                      key={step.id}
                      data-bot={`access-readiness-step-${step.id}`}
                      data-done={step.done ? 'yes' : 'no'}
                      className="flex gap-3 text-sm"
                    >
                      <Check className={`mt-0.5 h-4 w-4 ${step.done ? 'text-[var(--uml-glacier)]' : 'text-[var(--uml-muted)]'}`} aria-hidden="true" />
                      <span>
                        <span className="font-medium">{step.label}</span>
                        <span className="mt-0.5 block text-[var(--uml-muted)]">{step.detail}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </article>
          ))
        )}
      </div>

      <h3 className="mt-6 text-sm uppercase tracking-[0.14em] text-[var(--uml-muted)]">Ops summary</h3>
      <pre
        data-bot="access-readiness-summary"
        className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] p-4 text-xs leading-5 text-[var(--uml-muted)]"
      >
        {view.summary}
      </pre>
    </section>
  );
}
