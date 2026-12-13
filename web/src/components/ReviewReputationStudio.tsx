import { useEffect, useMemo, useState } from 'react';
import { Copy, ShieldAlert, Sparkles } from 'lucide-react';
import {
  REVIEW_CHANNELS,
  REVIEW_REPUTATION_STORAGE_KEY,
  mergeStudioWrite,
  parseStudioState,
  rememberTriage,
  removeFollowUp,
  replySafetyIssues,
  setActionDone,
  triageFeedback,
  visibleHouses,
  type Conciseness,
  type GuestStars,
  type ReviewChannel,
  type ReviewHouseId,
  type ReviewSentiment,
  type ReviewTheme,
  type StudioEntry,
  type Warmth,
} from '../lib/review-reputation';

const WARMTHS: readonly Warmth[] = ['understated', 'warm', 'generous'];
const LENGTHS: readonly Conciseness[] = ['brief', 'balanced', 'full'];
const STAR_CHOICES = ['', '1', '2', '3', '4', '5'] as const;
type StarChoice = (typeof STAR_CHOICES)[number];

const HOUSE_LABEL: Record<ReviewHouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

const CHANNEL_LABEL: Record<ReviewChannel, string> = {
  direct: 'Direct',
  airbnb: 'Airbnb',
  vrbo: 'Vrbo',
  google: 'Google',
};

const THEME_LABEL: Record<ReviewTheme, string> = {
  cleanliness: 'Cleanliness',
  smart_home: 'Smart home',
  hot_tub_sauna: 'Hot tub & sauna',
  river_canyon: 'River & canyon',
  communication: 'Communication',
  group_fit: 'Group fit',
};

const SENTIMENT_LABEL: Record<ReviewSentiment, string> = {
  delighted: 'Delighted',
  mixed: 'Mixed',
  friction_recovery: 'Service recovery',
};

function chipClass(active: boolean): string {
  return active
    ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)] font-semibold'
    : 'border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

function starsOf(value: StarChoice): GuestStars | undefined {
  if (value === '1' || value === '2' || value === '3' || value === '4' || value === '5') return Number(value) as GuestStars;
  return undefined;
}

function readEntries(hideLindon: boolean): StudioEntry[] {
  if (typeof window === 'undefined') return [];
  return parseStudioState(window.localStorage.getItem(REVIEW_REPUTATION_STORAGE_KEY), hideLindon).entries;
}

function actionLabel(action: { text: string }): string {
  return action.text.replace(/^Internal P[12]:\s*/, '');
}

export function ReviewReputationStudio({ hideLindon = false }: { hideLindon?: boolean }) {
  const houses = visibleHouses(hideLindon);
  const [house, setHouse] = useState<ReviewHouseId>('river');
  const [channel, setChannel] = useState<ReviewChannel>('airbnb');
  const [guestName, setGuestName] = useState('');
  const [text, setText] = useState('');
  const [stars, setStars] = useState<StarChoice>('');
  const [warmth, setWarmth] = useState<Warmth>('warm');
  const [conciseness, setConciseness] = useState<Conciseness>('balanced');
  const [entries, setEntries] = useState<StudioEntry[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (hideLindon && house === 'lindon') setHouse('river');
  }, [hideLindon, house]);

  useEffect(() => {
    setEntries(readEntries(hideLindon));
  }, [hideLindon]);

  const guestStars = starsOf(stars);
  const triage = useMemo(() => {
    if (!text.trim() && guestStars === undefined) return null;
    return triageFeedback(
      { house, channel, guestName, text, guestStars },
      { warmth, conciseness },
      { hideLindon },
    );
  }, [house, channel, guestName, text, guestStars, warmth, conciseness, hideLindon]);

  const openRecovery = entries.reduce(
    (sum, entry) => sum + entry.actions.filter((action) => action.priority === 'P1' && !action.done).length,
    0,
  );
  const safety = triage ? replySafetyIssues(triage.reply.body) : [];

  function persist(next: StudioEntry[]) {
    if (typeof window === 'undefined') return;
    const raw = window.localStorage.getItem(REVIEW_REPUTATION_STORAGE_KEY);
    const written = mergeStudioWrite(raw, next, hideLindon);
    window.localStorage.setItem(REVIEW_REPUTATION_STORAGE_KEY, written);
    setEntries(parseStudioState(written, hideLindon).entries);
  }

  function saveFollowUp() {
    if (!triage) return;
    persist(rememberTriage({ entries }, triage, new Date().toISOString(), { hideLindon }).entries);
  }

  function toggle(entryId: string, actionId: string, done: boolean) {
    persist(setActionDone({ entries }, entryId, actionId, done).entries);
  }

  function dismiss(entryId: string) {
    persist(removeFollowUp({ entries }, entryId).entries);
  }

  function copyReply() {
    if (!triage || safety.length > 0) return;
    const body = triage.reply.body;
    const mark = () => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    };
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(body).then(mark).catch(() => setCopied(false));
      return;
    }
    mark();
  }

  return (
    <section
      className="uml-panel rounded-3xl p-5 sm:p-6"
      data-bot="review-reputation-studio"
      data-house={house}
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="uml-kicker">Five-star guest voice</p>
          <h2 className="font-display text-3xl mt-1">Review & response studio</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
            For Brandon, Muse, and Amanda. Paste one guest note. The reply uses those words and the published house
            facts. This studio does not invent a score.
          </p>
        </div>
        <p className="text-sm text-[var(--uml-muted)]" data-bot="review-open-p1">
          Open recovery items <span className="uml-num text-[var(--uml-ink)]">{openRecovery}</span>
        </p>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <div>
          <label className="block text-sm" htmlFor="review-feedback-text">
            Guest note
            <textarea
              id="review-feedback-text"
              value={text}
              maxLength={4000}
              onChange={(event) => setText(event.target.value)}
              placeholder="Paste the guest's own words from Airbnb, Vrbo, Google, or a direct note."
              data-bot="review-feedback-text"
              className="mt-2 min-h-36 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3 text-sm text-[var(--uml-ink)]"
            />
          </label>

          <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="House">
            {houses.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={house === id}
                data-bot={`review-house-${id}`}
                onClick={() => setHouse(id)}
                className={`rounded-full border px-3 py-1.5 text-xs ${chipClass(house === id)}`}
              >
                {HOUSE_LABEL[id]}
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Channel">
            {REVIEW_CHANNELS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={channel === id}
                data-bot={`review-channel-${id}`}
                onClick={() => setChannel(id)}
                className={`rounded-full border px-3 py-1.5 text-xs ${chipClass(channel === id)}`}
              >
                {CHANNEL_LABEL[id]}
              </button>
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block text-xs text-[var(--uml-muted)]">
              Guest name
              <input
                value={guestName}
                onChange={(event) => setGuestName(event.target.value)}
                data-bot="review-guest-name"
                className="mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
              />
            </label>
            <label className="block text-xs text-[var(--uml-muted)]">
              Stars on this review
              <select
                value={stars}
                onChange={(event) => setStars(event.target.value as StarChoice)}
                data-bot="review-guest-stars"
                className="mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
              >
                {STAR_CHOICES.map((choice) => (
                  <option key={choice || 'none'} value={choice}>
                    {choice ? choice : 'Not specified'}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="mt-1 text-xs text-[var(--uml-muted)]">One guest's own stars. They are never averaged.</p>

          <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Warmth">
            {WARMTHS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={warmth === id}
                data-bot={`review-warmth-${id}`}
                onClick={() => setWarmth(id)}
                className={`rounded-full border px-3 py-1.5 text-xs capitalize ${chipClass(warmth === id)}`}
              >
                {id}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Conciseness">
            {LENGTHS.map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={conciseness === id}
                data-bot={`review-concise-${id}`}
                onClick={() => setConciseness(id)}
                className={`rounded-full border px-3 py-1.5 text-xs capitalize ${chipClass(conciseness === id)}`}
              >
                {id}
              </button>
            ))}
          </div>
        </div>

        <div data-bot="review-triage">
          {triage === null ? (
            <p className="text-sm text-[var(--uml-muted)]">Paste the guest's own words to draft a reply.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                {triage.sentiment === 'delighted' ? (
                  <Sparkles className="h-4 w-4 text-[var(--uml-gold)]" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="h-4 w-4 text-[var(--uml-danger)]" aria-hidden="true" />
                )}
                <p className="text-sm" data-bot="review-sentiment" data-sentiment={triage.sentiment}>
                  {SENTIMENT_LABEL[triage.sentiment]}
                </p>
                <p
                  className="text-xs text-[var(--uml-muted)]"
                  data-bot="review-recovery-flag"
                  data-friction={triage.friction ? 'yes' : 'no'}
                >
                  {triage.friction ? 'Recovery flag' : 'No recovery flag'}
                </p>
              </div>

              {triage.themes.length > 0 ? (
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {triage.themes.map((theme) => (
                    <li
                      key={theme}
                      data-bot={`review-theme-${theme}`}
                      data-friction={triage.frictionThemes.includes(theme) ? 'yes' : 'no'}
                      className="rounded-full border border-[var(--uml-line)] px-3 py-1 text-xs"
                    >
                      {THEME_LABEL[theme]}
                      {triage.evidence[theme] ? (
                        <span className="text-[var(--uml-muted)]"> · {triage.evidence[theme]}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-[var(--uml-muted)]">No theme tag in this note.</p>
              )}

              {triage.delightSignals.length > 0 || triage.frictionSignals.length > 0 ? (
                <p className="mt-2 text-xs text-[var(--uml-muted)]" data-bot="review-signals">
                  {triage.delightSignals.length > 0 ? `Heard ${triage.delightSignals.join(', ')}. ` : ''}
                  {triage.frictionSignals.length > 0 ? `Friction ${triage.frictionSignals.join(', ')}.` : ''}
                </p>
              ) : null}

              <p
                className="mt-4 whitespace-pre-wrap text-sm leading-6"
                data-bot="review-reply"
                data-channel={triage.channel}
                aria-live="polite"
              >
                {triage.reply.body}
              </p>

              {safety.length > 0 ? (
                <p className="mt-2 text-sm text-[var(--uml-danger)]">This draft needs a rewrite before it is copied.</p>
              ) : null}

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  data-bot="review-copy-reply"
                  onClick={copyReply}
                  disabled={safety.length > 0}
                  className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)] disabled:opacity-50"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {copied ? 'Copied' : 'Copy reply'}
                </button>
                <button
                  type="button"
                  data-bot="review-save-followup"
                  onClick={saveFollowUp}
                  className="rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm"
                >
                  Track follow-up
                </button>
              </div>

              <div className="mt-4" data-bot="review-actions">
                <p className="text-xs text-[var(--uml-muted)]">Internal follow-up. Copy reply does not include this list.</p>
                {triage.actions.length === 0 ? (
                  <p className="mt-2 text-sm">No follow-up until the note is specific enough to answer.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {triage.actions.map((action) => (
                      <li key={action.id} className="text-sm">
                        <span className={action.priority === 'P1' ? 'text-[var(--uml-danger)]' : 'text-[var(--uml-gold)]'}>
                          {action.priority}
                        </span>{' '}
                        {actionLabel(action)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="mt-6" data-bot="review-followups">
        <p className="uml-kicker">Saved in this browser</p>
        {entries.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--uml-muted)]">No follow-ups saved in this browser yet.</p>
        ) : (
          <ul className="mt-3 grid gap-3">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/45 p-4"
                data-bot="review-followup"
                data-house={entry.house}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-display text-2xl">
                    {HOUSE_LABEL[entry.house]} · {CHANNEL_LABEL[entry.channel]}
                  </p>
                  <button type="button" className="text-xs text-[var(--uml-muted)] underline" data-bot="review-followup-dismiss" onClick={() => dismiss(entry.id)}>
                    Dismiss
                  </button>
                </div>
                <p className="mt-1 text-sm">
                  {entry.guestLabel} · {SENTIMENT_LABEL[entry.sentiment]}
                </p>
                {entry.text ? <p className="mt-2 text-sm text-[var(--uml-muted)]">{entry.text}</p> : null}
                <ul className="mt-3 space-y-2">
                  {entry.actions.map((action) => (
                    <li key={action.id}>
                      <label className="flex items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={action.done}
                          onChange={() => toggle(entry.id, action.id, !action.done)}
                          data-bot="review-action-toggle"
                        />
                        <span>
                          <span className={action.priority === 'P1' ? 'text-[var(--uml-danger)]' : 'text-[var(--uml-gold)]'}>
                            {action.priority}
                          </span>{' '}
                          {actionLabel(action)}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
