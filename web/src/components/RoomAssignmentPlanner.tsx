import { useEffect, useMemo, useState } from 'react';
import { BedDouble, Copy, Share2 } from 'lucide-react';
import {
  ACCESS_PRIORITIES,
  PRIORITY_LABEL,
  assessRoomPlan,
  assignmentCeiling,
  blankRoomPlan,
  decodeRoomPlanHash,
  encodeRoomPlanHash,
  familyRoomChart,
  groupRoomSlots,
  isAccessPriority,
  isRoomScope,
  mainFloorBrief,
  roomSlots,
  scopeChoices,
  setRoomScope,
  slotBadge,
  withAssignment,
  type AccessPriority,
  type RoomAssignment,
  type RoomNote,
  type RoomPlan,
  type RoomScope,
  type RoomSlot,
} from '../lib/room-allocator';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const STUDIO_CSS = `
[data-bot="room-assignment-planner"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
html[data-theme="snow"] [data-bot="room-assignment-planner"],
:root:not([data-theme="snow"]) [data-bot="room-assignment-planner"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
[data-bot="room-assignment-planner"] .rap-fill {
  background: var(--uml-gold);
  transition: width 240ms ease;
}
[data-bot="room-assignment-planner"][data-over="yes"] .rap-fill {
  background: var(--uml-danger);
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="room-assignment-planner"] .rap-fill {
    transition: none;
  }
}
`;

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

function initialPlan(house: RoomScope): RoomPlan {
  if (typeof window !== 'undefined') {
    const decoded = decodeRoomPlanHash(window.location.hash);
    if (decoded) return decoded;
  }
  return blankRoomPlan(house);
}

function shareHref(plan: RoomPlan): string {
  const hash = encodeRoomPlanHash(plan);
  if (typeof window === 'undefined') return `#${hash}`;
  return `${window.location.origin}${window.location.pathname}${window.location.search}#${hash}`;
}

function emptyAssignment(): RoomAssignment {
  return { label: '', count: 0, priority: 'open' };
}

export function RoomAssignmentPlanner({ house = 'river' }: { house?: RoomScope }) {
  const starting = isRoomScope(house) ? house : 'river';
  const [plan, setPlan] = useState<RoomPlan>(() => initialPlan(starting));
  const [copied, setCopied] = useState<'chart' | 'link' | null>(null);

  const slots = useMemo(() => roomSlots(plan.scope), [plan.scope]);
  const groups = useMemo(() => groupRoomSlots(slots), [slots]);
  const report = useMemo(() => assessRoomPlan(plan), [plan]);
  const chart = useMemo(() => familyRoomChart(plan), [plan]);
  const brief = useMemo(() => mainFloorBrief(plan.scope), [plan.scope]);
  const ceiling = assignmentCeiling(plan.scope);
  const choices = scopeChoices();

  useEffect(() => {
    if (!copied) return undefined;
    const id = window.setTimeout(() => setCopied(null), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const next = `#${encodeRoomPlanHash(plan)}`;
    const current = window.location.hash;
    if (current === next) return;
    if (current && !current.startsWith('#ra1')) return;
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${next}`);
  }, [plan]);

  useEffect(() => {
    function onHash() {
      const decoded = decodeRoomPlanHash(window.location.hash);
      if (decoded) setPlan(decoded);
    }
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  async function copyText(value: string, kind: 'chart' | 'link') {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
    } catch {
      setCopied(null);
    }
  }

  const summaryTone = report.over
    ? 'text-[var(--uml-danger)]'
    : report.headcount === 0
      ? 'text-[var(--uml-muted)]'
      : 'text-[var(--uml-success)]';
  const fill = report.cap > 0 ? Math.min(100, Math.round((report.headcount / report.cap) * 100)) : 0;

  return (
    <section
      className="uml-panel rounded-3xl p-5 sm:p-6"
      data-bot="room-assignment-planner"
      data-scope={plan.scope}
      data-over={report.over ? 'yes' : 'no'}
      data-cap={report.cap}
      data-headcount={report.headcount}
      data-slots={slots.length}
    >
      <style>{STUDIO_CSS}</style>
      <p className="uml-kicker">Reunion bedrooms</p>
      <div className="mt-2 flex items-start gap-3">
        <BedDouble className="mt-1 h-6 w-6 shrink-0 text-[var(--uml-gold)]" aria-hidden="true" />
        <div>
          <h2 className="font-display text-3xl text-[var(--uml-ink)]">Who sleeps where</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">
            Assign each household to a published bedroom. The share link carries the chart. Nothing is written to a
            server, and no bed is added past the listing.
          </p>
        </div>
      </div>

      <fieldset className="mt-5" data-bot="room-scope">
        <legend className="uml-kicker">House</legend>
        <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="House or compound">
          {choices.map((choice) => {
            const selected = plan.scope === choice.id;
            return (
              <button
                key={choice.id}
                type="button"
                aria-pressed={selected}
                data-bot={`room-scope-${choice.id}`}
                onClick={() => setPlan((current) => setRoomScope(current, choice.id))}
                className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${FOCUS} ${
                  selected
                    ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
                    : 'border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]'
                }`}
              >
                {choice.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      <label className="mt-5 block" htmlFor="room-reunion-name">
        <span className="uml-kicker">Reunion</span>
        <input
          id="room-reunion-name"
          data-bot="room-reunion"
          value={plan.reunion}
          autoComplete="off"
          maxLength={48}
          placeholder="Family name"
          onChange={(event) => setPlan((current) => ({ ...current, reunion: event.target.value }))}
          className={`mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
        />
      </label>

      <div className="mt-5" data-bot="room-capacity-gauge" data-over={report.over ? 'yes' : 'no'}>
        <div className="flex items-baseline justify-between gap-3 text-xs text-[var(--uml-muted)]">
          <span>Overnight against the published cap</span>
          <span className="uml-num text-sm text-[var(--uml-ink)]">
            {report.headcount} / {report.cap}
          </span>
        </div>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--uml-line)]"
          role="meter"
          aria-valuemin={0}
          aria-valuemax={Math.max(report.cap, report.headcount)}
          aria-valuenow={report.headcount}
          aria-label="Published sleep cap"
          aria-valuetext={`${report.headcount} assigned of ${report.cap} published`}
        >
          <div className="rap-fill h-full rounded-full" style={{ width: `${fill}%` }} />
        </div>
        <p
          role="status"
          data-bot={report.over ? 'room-capacity-warning' : 'room-capacity-ok'}
          className={`mt-3 text-sm ${summaryTone}`}
        >
          {report.summary}
        </p>
      </div>

      {brief ? (
        <p className="mt-4 text-sm leading-relaxed text-[var(--uml-ink)]" data-bot="room-main-floor-note">
          {brief}
        </p>
      ) : null}

      <div className="mt-6 grid gap-6">
        {groups.map((group) => (
          <div key={group.key}>
            <h3 className="uml-kicker">{group.title}</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {group.slots.map((slot) => (
                <RoomCard
                  key={slot.id}
                  slot={slot}
                  assignment={plan.assignments[slot.id] ?? emptyAssignment()}
                  notes={report.roomNotes.filter((note) => note.id === slot.id)}
                  ceiling={ceiling}
                  onLabel={(value) => setPlan((current) => withAssignment(current, slot.id, { label: value }))}
                  onCount={(value) => setPlan((current) => withAssignment(current, slot.id, { count: value }))}
                  onPriority={(value) => setPlan((current) => withAssignment(current, slot.id, { priority: value }))}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="room-chart-copy"
          onClick={() => void copyText(chart, 'chart')}
          className={`inline-flex items-center gap-2 rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] ${FOCUS}`}
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          {copied === 'chart' ? 'Copied' : 'Copy chart'}
        </button>
        <button
          type="button"
          data-bot="room-share-copy"
          onClick={() => void copyText(shareHref(plan), 'link')}
          className={`inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-4 py-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-ink)] ${FOCUS}`}
        >
          <Share2 className="h-3.5 w-3.5 text-[var(--uml-gold)]" aria-hidden="true" />
          {copied === 'link' ? 'Copied' : 'Copy share link'}
        </button>
      </div>

      <pre
        data-bot="room-chart-preview"
        className="mt-4 max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] p-4 font-sans text-xs leading-relaxed text-[var(--uml-ink)]"
      >
        {chart}
      </pre>
    </section>
  );
}

function RoomCard({
  slot,
  assignment,
  notes,
  ceiling,
  onLabel,
  onCount,
  onPriority,
}: {
  slot: RoomSlot;
  assignment: RoomAssignment;
  notes: readonly RoomNote[];
  ceiling: number;
  onLabel: (value: string) => void;
  onCount: (value: number) => void;
  onPriority: (value: AccessPriority) => void;
}) {
  const badge = slotBadge(slot);
  const overRoom = notes.some((note) => note.tone === 'warn');
  const labelId = `room-label-${slot.id}`;
  const countId = `room-count-${slot.id}`;
  const priorityId = `room-priority-${slot.id}`;

  return (
    <article
      data-bot={`room-card-${slot.id}`}
      data-house={slot.house}
      data-wing={slot.wingId ?? ''}
      data-main-floor={slot.mainFloor ? 'yes' : 'no'}
      data-badge={badge.id}
      className={`rounded-2xl border bg-[var(--uml-surface-2)] p-4 ${
        overRoom ? 'border-[var(--uml-danger)]' : 'border-[var(--uml-line)]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="font-display text-2xl text-[var(--uml-ink)]">{slot.name}</h4>
          <p className="mt-1 text-xs leading-relaxed text-[var(--uml-muted)]">
            {slot.beds}
            {slot.where ? ` · ${slot.where}` : ''}
          </p>
        </div>
        <span
          data-bot={`room-badge-${slot.id}`}
          className="shrink-0 rounded-full border border-[var(--uml-gold)] px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-[var(--uml-gold)]"
        >
          {badge.label}
        </span>
      </div>
      <p className="mt-3 text-xs text-[var(--uml-ink)]">
        Published for <span className="uml-num">{slot.capacity}</span>
      </p>
      {slot.note ? <p className="mt-1 text-xs leading-relaxed text-[var(--uml-muted)]">{slot.note}</p> : null}

      <div className="mt-3 grid gap-3">
        <label htmlFor={labelId} className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Household
          <input
            id={labelId}
            data-bot={`room-label-${slot.id}`}
            value={assignment.label}
            autoComplete="off"
            maxLength={48}
            onChange={(event) => onLabel(event.target.value)}
            className={`mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm normal-case tracking-normal text-[var(--uml-ink)] ${FOCUS}`}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label htmlFor={countId} className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Overnight
            <input
              id={countId}
              data-bot={`room-count-${slot.id}`}
              type="number"
              inputMode="numeric"
              min={0}
              max={ceiling}
              value={assignment.count}
              onChange={(event) => {
                const raw = event.target.value.trim();
                if (raw === '') {
                  onCount(0);
                  return;
                }
                if (!/^\d+$/.test(raw)) return;
                onCount(Number(raw));
              }}
              className={`mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm normal-case tracking-normal text-[var(--uml-ink)] ${FOCUS}`}
            />
          </label>
          <label htmlFor={priorityId} className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Priority
            <select
              id={priorityId}
              data-bot={`room-priority-${slot.id}`}
              value={assignment.priority}
              onChange={(event) => {
                if (!isAccessPriority(event.target.value)) return;
                onPriority(event.target.value);
              }}
              className={`mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm normal-case tracking-normal text-[var(--uml-ink)] ${FOCUS}`}
            >
              {ACCESS_PRIORITIES.map((priority) => (
                <option key={priority} value={priority}>
                  {PRIORITY_LABEL[priority]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {notes.map((note) => (
        <p
          key={note.message}
          className={`mt-3 text-xs leading-relaxed ${note.tone === 'warn' ? 'text-[var(--uml-danger)]' : 'text-[var(--uml-muted)]'}`}
        >
          {note.message}
        </p>
      ))}
    </article>
  );
}
