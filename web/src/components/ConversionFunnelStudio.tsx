import { useEffect, useMemo, useState } from 'react';
import {
  HOUSE_LABEL,
  STEP_LABEL,
  analyzeFunnel,
  formatCount,
  formatHolds,
  formatRate,
  formatUsd,
  housePlaybooks,
  pairLabel,
  parseAssumedStayValue,
  readHouseCounts,
  sinceLabel,
  visibleStepTotal,
  type CountsRead,
  type FunnelAnalysis,
  type HouseFunnel,
  type RecoveryRecipe,
  type SensitivityScenario,
  type WaterfallLayout,
  type WindowRead,
} from '../lib/conversion-funnel';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 */
const STUDIO_CSS = `
[data-bot="conversion-funnel-studio"] {
  color: var(--uml-ink);
  border: 1px solid var(--uml-line);
  background: var(--uml-card);
  box-shadow: var(--uml-shadow);
}
html[data-theme="snow"] [data-bot="conversion-funnel-studio"] {
  background:
    linear-gradient(180deg, rgba(140, 107, 47, 0.1), transparent 168px),
    var(--uml-card);
}
:root:not([data-theme="snow"]) [data-bot="conversion-funnel-studio"] {
  background:
    linear-gradient(180deg, rgba(212, 181, 106, 0.14), transparent 168px),
    var(--uml-card);
}
[data-bot="conversion-funnel-studio"] button:focus-visible,
[data-bot="conversion-funnel-studio"] input:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="conversion-funnel-studio"] button {
    transition: none !important;
  }
}
`;

type Load = { kind: 'loading' } | { kind: 'live'; body: unknown } | { kind: 'off'; reason: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function readFunnel(url: string): Promise<Load> {
  try {
    const res = await fetch(url, { credentials: 'include', cache: 'no-store' });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (!res.ok) {
      const reason = isRecord(body) && typeof body.reason === 'string' && body.reason.trim() ? body.reason.trim() : `The server answered ${res.status}.`;
      return { kind: 'off', reason };
    }
    return { kind: 'live', body };
  } catch (err) {
    const reason = err instanceof Error && err.message ? err.message : 'The funnel could not be read.';
    return { kind: 'off', reason };
  }
}

function windowPayload(load: Load): unknown {
  if (load.kind === 'live') return load.body;
  if (load.kind === 'off') return { stored: false, reason: load.reason };
  return undefined;
}

function FunnelChart({ layout, span }: { layout: WaterfallLayout; span: 7 | 30 }) {
  const label = layout.bars
    .map((bar) => `${STEP_LABEL[bar.step]} ${bar.visits === null ? 'not counted' : formatCount(bar.visits)}`)
    .join(', ');
  return (
    <svg
      className="mt-4 w-full"
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      role="img"
      aria-label={`${span}-day funnel by visit: ${label}`}
      data-bot={`conversion-funnel-chart-${span}`}
    >
      <title>{`${span}-day visit funnel`}</title>
      {layout.bars.map((bar, index) => {
        const prev = index > 0 ? layout.bars[index - 1] : null;
        const shed =
          prev && bar.visits !== null && prev.visits !== null ? Math.max(0, prev.barWidth - bar.barWidth) : 0;
        const count = bar.visits === null ? 'Not in the response' : formatCount(bar.visits);
        return (
          <g key={bar.step}>
            {bar.dropLabel ? (
              <text x={bar.x} y={bar.y - 8} fill="var(--uml-muted)" fontSize="11">
                {bar.dropLabel}
              </text>
            ) : null}
            <text x="16" y={bar.y + 18} fill="var(--uml-ink)" fontSize="13">
              {STEP_LABEL[bar.step]}
            </text>
            {shed > 0 ? (
              <rect
                x={bar.x + bar.barWidth}
                y={bar.y}
                width={shed}
                height={bar.height}
                rx="6"
                fill="var(--uml-danger)"
                opacity="0.35"
              />
            ) : null}
            {bar.drawn ? (
              <rect
                x={bar.x}
                y={bar.y}
                width={bar.barWidth}
                height={bar.height}
                rx="6"
                fill={bar.step === 'paid' ? 'var(--uml-glacier)' : 'var(--uml-gold)'}
              />
            ) : null}
            <text
              x={bar.visits === null ? bar.x : bar.x + bar.barWidth + 8}
              y={bar.y + 18}
              fill={bar.visits === null ? 'var(--uml-muted)' : 'var(--uml-ink)'}
              fontSize="13"
            >
              {count}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function AbandonedLine({ abandoned }: { abandoned: WindowRead['abandoned'] }) {
  if (abandoned.status === 'measured') {
    return (
      <p className="mt-2 text-sm" data-bot="conversion-abandoned">
        Abandoned quotes counted: {formatCount(abandoned.quotedNotSent)}. A quote that never reached checkout or paid.
      </p>
    );
  }
  return (
    <p className="mt-2 text-sm text-[var(--uml-muted)]" data-bot="conversion-abandoned">
      {abandoned.reason}
    </p>
  );
}

function ScenarioBlock({ scenarios }: { scenarios: SensitivityScenario[] }) {
  const first = scenarios[0];
  if (!first) return null;
  if (first.basis !== 'measured') {
    return (
      <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="conversion-funnel-sensitivity">
        {first.revenueNote}
      </p>
    );
  }
  return (
    <div className="mt-3 grid gap-2" data-bot="conversion-funnel-sensitivity">
      {scenarios.map((scenario) => (
        <article
          key={scenario.id}
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-3"
          data-bot={`conversion-scenario-${scenario.id}`}
          data-basis={scenario.basis}
        >
          <p className="text-xs uppercase tracking-widest text-[var(--uml-gold)]">{scenario.label}</p>
          <p className="mt-1 text-sm">
            Now {formatRate(scenario.currentRate)} · scenario {formatRate(scenario.scenarioRate)} · additional holds{' '}
            {formatHolds(scenario.additionalHolds)}
          </p>
          <p className="uml-num mt-1 text-sm">Recovered direct revenue: {formatUsd(scenario.revenueUsd)}</p>
          <p className="mt-1 text-xs text-[var(--uml-muted)]">{scenario.revenueNote}</p>
          <p className="mt-1 text-xs text-[var(--uml-muted)]">{scenario.disclaimer}</p>
        </article>
      ))}
    </div>
  );
}

function RecipeList({
  span,
  recipes,
  copied,
  onCopy,
}: {
  span: string;
  recipes: RecoveryRecipe[];
  copied: string;
  onCopy: (id: string, draft: string) => void;
}) {
  if (recipes.length === 0) return null;
  return (
    <ul className="mt-3 space-y-3" data-bot={`conversion-playbooks-${span}`}>
      {recipes.map((recipe) => {
        const copyId = `${span}:${recipe.id}`;
        return (
          <li
            key={recipe.id}
            className="rounded-2xl border border-[var(--uml-line)] p-3"
            data-bot={`conversion-recipe-${span}-${recipe.id}`}
            data-ready={recipe.ready ? 'yes' : 'no'}
            data-agent={recipe.agent}
            data-sends="no"
          >
            <p className="text-xs uppercase tracking-widest text-[var(--uml-gold)]">
              {recipe.agent === 'muse' ? 'Muse' : 'Apex'}
            </p>
            <p className="mt-1 font-display text-xl">{recipe.title}</p>
            <p className="mt-1 text-sm text-[var(--uml-muted)]">{recipe.reason}</p>
            <pre className="mt-2 whitespace-pre-wrap font-sans text-sm text-[var(--uml-ink)]">{recipe.draft}</pre>
            <button
              type="button"
              className="mt-2 rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-[var(--uml-gold-ink)]"
              onClick={() => onCopy(copyId, recipe.draft)}
            >
              {copied === copyId ? 'Copied. Nothing was sent.' : 'Copy playbook'}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function WindowCard({
  span,
  load,
  analysis,
  copied,
  onCopy,
}: {
  span: 7 | 30;
  load: Load;
  analysis: FunnelAnalysis | null;
  copied: string;
  onCopy: (id: string, draft: string) => void;
}) {
  if (load.kind === 'loading' || !analysis) {
    return (
      <section className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4" data-bot={`conversion-funnel-${span}`}>
        <p className="text-sm text-[var(--uml-muted)]">Reading the {span}-day funnel…</p>
      </section>
    );
  }

  const window = analysis.window;
  const since = sinceLabel(window.since);
  return (
    <section
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
      data-bot={`conversion-funnel-${span}`}
      data-state={window.status}
    >
      <p className="text-xs uppercase tracking-widest text-[var(--uml-muted)]">{span}-day visits</p>
      <h3 className="font-display text-2xl">Quote to hold</h3>
      {since ? <p className="mt-1 text-xs text-[var(--uml-muted)]">Since {since}.</p> : null}
      {window.days !== null && window.days !== span ? (
        <p className="mt-1 text-xs text-[var(--uml-muted)]">The server reported {window.days} days.</p>
      ) : null}
      {window.note ? <p className="mt-1 text-xs text-[var(--uml-muted)]">{window.note}</p> : null}

      {window.status === 'unread' ? (
        <p className="mt-3 text-sm" data-bot={`conversion-funnel-${span}-off`}>
          {window.reason}
        </p>
      ) : null}

      {window.status === 'empty' ? (
        <p className="mt-3 text-sm" data-bot={`conversion-funnel-${span}-empty`}>
          {window.reason}
        </p>
      ) : null}

      {window.status === 'measured' ? (
        <div data-bot={`conversion-funnel-${span}-measured`}>
          <ul className="mt-3 grid grid-cols-2 gap-2">
            {window.steps.map((step) => (
              <li key={step.step} data-step={step.step} data-visits={step.visits === null ? 'missing' : String(step.visits)}>
                <p className="text-[10px] uppercase tracking-widest text-[var(--uml-muted)]">{STEP_LABEL[step.step]}</p>
                <p className="uml-num text-2xl">{step.visits === null ? 'Not in the response' : formatCount(step.visits)}</p>
              </li>
            ))}
          </ul>
          {analysis.waterfall ? <FunnelChart layout={analysis.waterfall} span={span} /> : null}
          <ul className="mt-3 space-y-1 text-sm">
            {window.pairs.map((pair) => (
              <li key={`${pair.from}-${pair.to}`}>
                {pairLabel(pair.from, pair.to)}: {formatRate(pair.rate)} continue, {formatRate(pair.dropOff)} drop
                {pair.lost === null ? '' : `, ${formatCount(pair.lost)} left`}
                {pair.rate !== null && pair.rate > 1 ? ' More visits reached the later step.' : ''}
              </li>
            ))}
          </ul>
          {window.bottleneck ? (
            <p className="mt-2 text-sm text-[var(--uml-gold)]">
              Steepest drop: {pairLabel(window.bottleneck.from, window.bottleneck.to)} ({formatRate(window.bottleneck.dropOff)}).
            </p>
          ) : (
            <p className="mt-2 text-sm text-[var(--uml-muted)]">No step-to-step drop in the counted visits.</p>
          )}
          {window.requests !== null && window.steps.find((step) => step.step === 'checkout')?.visits !== window.requests ? (
            <p className="mt-2 text-xs text-[var(--uml-muted)]">
              The requests field is {formatCount(window.requests)} and the hold step is{' '}
              {formatCount(window.steps.find((step) => step.step === 'checkout')?.visits ?? null)}. Both are shown as returned.
            </p>
          ) : null}
        </div>
      ) : null}

      {window.status !== 'unread' ? <AbandonedLine abandoned={window.abandoned} /> : null}
      <ScenarioBlock scenarios={analysis.scenarios} />
      <RecipeList span={String(span)} recipes={analysis.recipes} copied={copied} onCopy={onCopy} />
    </section>
  );
}

function HouseCard({ house }: { house: HouseFunnel }) {
  return (
    <article className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4" data-bot="conversion-house" data-house={house.house}>
      <h3 className="font-display text-2xl">{HOUSE_LABEL[house.house]}</h3>
      {house.status === 'absent' ? (
        <p className="mt-2 text-sm text-[var(--uml-muted)]">No rows for {house.label} in this count.</p>
      ) : (
        <>
          <ul className="mt-2 space-y-1 text-sm">
            {house.steps.map((step) => (
              <li key={step.step} className="flex items-baseline justify-between gap-3" data-step={step.step}>
                <span>{STEP_LABEL[step.step]}</span>
                <span className="uml-num">{step.total === null ? 'Not in the count' : formatCount(step.total)}</span>
              </li>
            ))}
          </ul>
          {house.bottleneck ? (
            <p className="mt-2 text-sm text-[var(--uml-gold)]">
              Steepest drop: {pairLabel(house.bottleneck.from, house.bottleneck.to)} ({formatRate(house.bottleneck.dropOff)}).
            </p>
          ) : (
            <p className="mt-2 text-sm text-[var(--uml-muted)]">No measured drop in the rows that were returned.</p>
          )}
        </>
      )}
    </article>
  );
}

function Houses({ counts, plays, copied, onCopy }: { counts: CountsRead | null; plays: RecoveryRecipe[]; copied: string; onCopy: (id: string, draft: string) => void }) {
  if (!counts) {
    return (
      <section className="mt-6" data-bot="conversion-houses">
        <p className="text-sm text-[var(--uml-muted)]">Reading per-house counts…</p>
      </section>
    );
  }
  const viewRows = visibleStepTotal(counts, 'view');
  return (
    <section className="mt-6" data-bot="conversion-houses" data-state={counts.status}>
      <p className="text-xs uppercase tracking-widest text-[var(--uml-muted)]">All-time rows by house</p>
      <h3 className="font-display text-2xl">Where the count drops</h3>
      <p className="mt-1 text-sm text-[var(--uml-muted)]">
        These are grouped rows, not the 7-day or 30-day visit windows. A step that was not returned stays blank.
      </p>
      {counts.note ? <p className="mt-1 text-xs text-[var(--uml-muted)]">{counts.note}</p> : null}
      {counts.status === 'unread' ? <p className="mt-3 text-sm">{counts.reason}</p> : null}
      {counts.status === 'empty' ? (
        <p className="mt-3 text-sm" data-bot="conversion-houses-empty">
          {counts.reason}
        </p>
      ) : null}
      {counts.status === 'measured' ? (
        <>
          {viewRows !== null ? (
            <p className="mt-2 text-sm">All-time view rows in this view: {formatCount(viewRows)}.</p>
          ) : (
            <p className="mt-2 text-sm text-[var(--uml-muted)]">No view row was returned for the houses in this view.</p>
          )}
          <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {counts.houses.map((house) => (
              <HouseCard key={house.house} house={house} />
            ))}
          </div>
          {plays.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--uml-muted)]">No house has a measured drop, so there is no house playbook.</p>
          ) : (
            <RecipeList span="house" recipes={plays} copied={copied} onCopy={onCopy} />
          )}
        </>
      ) : null}
    </section>
  );
}

export function ConversionFunnelStudio({ hideLindon = false }: { hideLindon?: boolean }) {
  const [weekLoad, setWeekLoad] = useState<Load>({ kind: 'loading' });
  const [monthLoad, setMonthLoad] = useState<Load>({ kind: 'loading' });
  const [countsLoad, setCountsLoad] = useState<Load>({ kind: 'loading' });
  const [stayRaw, setStayRaw] = useState('');
  const [copied, setCopied] = useState('');

  useEffect(() => {
    let cancel = false;
    void readFunnel('/api/platform/funnel?window=7').then((load) => {
      if (!cancel) setWeekLoad(load);
    });
    void readFunnel('/api/platform/funnel?window=30').then((load) => {
      if (!cancel) setMonthLoad(load);
    });
    void readFunnel('/api/platform/funnel').then((load) => {
      if (!cancel) setCountsLoad(load);
    });
    return () => {
      cancel = true;
    };
  }, []);

  const assumed = parseAssumedStayValue(stayRaw);
  const stayRejected = stayRaw.trim().length > 0 && assumed === null;

  const week = useMemo(
    () =>
      weekLoad.kind === 'loading'
        ? null
        : analyzeFunnel({
            window: windowPayload(weekLoad),
            counts: windowPayload(countsLoad),
            hideLindon,
            assumedDirectStayUsd: assumed,
          }),
    [weekLoad, countsLoad, hideLindon, assumed],
  );
  const month = useMemo(
    () =>
      monthLoad.kind === 'loading'
        ? null
        : analyzeFunnel({
            window: windowPayload(monthLoad),
            counts: windowPayload(countsLoad),
            hideLindon,
            assumedDirectStayUsd: assumed,
          }),
    [monthLoad, countsLoad, hideLindon, assumed],
  );
  const counts = useMemo(() => {
    if (countsLoad.kind === 'loading') return null;
    return readHouseCounts(windowPayload(countsLoad), hideLindon);
  }, [countsLoad, hideLindon]);
  const houseRecipes = useMemo(() => (counts ? housePlaybooks(counts) : []), [counts]);

  async function copyDraft(id: string, draft: string) {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(id);
    } catch {
      setCopied('');
    }
  }

  return (
    <section
      className="rounded-3xl p-5 sm:p-6"
      data-bot="conversion-funnel-studio"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-themes="alpine-pine fresh-snow"
      aria-label="Direct booking conversion funnel"
    >
      <style>{STUDIO_CSS}</style>
      <p className="uml-kicker">Direct booking</p>
      <h2 className="mt-1 font-display text-3xl">Conversion funnel</h2>
      <p className="mt-2 max-w-3xl text-sm text-[var(--uml-muted)]">
        Visit counts for the last 7 and 30 days, and all-time rows by house. No address, name, phone, or device is stored.
        A sensitivity figure is math on those counts. It is not a booking.
      </p>
      {hideLindon ? (
        <p className="mt-2 text-sm" data-bot="conversion-partner-note">
          Lindon is omitted from per-house totals. The 7- and 30-day windows are not split by house, so those visit counts can still include Lindon.
        </p>
      ) : null}

      <label className="mt-4 block text-sm" htmlFor="conversion-stay-value">
        Assumed direct stay value
        <input
          id="conversion-stay-value"
          className="mt-1 w-full max-w-xs rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
          inputMode="decimal"
          autoComplete="off"
          placeholder="Leave blank — revenue stays unestimated"
          value={stayRaw}
          aria-invalid={stayRejected}
          onChange={(event) => setStayRaw(event.target.value)}
        />
      </label>
      <p className="mt-1 max-w-3xl text-xs text-[var(--uml-muted)]">
        {stayRejected
          ? 'That stay value cannot be used, so revenue stays unestimated.'
          : 'Optional. Additional holds are multiplied by this amount. Blank means no dollar figure is created.'}
      </p>

      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        <WindowCard span={7} load={weekLoad} analysis={week} copied={copied} onCopy={(id, draft) => void copyDraft(id, draft)} />
        <WindowCard span={30} load={monthLoad} analysis={month} copied={copied} onCopy={(id, draft) => void copyDraft(id, draft)} />
      </div>

      <Houses counts={counts} plays={houseRecipes} copied={copied} onCopy={(id, draft) => void copyDraft(id, draft)} />
    </section>
  );
}
