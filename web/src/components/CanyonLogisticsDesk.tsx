import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AIRPORT_EXIT_MINUTES,
  ARRIVAL_MODES,
  GROCERY_STOPS,
  ROAD_HONESTY,
  SKI_BOOT_MINUTES,
  SKI_LEAD_MINUTES,
  SOURCE_LABEL,
  WINTER_DRIVE_BUFFER_MINUTES,
  arrivalModeDetail,
  buildArrivalPlan,
  formatGroupChat,
  houseLogisticsName,
  planSkiDay,
  type ArrivalMode,
  type GroceryStopId,
  type LogisticsStep,
} from '../lib/canyon-logistics';
import type { HouseId } from '../lib/market/types';

/**
 * Arrival and ski-day timeline. Color comes only from `--uml-*` tokens,
 * so Alpine Pine and Fresh Snow both carry the type.
 */

function sourceColor(source: LogisticsStep['source']): string {
  if (source === 'published') return 'var(--uml-glacier)';
  if (source === 'estimate') return 'var(--uml-gold)';
  return 'var(--uml-muted)';
}

function StepList({ steps }: { steps: LogisticsStep[] }) {
  return (
    <ol className="relative mt-4 space-y-5">
      {steps.map((step, index) => (
        <li
          key={step.id}
          className="relative pl-8"
          data-bot="canyon-logistics-step"
          data-step={step.id}
          data-source={step.source}
        >
          <span
            className="absolute left-0 top-1.5 h-3 w-3 rounded-full"
            style={{ background: sourceColor(step.source) }}
          />
          {index < steps.length - 1 ? (
            <span
              className="absolute bottom-[-1.25rem] left-[5px] top-4 w-px"
              style={{ background: 'var(--uml-line)' }}
            />
          ) : null}
          <div className="flex flex-wrap items-baseline gap-2">
            <p className="uml-num font-display text-2xl">{step.clock}</p>
            <p className="text-sm">{step.label}</p>
            <span
              className="rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.14em]"
              style={{ borderColor: 'var(--uml-line)', color: sourceColor(step.source) }}
            >
              {SOURCE_LABEL[step.source]}
            </span>
            {step.durationMinutes > 0 ? (
              <span className="uml-num text-xs text-[var(--uml-muted)]">{step.durationMinutes} min</span>
            ) : null}
          </div>
          <p className="mt-1 text-sm leading-6 text-[var(--uml-muted)]">{step.detail}</p>
        </li>
      ))}
    </ol>
  );
}

function ChoiceButton({
  active,
  label,
  bot,
  onClick,
}: {
  active: boolean;
  label: string;
  bot: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-bot={bot}
      aria-pressed={active}
      onClick={onClick}
      className="rounded-full border px-4 py-2 text-xs uppercase tracking-[0.16em]"
      style={{
        borderColor: active ? 'var(--uml-gold)' : 'var(--uml-line)',
        background: active ? 'var(--uml-gold)' : 'transparent',
        color: active ? 'var(--uml-gold-ink)' : 'var(--uml-ink)',
      }}
    >
      {label}
    </button>
  );
}

export function CanyonLogisticsDesk({ house, checkIn }: { house: HouseId; checkIn?: string }) {
  const [mode, setMode] = useState<ArrivalMode>('slc');
  const [clock, setClock] = useState('11:40');
  const [grocery, setGrocery] = useState<GroceryStopId>('none');
  const [winter, setWinter] = useState(false);
  const [skiClock, setSkiClock] = useState('09:00');
  const [renting, setRenting] = useState(true);
  const [copied, setCopied] = useState(false);
  const [copyNote, setCopyNote] = useState('');
  const shareRef = useRef<HTMLTextAreaElement | null>(null);

  const arrival = useMemo(
    () => buildArrivalPlan({ house, mode, clock, grocery, winter, checkIn }),
    [house, mode, clock, grocery, winter, checkIn],
  );
  const ski = useMemo(
    () => (winter ? planSkiDay({ house, targetClock: skiClock, renting, winter: true }) : null),
    [winter, house, skiClock, renting],
  );
  const skiPlan = ski && ski.ok ? ski.plan : null;
  const share = arrival.ok ? formatGroupChat(arrival.plan, skiPlan) : '';
  const selectedGrocery = GROCERY_STOPS.find((stop) => stop.id === grocery) ?? null;

  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);

  async function copyPlan() {
    const node = shareRef.current;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(share);
      setCopyNote('');
      setCopied(true);
    } catch {
      node?.focus();
      node?.select();
      setCopied(false);
      setCopyNote('Clipboard was blocked. The plan is selected in the box.');
    }
  }

  const groceryChoices: { id: GroceryStopId; name: string }[] = [
    { id: 'none', name: 'No stop' },
    ...GROCERY_STOPS.map((stop) => ({ id: stop.id, name: stop.name })),
  ];

  return (
    <section
      className="uml-panel mx-auto w-full max-w-3xl rounded-3xl p-6 text-[var(--uml-ink)] sm:p-8"
      data-bot="canyon-logistics-desk"
      data-house={house}
      data-check-in={checkIn ?? ''}
      aria-label="Canyon arrival and ski-day planner"
    >
      <p className="uml-kicker">Canyon arrival</p>
      <h2 className="mt-2 font-display text-4xl">{houseLogisticsName(house)}</h2>
      <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--uml-muted)]">
        Pick an airport, a landing time, and any grocery stop. Published minutes come from the canyon map.
        Grocery time, the airport exit, and the ski buffer are estimates. Road conditions stay with UDOT.
      </p>

      <fieldset className="mt-8">
        <legend className="uml-kicker">Airport</legend>
        <div className="mt-3 flex flex-wrap gap-2" data-bot="canyon-logistics-mode">
          {ARRIVAL_MODES.map((item) => (
            <ChoiceButton
              key={item.id}
              active={mode === item.id}
              label={item.label}
              bot={`canyon-logistics-mode-${item.id}`}
              onClick={() => setMode(item.id)}
            />
          ))}
        </div>
        <p className="mt-3 text-sm text-[var(--uml-muted)]">{arrivalModeDetail(mode)}</p>
      </fieldset>

      <label className="mt-6 block">
        <span className="uml-kicker">{mode === 'drive' ? 'Leave time' : 'Flight landing time'}</span>
        <input
          type="time"
          value={clock}
          onChange={(event) => setClock(event.target.value)}
          data-bot="canyon-logistics-clock"
          className="mt-3 w-full rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-4 py-3 text-sm text-[var(--uml-ink)] sm:w-48"
        />
      </label>
      {mode !== 'drive' ? (
        <p className="mt-2 text-xs text-[var(--uml-muted)]">
          Airport exit buffer {AIRPORT_EXIT_MINUTES[mode]} min. {`Planning estimate — not live traffic.`}
        </p>
      ) : null}

      <fieldset className="mt-6">
        <legend className="uml-kicker">Grocery stop</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {groceryChoices.map((item) => (
            <ChoiceButton
              key={item.id}
              active={grocery === item.id}
              label={item.name}
              bot={`canyon-logistics-grocery-${item.id}`}
              onClick={() => setGrocery(item.id)}
            />
          ))}
        </div>
        {selectedGrocery ? (
          <p className="mt-3 text-sm leading-6 text-[var(--uml-muted)]" data-bot="canyon-logistics-grocery-note">
            {selectedGrocery.note}
          </p>
        ) : null}
      </fieldset>

      <label className="mt-6 flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={winter}
          onChange={(event) => setWinter(event.target.checked)}
          data-bot="canyon-logistics-winter"
          className="mt-1"
        />
        <span>
          <span className="block uppercase tracking-[0.16em] text-[var(--uml-gold)]">Winter ski mode</span>
          <span className="mt-1 block text-[var(--uml-muted)]">
            Traction list, UDOT links, and a Sundance departure clock. The arrival drive still uses the published
            minutes.
          </span>
        </span>
      </label>

      {arrival.ok ? (
        <div className="mt-8" data-bot="canyon-logistics-plan">
          <p className="uml-kicker">{arrival.plan.etaKnown ? 'Planned arrival' : 'Leave time'}</p>
          <p
            className="uml-num mt-2 font-display text-5xl"
            style={{ color: 'var(--uml-gold)' }}
            data-bot="canyon-logistics-eta"
            aria-live="polite"
          >
            {arrival.plan.arrivalLabel}
          </p>
          <p className="mt-2 text-sm text-[var(--uml-muted)]">{arrival.plan.checkInSentence}</p>
          {arrival.plan.checkInDate ? (
            <p className="mt-1 text-sm text-[var(--uml-muted)]">Check-in date {arrival.plan.checkInDate}</p>
          ) : null}
          {arrival.plan.directLabel && arrival.plan.groceryId !== 'none' ? (
            <p className="mt-2 text-sm text-[var(--uml-muted)]">
              Direct, no grocery stop: {arrival.plan.directLabel}
            </p>
          ) : null}
          {arrival.plan.route ? (
            <p className="mt-3 text-sm leading-6 text-[var(--uml-muted)]" data-bot="canyon-logistics-route">
              {arrival.plan.miles} miles · {arrival.plan.route}
            </p>
          ) : null}
          <StepList steps={arrival.plan.steps} />
          {arrival.plan.directionsUrl ? (
            <a
              href={arrival.plan.directionsUrl}
              target="_blank"
              rel="noreferrer"
              data-bot="canyon-logistics-directions"
              className="mt-4 inline-block text-sm"
              style={{ color: 'var(--uml-glacier)' }}
            >
              Published direct route
            </a>
          ) : null}

          <div
            className="mt-8 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-5"
            data-bot="canyon-logistics-ev"
          >
            <p className="uml-kicker">EV charging</p>
            <p className="mt-2 text-sm leading-6">{arrival.plan.ev.summary}</p>
            {arrival.plan.ev.publishedStory.map((sentence) => (
              <p key={sentence} className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">
                {sentence}
              </p>
            ))}
          </div>

          {arrival.plan.winter ? (
            <div
              className="mt-4 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-5"
              data-bot="canyon-logistics-winter-panel"
            >
              <p className="uml-kicker">Winter ski mode</p>
              <h3 className="mt-2 font-display text-3xl">{arrival.plan.winter.headline}</h3>
              <p className="mt-2 text-sm" style={{ color: 'var(--uml-gold)' }}>
                {arrival.plan.winter.status}
              </p>
              <p className="mt-3 text-sm leading-6">{arrival.plan.winter.traction}</p>
              <p className="mt-3 text-sm leading-6 text-[var(--uml-muted)]">{arrival.plan.winter.localNote}</p>
              <p className="mt-3 text-sm leading-6 text-[var(--uml-muted)]">{arrival.plan.winter.airportNote}</p>
              <p className="mt-3 text-sm leading-6 text-[var(--uml-muted)]">{arrival.plan.winter.sundanceNote}</p>
              <p className="mt-3 text-sm leading-6 text-[var(--uml-muted)]">{arrival.plan.winter.groceryNote}</p>
              <ul className="mt-4 space-y-2">
                {arrival.plan.winter.gear.map((item) => (
                  <li key={item} className="text-sm" data-bot="canyon-logistics-gear">
                    {item}
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-col gap-2">
                {arrival.plan.winter.portals.map((portal) => (
                  <a
                    key={portal.id}
                    href={portal.href}
                    target="_blank"
                    rel="noreferrer"
                    data-bot="canyon-logistics-portal"
                    className="text-sm"
                    style={{ color: 'var(--uml-glacier)' }}
                  >
                    {portal.title}
                  </a>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-6 text-sm text-[var(--uml-muted)]">
              Winter ski mode is off. Turn it on for the traction list and the Sundance clock.
            </p>
          )}

          {winter ? (
            <div className="mt-4" data-bot="canyon-logistics-ski">
              <p className="uml-kicker">Sundance ski day</p>
              <label className="mt-4 block">
                <span className="text-sm text-[var(--uml-muted)]">Time you want to be on snow</span>
                <input
                  type="time"
                  value={skiClock}
                  onChange={(event) => setSkiClock(event.target.value)}
                  data-bot="canyon-logistics-ski-target"
                  className="mt-2 w-full rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-4 py-3 text-sm text-[var(--uml-ink)] sm:w-48"
                />
              </label>
              <label className="mt-4 flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={renting}
                  onChange={(event) => setRenting(event.target.checked)}
                  data-bot="canyon-logistics-renting"
                  className="mt-1"
                />
                <span>Renting at the base</span>
              </label>
              <p className="mt-2 text-xs leading-5 text-[var(--uml-muted)]">
                {renting
                  ? `Boot-up ${SKI_BOOT_MINUTES.rental} min at the house, then ${SKI_LEAD_MINUTES.rental} min at the base. Planning estimates.`
                  : `Boot-up ${SKI_BOOT_MINUTES.own} min at the house, then ${SKI_LEAD_MINUTES.own} min to the lift. Planning estimates.`}{' '}
                Winter drive buffer {WINTER_DRIVE_BUFFER_MINUTES} min on top of the published drive.
              </p>
              {ski && !ski.ok ? (
                <p className="mt-3 text-sm" style={{ color: 'var(--uml-danger)' }} role="alert">
                  {ski.reason}
                </p>
              ) : null}
              {skiPlan ? (
                <>
                  <h3 className="mt-4 font-display text-3xl">{skiPlan.resortName}</h3>
                  <p className="mt-1 text-sm text-[var(--uml-muted)]">{skiPlan.corridor}</p>
                  <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{skiPlan.resortNote}</p>
                  {skiPlan.houseGuide ? <p className="mt-2 text-sm leading-6">{skiPlan.houseGuide}</p> : null}
                  {skiPlan.rentalGuide ? (
                    <p className="mt-2 text-sm leading-6 text-[var(--uml-muted)]">{skiPlan.rentalGuide}</p>
                  ) : null}
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {skiPlan.drives.map((drive) => (
                      <li
                        key={drive.house}
                        data-house={drive.house}
                        className="rounded-full border px-3 py-1 text-xs"
                        style={{
                          borderColor: drive.house === house ? 'var(--uml-gold)' : 'var(--uml-line)',
                          color: 'var(--uml-ink)',
                        }}
                      >
                        {drive.houseName} · {drive.minutes} min · {drive.miles} mi
                      </li>
                    ))}
                  </ul>
                  <StepList steps={skiPlan.steps} />
                  <a
                    href={skiPlan.directionsUrl}
                    target="_blank"
                    rel="noreferrer"
                    data-bot="canyon-logistics-ski-directions"
                    className="mt-4 inline-block text-sm"
                    style={{ color: 'var(--uml-glacier)' }}
                  >
                    Drive to Sundance
                  </a>
                </>
              ) : null}
            </div>
          ) : null}

          <div className="mt-8">
            <p className="uml-kicker">Group chat</p>
            <button
              type="button"
              data-bot="canyon-logistics-copy"
              onClick={() => {
                void copyPlan();
              }}
              className="uml-gold-btn mt-3 rounded-full px-4 py-3 text-xs uppercase tracking-[0.16em]"
            >
              {copied ? 'Copied' : 'Copy for the group chat'}
            </button>
            {copyNote ? <p className="mt-2 text-sm text-[var(--uml-muted)]">{copyNote}</p> : null}
            <textarea
              ref={shareRef}
              readOnly
              value={share}
              rows={14}
              data-bot="canyon-logistics-share"
              aria-label="Arrival plan you can copy"
              className="mt-4 w-full resize-y rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] p-4 text-sm leading-6 text-[var(--uml-ink)]"
            />
          </div>
          <p className="mt-4 text-xs leading-5 text-[var(--uml-muted)]">{ROAD_HONESTY}</p>
        </div>
      ) : (
        <p className="mt-6 text-sm" style={{ color: 'var(--uml-danger)' }} role="alert">
          {arrival.reason}
        </p>
      )}
    </section>
  );
}
