import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Copy, MapPin, Users } from 'lucide-react';
import {
  PLANNING_NOTE,
  PRIVACY_OPTIONS,
  RETREAT_DAYS,
  RETREAT_TEAM_MIN,
  agendaPartLabel,
  planRetreat,
  retreatTeamMax,
  venueCapacity,
  venueName,
  type PrivacyPreference,
  type RetreatDays,
  type RetreatVenueId,
} from '../lib/corporate-retreat';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * The day rule moves with transform only, and stops when motion is reduced.
 */
const STUDIO_CSS = `
[data-bot="corporate-retreat-studio"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
html[data-theme="snow"] [data-bot="corporate-retreat-studio"],
:root:not([data-theme="snow"]) [data-bot="corporate-retreat-studio"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
[data-bot="corporate-retreat-studio"] .crs-day-fill {
  transform-origin: left center;
  transition: transform 240ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="corporate-retreat-studio"] .crs-day-fill {
    transition: none !important;
  }
}
`;

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

function teamFromDraft(raw: string, fallback: number, max: number): number {
  if (!/^\d+$/.test(raw)) return fallback;
  const value = Number(raw);
  if (value > max) return max;
  if (value < RETREAT_TEAM_MIN) return fallback;
  return value;
}

export function CorporateRetreatStudio() {
  const maxTeam = retreatTeamMax();
  const [team, setTeam] = useState(RETREAT_TEAM_MIN);
  const [draft, setDraft] = useState(String(RETREAT_TEAM_MIN));
  const [privacy, setPrivacy] = useState<PrivacyPreference>('breakouts');
  const [days, setDays] = useState<RetreatDays>(3);
  const [company, setCompany] = useState('');
  const [choice, setChoice] = useState<RetreatVenueId | null>(null);
  const [day, setDay] = useState(1);
  const [copyNote, setCopyNote] = useState('');
  const briefRef = useRef<HTMLPreElement | null>(null);
  const timer = useRef<number | null>(null);
  const liveTeam = teamFromDraft(draft, team, maxTeam);
  const recommendation = useMemo(() => planRetreat({
    teamSize: liveTeam,
    days,
    privacy,
    company,
  }).recommendation, [liveTeam, days, privacy, company]);
  const active: RetreatVenueId | null =
    choice && recommendation.fits.some((fit) => fit.venue === choice && fit.ok) ? choice : recommendation.venue;
  const plan = useMemo(
    () =>
      planRetreat({
        teamSize: liveTeam,
        days,
        privacy,
        company,
        ...(active ? { venue: active } : {}),
      }),
    [liveTeam, days, privacy, company, active],
  );
  const shownDay = day > days ? 1 : day;
  const selected = plan.agenda.find((item) => item.day === shownDay) ?? plan.agenda[0];

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  function flash(message: string) {
    setCopyNote(message);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setCopyNote('');
      timer.current = null;
    }, 2000);
  }

  function selectBrief() {
    const node = briefRef.current;
    if (!node) return;
    const range = document.createRange();
    range.selectNodeContents(node);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    flash('The brief is selected. Copy it from the page.');
  }

  async function onCopy() {
    try {
      if (!navigator.clipboard?.writeText) {
        selectBrief();
        return;
      }
      await navigator.clipboard.writeText(plan.brief);
      flash('Copied');
    } catch {
      selectBrief();
    }
  }

  function step(delta: number) {
    const next = Math.min(maxTeam, Math.max(RETREAT_TEAM_MIN, liveTeam + delta));
    setTeam(next);
    setDraft(String(next));
    setChoice(null);
  }

  function commitDraft() {
    const parsed = /^\d+$/.test(draft) ? Number(draft) : liveTeam;
    const shown = Math.min(maxTeam, Math.max(RETREAT_TEAM_MIN, parsed));
    setTeam(shown);
    setDraft(String(shown));
  }

  function onDayKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = plan.agenda[index + (event.key === 'ArrowRight' ? 1 : -1)];
    if (next) setDay(next.day);
  }

  const breakouts = plan.capacity?.spaces.filter((space) => space.role === 'breakout') ?? [];

  return (
    <section
      className={`uml-panel rounded-3xl p-5 sm:p-6 ${FOCUS}`}
      data-bot="corporate-retreat-studio"
      data-venue={plan.venue ?? ''}
      data-privacy={privacy}
      data-days={days}
      aria-label="Executive retreat studio"
    >
      <style>{STUDIO_CSS}</style>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="uml-kicker">Executive retreat</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Leadership offsite studio</h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">
            Pick a team size and how much privacy the leaders need. The studio recommends a house from the published
            sleep counts, drafts the offsite, and copies a brief for the EA and the CFO.
          </p>
        </div>
        <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-gold)]">{PLANNING_NOTE}</p>
      </div>

      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-2">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Leaders</p>
            <label className="mt-1 block">
              <span className="sr-only">Number of leaders</span>
              <input
                className={`w-24 bg-transparent font-display text-2xl text-[var(--uml-ink)] uml-num ${FOCUS}`}
                data-bot="corporate-retreat-team"
                inputMode="numeric"
                min={RETREAT_TEAM_MIN}
                max={maxTeam}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onBlur={commitDraft}
              />
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              className={`inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--uml-line)] text-lg text-[var(--uml-ink)] ${FOCUS}`}
              aria-label="Fewer leaders"
              data-bot="corporate-retreat-team-dec"
              disabled={liveTeam <= RETREAT_TEAM_MIN}
              onClick={() => step(-1)}
            >
              −
            </button>
            <button
              type="button"
              className={`inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--uml-line)] text-lg text-[var(--uml-ink)] ${FOCUS}`}
              aria-label="More leaders"
              data-bot="corporate-retreat-team-inc"
              disabled={liveTeam >= maxTeam}
              onClick={() => step(1)}
            >
              +
            </button>
          </div>
        </div>

        <label className="block rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-2">
          <span className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Company on the brief</span>
          <input
            className={`mt-1 w-full bg-transparent text-sm text-[var(--uml-ink)] placeholder:text-[var(--uml-muted)] ${FOCUS}`}
            data-bot="corporate-retreat-company"
            value={company}
            maxLength={80}
            placeholder="Leadership team"
            autoComplete="organization"
            onChange={(event) => setCompany(event.target.value)}
          />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Privacy">
        {PRIVACY_OPTIONS.map((option) => {
          const on = privacy === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={on}
              data-bot={`corporate-retreat-privacy-${option.id}`}
              title={option.detail}
              onClick={() => {
                setPrivacy(option.id);
                setChoice(null);
              }}
              className={`rounded-full border px-3 py-1.5 text-xs ${FOCUS} ${
                on
                  ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
                  : 'border-[var(--uml-line)] text-[var(--uml-muted)]'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-[var(--uml-muted)]">{PRIVACY_OPTIONS.find((option) => option.id === privacy)?.detail}</p>

      <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Offsite length">
        {RETREAT_DAYS.map((len) => {
          const on = days === len;
          return (
            <button
              key={len}
              type="button"
              role="radio"
              aria-checked={on}
              data-bot={`corporate-retreat-days-${len}`}
              onClick={() => {
                setDays(len);
                setDay(1);
              }}
              className={`rounded-full border px-3 py-1.5 text-xs uml-num ${FOCUS} ${
                on
                  ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
                  : 'border-[var(--uml-line)] text-[var(--uml-muted)]'
              }`}
            >
              {len} days
            </button>
          );
        })}
      </div>

      <div className="mt-5 rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4" data-bot="corporate-retreat-recommendation">
        <div className="flex items-start gap-3">
          <Users className="mt-1 h-4 w-4 shrink-0 text-[var(--uml-gold)]" aria-hidden="true" />
          <div>
            <p className="uml-kicker text-[var(--uml-gold)]">{plan.capacity ? plan.capacity.name : 'No house fits'}</p>
            <p className="mt-1 text-sm leading-relaxed text-[var(--uml-ink)]">{plan.recommendation.reason}</p>
          </div>
        </div>
        {plan.capacity ? (
          <>
            <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ['Sleeps', String(plan.capacity.sleeps)],
                ['Bedrooms', String(plan.capacity.bedrooms)],
                ['Private suites', String(plan.capacity.privateSuites)],
                ['Breakout rooms', String(plan.capacity.breakoutRooms)],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-[var(--uml-line)] px-3 py-2">
                  <dt className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">{label}</dt>
                  <dd className="uml-num font-display text-2xl text-[var(--uml-ink)]">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-sm text-[var(--uml-ink)]">Plenary: {plan.capacity.plenary}</p>
            <p className="mt-1 text-sm text-[var(--uml-muted)]">
              {breakouts.length > 0 ? `Breakouts: ${breakouts.map((space) => space.label).join(', ')}` : 'No separate breakout room is published.'}
            </p>
            <p className="mt-1 text-xs text-[var(--uml-muted)]">{plan.capacity.scale}</p>
            <p className="mt-1 text-xs text-[var(--uml-muted)]">{plan.capacity.place}</p>
          </>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="House">
          {recommendation.fits.filter((fit) => fit.ok).map((fit) => {
            const card = venueCapacity(fit.venue);
            const on = plan.venue === fit.venue;
            return (
              <button
                key={fit.venue}
                type="button"
                role="radio"
                aria-checked={on}
                data-bot={`corporate-retreat-venue-${fit.venue}`}
                onClick={() => setChoice(fit.venue)}
                className={`rounded-full border px-3 py-1.5 text-xs ${FOCUS} ${
                  on
                    ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] font-semibold text-[var(--uml-gold-ink)]'
                    : 'border-[var(--uml-line)] text-[var(--uml-ink)]'
                }`}
              >
                {venueName(fit.venue)} · {card.sleeps}
              </button>
            );
          })}
        </div>
        <div className="mt-3 space-y-1">
          {recommendation.fits
            .filter((fit) => !fit.ok)
            .map((fit) => (
              <p key={fit.venue} className="text-xs text-[var(--uml-muted)]">
                {venueName(fit.venue)}: {fit.reasons[0]}
              </p>
            ))}
        </div>
      </div>

      {plan.agenda.length > 0 && selected ? (
        <div className="mt-5">
          <h3 className="font-display text-2xl text-[var(--uml-ink)]">Agenda</h3>
          <div className="mt-3 flex flex-wrap gap-2" role="tablist" aria-label="Offsite days">
            {plan.agenda.map((item, index) => {
              const on = item.day === selected.day;
              return (
                <button
                  key={item.day}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  aria-controls="corporate-retreat-agenda-panel"
                  data-bot={`corporate-retreat-day-${item.day}`}
                  onClick={() => setDay(item.day)}
                  onKeyDown={(event) => onDayKey(event, index)}
                  className={`min-w-36 rounded-2xl border px-3 py-2 text-left ${FOCUS} ${
                    on ? 'border-[var(--uml-gold)] text-[var(--uml-ink)]' : 'border-[var(--uml-line)] text-[var(--uml-muted)]'
                  }`}
                >
                  <span className="block text-xs uppercase tracking-[0.14em]">Day {item.day}</span>
                  <span className="mt-1 block text-sm">{item.title}</span>
                  <span className="crs-day-fill mt-2 block h-0.5 bg-[var(--uml-gold)]" style={{ transform: on ? 'scaleX(1)' : 'scaleX(0)' }} />
                </button>
              );
            })}
          </div>
          <div
            id="corporate-retreat-agenda-panel"
            role="tabpanel"
            className="mt-3 rounded-3xl border border-[var(--uml-line)] border-l-[var(--uml-gold)] bg-[var(--uml-surface-2)] p-4"
            data-bot="corporate-retreat-agenda"
          >
            <h4 className="font-display text-xl text-[var(--uml-ink)]">
              Day {selected.day} — {selected.title}
            </h4>
            <ol className="mt-3 space-y-3">
              {selected.blocks.map((block) => (
                <li key={block.id} data-bot={`corporate-retreat-block-${block.kind}`}>
                  <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-gold)]">{agendaPartLabel(block.part)}</p>
                  <p className="text-sm font-medium text-[var(--uml-ink)]">{block.title}</p>
                  <p className="text-sm leading-relaxed text-[var(--uml-muted)]">{block.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      ) : (
        <p className="mt-5 text-sm text-[var(--uml-muted)]">{plan.recommendation.reason}</p>
      )}

      {plan.drives.length > 0 ? (
        <div className="mt-5">
          <h3 className="flex items-center gap-2 font-display text-2xl text-[var(--uml-ink)]">
            <MapPin className="h-4 w-4 text-[var(--uml-gold)]" aria-hidden="true" />
            Drive planning figures
          </h3>
          <p className="mt-1 text-xs text-[var(--uml-muted)]">{PLANNING_NOTE}</p>
          <ul className="mt-3 space-y-2">
            {plan.drives.map((drive) => (
              <li key={drive.id} className="rounded-2xl border border-[var(--uml-line)] px-3 py-2 text-sm" data-bot={`corporate-retreat-drive-${drive.id}`}>
                <span className="text-[var(--uml-ink)]">{drive.label}</span>
                <span className="uml-num ml-2 text-[var(--uml-gold)]">{drive.minutes} min</span>
                {drive.miles !== null ? <span className="uml-num ml-2 text-[var(--uml-muted)]">{drive.miles} mi</span> : null}
                {drive.route ? <span className="mt-1 block text-xs text-[var(--uml-muted)]">{drive.route}</span> : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">EA / CFO brief</h3>
        <button
          type="button"
          data-bot="corporate-retreat-copy"
          onClick={() => void onCopy()}
          className={`inline-flex items-center gap-2 rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)] ${FOCUS}`}
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          {copyNote === 'Copied' ? 'Copied' : 'Copy EA / CFO brief'}
        </button>
      </div>
      <p className="mt-1 text-xs text-[var(--uml-muted)]" aria-live="polite">
        {copyNote || 'Outings and the private chef are plans. A request is a 30-minute hold, and no card is taken up front.'}
      </p>
      <pre
        ref={briefRef}
        data-bot="corporate-retreat-brief"
        className="mt-3 max-h-96 overflow-auto whitespace-pre-wrap rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] p-4 font-sans text-sm leading-relaxed text-[var(--uml-ink)]"
      >
        {plan.brief}
      </pre>
    </section>
  );
}
