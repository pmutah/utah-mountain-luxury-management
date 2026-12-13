import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  ARRIVAL_WINDOWS,
  OCCASIONS,
  PRE_ARRIVAL_TURNAROUND,
  WISH_OPTIONS,
  availableWishes,
  blankPreArrivalIntake,
  decodePreArrivalHash,
  earlyRequestClock,
  encodePreArrivalHash,
  evChargerHighlight,
  formatNoraBrief,
  lateRequestClock,
  normalizePreArrival,
  preArrivalShareHref,
  publishedStayClocks,
  scopeLabel,
  type ArrivalWindowId,
  type NoraWishId,
  type PartyNotes,
  type PreArrivalIntake,
  type PreArrivalScope,
} from '../lib/pre-arrival-intake';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens.
 */
const STUDIO_CSS = `
[data-bot="pre-arrival-intake-studio"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="pre-arrival-intake-studio"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="pre-arrival-intake-studio"] button,
  [data-bot="pre-arrival-intake-studio"] input,
  [data-bot="pre-arrival-intake-studio"] textarea {
    transition: none;
  }
}
`;

const SCOPES: { id: PreArrivalScope; label: string }[] = [
  { id: 'river', label: 'River' },
  { id: 'ranch', label: 'Ranch' },
  { id: 'lindon', label: 'Lindon' },
  { id: 'together', label: 'Ranch + River' },
];

type CopyState = '' | 'brief' | 'link' | 'error';

function readInitial(house: PreArrivalScope, guestName: string): PreArrivalIntake {
  if (typeof window !== 'undefined') {
    const decoded = decodePreArrivalHash(window.location.hash);
    if (decoded) return decoded;
  }
  return blankPreArrivalIntake({ house, guestName });
}

function chipClass(active: boolean): string {
  return active
    ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
    : 'border-[var(--uml-line)] text-[var(--uml-muted)] hover:text-[var(--uml-ink)]';
}

function windowHint(house: PreArrivalScope, id: ArrivalWindowId): string {
  const clocks = publishedStayClocks(house);
  if (!clocks.aligned) return clocks.summary;
  if (id === 'standard') return `Arrive ${clocks.checkIn}. Leave ${clocks.checkOut}.`;
  if (id === 'after-check-in') return `After ${clocks.checkIn}, leave by ${clocks.checkOut}.`;
  if (id === 'early-request') {
    const early = earlyRequestClock();
    return early ? `Request ${early}. Leave ${clocks.checkOut}. Never guaranteed.` : 'Request only. Never guaranteed.';
  }
  if (id === 'late-request') {
    const late = lateRequestClock();
    return late ? `Arrive ${clocks.checkIn}. Request ${late}. Never guaranteed.` : 'Request only. Never guaranteed.';
  }
  const early = earlyRequestClock();
  const late = lateRequestClock();
  if (early && late) return `Request ${early} and ${late}. Never guaranteed.`;
  return 'Both are requests. Never guaranteed.';
}

export function PreArrivalIntakeStudio({
  house = 'river',
  guestName = '',
}: {
  house?: HouseId | 'together';
  guestName?: string;
}) {
  const [intake, setIntake] = useState(() => readInitial(house, guestName));
  const [seenHouse, setSeenHouse] = useState(house);
  const [seenName, setSeenName] = useState(guestName);
  const [copied, setCopied] = useState<CopyState>('');
  const [dateHint, setDateHint] = useState('');
  const hashLocked = useRef(typeof window !== 'undefined' && decodePreArrivalHash(window.location.hash) !== null);

  if (!hashLocked.current && (house !== seenHouse || guestName !== seenName)) {
    setSeenHouse(house);
    setSeenName(guestName);
    setIntake((current) =>
      normalizePreArrival({
        ...current,
        house,
        guestName: guestName.trim() ? guestName : current.guestName,
      }),
    );
  }

  const brief = formatNoraBrief(intake);
  const share =
    typeof window === 'undefined'
      ? preArrivalShareHref(intake)
      : preArrivalShareHref(intake, window.location.href);
  const wishes = availableWishes(intake.house);
  const hiddenWishes = WISH_OPTIONS.filter((wish) => !wishes.includes(wish.id));
  const charging = evChargerHighlight(intake.house);

  useEffect(() => {
    const next = `#${encodePreArrivalHash(intake)}`;
    const current = window.location.hash;
    if (current === next) return;
    const owned = current === '' || current === '#' || decodePreArrivalHash(current) !== null;
    if (!owned) return;
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${next}`);
  }, [intake]);

  useEffect(() => {
    const onHash = () => {
      const decoded = decodePreArrivalHash(window.location.hash);
      if (decoded) setIntake(decoded);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!copied) return undefined;
    const id = window.setTimeout(() => setCopied(''), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  function patch(partial: Partial<PreArrivalIntake>) {
    setIntake((current) => normalizePreArrival({ ...current, ...partial }));
  }

  function toggleParty(key: keyof PartyNotes) {
    setIntake((current) =>
      normalizePreArrival({
        ...current,
        party: { ...current.party, [key]: !current.party[key] },
      }),
    );
  }

  function toggleWish(id: NoraWishId) {
    setIntake((current) => {
      const next = current.wishes.includes(id)
        ? current.wishes.filter((wish) => wish !== id)
        : [...current.wishes, id];
      return normalizePreArrival({ ...current, wishes: next });
    });
  }

  function setLeave(value: string) {
    if (value && intake.arriveOn && value <= intake.arriveOn) {
      setDateHint('Departure stays off the brief until it is after arrival.');
    } else {
      setDateHint('');
    }
    patch({ leaveOn: value });
  }

  async function copyText(value: string, kind: 'brief' | 'link') {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
    } catch {
      setCopied('error');
    }
  }

  return (
    <section
      data-bot="pre-arrival-intake-studio"
      data-themes="alpine-pine fresh-snow"
      data-house={intake.house}
      data-occasion={intake.occasion}
      data-window={intake.arrivalWindow}
      className="uml-panel rounded-3xl p-5 sm:p-7"
      aria-label="Nora pre-arrival intake"
    >
      <style>{STUDIO_CSS}</style>
      <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Nora pre-arrival</p>
      <h2 className="font-display mt-1 text-3xl text-[var(--uml-ink)]">Before the house is ready</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="pre-arrival-turnaround">
        A wish list for {scopeLabel(intake.house)}. {PRE_ARRIVAL_TURNAROUND}
      </p>

      <div className="mt-5" role="group" aria-label="House">
        <p className="uml-kicker">House</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {SCOPES.map((scope) => (
            <button
              key={scope.id}
              type="button"
              aria-pressed={intake.house === scope.id}
              data-bot={`pre-arrival-house-${scope.id}`}
              onClick={() => patch({ house: scope.id })}
              className={`rounded-full border px-3 py-1.5 text-xs ${chipClass(intake.house === scope.id)}`}
            >
              {scope.label}
            </button>
          ))}
        </div>
      </div>

      <label className="mt-5 block" data-bot="pre-arrival-guest">
        <span className="uml-kicker">Guest</span>
        <input
          value={intake.guestName}
          onChange={(event) => patch({ guestName: event.target.value })}
          maxLength={48}
          autoComplete="name"
          placeholder="Name for the brief"
          className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
        />
      </label>

      <div className="mt-5" role="group" aria-label="Celebration">
        <p className="uml-kicker">Occasion</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {OCCASIONS.map((occasion) => (
            <button
              key={occasion.id}
              type="button"
              aria-pressed={intake.occasion === occasion.id}
              data-bot={`pre-arrival-occasion-${occasion.id}`}
              onClick={() => patch({ occasion: occasion.id })}
              className={`rounded-full border px-3 py-1.5 text-xs ${chipClass(intake.occasion === occasion.id)}`}
            >
              {occasion.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5" role="radiogroup" aria-label="Arrival window">
        <p className="uml-kicker">Arrival window</p>
        <div className="mt-2 grid gap-2">
          {ARRIVAL_WINDOWS.map((row) => {
            const selected = intake.arrivalWindow === row.id;
            return (
              <button
                key={row.id}
                type="button"
                role="radio"
                aria-checked={selected}
                data-bot={`pre-arrival-window-${row.id}`}
                onClick={() => patch({ arrivalWindow: row.id })}
                className={`rounded-2xl border px-3 py-2 text-left ${chipClass(selected)}`}
              >
                <span className="block text-sm">{row.label}</span>
                <span className="mt-0.5 block text-xs font-normal opacity-80">{windowHint(intake.house, row.id)}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-[var(--uml-muted)]" data-bot="pre-arrival-arrive">
            Arrival date
            <input
              type="date"
              value={intake.arriveOn}
              onChange={(event) => patch({ arriveOn: event.target.value })}
              className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
            />
          </label>
          <label className="block text-xs text-[var(--uml-muted)]" data-bot="pre-arrival-leave">
            Departure date
            <input
              type="date"
              value={intake.leaveOn}
              onChange={(event) => setLeave(event.target.value)}
              className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
            />
          </label>
        </div>
        {dateHint ? <p className="mt-2 text-xs text-[var(--uml-muted)]">{dateHint}</p> : null}
      </div>

      <div className="mt-5" role="group" aria-label="Party notes">
        <p className="uml-kicker">Party</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <PartyToggle
            bot="pre-arrival-infants"
            pressed={intake.party.infantsToddlers}
            label="Infants or toddlers"
            onClick={() => toggleParty('infantsToddlers')}
          />
          <PartyToggle
            bot="pre-arrival-mobility"
            pressed={intake.party.mainFloorMobility}
            label="Main-floor preference"
            onClick={() => toggleParty('mainFloorMobility')}
          />
          <PartyToggle
            bot="pre-arrival-ev"
            pressed={intake.party.evDrivers}
            label="EV drivers"
            onClick={() => toggleParty('evDrivers')}
          />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[var(--uml-muted)]" data-bot="pre-arrival-ev-note">
          {charging ?? `${scopeLabel(intake.house)} listing does not include charging.`}
        </p>
      </div>

      <div className="mt-5" role="group" aria-label="Nora wishes">
        <p className="uml-kicker">Nora wishes</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {WISH_OPTIONS.filter((wish) => wishes.includes(wish.id)).map((wish) => (
            <button
              key={wish.id}
              type="button"
              aria-pressed={intake.wishes.includes(wish.id)}
              data-bot={`pre-arrival-wish-${wish.id}`}
              onClick={() => toggleWish(wish.id)}
              className={`rounded-full border px-3 py-1.5 text-xs ${chipClass(intake.wishes.includes(wish.id))}`}
            >
              {wish.label}
            </button>
          ))}
        </div>
        {hiddenWishes.map((wish) => (
          <p key={wish.id} className="mt-2 text-xs text-[var(--uml-muted)]" data-bot={`pre-arrival-wish-off-${wish.id}`}>
            {wish.label} stays off. {scopeLabel(intake.house)} does not publish that amenity.
          </p>
        ))}
        <label className="mt-3 block" data-bot="pre-arrival-note">
          <span className="uml-kicker">Note for Nora</span>
          <textarea
            value={intake.note}
            onChange={(event) => patch({ note: event.target.value })}
            maxLength={140}
            rows={3}
            placeholder="A short wish. No prices or access details."
            className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
          />
        </label>
      </div>

      <div className="mt-6">
        <p className="uml-kicker">Nora pre-arrival brief</p>
        <pre
          data-bot="pre-arrival-brief"
          className="mt-2 whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] border-l-2 border-l-[var(--uml-gold)] bg-[var(--uml-surface-2)] p-4 font-sans text-sm leading-relaxed text-[var(--uml-ink)]"
        >
          {brief}
        </pre>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-bot="pre-arrival-copy"
          onClick={() => void copyText(brief, 'brief')}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-xs font-semibold text-[var(--uml-gold-ink)]"
        >
          {copied === 'brief' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied === 'brief' ? 'Copied' : 'Copy brief'}
        </button>
        <button
          type="button"
          data-bot="pre-arrival-share"
          onClick={() => void copyText(share, 'link')}
          className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-4 py-2 text-xs text-[var(--uml-ink)]"
        >
          {copied === 'link' ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied === 'link' ? 'Link copied' : 'Copy link'}
        </button>
        {copied === 'error' ? <span className="text-xs text-[var(--uml-danger)]">Select the brief and copy it.</span> : null}
      </div>
      <label className="mt-3 block text-xs text-[var(--uml-muted)]">
        Shareable link
        <input
          readOnly
          value={share}
          data-bot="pre-arrival-link"
          aria-label="Shareable pre-arrival link"
          onFocus={(event) => event.currentTarget.select()}
          className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-xs text-[var(--uml-ink)]"
        />
      </label>
    </section>
  );
}

function PartyToggle({
  bot,
  pressed,
  label,
  onClick,
}: {
  bot: string;
  pressed: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      data-bot={bot}
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-xs ${chipClass(pressed)}`}
    >
      {label}
    </button>
  );
}
