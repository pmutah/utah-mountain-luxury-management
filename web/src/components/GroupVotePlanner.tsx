import { useEffect, useMemo, useRef, useState } from 'react';
import { BedDouble, Copy, Share2, Users } from 'lucide-react';
import { SLEEPS, SLEEPS_TOGETHER } from '../lib/house-stay';
import {
  CANDIDATE_MAX,
  CANDIDATE_MIN,
  FAMILY_CAP,
  PENDING_QUOTE_LINE,
  SCOPE_OPTIONS,
  SPLIT_METHODS,
  addCandidate,
  addFamily,
  assessCapacity,
  blankPlan,
  candidateOpen,
  candidateTitle,
  castVote,
  decodeGroupPlan,
  formatGroupChat,
  groupShareLink,
  patchCandidate,
  patchFamily,
  removeCandidate,
  removeFamily,
  roomTiers,
  setQuoteCents,
  setSplitMethod,
  setStayScope,
  splitGroup,
  stayCapacity,
  tallyGroup,
  winningDates,
  type GroupPlan,
  type RoomTierId,
  type StayScope,
  type WinningDates,
} from '../lib/group-consensus';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Chrome follows the theme tokens. Motion on the consensus bars is width only.
 */
const STUDIO_CSS = `
/* Alpine Pine: dark tokens on :root. Fresh Snow: light tokens on html[data-theme="snow"]. */
[data-bot="group-vote-planner"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
html[data-theme="snow"] [data-bot="group-vote-planner"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
:root:not([data-theme="snow"]) [data-bot="group-vote-planner"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
html[data-theme="snow"] [data-bot="group-vote-planner"] .gvp-bar {
  background: var(--uml-gold);
}
:root:not([data-theme="snow"]) [data-bot="group-vote-planner"] .gvp-bar {
  background: var(--uml-gold);
}
[data-bot="group-vote-planner"] .gvp-bar,
[data-bot="group-vote-planner"] .gvp-panel {
  transition: width 240ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="group-vote-planner"] .gvp-bar,
  [data-bot="group-vote-planner"] .gvp-panel {
    transition: none !important;
    animation: none !important;
  }
}
`;

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

function publishedSleeps(scope: StayScope): number {
  const listed = scope === 'together' ? SLEEPS_TOGETHER : SLEEPS[scope];
  const capacity = stayCapacity(scope);
  return listed === capacity ? listed : capacity;
}

function bootPlan(scope: StayScope, quoteCents: number | null | undefined): GroupPlan {
  const decoded = typeof window !== 'undefined' ? decodeGroupPlan(window.location.hash) : null;
  const base = decoded ?? blankPlan(scope);
  if (quoteCents === undefined) return base;
  return setQuoteCents(base, quoteCents);
}

function stepCount(value: number, delta: number, min: number, max: number): number {
  if (!Number.isInteger(value)) return min;
  if (delta < 0) return value <= min ? value : value + delta;
  if (value >= max) return value;
  return value + delta;
}

function CountStep({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-2">
      <div>
        <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">{label}</p>
        <p className="uml-num font-display text-2xl text-[var(--uml-ink)]">{value}</p>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          className={`inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--uml-line)] text-lg text-[var(--uml-ink)] ${FOCUS}`}
          aria-label={`Fewer ${label}`}
          onClick={() => onChange(stepCount(value, -1, min, max))}
        >
          −
        </button>
        <button
          type="button"
          className={`inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--uml-line)] text-lg text-[var(--uml-ink)] ${FOCUS}`}
          aria-label={`More ${label}`}
          onClick={() => onChange(stepCount(value, 1, min, max))}
        >
          +
        </button>
      </div>
    </div>
  );
}

export function GroupVotePlanner({
  scope = 'together',
  quoteCents,
  onSelectWinningDates,
}: {
  scope?: StayScope;
  quoteCents?: number | null;
  onSelectWinningDates?: (pick: WinningDates) => void;
}) {
  const [plan, setPlan] = useState(() => bootPlan(scope, quoteCents));
  const [notice, setNotice] = useState('');
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const timer = useRef<number | null>(null);
  const tiers = useMemo(() => roomTiers(plan.scope), [plan.scope]);
  const capacity = useMemo(() => assessCapacity(plan), [plan]);
  const split = useMemo(() => splitGroup(plan), [plan]);
  const poll = useMemo(() => tallyGroup(plan), [plan]);
  const winning = useMemo(() => winningDates(plan), [plan]);
  const shareLink = useMemo(
    () => groupShareLink(plan, typeof window === 'undefined' ? undefined : window.location.href),
    [plan],
  );
  const note = useMemo(() => formatGroupChat(plan, shareLink ?? undefined), [plan, shareLink]);
  const cap = publishedSleeps(plan.scope);
  const canLoad = Boolean(winning) && capacity.ok;

  useEffect(() => {
    if (quoteCents === undefined) return;
    setPlan((current) => setQuoteCents(current, quoteCents));
  }, [quoteCents]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  function update(mutator: (current: GroupPlan) => GroupPlan) {
    setPlan((current) => mutator(current));
  }

  function flash(message: string) {
    setNotice(message);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(''), 1600);
  }

  async function copyText(value: string | null, ok: string, empty: string) {
    if (!value) {
      flash(empty);
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      flash(ok);
    } catch {
      flash('Copy did not go through. Select the note and copy it by hand.');
    }
  }

  function loadWinning() {
    if (!canLoad || !winning) return;
    onSelectWinningDates?.(winning);
    flash('Winning dates are ready for the hold request.');
  }

  return (
    <section
      className="gvp-panel w-full rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-5 text-[var(--uml-ink)] sm:p-6"
      data-bot="group-vote-planner"
      data-themes="alpine-pine fresh-snow"
      data-reduced={reduced ? 'true' : 'false'}
      data-scope={plan.scope}
      data-method={plan.method}
      data-quote={split.quoteCents === null ? 'pending' : 'live'}
      data-balanced={split.balanced ? 'true' : 'false'}
      data-capacity={capacity.capacity}
      data-guests={capacity.guests}
      data-winner={winning?.candidateId ?? ''}
    >
      <style>{STUDIO_CSS}</style>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="uml-kicker">Utah Mountain Luxury</p>
          <h2 className="mt-2 font-display text-3xl text-[var(--uml-ink)] sm:text-5xl">Group consensus & split-pay studio</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">
            Name each household, set 2–4 weekends, and let every family vote a date and a room tier. Shares stay exact.
            Dollars show up only after a live quote is passed in.
          </p>
          <p className="mt-2 text-xs text-[var(--uml-muted)]">Alpine Pine after dark. Fresh Snow in the light theme.</p>
        </div>
        <p className="text-sm text-[var(--uml-muted)]">
          <Users className="mr-2 inline h-4 w-4" aria-hidden="true" />
          {capacity.line}
        </p>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label="Which houses">
        {SCOPE_OPTIONS.map((option) => {
          const selected = plan.scope === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              data-bot={`group-scope-${option.id}`}
              className={`rounded-3xl border p-4 text-left ${FOCUS} ${
                selected ? 'border-[var(--uml-gold)] bg-[var(--uml-surface-2)]' : 'border-[var(--uml-line)] bg-[var(--uml-card)]'
              }`}
              onClick={() => update((current) => setStayScope(current, option.id))}
            >
              <p className="font-display text-xl text-[var(--uml-ink)]">{option.label}</p>
              <p className="uml-num mt-1 text-sm text-[var(--uml-muted)]">sleeps {publishedSleeps(option.id)}</p>
            </button>
          );
        })}
      </div>

      {!capacity.ok && capacity.reason ? (
        <p className="mt-4 text-sm text-[var(--uml-danger)]" role="status">
          {capacity.reason}
        </p>
      ) : null}

      <div className="mt-6" role="radiogroup" aria-label="How to split the stay">
        <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Split</p>
        <div className="mt-3 grid gap-3 lg:grid-cols-3">
          {SPLIT_METHODS.map((method) => {
            const selected = plan.method === method.id;
            return (
              <button
                key={method.id}
                type="button"
                role="radio"
                aria-checked={selected}
                data-bot={`group-split-${method.id}`}
                className={`rounded-3xl border p-4 text-left ${FOCUS} ${
                  selected ? 'border-[var(--uml-gold)] bg-[var(--uml-surface-2)]' : 'border-[var(--uml-line)]'
                }`}
                onClick={() => update((current) => setSplitMethod(current, method.id))}
              >
                <p className="font-display text-xl text-[var(--uml-ink)]">{method.label}</p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{method.detail}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div>
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-2xl text-[var(--uml-ink)]">Families</h3>
            <button
              type="button"
              data-bot="group-add-family"
              className={`rounded-full border border-[var(--uml-line)] px-3 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
              disabled={plan.families.length >= FAMILY_CAP}
              onClick={() => update((current) => addFamily(current))}
            >
              Add family
            </button>
          </div>
          <div className="mt-3 grid gap-3">
            {plan.families.map((family, index) => (
              <article key={family.id} className="rounded-3xl border border-[var(--uml-line)] p-4">
                <div className="flex items-start justify-between gap-3">
                  <label className="block min-w-0 flex-1 text-sm text-[var(--uml-ink)]" htmlFor={`group-name-${family.id}`}>
                    Family name
                    <input
                      id={`group-name-${family.id}`}
                      data-bot={`group-name-${family.id}`}
                      value={family.name}
                      maxLength={64}
                      autoComplete="off"
                      placeholder={index === 0 ? 'The Johnsons' : index === 1 ? 'Grandma & Grandpa' : 'Family name'}
                      className={`mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3 text-[var(--uml-ink)] ${FOCUS}`}
                      onChange={(event) => update((current) => patchFamily(current, family.id, { name: event.target.value }))}
                    />
                  </label>
                  <button
                    type="button"
                    className={`mt-7 text-sm text-[var(--uml-muted)] ${FOCUS}`}
                    data-bot={`group-remove-family-${family.id}`}
                    disabled={plan.families.length <= 1}
                    onClick={() => update((current) => removeFamily(current, family.id))}
                  >
                    Remove
                  </button>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <CountStep
                    label="Adults"
                    value={family.adults}
                    min={1}
                    max={cap}
                    onChange={(adults) => update((current) => patchFamily(current, family.id, { adults }))}
                  />
                  <CountStep
                    label="Kids"
                    value={family.children}
                    min={0}
                    max={cap}
                    onChange={(children) => update((current) => patchFamily(current, family.id, { children }))}
                  />
                </div>
                <label className="mt-3 block text-sm text-[var(--uml-ink)]" htmlFor={`group-tier-${family.id}`}>
                  <span className="inline-flex items-center gap-2">
                    <BedDouble className="h-4 w-4" aria-hidden="true" />
                    Room tier
                  </span>
                  <select
                    id={`group-tier-${family.id}`}
                    data-bot={`group-tier-${family.id}`}
                    value={family.tierId}
                    className={`mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3 text-[var(--uml-ink)] ${FOCUS}`}
                    onChange={(event) => {
                      const value = event.target.value;
                      if (value === 'bunk' || value === 'king' || value === 'suite' || value === 'wing') {
                        update((current) => patchFamily(current, family.id, { tierId: value }));
                      }
                    }}
                  >
                    {tiers.map((tier) => (
                      <option key={tier.id} value={tier.id}>
                        {tier.label} · {tier.bedroomPoints} {tier.bedroomPoints === 1 ? 'bedroom point' : 'bedroom points'}
                      </option>
                    ))}
                  </select>
                </label>
              </article>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-2xl text-[var(--uml-ink)]">Weekends</h3>
            <button
              type="button"
              data-bot="group-add-dates"
              className={`rounded-full border border-[var(--uml-line)] px-3 py-2 text-sm text-[var(--uml-ink)] ${FOCUS}`}
              disabled={plan.candidates.length >= CANDIDATE_MAX}
              onClick={() => update((current) => addCandidate(current))}
            >
              Add weekend
            </button>
          </div>
          <p className="mt-2 text-sm text-[var(--uml-muted)]">
            {CANDIDATE_MIN} to {CANDIDATE_MAX} date windows. Checkout is the morning after the last night.
          </p>
          <div className="mt-3 grid gap-3">
            {plan.candidates.map((candidate) => {
              const open = candidateOpen(candidate);
              const inverted = Boolean(candidate.checkIn && candidate.checkOut && candidate.checkOut <= candidate.checkIn);
              return (
                <article key={candidate.id} className="rounded-3xl border border-[var(--uml-line)] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <label className="block min-w-0 flex-1 text-sm text-[var(--uml-ink)]" htmlFor={`group-label-${candidate.id}`}>
                      Label
                      <input
                        id={`group-label-${candidate.id}`}
                        data-bot={`group-label-${candidate.id}`}
                        value={candidate.label}
                        maxLength={48}
                        autoComplete="off"
                        placeholder={candidateTitle(candidate)}
                        className={`mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3 text-[var(--uml-ink)] ${FOCUS}`}
                        onChange={(event) => update((current) => patchCandidate(current, candidate.id, { label: event.target.value }))}
                      />
                    </label>
                    <button
                      type="button"
                      className={`mt-7 text-sm text-[var(--uml-muted)] ${FOCUS}`}
                      data-bot={`group-remove-dates-${candidate.id}`}
                      disabled={plan.candidates.length <= CANDIDATE_MIN}
                      onClick={() => update((current) => removeCandidate(current, candidate.id))}
                    >
                      Remove
                    </button>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <label className="block text-sm text-[var(--uml-ink)]" htmlFor={`group-in-${candidate.id}`}>
                      Check-in
                      <input
                        id={`group-in-${candidate.id}`}
                        data-bot={`group-in-${candidate.id}`}
                        type="date"
                        value={candidate.checkIn}
                        className={`mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3 text-[var(--uml-ink)] ${FOCUS}`}
                        onChange={(event) => update((current) => patchCandidate(current, candidate.id, { checkIn: event.target.value }))}
                      />
                    </label>
                    <label className="block text-sm text-[var(--uml-ink)]" htmlFor={`group-out-${candidate.id}`}>
                      Checkout
                      <input
                        id={`group-out-${candidate.id}`}
                        data-bot={`group-out-${candidate.id}`}
                        type="date"
                        value={candidate.checkOut}
                        className={`mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3 text-[var(--uml-ink)] ${FOCUS}`}
                        onChange={(event) => update((current) => patchCandidate(current, candidate.id, { checkOut: event.target.value }))}
                      />
                    </label>
                  </div>
                  {inverted ? <p className="mt-2 text-sm text-[var(--uml-danger)]">Checkout needs to be after check-in.</p> : null}
                  {!open && !inverted ? <p className="mt-2 text-sm text-[var(--uml-muted)]">Add both dates to open this weekend for votes.</p> : null}
                </article>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mt-8">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Votes</h3>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">Each family has one vote. A tie breaks toward the weekend chosen by more adults.</p>
        <div className="mt-3 grid gap-3">
          {plan.families.map((family, index) => {
            const name = family.name.trim() || `Family ${index + 1}`;
            const choice = [...plan.votes].reverse().find((vote) => vote.familyId === family.id)?.candidateId;
            return (
              <div key={family.id} className="rounded-3xl border border-[var(--uml-line)] p-4">
                <p className="font-display text-xl text-[var(--uml-ink)]">{name}</p>
                <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={`Vote for ${name}`}>
                  {plan.candidates.map((candidate) => {
                    const open = candidateOpen(candidate);
                    const selected = choice === candidate.id && open;
                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        data-bot={`group-vote-${family.id}-${candidate.id}`}
                        aria-pressed={selected}
                        disabled={!open}
                        className={`rounded-full border px-3 py-2 text-sm ${FOCUS} ${
                          selected
                            ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
                            : 'border-[var(--uml-line)] text-[var(--uml-ink)] disabled:opacity-40'
                        }`}
                        onClick={() =>
                          update((current) =>
                            castVote(current, { familyId: family.id, candidateId: candidate.id, tierId: family.tierId as RoomTierId }),
                          )
                        }
                      >
                        {candidateTitle(candidate)}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-8" data-bot="group-consensus-chart">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Consensus</h3>
        <ol className="mt-4 grid gap-4">
          {poll.tallies.map((row) => {
            const width = plan.families.length === 0 ? 0 : Math.round((row.familyVotes / plan.families.length) * 1000) / 10;
            const leading = poll.winner?.id === row.id;
            return (
              <li key={row.id} data-leading={leading ? 'true' : 'false'}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="font-display text-xl text-[var(--uml-ink)]">
                    {row.label}
                    {leading ? <span className="ml-2 text-sm text-[var(--uml-gold)]">{poll.tied ? 'Tied' : 'Leading'}</span> : null}
                  </p>
                  <p className="uml-num text-sm text-[var(--uml-muted)]">
                    {row.familyVotes} {row.familyVotes === 1 ? 'family' : 'families'} · {row.adultVotes} adults
                  </p>
                </div>
                <div
                  className="gvp-track mt-2 h-2 overflow-hidden rounded-full bg-[var(--uml-surface-2)]"
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={plan.families.length}
                  aria-valuenow={row.familyVotes}
                  aria-label={`${row.label}: ${row.familyVotes} of ${plan.families.length} families`}
                >
                  <div
                    className="gvp-bar h-full rounded-full bg-[var(--uml-gold)] motion-reduce:transition-none"
                    style={{ width: `${width}%` }}
                  />
                </div>
                {row.voterNames.length > 0 ? <p className="mt-1 text-xs text-[var(--uml-muted)]">{row.voterNames.join(', ')}</p> : null}
              </li>
            );
          })}
        </ol>
        {poll.waiting.length > 0 ? (
          <p className="mt-3 text-sm text-[var(--uml-muted)]">Still voting: {poll.waiting.join(', ')}.</p>
        ) : null}
      </div>

      <div className="mt-8">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Shares</h3>
        <ul className="mt-4 grid gap-3" data-bot="group-shares">
          {split.shares.map((share) => (
            <li key={share.familyId} className="rounded-3xl border border-[var(--uml-line)] p-4" data-bot={`group-share-${share.familyId}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <p className="text-[var(--uml-ink)]">{share.rosterLine}</p>
                {share.moneyLabel ? <p className="uml-num text-lg text-[var(--uml-gold)]">{share.moneyLabel}</p> : null}
              </div>
              <p className="mt-1 text-sm text-[var(--uml-muted)]">
                {share.tierLabel} · {share.weightPhrase} · {share.percentLabel}
              </p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--uml-surface-2)]">
                <div
                  className="gvp-bar h-full rounded-full bg-[var(--uml-gold)] motion-reduce:transition-none"
                  style={{ width: `${share.shareBps / 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
        <p
          className="mt-4 text-sm leading-relaxed text-[var(--uml-muted)]"
          data-bot={split.quoteCents === null ? 'group-quote-pending' : 'group-quote-live'}
        >
          {split.quoteCents === null ? PENDING_QUOTE_LINE : split.line}
          {split.totalLabel ? ` Live quote ${split.totalLabel}.` : ''}
        </p>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <button
          type="button"
          data-bot="group-copy-link"
          className={`inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-4 py-3 text-sm text-[var(--uml-ink)] ${FOCUS}`}
          onClick={() => void copyText(shareLink, 'Group vote link copied.', 'Name each family and add two open weekends before copying the link.')}
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
          Copy group-vote link
        </button>
        <button
          type="button"
          data-bot="group-copy-text"
          className={`inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-4 py-3 text-sm text-[var(--uml-ink)] ${FOCUS}`}
          onClick={() => void copyText(note, 'Text message copied.', 'The note is not ready yet.')}
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          Copy text message
        </button>
        <button
          type="button"
          data-bot="group-load-winning"
          className={`inline-flex items-center gap-2 rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-4 py-3 text-sm font-semibold text-[var(--uml-gold-ink)] disabled:opacity-40 ${FOCUS}`}
          disabled={!canLoad}
          onClick={loadWinning}
        >
          Load winning dates into hold request
        </button>
      </div>
      <p className="mt-3 min-h-5 text-sm text-[var(--uml-gold)]" role="status" data-bot="group-notice">
        {notice}
        {!notice && winning && capacity.ok
          ? winning.tied
            ? 'Tied. The earlier weekend is ready for the hold request.'
            : `${winning.label} leads.`
          : ''}
      </p>

      <details className="mt-4">
        <summary className={`cursor-pointer text-sm text-[var(--uml-muted)] ${FOCUS}`}>Preview the text message</summary>
        <pre
          data-bot="group-text-preview"
          className="mt-3 whitespace-pre-wrap rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4 font-sans text-sm leading-relaxed text-[var(--uml-ink)]"
        >
          {note}
        </pre>
      </details>
    </section>
  );
}
