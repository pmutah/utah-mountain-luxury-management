import React from 'react';
import {
  CONSTRUCTION_PARITY_EMPTY_MESSAGE,
  analyzeConstructionParity,
  constructionBorneCents,
  constructionPayerLabel,
  constructionTransferLine,
  formatConstructionCents,
  formatDocumentationRate,
  type ConstructionParityEntry,
  type ConstructionPhaseSubtotal,
} from '../lib/construction-parity';

/**
 * Read-only construction partner desk.
 * Alpine Pine is the dark theme on :root. Fresh Snow is html[data-theme="snow"].
 * Both read from the same tokens. Partner totals stay on the construction project.
 */

function shareWidth(part: number, whole: number): number {
  if (part <= 0 || whole <= 0) return 0;
  return (part / whole) * 100;
}

function toddGaugeWidth(toddCents: number, brandonCents: number): number {
  const whole = toddCents + brandonCents;
  if (whole <= 0) return 50;
  return (toddCents / whole) * 100;
}

function Stat({ label, value, bot }: { label: string; value: string; bot: string }) {
  return (
    <div
      className="rounded-2xl border p-4"
      style={{ borderColor: 'var(--uml-line)', background: 'var(--uml-surface-2)' }}
      data-bot={bot}
    >
      <p className="text-[10px] uppercase tracking-[0.18em]" style={{ color: 'var(--uml-muted)' }}>
        {label}
      </p>
      <p className="uml-num font-display mt-2 text-3xl break-words">{value}</p>
    </div>
  );
}

function PhaseBar({ phase, totalCents }: { phase: ConstructionPhaseSubtotal; totalCents: number }) {
  const width = shareWidth(phase.totalCents, totalCents);
  return (
    <div
      role="listitem"
      data-bot="construction-parity-phase"
      data-phase={phase.phase}
      data-cents={phase.totalCents}
      className="rounded-2xl border p-3"
      style={{ borderColor: 'var(--uml-line)' }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <p className="font-semibold">{phase.phase}</p>
        <p className="uml-num">{formatConstructionCents(phase.totalCents)}</p>
      </div>
      <div
        role="meter"
        aria-label={`${phase.phase} construction spend`}
        aria-valuemin={0}
        aria-valuemax={Math.max(totalCents, 1)}
        aria-valuenow={phase.totalCents}
        className="mt-2 h-2 overflow-hidden rounded-full"
        style={{ background: 'var(--uml-surface-input)' }}
      >
        <div
          className="h-full rounded-full"
          style={{
            width: `${width}%`,
            minWidth: phase.totalCents > 0 ? '2px' : '0',
            background: 'var(--uml-gold)',
          }}
        />
      </div>
      <p className="mt-2 text-xs" style={{ color: 'var(--uml-muted)' }}>
        Todd {formatConstructionCents(phase.toddCents)} · Brandon & Stephanie {formatConstructionCents(phase.brandonStephanieCents)} · Joint {formatConstructionCents(phase.jointCents)} · {phase.entryCount} {phase.entryCount === 1 ? 'entry' : 'entries'} · {phase.missingReceiptCount} missing {phase.missingReceiptCount === 1 ? 'receipt' : 'receipts'}
      </p>
    </div>
  );
}

export function ConstructionParityDesk({ entries }: { entries?: ConstructionParityEntry[] }) {
  const report = React.useMemo(() => analyzeConstructionParity(entries), [entries]);
  const { summary, text, csv } = report;
  const [missingOnly, setMissingOnly] = React.useState(false);
  const [copyState, setCopyState] = React.useState<'idle' | 'copied' | 'failed'>('idle');

  React.useEffect(() => {
    if (copyState !== 'copied' || typeof window === 'undefined') return;
    const id = window.setTimeout(() => setCopyState('idle'), 1600);
    return () => window.clearTimeout(id);
  }, [copyState]);

  const borne = constructionBorneCents(summary.parity);
  const toddShare = toddGaugeWidth(borne.toddCents, borne.brandonStephanieCents);
  const visiblePhases = React.useMemo(
    () => (missingOnly ? summary.phases.filter((phase) => phase.missingReceiptCount > 0) : summary.phases),
    [missingOnly, summary],
  );
  const visibleEntries = React.useMemo(
    () => (missingOnly ? summary.missingReceipts : summary.entries),
    [missingOnly, summary],
  );
  const showClear = summary.status === 'ready' && missingOnly && summary.missingReceiptCount === 0;
  const aheadLabel =
    summary.parity.aheadPartner === 'todd'
      ? 'Todd ahead'
      : summary.parity.aheadPartner === 'brandon_stephanie'
        ? 'Brandon & Stephanie ahead'
        : 'Even';

  async function copySummary() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  }

  function exportCsv() {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'construction-partner-parity.csv';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section
      className="uml-panel rounded-3xl p-5 sm:p-7"
      style={{ boxShadow: 'var(--uml-shadow)' }}
      data-bot="construction-parity-desk"
      data-scope="construction"
      data-themes="alpine-pine fresh-snow"
      data-status={summary.status}
      data-total-cents={summary.totalCents}
      data-ahead={summary.parity.aheadPartner}
      data-transfer-cents={summary.parity.transferCents}
      aria-label="Construction partner parity desk"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em]" style={{ color: 'var(--uml-gold)' }}>
            Construction project only
          </p>
          <h2 className="font-display mt-2 text-4xl">Partner parity</h2>
          <p className="mt-2 max-w-xl text-sm leading-6" style={{ color: 'var(--uml-muted)' }}>
            Alpine Pine and Fresh Snow. Read only. Todd and Brandon & Stephanie split construction spend 50/50. Joint amounts stay neutral.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="construction-parity-copy"
            onClick={() => void copySummary()}
            className="rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)', borderColor: 'var(--uml-gold)' }}
          >
            {copyState === 'copied' ? 'Copied' : 'Copy summary'}
          </button>
          <button
            type="button"
            data-bot="construction-parity-csv"
            onClick={exportCsv}
            className="rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-ink)', background: 'transparent' }}
          >
            Export CSV
          </button>
        </div>
      </div>
      {copyState === 'idle' ? null : (
        <p role="status" className="mt-3 text-sm" data-bot="construction-parity-copy-state" style={{ color: 'var(--uml-muted)' }}>
          {copyState === 'copied' ? 'Summary copied.' : 'Clipboard was blocked. Select the summary below.'}
        </p>
      )}

      {summary.status === 'empty' ? (
        <p className="font-display mt-8 text-4xl" data-bot="construction-parity-empty">
          {CONSTRUCTION_PARITY_EMPTY_MESSAGE}
        </p>
      ) : (
        <div className="mt-8 space-y-8">
          <div className="grid gap-3 md:grid-cols-3">
            <Stat bot="construction-parity-total" label="Total spend" value={formatConstructionCents(summary.totalCents)} />
            <Stat bot="construction-parity-ahead" label={aheadLabel} value={formatConstructionCents(summary.parity.aheadByCents)} />
            <Stat
              bot="construction-parity-coverage"
              label="Receipt coverage"
              value={formatDocumentationRate(summary.documentedCount, summary.totalCount)}
            />
          </div>

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--uml-muted)' }}>
              Receipt coverage
            </p>
            <div
              role="meter"
              data-bot="construction-parity-receipt-meter"
              aria-label="Construction receipt coverage"
              aria-valuemin={0}
              aria-valuemax={summary.totalCount}
              aria-valuenow={summary.documentedCount}
              className="mt-3 h-3 overflow-hidden rounded-full"
              style={{ background: 'var(--uml-surface-input)' }}
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${shareWidth(summary.documentedCount, summary.totalCount)}%`,
                  background: 'var(--uml-glacier)',
                }}
              />
            </div>
          </div>

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--uml-muted)' }}>
              Todd vs Brandon & Stephanie
            </p>
            <div
              role="meter"
              data-bot="construction-parity-gauge"
              aria-label={constructionTransferLine(summary.parity)}
              aria-valuemin={0}
              aria-valuemax={Math.max(borne.toddCents + borne.brandonStephanieCents, 1)}
              aria-valuenow={borne.toddCents}
              className="relative mt-3 h-3 overflow-hidden rounded-full"
              style={{ background: 'var(--uml-glacier)' }}
            >
              <div className="h-full" style={{ width: `${toddShare}%`, background: 'var(--uml-gold)' }} />
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-1/2 w-px"
                style={{ background: 'var(--uml-ink)', opacity: 0.45 }}
              />
            </div>
            <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs" style={{ color: 'var(--uml-muted)' }}>
              <span>Todd {formatConstructionCents(borne.toddCents)}</span>
              <span>50/50</span>
              <span>Brandon & Stephanie {formatConstructionCents(borne.brandonStephanieCents)}</span>
            </div>
            <p
              className="mt-3 rounded-2xl border px-4 py-3 text-sm leading-6"
              data-bot="construction-parity-equalize"
              style={{ borderColor: 'var(--uml-line)' }}
            >
              {constructionTransferLine(summary.parity)} Personal outlay: Todd {formatConstructionCents(summary.parity.toddCents)}, Brandon & Stephanie {formatConstructionCents(summary.parity.brandonStephanieCents)}, Joint {formatConstructionCents(summary.parity.jointCents)}.
            </p>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em]" style={{ color: 'var(--uml-muted)' }}>
                Phase milestones
              </p>
              <button
                type="button"
                data-bot="construction-parity-missing-filter"
                aria-pressed={missingOnly}
                onClick={() => setMissingOnly((current) => !current)}
                className="rounded-full border px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.16em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{
                  borderColor: missingOnly ? 'var(--uml-gold)' : 'var(--uml-line)',
                  background: missingOnly ? 'var(--uml-gold)' : 'transparent',
                  color: missingOnly ? 'var(--uml-gold-ink)' : 'var(--uml-ink)',
                }}
              >
                {missingOnly ? 'Showing missing receipts' : 'Missing receipts only'}
              </button>
            </div>
            {showClear ? (
              <p className="mt-4 text-sm" data-bot="construction-parity-missing-clear">
                Every construction entry has a receipt.
              </p>
            ) : (
              <div className="mt-4 space-y-3" role="list" data-bot="construction-parity-phases">
                {visiblePhases.map((phase) => (
                  <PhaseBar key={phase.phase} phase={phase} totalCents={summary.totalCents} />
                ))}
              </div>
            )}
          </div>

          {showClear ? null : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  {missingOnly ? 'Construction entries missing a receipt' : 'Construction entries'}
                </caption>
                <thead>
                  <tr className="text-[10px] uppercase tracking-[0.16em]" style={{ color: 'var(--uml-muted)' }}>
                    <th className="py-2 pr-3 font-semibold">Date</th>
                    <th className="py-2 pr-3 font-semibold">Phase</th>
                    <th className="py-2 pr-3 font-semibold">Paid by</th>
                    <th className="py-2 pr-3 font-semibold">Amount</th>
                    <th className="py-2 font-semibold">Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleEntries.map((row, index) => (
                    <tr
                      key={`${row.id}-${row.dateIso}-${index}`}
                      data-bot="construction-parity-entry"
                      data-id={row.id}
                      data-paid-by={row.paidBy}
                      data-receipt={row.hasReceipt ? 'yes' : 'no'}
                      className="border-t"
                      style={{ borderColor: 'var(--uml-line)' }}
                    >
                      <td className="py-3 pr-3 uml-num">{row.dateIso || '—'}</td>
                      <td className="py-3 pr-3">
                        {row.phase}
                        {row.note ? (
                          <span className="mt-1 block text-xs" style={{ color: 'var(--uml-muted)' }}>
                            {row.note}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3 pr-3">{constructionPayerLabel(row.paidBy)}</td>
                      <td className="py-3 pr-3 uml-num">{formatConstructionCents(row.amountCents)}</td>
                      <td className="py-3" style={{ color: row.hasReceipt ? 'var(--uml-success)' : 'var(--uml-danger)' }}>
                        {row.hasReceipt ? 'Documented' : 'Missing'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <pre
        data-bot="construction-parity-summary"
        className="mt-6 max-h-64 overflow-auto whitespace-pre-wrap rounded-2xl border p-4 text-xs leading-5"
        style={{ borderColor: 'var(--uml-line)', background: 'var(--uml-surface-input)', color: 'var(--uml-ink)' }}
      >
        {text}
      </pre>
    </section>
  );
}
