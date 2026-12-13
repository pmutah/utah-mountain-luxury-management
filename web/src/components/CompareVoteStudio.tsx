import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Copy } from 'lucide-react';
import {
  GROUP_PROFILES,
  PRIORITIES,
  PRIORITY_IDS,
  PRIORITY_WEIGHT_MAX,
  decideFamilyStay,
  decodeVoteState,
  emptyVoteState,
  encodeVoteState,
  isCompareOptionId,
  listCompareOptions,
  sanitizeVoterName,
  voteShareUrl,
  type CompareOptionId,
  type PriorityId,
  type PriorityWeights,
  type VoteState,
} from '../lib/compare-vote';
import { SLEEPS_TOGETHER } from '../lib/house-stay';

function readHash(): VoteState {
  if (typeof window === 'undefined') return emptyVoteState();
  return decodeVoteState(window.location.hash) ?? emptyVoteState();
}

function sameWeights(a: PriorityWeights, b: PriorityWeights): boolean {
  return PRIORITY_IDS.every((id) => a[id] === b[id]);
}

function withoutParty(state: VoteState): VoteState {
  return { weights: state.weights, votes: state.votes };
}

export function CompareVoteStudio() {
  const [state, setState] = useState<VoteState>(readHash);
  const [name, setName] = useState('');
  const [choice, setChoice] = useState<CompareOptionId>('river');
  const [nameError, setNameError] = useState('');
  const [copied, setCopied] = useState(false);

  const decision = useMemo(() => decideFamilyStay(state), [state]);
  const catalog = useMemo(() => listCompareOptions(), []);
  const share = voteShareUrl(
    state,
    typeof window === 'undefined' ? 'https://utahmountainluxury.com/houses/' : window.location.href,
  );
  const configs = decision.options.filter((row) => row.option.kind !== 'wing');
  const wings = decision.options.filter((row) => row.option.kind === 'wing');
  const activePriorities =
    decision.mode === 'votes' ? [] : PRIORITIES.filter((priority) => decision.mode === 'even' || state.weights[priority.id] > 0);

  useEffect(() => {
    const next = `#${encodeVoteState(state)}`;
    if (window.location.hash === next) return;
    const path = `${window.location.pathname}${window.location.search}${next}`;
    window.history.replaceState(null, '', path);
  }, [state]);

  function setWeight(id: PriorityId, value: number) {
    setState((current) => ({
      ...current,
      weights: { ...current.weights, [id]: value },
    }));
  }

  function setParty(raw: string) {
    const trimmed = raw.trim();
    if (!trimmed) {
      setState((current) => withoutParty(current));
      return;
    }
    if (!/^\d{1,2}$/.test(trimmed)) return;
    const party = Number(trimmed);
    setState((current) => (party > 0 ? { ...current, party } : withoutParty(current)));
  }

  function addVote(event: FormEvent) {
    event.preventDefault();
    const clean = sanitizeVoterName(name);
    if (!clean) {
      setNameError('Add a name for this vote.');
      return;
    }
    setNameError('');
    setState((current) => ({ ...current, votes: [...current.votes, { name: clean, choice }] }));
    setName('');
  }

  function removeVote(index: number) {
    setState((current) => ({ ...current, votes: current.votes.filter((_, voteIndex) => voteIndex !== index) }));
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(share);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      data-bot="compare-vote-studio"
      className="rounded-3xl border p-5 sm:p-6"
      style={{ background: 'var(--uml-bg)', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' }}
    >
      <div
        className="rounded-3xl border p-5 sm:p-6"
        style={{ background: 'var(--uml-card)', borderColor: 'var(--uml-line)' }}
      >
        <p className="uml-kicker">Family vote</p>
        <h2 className="mt-1 font-display text-3xl">Decide the house together</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed" style={{ color: 'var(--uml-muted)' }}>
          Four ways to stay, plus the River wings. Weigh what this group cares about, then let each household vote.
          The tally stays in the link. Nothing is saved on a server, and no rate is quoted.
        </p>

        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Starting weights">
          {GROUP_PROFILES.map((profile) => {
            const selected = sameWeights(state.weights, profile.weights);
            return (
              <button
                key={profile.id}
                type="button"
                aria-pressed={selected}
                data-bot={`compare-profile-${profile.id}`}
                title={profile.blurb}
                onClick={() => setState((current) => ({ ...current, weights: { ...profile.weights } }))}
                className="rounded-full border px-3 py-2 text-xs"
                style={
                  selected
                    ? { background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)', borderColor: 'var(--uml-gold)' }
                    : { borderColor: 'var(--uml-line)', color: 'var(--uml-muted)', background: 'transparent' }
                }
              >
                {profile.label}
              </button>
            );
          })}
        </div>

        <fieldset className="mt-5 grid gap-3 sm:grid-cols-2">
          <legend className="uml-kicker mb-2">What matters most</legend>
          {PRIORITIES.map((priority) => (
            <label key={priority.id} className="block text-sm">
              <span className="flex items-baseline justify-between gap-3">
                <span>{priority.label}</span>
                <span className="uml-num text-xs" style={{ color: 'var(--uml-gold)' }}>
                  {state.weights[priority.id]}
                </span>
              </span>
              <input
                data-bot={`compare-priority-${priority.id}`}
                type="range"
                min={0}
                max={PRIORITY_WEIGHT_MAX}
                step={1}
                value={state.weights[priority.id]}
                aria-valuemin={0}
                aria-valuemax={PRIORITY_WEIGHT_MAX}
                aria-valuenow={state.weights[priority.id]}
                onChange={(event) => setWeight(priority.id, Number(event.target.value))}
                className="mt-2 w-full accent-[var(--uml-glacier)]"
              />
              <span className="mt-1 block text-xs" style={{ color: 'var(--uml-muted)' }}>
                {priority.detail}
              </span>
            </label>
          ))}
        </fieldset>

        <label className="mt-5 block max-w-xs text-sm">
          <span>Overnight party</span>
          <input
            data-bot="compare-party"
            inputMode="numeric"
            value={state.party ?? ''}
            placeholder="Any size"
            aria-describedby="compare-party-note"
            onChange={(event) => setParty(event.target.value)}
            className="mt-1 w-full rounded-2xl border px-3 py-2 text-sm outline-none"
            style={{
              background: 'var(--uml-bg)',
              color: 'var(--uml-ink)',
              borderColor: 'var(--uml-line)',
            }}
          />
          <span id="compare-party-note" className="mt-1 block text-xs" style={{ color: 'var(--uml-muted)' }}>
            Leave blank to compare every stay. River and Ranch together sleep {SLEEPS_TOGETHER}.
          </span>
        </label>

        {decision.winner ? (
          <div
            data-bot="compare-winner"
            className="mt-5 rounded-3xl border p-5"
            style={{ borderColor: 'var(--uml-gold)', background: 'var(--uml-bg)' }}
          >
            <p className="uml-kicker" style={{ color: 'var(--uml-gold)' }}>
              Family pick
            </p>
            <h3 className="mt-1 font-display text-3xl">{decision.winner.option.label}</h3>
            <p className="mt-1 text-sm" style={{ color: 'var(--uml-muted)' }}>
              {decision.winner.option.kicker}
              {decision.mode === 'votes' ? ' · votes are leading' : ''}
              {decision.mode === 'even' ? ' · even weights' : ''}
            </p>
            <ul className="mt-3 space-y-1 text-sm">
              {decision.winner.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href={decision.winner.option.href}
                data-bot="compare-winner-link"
                className="rounded-full px-3 py-2 text-sm font-semibold"
                style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)' }}
              >
                Open {decision.winner.option.kind === 'compound' ? 'the River House' : decision.winner.option.label}
              </a>
              {decision.winner.option.companionHref ? (
                <a
                  href={decision.winner.option.companionHref}
                  data-bot="compare-winner-companion"
                  className="rounded-full border px-3 py-2 text-sm"
                  style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-ink)' }}
                >
                  Open the Ranch House
                </a>
              ) : null}
            </div>
          </div>
        ) : (
          <p className="mt-5 text-sm" data-bot="compare-winner" style={{ color: 'var(--uml-muted)' }}>
            This party is larger than River and Ranch together, which sleep {SLEEPS_TOGETHER}.
          </p>
        )}

        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {configs.map((row) => (
            <StayCard key={row.option.id} row={row} priorities={activePriorities} winnerId={decision.winner?.option.id} />
          ))}
        </div>

        <h3 className="mt-6 font-display text-2xl">River wings</h3>
        <p className="mt-1 text-xs" style={{ color: 'var(--uml-muted)' }}>
          The wings are parts of the River House. Each one opens the River House page.
        </p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {wings.map((row) => (
            <StayCard key={row.option.id} row={row} priorities={activePriorities} winnerId={decision.winner?.option.id} />
          ))}
        </div>

        <form onSubmit={addVote} className="mt-6 grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span>Household name</span>
            <input
              data-bot="compare-vote-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 w-full rounded-2xl border px-3 py-2 text-sm outline-none"
              style={{ background: 'var(--uml-bg)', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' }}
            />
          </label>
          <label className="block text-sm">
            <span>Their stay</span>
            <select
              data-bot="compare-vote-choice"
              value={choice}
              onChange={(event) => {
                if (isCompareOptionId(event.target.value)) setChoice(event.target.value);
              }}
              className="mt-1 w-full rounded-2xl border px-3 py-2 text-sm outline-none"
              style={{ background: 'var(--uml-bg)', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' }}
            >
              {catalog.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">
            <button
              type="submit"
              data-bot="compare-vote-add"
              className="rounded-full px-3 py-2 text-sm font-semibold"
              style={{ background: 'var(--uml-glacier)', color: 'var(--uml-ink)' }}
            >
              Add vote
            </button>
            {nameError ? (
              <p data-bot="compare-vote-error" className="mt-2 text-xs" style={{ color: 'var(--uml-muted)' }}>
                {nameError}
              </p>
            ) : null}
          </div>
        </form>

        {state.votes.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Family votes">
            {state.votes.map((vote, index) => (
              <li key={`${vote.name}-${vote.choice}-${index}`}>
                <button
                  type="button"
                  data-bot={`compare-vote-remove-${index}`}
                  onClick={() => removeVote(index)}
                  className="rounded-full border px-3 py-1 text-xs"
                  style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-ink)' }}
                >
                  {vote.name} · {catalog.find((option) => option.id === vote.choice)?.label ?? vote.choice} · remove
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-xs" style={{ color: 'var(--uml-muted)' }}>
            No votes yet. Weights alone rank the stays until someone votes.
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-bot="compare-vote-copy"
            onClick={() => void copyLink()}
            className="inline-flex items-center gap-2 rounded-full border px-3 py-2 text-sm"
            style={{ borderColor: 'var(--uml-gold)', color: 'var(--uml-ink)' }}
          >
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? 'Link copied' : 'Copy family link'}
          </button>
          <label className="min-w-0 flex-1 text-xs" style={{ color: 'var(--uml-muted)' }}>
            <span className="sr-only">Shareable family vote link</span>
            <input
              readOnly
              data-bot="compare-share-url"
              value={share}
              onFocus={(event) => event.currentTarget.select()}
              className="w-full rounded-2xl border px-3 py-2 text-xs outline-none"
              style={{ background: 'var(--uml-bg)', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' }}
            />
          </label>
        </div>
      </div>
    </section>
  );
}

function StayCard({
  row,
  priorities,
  winnerId,
}: {
  row: ReturnType<typeof decideFamilyStay>['options'][number];
  priorities: readonly (typeof PRIORITIES)[number][];
  winnerId?: CompareOptionId;
}) {
  const picked = winnerId === row.option.id;
  const sundance = row.option.drives.find((drive) => drive.id === 'sundance');
  const vivian = row.option.drives.find((drive) => drive.id === 'vivian');
  return (
    <article
      data-bot={`compare-option-${row.option.id}`}
      data-fits={row.fits ? 'yes' : 'no'}
      className="rounded-2xl border p-3"
      style={{
        borderColor: picked ? 'var(--uml-gold)' : 'var(--uml-line)',
        background: 'var(--uml-bg)',
        opacity: row.fits ? 1 : 0.55,
      }}
    >
      <p className="uml-kicker">{row.option.kicker}</p>
      <h3 className="mt-1 font-display text-2xl">{row.option.label}</h3>
      <p className="mt-1 text-sm">
        Sleeps {row.option.sleeps}
        <span style={{ color: 'var(--uml-muted)' }}>
          {' '}
          · {row.option.bedrooms} bedrooms · {row.option.baths} baths
        </span>
      </p>
      <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--uml-muted)' }}>
        {row.option.bedroomNote}
      </p>
      <p className="mt-2 text-xs" style={{ color: 'var(--uml-muted)' }}>
        {sundance?.detail}
        {vivian ? ` · ${vivian.detail}` : ''}
      </p>
      <ul className="mt-2 flex flex-wrap gap-1">
        {row.option.amenities.slice(0, PRIORITY_WEIGHT_MAX).map((amenity) => (
          <li
            key={amenity}
            className="rounded-full border px-2 py-1 text-xs"
            style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-ink)' }}
          >
            {amenity}
          </li>
        ))}
      </ul>
      {priorities.length > 0 ? (
        <div className="mt-3 space-y-2">
          {priorities.map((priority) => (
            <div key={priority.id}>
              <div className="flex justify-between text-xs" style={{ color: 'var(--uml-muted)' }}>
                <span>{priority.label}</span>
                <span className="uml-num">{row.option.traits[priority.id]}</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--uml-line)' }}>
                <div
                  className="h-1.5 rounded-full"
                  style={{ width: `${row.option.traits[priority.id]}%`, background: 'var(--uml-glacier)' }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : null}
      <p className="mt-3 text-xs">
        <span className="uml-num" style={{ color: 'var(--uml-gold)' }}>
          Match {row.decisionScore}
        </span>
        <span style={{ color: 'var(--uml-muted)' }}>
          {' '}
          · {row.votes} {row.votes === 1 ? 'vote' : 'votes'}
          {row.fits ? '' : ' · short of this party'}
        </span>
      </p>
      <a href={row.option.href} className="mt-2 inline-block text-xs underline" style={{ color: 'var(--uml-glacier)' }}>
        {row.option.kind === 'wing' ? 'Open the River House' : `Open ${row.option.label}`}
      </a>
    </article>
  );
}
