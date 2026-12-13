import { useEffect, useMemo, useState } from 'react';
import { formatCents } from '../lib/platform/guest-ops';
import { formatWhole } from '../lib/luxury';
import type { YearPace } from '../lib/market/fill';
import type { QuotedSheetNight } from '../lib/market/rate-sheet';
import type { HouseId } from '../lib/market/types';
import {
  SAVINGS_CAPTION,
  savingsWaterfall,
  type SavingsFamilyShare,
  type SavingsLive,
} from '../lib/savings-waterfall';

const HOUSE_LABEL: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

const SLIDER_MIN = 1;
const SLIDER_MAX = 8;

export type SavingsWaterfallProps = {
  house: HouseId;
  checkIn: string;
  checkOut: string;
  taken?: readonly string[];
  closed?: readonly string[];
  asOf: string;
  pace?: YearPace;
  sheet?: readonly QuotedSheetNight[];
  guests: number;
  children?: number;
  dogs?: number;
  households?: number;
  calendarLive: boolean;
};

function clampSlider(count: number): number {
  if (!Number.isFinite(count)) return SLIDER_MIN;
  return Math.min(SLIDER_MAX, Math.max(SLIDER_MIN, Math.round(count)));
}

function moneyLabel(value: number): string {
  return Number.isInteger(value) ? formatWhole(value) : formatCents(value);
}

/**
 * Direct stay versus a typical marketplace guest total, with a household split.
 * Dollar figures render only after `savingsWaterfall` has read a live calendar.
 */
export function SavingsWaterfall(props: SavingsWaterfallProps) {
  const [households, setHouseholds] = useState(() => clampSlider(props.households ?? 1));
  const [grown, setGrown] = useState(false);

  useEffect(() => {
    setHouseholds(clampSlider(props.households ?? 1));
  }, [props.households]);

  const model = useMemo(
    () =>
      savingsWaterfall({
        house: props.house,
        checkIn: props.checkIn,
        checkOut: props.checkOut,
        taken: props.taken ?? [],
        closed: props.closed ?? [],
        asOf: props.asOf,
        pace: props.pace ?? 'unknown',
        sheet: props.sheet ?? [],
        guests: props.guests,
        children: props.children ?? 0,
        dogs: props.dogs ?? 0,
        households,
        calendarLive: props.calendarLive,
      }),
    [
      props.house,
      props.checkIn,
      props.checkOut,
      props.taken,
      props.closed,
      props.asOf,
      props.pace,
      props.sheet,
      props.guests,
      props.children,
      props.dogs,
      props.calendarLive,
      households,
    ],
  );

  useEffect(() => {
    const reduce =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setGrown(true);
      return;
    }
    setGrown(false);
    const frame = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(frame);
  }, [model]);

  return (
    <section
      data-bot="savings-waterfall"
      data-calendar-live={props.calendarLive ? 'yes' : 'no'}
      aria-label="Direct stay compared with a marketplace total"
      className="uml-panel rounded-3xl p-5 sm:p-8"
    >
      <p className="uml-kicker">Direct versus marketplace</p>
      <h2 className="font-display mt-1 text-3xl text-[var(--uml-ink)] sm:text-4xl">
        What {HOUSE_LABEL[props.house]} costs on our page
      </h2>
      {model.kind === 'unread' ? (
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="savings-unread">
          {model.message}
        </p>
      ) : model.ok ? (
        <LiveComparison model={model} grown={grown} households={households} onHouseholds={setHouseholds} />
      ) : (
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="savings-unavailable">
          {model.reason ?? 'This stay cannot be compared yet.'}
        </p>
      )}
      <p className="mt-6 max-w-2xl text-xs leading-relaxed text-[var(--uml-muted)]" data-bot="savings-caption">
        {SAVINGS_CAPTION}
      </p>
    </section>
  );
}

function LiveComparison({
  model,
  grown,
  households,
  onHouseholds,
}: {
  model: SavingsLive;
  grown: boolean;
  households: number;
  onHouseholds: (count: number) => void;
}) {
  const scale = Math.max(model.channelTotal, model.stayTotal, 1);
  const channelPct = (model.channelTotal / scale) * 100;
  const feePct = (model.marketplaceFee / scale) * 100;
  const basePct = Math.max(0, channelPct - feePct);
  const directPct = (model.stayTotal / scale) * 100;
  const width = (pct: number) => (grown ? `${Math.max(0, Math.min(pct, 100))}%` : '0%');

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          {model.perGuestPerNight !== null ? (
            <>
              <p className="font-display uml-num text-5xl text-[var(--uml-gold)]" data-bot="savings-per-guest-night">
                {formatCents(model.perGuestPerNight)}
              </p>
              <p className="mt-1 max-w-sm text-sm text-[var(--uml-muted)]">
                per person, per night for {model.guests} guests across {model.nights}{' '}
                {model.nights === 1 ? 'night' : 'nights'}. Lodging, cleaning
                {model.petFee > 0 ? ', and the pet fee' : ''}. Holds {model.sleeps} guests.
              </p>
            </>
          ) : (
            <p className="text-sm text-[var(--uml-muted)]">Add overnight guests to see a per-person rate.</p>
          )}
        </div>
        {model.promoBadge ? (
          <p
            data-bot="savings-promo"
            className="rounded-full border border-[var(--uml-gold)] px-3 py-1 text-xs text-[var(--uml-gold)]"
          >
            {model.promoBadge}
          </p>
        ) : null}
      </div>

      <div className="mt-8 space-y-5">
        <div data-bot="savings-channel-total">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span>Third-party channel guest total</span>
            <span className="uml-num font-semibold">{moneyLabel(model.channelTotal)}</span>
          </div>
          <p className="mt-1 text-xs text-[var(--uml-muted)]">
            Typical Airbnb guest total for these nights. The striped tail is the marketplace difference,{' '}
            {moneyLabel(model.marketplaceFee)}, already inside that total.
          </p>
          <div
            className="mt-2 flex h-4 overflow-hidden rounded-full bg-[var(--uml-surface-2)]"
            role="img"
            aria-label={`Marketplace guest total ${moneyLabel(model.channelTotal)}, including a marketplace difference of ${moneyLabel(model.marketplaceFee)}`}
          >
            <div
              className="h-full shrink-0 bg-[var(--uml-glacier)] transition-[width] duration-700 ease-out motion-reduce:transition-none"
              style={{ width: width(basePct) }}
            />
            <div
              data-bot="savings-marketplace-fee"
              className="h-full shrink-0 transition-[width] duration-700 ease-out motion-reduce:transition-none"
              style={{
                width: width(feePct),
                backgroundImage:
                  'repeating-linear-gradient(135deg, var(--uml-danger) 0 6px, color-mix(in oklab, var(--uml-danger) 45%, var(--uml-gold)) 6px 12px)',
              }}
            />
          </div>
        </div>

        <div data-bot="savings-direct-total">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span>Utah Mountain Luxury direct total</span>
            <span className="uml-num font-semibold text-[var(--uml-gold)]">{moneyLabel(model.stayTotal)}</span>
          </div>
          <p className="mt-1 text-xs text-[var(--uml-muted)]">
            Average direct night {moneyLabel(model.perNight)}, before cleaning
            {model.petFee > 0 ? ' and the pet fee' : ''}. Estimated tax is shown under the bar and is not part of this total.
          </p>
          <div className="mt-2 h-4 overflow-hidden rounded-full bg-[var(--uml-surface-2)]">
            <div
              className="h-full rounded-full bg-[var(--uml-gold)] shadow-[0_0_22px_var(--uml-bg-glow)] transition-[width] duration-700 ease-out motion-reduce:transition-none"
              style={{ width: width(directPct) }}
            />
          </div>
        </div>

        {model.savings !== null ? (
          <p
            data-bot="savings-callout"
            className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)] shadow-[0_0_28px_var(--uml-bg-glow)]"
          >
            <span>Direct savings</span>
            <span className="uml-num">{formatWhole(model.savings)}</span>
            {model.savingsPercent !== null ? <span className="uml-num">{model.savingsPercent}%</span> : null}
          </p>
        ) : (
          <p className="text-sm text-[var(--uml-muted)]" data-bot="savings-callout">
            The direct stay is not lower than the marketplace total for these dates.
          </p>
        )}
      </div>

      <dl className="mt-6 grid gap-2 text-sm sm:grid-cols-2" data-bot="savings-lines">
        <Line bot="savings-lodging" label="Direct lodging" value={moneyLabel(model.lodging)} />
        <Line bot="savings-cleaning" label="Cleaning fee" value={moneyLabel(model.cleaning)} />
        {model.petFee > 0 ? <Line bot="savings-pet" label="Pet fee" value={moneyLabel(model.petFee)} /> : null}
        <Line
          bot="savings-tax-estimate"
          label="Estimated Utah lodging tax"
          value={formatCents(model.tax.stateTax + model.tax.countyTax)}
          detail={`State ${formatCents(model.tax.stateTax)}, county ${formatCents(model.tax.countyTax)}. ${model.tax.note}`}
        />
      </dl>
      <p className="mt-3 text-xs text-[var(--uml-muted)]" data-bot="savings-tax-total">
        Estimated direct total with tax {formatCents(model.tax.estimatedTotal)}. That figure is not inside the savings
        comparison. The savings number is the marketplace guest total minus this direct stay, before tax.
      </p>

      <div className="mt-8 border-t border-[var(--uml-line)] pt-6">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="savings-households" className="text-sm">
            Group split
          </label>
          <span className="uml-num text-sm" data-bot="savings-household-count">
            {households} {households === 1 ? 'household' : 'households'}
          </span>
        </div>
        <input
          id="savings-households"
          data-bot="savings-households"
          type="range"
          min={SLIDER_MIN}
          max={SLIDER_MAX}
          step={1}
          value={households}
          aria-valuemin={SLIDER_MIN}
          aria-valuemax={SLIDER_MAX}
          aria-valuenow={households}
          aria-label="Households sharing this stay"
          onChange={(event) => onHouseholds(clampSlider(Number(event.target.value)))}
          className="mt-3 w-full accent-[var(--uml-gold)]"
        />
        <div className="mt-1 flex justify-between text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
          <span>1</span>
          <span>8</span>
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2" data-bot="savings-families" aria-live="polite">
          {model.families.map((family) => (
            <FamilyCard key={family.name} family={family} />
          ))}
        </ul>
      </div>
    </div>
  );
}

function Line({ bot, label, value, detail }: { bot: string; label: string; value: string; detail?: string }) {
  return (
    <div data-bot={bot} className="rounded-2xl border border-[var(--uml-line)] px-3 py-2">
      <dt className="text-xs text-[var(--uml-muted)]">{label}</dt>
      <dd className="uml-num font-semibold">{value}</dd>
      {detail ? <p className="mt-1 text-xs leading-relaxed text-[var(--uml-muted)]">{detail}</p> : null}
    </div>
  );
}

function FamilyCard({ family }: { family: SavingsFamilyShare }) {
  return (
    <li data-bot="savings-family" className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-3">
      <p className="text-xs text-[var(--uml-muted)]">{family.name}</p>
      <p className="uml-num text-lg">{formatCents(family.amount)}</p>
      <p className="text-xs text-[var(--uml-muted)]">
        {family.perPersonPerNight === null
          ? 'No guest is assigned to this share.'
          : `${formatCents(family.perPersonPerNight)} per person, per night · ${family.people} ${family.people === 1 ? 'guest' : 'guests'}`}
      </p>
    </li>
  );
}
