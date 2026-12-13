import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  auditListingQuality,
  listingDeskLead,
  type ListingCheckStatus,
  type ListingHubRow,
  type ListingHouseScore,
} from '../lib/listing-quality';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const DESK_CSS = `
[data-bot="listing-quality-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="listing-quality-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="listing-quality-desk"] button,
  [data-bot="listing-quality-desk"] textarea {
    transition: none;
  }
}
`;

function StatusBadge({ status }: { status: ListingCheckStatus }) {
  const pass = status === 'pass';
  const tone = pass ? 'var(--uml-success)' : 'var(--uml-gold)';
  return (
    <span
      data-status={status}
      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] uppercase tracking-[0.16em]"
      style={{ borderColor: tone, color: tone }}
    >
      {pass ? <Check size={12} aria-hidden /> : <ShieldAlert size={12} aria-hidden />}
      {pass ? 'Pass' : 'Attention'}
    </span>
  );
}

function ScoreCard({ house }: { house: ListingHouseScore }) {
  const tone = house.score === 100 ? 'var(--uml-success)' : 'var(--uml-gold)';
  return (
    <article
      data-bot={`listing-quality-house-${house.id}`}
      data-house={house.id}
      data-score={house.score}
      className="rounded-2xl border p-4"
      style={{ borderColor: 'var(--uml-line)', background: 'var(--uml-surface-2)' }}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-2xl">{house.label}</h3>
        <p className="uml-num text-3xl leading-none" data-bot={`listing-quality-score-${house.id}`} style={{ color: tone }}>
          {house.score}
          <span className="ml-1 text-sm text-[var(--uml-muted)]">/ 100</span>
        </p>
      </div>
      <ul className="mt-4 grid gap-3">
        {house.checks.map((item) => (
          <li
            key={item.id}
            data-bot={`listing-quality-check-${house.id}-${item.id}`}
            data-status={item.status}
            className="grid gap-1"
          >
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={item.status} />
              <span className="text-sm">{item.label}</span>
            </div>
            <p className="text-xs leading-5 text-[var(--uml-muted)]">{item.detail}</p>
          </li>
        ))}
      </ul>
    </article>
  );
}

function HubRow({ hub }: { hub: ListingHubRow }) {
  return (
    <li
      data-bot={`listing-quality-hub-${hub.slug}`}
      data-linked={hub.linked ? 'yes' : 'no'}
      className="rounded-2xl border px-4 py-3"
      style={{ borderColor: 'var(--uml-line)' }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={hub.linked ? 'pass' : 'attention'} />
        <h3 className="text-sm">{hub.headline}</h3>
      </div>
      <p className="mt-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">{hub.path}</p>
      <p className="mt-1 text-sm">{hub.labels.join(', ')}</p>
    </li>
  );
}

export function ListingQualityDesk({ hideLindon = false }: { hideLindon?: boolean }) {
  const report = useMemo(() => auditListingQuality({ hideLindon }), [hideLindon]);
  const [copied, setCopied] = useState(false);
  const [copyNote, setCopyNote] = useState('');
  const reportRef = useRef<HTMLTextAreaElement | null>(null);
  const tone = report.ready ? 'var(--uml-success)' : 'var(--uml-gold)';
  const rows = Math.min(28, Math.max(14, report.text.split('\n').length + 1));

  useEffect(() => {
    setCopied(false);
    setCopyNote('');
  }, [report.text]);

  useEffect(() => {
    if (!copied || typeof window === 'undefined') return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  async function copyReport() {
    const text = report.text;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setCopyNote('');
      setCopied(true);
    } catch {
      const node = reportRef.current;
      node?.focus();
      node?.select();
      setCopied(false);
      setCopyNote('Clipboard was blocked. The report is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="listing-quality-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-ready={report.ready ? 'yes' : 'no'}
      data-score={report.score}
      aria-label="Storefront listing audit desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-4xl">Listing quality</h2>
          <p
            data-bot="listing-quality-status"
            data-ready={report.ready ? 'yes' : 'no'}
            className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs uppercase tracking-[0.16em]"
            style={{ borderColor: tone, color: tone }}
          >
            {report.ready ? <ShieldCheck size={14} aria-hidden /> : <ShieldAlert size={14} aria-hidden />}
            {report.ready ? 'Ready' : 'Attention'}
          </p>
        </div>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{listingDeskLead(hideLindon)}</p>
      </header>

      <div
        className="mt-6 flex flex-wrap items-end justify-between gap-3 rounded-2xl border px-4 py-4"
        data-bot="listing-quality-portfolio"
        data-score={report.score}
        data-checks-passed={report.checksPassed}
        data-checks-total={report.checksTotal}
        style={{ borderColor: 'var(--uml-line)' }}
      >
        <div>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Portfolio readiness</p>
          <p className="uml-num mt-1 text-5xl leading-none" style={{ color: tone }}>
            {report.score}
            <span className="ml-2 text-lg text-[var(--uml-muted)]">/ 100</span>
          </p>
        </div>
        <p className="text-sm text-[var(--uml-muted)]">
          {report.checksPassed} of {report.checksTotal} checks passed
        </p>
      </div>

      <div
        className={`mt-6 grid gap-4 ${report.houses.length > 2 ? 'lg:grid-cols-3' : 'sm:grid-cols-2'}`}
        data-bot="listing-quality-houses"
      >
        {report.houses.map((house) => (
          <ScoreCard key={house.id} house={house} />
        ))}
      </div>

      <section className="mt-8" data-bot="listing-quality-hubs" data-count={report.hubs.length}>
        <h3 className="font-display text-2xl">Experience hubs</h3>
        <p className="mt-1 max-w-xl text-sm leading-6 text-[var(--uml-muted)]">
          Each hub path stays on the portfolio and links to the published house page.
        </p>
        <ul className="mt-3 grid gap-3">
          {report.hubs.map((hub) => (
            <HubRow key={hub.slug} hub={hub} />
          ))}
        </ul>
      </section>

      <div className="mt-8 border-t border-[var(--uml-line)] pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl">Audit report</h3>
          <button
            type="button"
            data-bot="listing-quality-copy"
            className="uml-gold-btn inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs uppercase tracking-[0.16em]"
            onClick={() => void copyReport()}
          >
            {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
            {copied ? 'Copied' : 'Copy Audit Report'}
          </button>
        </div>
        {copyNote ? (
          <p className="mt-2 text-sm text-[var(--uml-muted)]" role="status">
            {copyNote}
          </p>
        ) : null}
        <textarea
          ref={reportRef}
          readOnly
          rows={rows}
          spellCheck={false}
          data-bot="listing-quality-report"
          aria-label="Storefront listing audit report"
          value={report.text}
          className="mt-3 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] p-4 text-sm leading-6 text-[var(--uml-ink)]"
        />
      </div>
    </section>
  );
}
