import { useEffect, useMemo, useRef, useState } from 'react';
import { BedDouble, ChevronLeft, ChevronRight, Copy, Download, Moon, Share2, Sparkles, Sun, Users } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  TRIP_INPUT_LIMITS,
  TRIP_OCCASIONS,
  TRIP_SEASONS,
  TRIP_VIBES,
  buildTripIcs,
  decodeTripBrief,
  formatTripBriefText,
  normalizeTripInput,
  recommendTripPlan,
  tripShareHash,
  type TripPlannerInput,
  type TripVibe,
} from '../lib/trip-planner';

const STEPS = [
  {
    id: 'occasion',
    label: 'Occasion',
    title: 'What is the occasion?',
    lede: 'Four quiet steps. A house, a room chart, and three days. Nothing is held.',
  },
  {
    id: 'group',
    label: 'Your group',
    title: 'Who is coming?',
    lede: 'Adults, children, dogs, and anyone who wants a main-level king.',
  },
  {
    id: 'vibes',
    label: 'Season & vibes',
    title: 'Season and the non-negotiables',
    lede: 'The season sets the light. The vibes decide which house feels inevitable.',
  },
  {
    id: 'brief',
    label: 'Your brief',
    title: 'Your Tailored Utah Mountain Luxury Brief',
    lede: 'Top match, runner-up, starter rooms, and a three-day canyon or valley plan.',
  },
] as const;

const NOTICE_MS = 1600;

function bootPlanner(seed?: Partial<TripPlannerInput>): { step: number; draft: TripPlannerInput } {
  if (typeof window !== 'undefined') {
    const decoded = decodeTripBrief(window.location.hash);
    if (decoded) return { step: STEPS.length - 1, draft: decoded };
  }
  return { step: 0, draft: normalizeTripInput(seed) };
}

function CountField({
  label,
  hint,
  value,
  min,
  max,
  bot,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  bot: string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-2xl text-[var(--uml-ink)]">{label}</p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{hint}</p>
        </div>
        <p className="uml-num font-display text-5xl text-[var(--uml-gold)]" data-bot={bot}>
          {value}
        </p>
      </div>
      <div className="mt-5 flex gap-3">
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--uml-line)] text-lg text-[var(--uml-ink)]"
          onClick={() => onChange(Math.max(min, value - 1))}
          aria-label={`Fewer ${label}`}
        >
          −
        </button>
        <button
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--uml-line)] text-lg text-[var(--uml-ink)]"
          onClick={() => onChange(Math.min(max, value + 1))}
          aria-label={`More ${label}`}
        >
          +
        </button>
      </div>
    </div>
  );
}

export function TripPlannerWizard({
  initial,
  onApplyDates,
}: {
  initial?: Partial<TripPlannerInput>;
  onApplyDates?: (pick: {
    house: HouseId;
    checkIn?: string;
    checkOut?: string;
    guests: number;
    children: number;
  }) => void;
}) {
  const [boot] = useState(() => bootPlanner(initial));
  const [step, setStep] = useState(boot.step);
  const [input, setInput] = useState(boot.draft);
  const [notice, setNotice] = useState('');
  const applyRef = useRef(onApplyDates);
  const timer = useRef<number | null>(null);
  const plan = useMemo(() => recommendTripPlan(input), [input]);
  const last = STEPS.length - 1;
  const onBrief = step === last;
  const current = STEPS[step] ?? STEPS[0];
  const datesInverted = Boolean(input.checkIn && input.checkOut && input.checkOut <= input.checkIn);

  useEffect(() => {
    applyRef.current = onApplyDates;
  }, [onApplyDates]);

  useEffect(() => {
    if (!onBrief || !plan.top) return;
    applyRef.current?.({
      house: plan.top.house,
      checkIn: plan.input.checkIn,
      checkOut: plan.input.checkOut,
      guests: plan.guests,
      children: plan.input.children,
    });
  }, [onBrief, plan]);

  useEffect(() => {
    if (!onBrief || typeof window === 'undefined') return;
    const next = tripShareHash(plan.input);
    if (window.location.hash === next) return;
    const url = new URL(window.location.href);
    url.hash = next.slice(1);
    window.history.replaceState(null, '', url);
  }, [onBrief, plan.input]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  function patch(partial: Partial<TripPlannerInput>) {
    setInput((currentInput) => ({ ...currentInput, ...partial }));
  }

  function toggleVibe(vibe: TripVibe) {
    setInput((currentInput) => {
      const vibes = currentInput.vibes.includes(vibe)
        ? currentInput.vibes.filter((item) => item !== vibe)
        : [...currentInput.vibes, vibe];
      return { ...currentInput, vibes };
    });
  }

  function flash(message: string) {
    setNotice(message);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(''), NOTICE_MS);
  }

  function shareLink(): string {
    const hash = tripShareHash(plan.input);
    if (typeof window === 'undefined') return hash;
    const url = new URL(window.location.href);
    url.hash = hash.slice(1);
    return url.toString();
  }

  async function copyText(value: string, message: string) {
    try {
      await navigator.clipboard.writeText(value);
      flash(message);
    } catch {
      flash('Copy did not go through. Select the brief and copy it by hand.');
    }
  }

  function downloadIcs() {
    const ics = buildTripIcs(plan);
    if (!ics) return;
    const blob = new Blob([ics], { type: 'text/calendar' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'utah-mountain-luxury-trip.ics';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const top = plan.top;
  const previewRooms = top?.rooms.slice(0, 6) ?? [];

  return (
    <section
      className="uml-panel w-full rounded-3xl p-5 sm:p-6"
      data-bot="trip-planner-wizard"
      data-step={step + 1}
      data-house={top?.house ?? ''}
      data-kind={top?.kind ?? ''}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="uml-kicker">Utah Mountain Luxury</p>
          <h2 className="mt-2 font-display text-3xl text-[var(--uml-ink)] sm:text-5xl">{current.title}</h2>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">{current.lede}</p>
        </div>
        <p className="text-sm text-[var(--uml-muted)]">
          Step {step + 1} of {STEPS.length}
        </p>
      </div>

      <ol className="mt-5 flex flex-wrap gap-2">
        {STEPS.map((item, index) => {
          const active = index === step;
          return (
            <li key={item.id}>
              <button
                type="button"
                className={`rounded-full border px-3 py-2 text-xs ${
                  active
                    ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]'
                    : 'border-[var(--uml-line)] text-[var(--uml-muted)]'
                }`}
                aria-current={active ? 'step' : undefined}
                disabled={index > step}
                onClick={() => setStep(index)}
              >
                {item.label}
              </button>
            </li>
          );
        })}
      </ol>

      {step === 0 ? (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {TRIP_OCCASIONS.map((occasion) => {
            const selected = input.occasion === occasion.id;
            return (
              <button
                key={occasion.id}
                type="button"
                data-bot={`trip-occasion-${occasion.id}`}
                aria-pressed={selected}
                className={`rounded-3xl border p-5 text-left ${
                  selected
                    ? 'border-[var(--uml-gold)] bg-[var(--uml-surface-2)]'
                    : 'border-[var(--uml-line)] bg-[var(--uml-card)]'
                }`}
                onClick={() => patch({ occasion: occasion.id })}
              >
                <p className="uml-kicker">{selected ? 'Selected' : 'Occasion'}</p>
                <p className="mt-2 font-display text-2xl text-[var(--uml-ink)]">{occasion.label}</p>
                <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{occasion.blurb}</p>
              </button>
            );
          })}
        </div>
      ) : null}

      {step === 1 ? (
        <div className="mt-6 grid gap-3">
          <div className="grid gap-3 md:grid-cols-3">
            <CountField
              label="Adults"
              hint="At least one adult. Children count toward the overnight party."
              value={input.adults}
              min={TRIP_INPUT_LIMITS.adults.min}
              max={TRIP_INPUT_LIMITS.adults.max}
              bot="trip-adults"
              onChange={(adults) => patch({ adults })}
            />
            <CountField
              label="Children"
              hint="Part of the overnight count, not an extra party."
              value={input.children}
              min={TRIP_INPUT_LIMITS.children.min}
              max={TRIP_INPUT_LIMITS.children.max}
              bot="trip-children"
              onChange={(children) => patch({ children })}
            />
            <CountField
              label="Dogs"
              hint="Noted on the brief so the host can confirm before you request dates."
              value={input.dogs}
              min={TRIP_INPUT_LIMITS.dogs.min}
              max={TRIP_INPUT_LIMITS.dogs.max}
              bot="trip-dogs"
              onChange={(dogs) => patch({ dogs })}
            />
          </div>

          <button
            type="button"
            data-bot="trip-grandparents"
            aria-pressed={input.grandparents}
            className={`rounded-3xl border p-5 text-left ${
              input.grandparents
                ? 'border-[var(--uml-gold)] bg-[var(--uml-surface-2)]'
                : 'border-[var(--uml-line)] bg-[var(--uml-card)]'
            }`}
            onClick={() => patch({ grandparents: !input.grandparents })}
          >
            <p className="font-display text-2xl text-[var(--uml-ink)]">Multi-gen grandparents</p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">
              {input.grandparents
                ? 'On. The starter chart leads with main-level kings and quieter rooms.'
                : 'Off. Turn this on to put grandparents toward the quiet kings.'}
            </p>
          </button>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-[var(--uml-ink)]" htmlFor="trip-check-in">
              Check-in
              <input
                id="trip-check-in"
                data-bot="trip-check-in"
                type="date"
                value={input.checkIn ?? ''}
                className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3 text-[var(--uml-ink)]"
                onChange={(event) => patch({ checkIn: event.target.value })}
              />
            </label>
            <label className="block text-sm text-[var(--uml-ink)]" htmlFor="trip-check-out">
              Checkout
              <input
                id="trip-check-out"
                data-bot="trip-check-out"
                type="date"
                value={input.checkOut ?? ''}
                className="mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3 text-[var(--uml-ink)]"
                onChange={(event) => patch({ checkOut: event.target.value })}
              />
            </label>
          </div>
          <p className="flex items-center gap-2 text-sm text-[var(--uml-muted)]">
            <Users className="h-5 w-5" aria-hidden="true" />
            {plan.guests} overnight
            {input.dogs > 0 ? ` · ${input.dogs} dog${input.dogs === 1 ? '' : 's'}` : ''}
            {' · '}
            Dates stay on the house link. Nothing is held.
          </p>
          {datesInverted ? (
            <p className="text-sm text-[var(--uml-danger)]">Checkout needs to be the morning after check-in.</p>
          ) : null}
        </div>
      ) : null}

      {step === 2 ? (
        <div className="mt-6 grid gap-5">
          <div role="radiogroup" aria-label="Season" className="grid gap-3 sm:grid-cols-2">
            {TRIP_SEASONS.map((season) => {
              const selected = input.season === season.id;
              return (
                <button
                  key={season.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  data-bot={`trip-season-${season.id}`}
                  className={`rounded-3xl border p-5 text-left ${
                    selected
                      ? 'border-[var(--uml-gold)] bg-[var(--uml-surface-2)]'
                      : 'border-[var(--uml-line)] bg-[var(--uml-card)]'
                  }`}
                  onClick={() => patch({ season: season.id })}
                >
                  <p className="font-display text-2xl text-[var(--uml-ink)]">{season.label}</p>
                  <p className="mt-2 text-sm text-[var(--uml-muted)]">{season.detail}</p>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Must-have vibes">
            {TRIP_VIBES.map((vibe) => {
              const selected = input.vibes.includes(vibe.id);
              return (
                <button
                  key={vibe.id}
                  type="button"
                  data-bot={`trip-vibe-${vibe.id}`}
                  aria-pressed={selected}
                  className={`rounded-full border px-3 py-2 text-sm ${
                    selected
                      ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]'
                      : 'border-[var(--uml-line)] text-[var(--uml-ink)]'
                  }`}
                  onClick={() => toggleVibe(vibe.id)}
                >
                  {vibe.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {onBrief ? (
        <div className="mt-6 grid gap-5" data-bot="trip-brief">
          {top ? (
            <>
              <article
                className="rounded-3xl border border-[var(--uml-gold)] bg-[var(--uml-surface-2)] p-5"
                data-bot="trip-top-match"
              >
                <p className="uml-kicker inline-flex items-center gap-2 text-[var(--uml-gold)]">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                  Top match · {top.trackLabel}
                </p>
                <h3 className="mt-2 font-display text-3xl text-[var(--uml-ink)] sm:text-5xl">{top.label}</h3>
                <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">{top.trackSummary}</p>
                <ul className="mt-5 grid gap-2 text-sm leading-relaxed text-[var(--uml-ink)]">
                  {top.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </article>

              <div className="grid gap-3 lg:grid-cols-2">
                <section className="rounded-3xl border border-[var(--uml-line)] p-5">
                  <p className="uml-kicker inline-flex items-center gap-2">
                    <BedDouble className="h-5 w-5" aria-hidden="true" />
                    Starter room chart
                  </p>
                  <ul className="mt-3 grid gap-2 text-sm">
                    {previewRooms.map((room) => (
                      <li key={room.id} className="border-b border-[var(--uml-line)] pb-2">
                        <span className="text-[var(--uml-ink)]">{room.name}</span>
                        <span className="text-[var(--uml-muted)]"> · {room.where}</span>
                        <span className="block text-[var(--uml-gold)]">{top.assignments[room.id]}</span>
                      </li>
                    ))}
                  </ul>
                  {top.rooms.length > previewRooms.length ? (
                    <p className="mt-3 text-xs text-[var(--uml-muted)]">
                      The copied brief includes the rest of the chart.
                    </p>
                  ) : null}
                </section>

                {top.light ? (
                  <section className="rounded-3xl border border-[var(--uml-line)] p-5">
                    <p className="uml-kicker inline-flex items-center gap-2">
                      <Sun className="h-5 w-5" aria-hidden="true" />
                      <Moon className="h-5 w-5" aria-hidden="true" />
                      Sunrise, alpenglow, stars
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      {[
                        ['Sunrise', top.light.sunrise],
                        ['Alpenglow', top.light.goldenHourStart],
                        ['Sunset', top.light.sunset],
                        ['Stars', top.light.stargazingStart],
                      ].map(([label, value]) => (
                        <p key={label}>
                          <span className="uml-kicker">{label}</span>
                          <span className="mt-1 block font-display text-2xl text-[var(--uml-ink)]">{value}</span>
                        </p>
                      ))}
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">
                      {top.light.moon.name}. {top.light.moon.stargazingNote}.
                    </p>
                  </section>
                ) : null}
              </div>

              <section className="rounded-3xl border border-[var(--uml-line)] p-5">
                <p className="uml-kicker">3-day itinerary</p>
                <div className="mt-3 grid gap-3">
                  {top.itinerary.map((day) => (
                    <article key={day.dateIso}>
                      <h4 className="font-display text-2xl text-[var(--uml-ink)]">
                        Day {day.dayNumber} · {day.headline}
                      </h4>
                      <p className="text-xs text-[var(--uml-muted)]">{day.dateLabel}</p>
                      <ul className="mt-2 grid gap-1 text-sm text-[var(--uml-ink)]">
                        {day.stops.map((stop) => (
                          <li key={`${day.dateIso}-${stop.slot}`}>
                            <span className="text-[var(--uml-gold)]">{stop.timeHint}</span> {stop.title}
                          </li>
                        ))}
                      </ul>
                    </article>
                  ))}
                </div>
              </section>

              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <a
                  href={top.href}
                  data-bot="trip-open-house"
                  className="uml-gold-btn inline-flex items-center justify-center rounded-full px-5 py-3 text-sm font-semibold"
                  onClick={() =>
                    applyRef.current?.({
                      house: top.house,
                      checkIn: plan.input.checkIn,
                      checkOut: plan.input.checkOut,
                      guests: plan.guests,
                      children: plan.input.children,
                    })
                  }
                >
                  Open House with Dates & Room Plan →
                </a>
                {top.companionHref ? (
                  <a
                    href={top.companionHref}
                    data-bot="trip-open-companion"
                    className="inline-flex items-center justify-center rounded-full border border-[var(--uml-line)] px-5 py-3 text-sm text-[var(--uml-ink)]"
                  >
                    Open the Ranch House plan →
                  </a>
                ) : null}
                <button
                  type="button"
                  data-bot="trip-copy-brief"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--uml-line)] px-5 py-3 text-sm text-[var(--uml-ink)]"
                  onClick={() => void copyText(formatTripBriefText(plan, shareLink()), 'Family trip brief copied.')}
                >
                  <Copy className="h-5 w-5" aria-hidden="true" />
                  Copy Family Trip Brief
                </button>
                <button
                  type="button"
                  data-bot="trip-copy-link"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--uml-line)] px-5 py-3 text-sm text-[var(--uml-ink)]"
                  onClick={() => void copyText(shareLink(), 'Shareable link copied.')}
                >
                  <Share2 className="h-5 w-5" aria-hidden="true" />
                  Copy Shareable Link
                </button>
                <button
                  type="button"
                  data-bot="trip-download-ics"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--uml-line)] px-5 py-3 text-sm text-[var(--uml-ink)]"
                  onClick={downloadIcs}
                >
                  <Download className="h-5 w-5" aria-hidden="true" />
                  Download .ics Calendar
                </button>
              </div>
              <p className="text-sm text-[var(--uml-success)]" aria-live="polite">
                {notice}
              </p>

              {plan.runnerUp ? (
                <aside
                  className="rounded-3xl border border-[var(--uml-line)] p-5"
                  data-bot="trip-runner-up"
                >
                  <p className="uml-kicker">Runner-up</p>
                  <p className="mt-2 font-display text-2xl text-[var(--uml-ink)]">{plan.runnerUp.label}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--uml-muted)]">{plan.runnerUp.reasons[0]}</p>
                  <a className="mt-3 inline-block text-sm text-[var(--uml-gold)] underline" href={plan.runnerUp.href}>
                    Open runner-up →
                  </a>
                </aside>
              ) : null}
            </>
          ) : (
            <p className="text-sm leading-relaxed text-[var(--uml-ink)]">
              The River House and the Ranch House together are the largest stay this planner covers, and this party is
              past that. Lower the overnight count, or split the reunion across two weekends.
            </p>
          )}
          <p className="text-xs leading-relaxed text-[var(--uml-muted)]">
            A planning guide for the group chat. It does not hold dates or quote a rate.
          </p>
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-3">
        {step > 0 ? (
          <button
            type="button"
            data-bot="trip-back"
            className="inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-5 py-3 text-sm text-[var(--uml-ink)]"
            onClick={() => setStep((currentStep) => Math.max(0, currentStep - 1))}
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            Back
          </button>
        ) : null}
        {!onBrief ? (
          <button
            type="button"
            data-bot="trip-continue"
            className="uml-gold-btn inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold"
            onClick={() => setStep((currentStep) => Math.min(last, currentStep + 1))}
          >
            {step === last - 1 ? 'See the brief' : 'Continue'}
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </section>
  );
}
