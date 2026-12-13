import * as React from 'react';
import { Clock, Copy, House, MapPin } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  ASK_NORA_LINE,
  CARD_KICKER,
  CARD_TITLE,
  COPY_BUTTON_LABEL,
  GROUP_SHARE_LINE,
  MOUNTAIN_TIME_ZONE,
  NO_SPEC_LINE,
  formatOffsetHours,
  TEAM_ZONES,
  WIFI_STAY_APP_LINE,
  WORK_STYLES,
  WORKATION_HOUSES,
  buildWorkationPlan,
  type TeamZoneId,
  type WindowKind,
  type WorkStyleId,
  type WorkationScope,
} from '../lib/workation-guide';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const CARD_CSS = `
[data-bot="workation-guide-card"] {
  color: var(--uml-ink);
  background:
    linear-gradient(165deg, color-mix(in srgb, var(--uml-glacier) 22%, transparent), transparent 46%),
    linear-gradient(180deg, color-mix(in srgb, var(--uml-gold) 14%, transparent), transparent 220px),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="workation-guide-card"] .work-well {
  background: var(--uml-bg);
  border: 1px solid var(--uml-line);
}
[data-bot="workation-guide-card"] .work-lead {
  border-color: var(--uml-gold);
  box-shadow: inset 0 0 0 1px var(--uml-gold);
}
[data-bot="workation-guide-card"] button:focus-visible,
[data-bot="workation-guide-card"] textarea:focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="workation-guide-card"] button {
    transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
  }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="workation-guide-card"] button,
  [data-bot="workation-guide-card"] textarea {
    transition: none !important;
  }
}
`;

function pillStyle(on: boolean): { background: string; color: string; borderColor: string } {
  if (on) return { background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)', borderColor: 'var(--uml-gold)' };
  return { background: 'transparent', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' };
}

const KIND_LABEL: Record<WindowKind, string> = {
  calls: 'Calls',
  focus: 'Focus',
  break: 'Break',
};

function KindIcon({ kind }: { kind: WindowKind }) {
  if (kind === 'break') return <MapPin className="h-3.5 w-3.5" aria-hidden="true" />;
  if (kind === 'focus') return <House className="h-3.5 w-3.5" aria-hidden="true" />;
  return <Clock className="h-3.5 w-3.5" aria-hidden="true" />;
}

export type WorkationGuideCardProps = {
  house?: HouseId | 'together';
};

export function WorkationGuideCard({ house }: WorkationGuideCardProps) {
  const [picked, setPicked] = React.useState<WorkationScope>(house ?? 'river');
  const [zone, setZone] = React.useState<TeamZoneId>('ET');
  const [style, setStyle] = React.useState<WorkStyleId>('early_east_coast_then_ski');
  const [copyNote, setCopyNote] = React.useState('');
  const [seenHouse, setSeenHouse] = React.useState(house);
  const noteRef = React.useRef<HTMLTextAreaElement | null>(null);

  if (house !== seenHouse) {
    setSeenHouse(house);
    if (house) setPicked(house);
    setCopyNote('');
  }

  const active = house ?? picked;
  const plan = React.useMemo(
    () => buildWorkationPlan({ house: active, zone, style }),
    [active, style, zone],
  );

  React.useEffect(() => {
    if (!copyNote) return;
    const id = window.setTimeout(() => setCopyNote(''), 2400);
    return () => window.clearTimeout(id);
  }, [copyNote]);

  function chooseHouse(next: WorkationScope) {
    setPicked(next);
    setCopyNote('');
  }

  function chooseZone(next: TeamZoneId) {
    setZone(next);
    setCopyNote('');
  }

  function chooseStyle(next: WorkStyleId) {
    setStyle(next);
    setCopyNote('');
  }

  async function copyNoteText() {
    const text = plan.note;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setCopyNote('Copied');
    } catch {
      const node = noteRef.current;
      node?.focus();
      node?.select();
      setCopyNote('Clipboard was blocked. The note is selected in the box.');
    }
  }

  const rows = Math.min(24, Math.max(12, plan.note.split('\n').length + 1));

  return (
    <section
      className="rounded-3xl p-5 sm:p-7"
      data-bot="workation-guide-card"
      data-themes="alpine-pine fresh-snow"
      data-house={active}
      data-zone={zone}
      data-style={style}
      aria-label="Mountain workation and quiet-call planner"
    >
      <style>{CARD_CSS}</style>
      <p className="uml-kicker flex items-center gap-2">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        {CARD_KICKER}
      </p>
      <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)] sm:text-4xl">{CARD_TITLE}</h2>
      <p className="mt-2 font-display text-2xl text-[var(--uml-ink)]">{plan.scopeLabel}</p>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">{plan.lead}</p>
      <p className="mt-2 text-xs uppercase tracking-[0.16em] text-[var(--uml-gold)]">House clock {MOUNTAIN_TIME_ZONE}</p>

      <div className="work-well mt-5 rounded-2xl px-4 py-3" data-bot="workation-connectivity">
        <p className="text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="workation-stay-app">
          {WIFI_STAY_APP_LINE}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="workation-ask-nora">
          {ASK_NORA_LINE}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{NO_SPEC_LINE}</p>
        {plan.workspaceLines.map((line) => (
          <p key={line} className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">
            {line}
          </p>
        ))}
      </div>

      <div className="mt-5 grid gap-3" data-bot="workation-strengths">
        {plan.strengths.map((item, index) => (
          <article
            key={item.id}
            className={`rounded-2xl border p-4 ${index === 0 ? 'work-lead' : 'border-[var(--uml-line)]'}`}
            style={{ background: 'var(--uml-surface-2)' }}
            data-bot={`workation-strength-${item.id}`}
          >
            <h3 className="font-display text-2xl text-[var(--uml-ink)]">{item.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{item.detail}</p>
            <p className="mt-3 text-xs leading-relaxed text-[var(--uml-ink)]">Source: {item.source}</p>
          </article>
        ))}
      </div>

      <ul className="mt-4 grid gap-2" data-bot="workation-limits">
        {plan.limits.map((line) => (
          <li key={line} className="text-sm leading-relaxed text-[var(--uml-muted)]">
            {line}
          </li>
        ))}
      </ul>

      {house ? null : (
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
          {WORKATION_HOUSES.map((item) => (
            <button
              key={item.id}
              type="button"
              data-bot={`workation-house-${item.id}`}
              aria-pressed={active === item.id}
              onClick={() => chooseHouse(item.id)}
              className="rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.14em]"
              style={pillStyle(active === item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Team home timezone">
        {TEAM_ZONES.map((item) => (
          <button
            key={item.id}
            type="button"
            data-bot={`workation-zone-${item.id}`}
            aria-pressed={zone === item.id}
            onClick={() => chooseZone(item.id)}
            className="rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.14em]"
            style={pillStyle(zone === item.id)}
          >
            {item.id} {formatOffsetHours(item.offsetHours)}
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-3" role="group" aria-label="Work style">
        {WORK_STYLES.map((item) => {
          const on = style === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-bot={`workation-style-${item.id}`}
              aria-pressed={on}
              onClick={() => chooseStyle(item.id)}
              className="rounded-2xl border p-3 text-left"
              style={pillStyle(on)}
            >
              <span className="block text-[11px] uppercase tracking-[0.16em]">{item.label}</span>
              <span className="mt-1 block text-sm leading-relaxed" style={{ color: on ? 'inherit' : 'var(--uml-muted)' }}>
                {item.detail}
              </span>
            </button>
          );
        })}
      </div>

      <ol className="mt-5 grid gap-3" data-bot="workation-windows">
        {plan.windows.map((window) => (
          <li key={window.id}>
            <article
              className="rounded-2xl border border-[var(--uml-line)] p-4"
              style={{ background: 'var(--uml-surface-2)' }}
              data-bot={`workation-window-${window.id}`}
              data-kind={window.kind}
              data-quiet-overlap={window.quietOverlap ? 'true' : 'false'}
            >
              <p className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                <KindIcon kind={window.kind} />
                {KIND_LABEL[window.kind]}
              </p>
              <h3 className="mt-2 font-display text-2xl text-[var(--uml-ink)]">{window.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--uml-ink)]">
                {window.homeLabel}
                <span className="text-[var(--uml-gold)]"> → </span>
                {window.mountainLabel}
              </p>
              {window.quietNote ? <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{window.quietNote}</p> : null}
              {window.spaceHint ? <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{window.spaceHint}</p> : null}
              {window.breakTitle && window.breakDetail ? (
                <div className="mt-3" data-bot={`workation-break-${window.id}`}>
                  <p className="text-xs uppercase tracking-[0.16em] text-[var(--uml-gold)]">{window.breakTitle}</p>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{window.breakDetail}</p>
                </div>
              ) : null}
            </article>
          </li>
        ))}
      </ol>

      <ul className="work-well mt-5 grid gap-2 rounded-2xl px-4 py-3" data-bot="workation-quiet">
        {plan.quietHours.map((line) => (
          <li key={line.house} className="text-sm leading-relaxed text-[var(--uml-ink)]">
            <span className="text-[var(--uml-muted)]">{line.label}. </span>
            {line.sentence}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">{GROUP_SHARE_LINE}</p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          data-bot="workation-copy"
          onClick={() => void copyNoteText()}
          className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm tracking-wide"
          style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)' }}
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          {COPY_BUTTON_LABEL}
        </button>
        <p className="text-sm text-[var(--uml-muted)]" data-bot="workation-copy-note" aria-live="polite">
          {copyNote}
        </p>
      </div>
      <textarea
        ref={noteRef}
        readOnly
        rows={rows}
        spellCheck={false}
        value={plan.note}
        data-bot="workation-note"
        aria-label="Workation and quiet-hours note"
        className="work-well mt-4 w-full resize-y rounded-2xl p-4 text-sm leading-relaxed text-[var(--uml-ink)]"
      />
    </section>
  );
}
