import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BedDouble, Copy, Plus, Share2, Users } from 'lucide-react';
import type { HouseId } from '../lib/market/types';
import {
  HOUSE_OPTIONS,
  KID_WEIGHTS,
  LIMITS,
  NO_RATE_LINE,
  SPLIT_DISCLAIMER,
  SPLIT_MODES,
  addHousehold,
  blankWorksheet,
  centsToInput,
  cleanName,
  cleanTripLabel,
  decodeSplitHash,
  dollarsToCents,
  formatSplitLedger,
  isSplitHouse,
  patchHousehold,
  readTotalCents,
  removeHousehold,
  splitShareLink,
  splitWorksheet,
  withHouse,
  withKidWeight,
  withMode,
  withTotalCents,
  withTripLabel,
  type KidWeight,
  type SplitHouse,
  type SplitWorksheet,
} from '../lib/group-splitter';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same --uml-* tokens. Motion on this worksheet is color only.
 */
const STUDIO_CSS = `
/* Alpine Pine: dark tokens on :root. Fresh Snow: light tokens on html[data-theme="snow"]. */
[data-bot="group-expense-splitter"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
html[data-theme="snow"] [data-bot="group-expense-splitter"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
:root:not([data-theme="snow"]) [data-bot="group-expense-splitter"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
[data-bot="group-expense-splitter"] .gss-panel {
  transition: background-color 180ms ease, color 180ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="group-expense-splitter"] .gss-panel {
    transition: none !important;
    animation: none !important;
  }
}
`;

const FOCUS =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uml-gold)]';

function asHouse(house: HouseId | 'together' | undefined): SplitHouse {
  return isSplitHouse(house) ? house : 'together';
}

function bootSheet(house: HouseId | 'together' | undefined, quotedTotalCents: number | null): {
  sheet: SplitWorksheet;
  fromHash: boolean;
} {
  const fromHash = typeof window === 'undefined' ? null : decodeSplitHash(window.location.hash);
  const base = fromHash ?? blankWorksheet(asHouse(house));
  const withPlace = fromHash ? base : { ...base, house: asHouse(house) };
  const cents = typeof quotedTotalCents === 'number' ? readTotalCents(quotedTotalCents) : null;
  return {
    sheet: cents === null ? withPlace : { ...withPlace, totalCents: cents },
    fromHash: fromHash !== null,
  };
}

function chipClass(active: boolean): string {
  return active
    ? `bg-[var(--uml-gold)] text-[var(--uml-gold-ink)] ${FOCUS}`
    : `border border-[var(--uml-line)] bg-transparent text-[var(--uml-muted)] hover:text-[var(--uml-ink)] ${FOCUS}`;
}

function CountStep({
  label,
  value,
  min,
  max,
  icon,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  icon?: 'people' | 'rooms';
  onChange: (next: number) => void;
}) {
  const Icon = icon === 'rooms' ? BedDouble : icon === 'people' ? Users : null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-2">
      <div>
        <p className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
          {Icon ? <Icon className="h-3.5 w-3.5 text-[var(--uml-gold)]" aria-hidden="true" /> : null}
          {label}
        </p>
        <p className="uml-num font-display text-2xl text-[var(--uml-ink)]">{value}</p>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          className={`inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--uml-line)] text-lg text-[var(--uml-ink)] ${FOCUS}`}
          aria-label={`Fewer ${label}`}
          onClick={() => onChange(value <= min ? value : value - 1)}
        >
          −
        </button>
        <button
          type="button"
          className={`inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--uml-line)] text-lg text-[var(--uml-ink)] ${FOCUS}`}
          aria-label={`More ${label}`}
          onClick={() => onChange(value >= max ? value : value + 1)}
        >
          +
        </button>
      </div>
    </div>
  );
}

export function GroupExpenseSplitter({
  house = 'together',
  quotedTotalCents = null,
}: {
  house?: HouseId | 'together';
  quotedTotalCents?: number | null;
}) {
  const quoteId = useId();
  const labelId = useId();
  const [boot] = useState(() => bootSheet(house, quotedTotalCents));
  const [sheet, setSheet] = useState(boot.sheet);
  const [quoteText, setQuoteText] = useState(() => centsToInput(boot.sheet.totalCents));
  const [notice, setNotice] = useState<{ text: string; id: number } | null>(null);
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const flashId = useRef(0);
  const ledger = useMemo(() => splitWorksheet(sheet), [sheet]);
  const ledgerText = useMemo(() => {
    const link = typeof window === 'undefined' ? null : splitShareLink(sheet, window.location.href);
    return formatSplitLedger(sheet, link ?? undefined);
  }, [sheet]);
  const modeCopy = SPLIT_MODES.find((mode) => mode.id === sheet.mode) ?? SPLIT_MODES[0];
  const atCap = sheet.households.length >= LIMITS.households;

  useEffect(() => {
    if (boot.fromHash) return;
    const next = asHouse(house);
    setSheet((current) => (current.house === next ? current : withHouse(current, next)));
  }, [boot.fromHash, house]);

  useEffect(() => {
    if (typeof quotedTotalCents !== 'number') return;
    const cents = readTotalCents(quotedTotalCents);
    if (cents === null) return;
    setSheet((current) => (current.totalCents === cents ? current : withTotalCents(current, cents)));
    setQuoteText(centsToInput(cents));
  }, [quotedTotalCents]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReduced(media.matches);
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    if (!notice) return undefined;
    const id = window.setTimeout(() => setNotice(null), 1600);
    return () => window.clearTimeout(id);
  }, [notice]);

  function flash(text: string) {
    flashId.current += 1;
    setNotice({ text, id: flashId.current });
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

  function onQuote(text: string) {
    const edited = text.replace(/[^\d.,$]/g, '').slice(0, 16);
    setQuoteText(edited);
    if (edited.trim() === '' || edited.trim() === '$') {
      setSheet((current) => withTotalCents(current, null));
      return;
    }
    const cents = dollarsToCents(edited);
    if (cents !== null) setSheet((current) => withTotalCents(current, cents));
  }

  const quoteState = sheet.totalCents === null ? 'empty' : sheet.totalCents === 0 ? 'zero' : 'set';

  return (
    <section
      className="gss-panel w-full rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-5 text-[var(--uml-ink)] sm:p-8"
      data-bot="group-expense-splitter"
      data-themes="alpine-pine fresh-snow"
      data-reduced={reduced ? 'true' : 'false'}
      data-house={sheet.house}
      data-mode={sheet.mode}
      data-kid-weight={sheet.kidWeight}
      data-quote={quoteState}
      data-exact={ledger.exact ? 'true' : 'false'}
      data-pending={ledger.pending ? 'true' : 'false'}
      data-households={sheet.households.length}
      data-sum={ledger.sumCents ?? ''}
    >
      <style>{STUDIO_CSS}</style>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="uml-kicker">Utah Mountain Luxury</p>
          <h2 className="mt-2 font-display text-4xl text-[var(--uml-ink)] sm:text-5xl">Split the stay</h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--uml-muted)]">
            A reunion, a ski week, or a wedding party. Enter the quote you were given and divide it across households.
            Cousins who come for part of the trip can be weighted by the bedrooms and nights they use.
          </p>
          <p className="mt-2 text-xs text-[var(--uml-muted)]">Alpine Pine after dark. Fresh Snow in the light theme.</p>
        </div>
        <p className="text-sm text-[var(--uml-muted)]">
          <Users className="mr-2 inline h-4 w-4 text-[var(--uml-gold)]" aria-hidden="true" />
          {sheet.households.length} {sheet.households.length === 1 ? 'household' : 'households'}
        </p>
      </div>

      <div className="mt-6" role="radiogroup" aria-label="Where you are staying" data-bot="group-split-house">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Where you are staying</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {HOUSE_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={sheet.house === option.id}
              data-bot={`group-split-house-${option.id}`}
              className={`rounded-full px-4 py-2 text-[11px] uppercase tracking-[0.14em] ${chipClass(sheet.house === option.id)}`}
              onClick={() => setSheet((current) => withHouse(current, option.id))}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={labelId} className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            Trip name
          </label>
          <input
            id={labelId}
            value={sheet.tripLabel}
            maxLength={LIMITS.label}
            data-bot="group-split-label"
            onChange={(event) => setSheet((current) => withTripLabel(current, event.target.value))}
            onBlur={() => setSheet((current) => withTripLabel(current, cleanTripLabel(sheet.tripLabel)))}
            placeholder="Ski week, reunion, wedding party"
            className={`mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-4 py-3 text-sm text-[var(--uml-ink)] ${FOCUS}`}
          />
        </div>
        <div>
          <label htmlFor={quoteId} className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            Quote total
          </label>
          <input
            id={quoteId}
            value={quoteText}
            inputMode="decimal"
            autoComplete="off"
            data-bot="group-split-quote"
            onChange={(event) => onQuote(event.target.value)}
            onBlur={() => setQuoteText(centsToInput(sheet.totalCents))}
            placeholder="Enter quote total"
            aria-describedby={`${quoteId}-hint`}
            className={`mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-4 py-3 text-sm text-[var(--uml-ink)] ${FOCUS}`}
          />
          <p id={`${quoteId}-hint`} className="mt-2 text-xs leading-relaxed text-[var(--uml-muted)]">
            {NO_RATE_LINE}
          </p>
        </div>
      </div>

      <div className="mt-6" role="tablist" aria-label="How to divide the quote" data-bot="group-split-mode">
        <div className="flex flex-wrap gap-2">
          {SPLIT_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              role="tab"
              aria-selected={sheet.mode === mode.id}
              data-bot={`group-split-mode-${mode.id}`}
              className={`rounded-full px-4 py-2 text-[11px] uppercase tracking-[0.14em] ${chipClass(sheet.mode === mode.id)}`}
              onClick={() => setSheet((current) => withMode(current, mode.id))}
            >
              {mode.label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-[var(--uml-muted)]" data-bot="group-split-mode-detail">
          {modeCopy.detail}
        </p>
      </div>

      {sheet.mode === 'by-adults' ? (
        <div className="mt-4" role="radiogroup" aria-label="Kid weight" data-bot="group-split-kid-weight">
          <div className="flex flex-wrap gap-2">
            {KID_WEIGHTS.map((option) => (
              <button
                key={option.weight}
                type="button"
                role="radio"
                aria-checked={sheet.kidWeight === option.weight}
                data-bot={`group-split-kid-${option.weight}`}
                className={`rounded-full px-4 py-2 text-[11px] uppercase tracking-[0.14em] ${chipClass(sheet.kidWeight === option.weight)}`}
                onClick={() => setSheet((current) => withKidWeight(current, option.weight as KidWeight))}
              >
                {option.label}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-[var(--uml-muted)]">
            {KID_WEIGHTS.find((option) => option.weight === sheet.kidWeight)?.detail}
          </p>
        </div>
      ) : null}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Households</h3>
        <button
          type="button"
          data-bot="group-split-add"
          disabled={atCap}
          className={`inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-[var(--uml-ink)] disabled:opacity-40 ${FOCUS}`}
          onClick={() => setSheet((current) => addHousehold(current))}
        >
          <Plus className="h-3.5 w-3.5 text-[var(--uml-gold)]" aria-hidden="true" />
          Add household
        </button>
      </div>

      <div className="mt-4 grid gap-4" data-bot="group-split-households">
        {sheet.households.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]">Add a household to start the split.</p>
        ) : (
          sheet.households.map((household) => {
            const share = ledger.shares.find((row) => row.id === household.id);
            return (
              <article
                key={household.id}
                className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
                data-bot={`group-split-household-${household.id}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <label className="min-w-[12rem] flex-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                    Family name
                    <input
                      value={household.name}
                      maxLength={LIMITS.name}
                      data-bot={`group-split-name-${household.id}`}
                      onChange={(event) =>
                        setSheet((current) => patchHousehold(current, household.id, { name: event.target.value }))
                      }
                      onBlur={() =>
                        setSheet((current) => patchHousehold(current, household.id, { name: cleanName(household.name) }))
                      }
                      className={`mt-2 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-2 text-sm normal-case tracking-normal text-[var(--uml-ink)] ${FOCUS}`}
                    />
                  </label>
                  <button
                    type="button"
                    data-bot={`group-split-remove-${household.id}`}
                    className={`rounded-full border border-[var(--uml-line)] px-3 py-2 text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)] hover:text-[var(--uml-ink)] ${FOCUS}`}
                    onClick={() => setSheet((current) => removeHousehold(current, household.id))}
                  >
                    Remove
                  </button>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  <CountStep
                    label="Adults"
                    value={household.adults}
                    min={0}
                    max={LIMITS.adults}
                    icon="people"
                    onChange={(adults) => setSheet((current) => patchHousehold(current, household.id, { adults }))}
                  />
                  <CountStep
                    label="Kids"
                    value={household.kids}
                    min={0}
                    max={LIMITS.kids}
                    icon="people"
                    onChange={(kids) => setSheet((current) => patchHousehold(current, household.id, { kids }))}
                  />
                  <CountStep
                    label="Bedrooms"
                    value={household.bedrooms}
                    min={0}
                    max={LIMITS.bedrooms}
                    icon="rooms"
                    onChange={(bedrooms) => setSheet((current) => patchHousehold(current, household.id, { bedrooms }))}
                  />
                  <CountStep
                    label="Nights"
                    value={household.nights}
                    min={0}
                    max={LIMITS.nights}
                    onChange={(nights) => setSheet((current) => patchHousehold(current, household.id, { nights }))}
                  />
                </div>
                <p className="mt-3 text-xs text-[var(--uml-muted)]">
                  {share?.weightLabel ?? '1 household'}
                  {share?.moneyLabel ? ` · ${share.moneyLabel}` : ' · share not set'}
                </p>
              </article>
            );
          })
        )}
      </div>

      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm" data-bot="group-split-table">
          <caption className="sr-only">Cent-exact household shares</caption>
          <thead>
            <tr className="border-b border-[var(--uml-line)] text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
              <th scope="col" className="py-2 pr-3 font-medium">
                Household
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Adults
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Kids
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Bedrooms
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Nights
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Weight
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Share
              </th>
            </tr>
          </thead>
          <tbody>
            {ledger.shares.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-4 text-[var(--uml-muted)]">
                  No households yet.
                </td>
              </tr>
            ) : (
              ledger.shares.map((share) => (
                <tr key={share.id} className="border-b border-[var(--uml-line)]">
                  <th scope="row" className="py-3 pr-3 font-medium text-[var(--uml-ink)]">
                    {share.name}
                  </th>
                  <td className="uml-num py-3 pr-3 text-[var(--uml-muted)]">{share.adults}</td>
                  <td className="uml-num py-3 pr-3 text-[var(--uml-muted)]">{share.kids}</td>
                  <td className="uml-num py-3 pr-3 text-[var(--uml-muted)]">{share.bedrooms}</td>
                  <td className="uml-num py-3 pr-3 text-[var(--uml-muted)]">{share.nights}</td>
                  <td className="py-3 pr-3 text-[var(--uml-muted)]">{share.weightLabel}</td>
                  <td className="uml-num py-3 text-right text-[var(--uml-ink)]">{share.moneyLabel ?? 'Not set'}</td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="py-3 pr-3 text-[var(--uml-ink)]">
                Quote total
              </th>
              <td colSpan={5} className="py-3 text-xs text-[var(--uml-muted)]">
                {ledger.exact ? 'These shares add to the quote.' : (ledger.reason ?? NO_RATE_LINE)}
              </td>
              <td
                className="uml-num py-3 text-right font-medium text-[var(--uml-ink)]"
                data-bot="group-split-sum"
                data-cents={ledger.sumCents ?? ''}
              >
                {ledger.exact && ledger.totalLabel ? ledger.totalLabel : ledger.pending ? 'Not set' : 'Not ready'}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="group-split-copy"
          className={`inline-flex items-center gap-2 rounded-full bg-[var(--uml-gold)] px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] ${FOCUS}`}
          onClick={() => {
            const link = splitShareLink(sheet, window.location.href);
            void copyText(formatSplitLedger(sheet, link ?? undefined), 'Ledger copied.', 'Nothing to copy yet.');
          }}
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy ledger
        </button>
        <button
          type="button"
          data-bot="group-split-share"
          className={`inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-4 py-2 text-[11px] uppercase tracking-[0.14em] text-[var(--uml-ink)] ${FOCUS}`}
          onClick={() => {
            void copyText(splitShareLink(sheet, window.location.href), 'Share link copied.', 'This worksheet cannot be shared yet.');
          }}
        >
          <Share2 className="h-3.5 w-3.5 text-[var(--uml-gold)]" aria-hidden="true" />
          Copy share link
        </button>
      </div>
      <p className="mt-3 min-h-5 text-sm text-[var(--uml-gold)]" role="status" data-bot="group-split-notice">
        {notice?.text ?? ''}
      </p>

      <pre
        className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-xs leading-relaxed text-[var(--uml-ink)]"
        data-bot="group-split-ledger"
      >
        {ledgerText}
      </pre>
      <p className="mt-4 text-sm leading-relaxed text-[var(--uml-muted)]" data-bot="group-split-disclaimer">
        {SPLIT_DISCLAIMER}
      </p>
    </section>
  );
}
