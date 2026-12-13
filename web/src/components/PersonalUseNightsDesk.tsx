/**
 * Side 1 owner desk for personal-use nights and the IRC §280A reference line.
 *
 * The log starts empty. Fair-market rental nights are counted from confirmed
 * reservations passed in. A partner session passes `hideLindon` and never sees
 * Lindon House. Saving in that mode leaves Lindon blocks already in storage.
 */
import * as React from 'react';
import type { FormEvent } from 'react';
import { CalendarDays, Copy, Download } from 'lucide-react';
import type { Reservation } from '../lib/api';
import {
  HOUSE_LABEL,
  HOUSE_SHORT,
  KIND_LABEL,
  OWNER_BLOCK_KINDS,
  PERSONAL_USE_DISCLAIMER,
  STATUS_LABEL,
  addOwnerBlock,
  buildPersonalUseView,
  deleteOwnerBlock,
  exportPersonalUseCsv,
  exportPersonalUseJson,
  formatPersonalUseSummaryText,
  loadPersonalUse,
  personalUseRefusalMessage,
  resetVisibleBlocks,
  resolvePersonalUseYear,
  savePersonalUse,
  visiblePersonalUseHouses,
  type OwnerBlockKind,
  type OwnerStayBlock,
  type PersonalUseHouseFilter,
  type PersonalUseHouseId,
  type PersonalUseStatus,
} from '../lib/personal-use-nights';

export type PersonalUseNightsDeskProps = {
  reservations?: Reservation[];
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="personal-use-nights-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="personal-use-nights-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="personal-use-nights-desk"] *,
  [data-bot="personal-use-nights-desk"] *::before,
  [data-bot="personal-use-nights-desk"] *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-surface-2)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-2 text-sm text-[var(--uml-ink)]';
const actionBtn =
  'inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-ink)]';

type Draft = {
  house: PersonalUseHouseId;
  kind: OwnerBlockKind;
  checkIn: string;
  checkOut: string;
  note: string;
};

function yearChoices(anchor: number): number[] {
  const years: number[] = [];
  for (let year = anchor - 5; year <= anchor + 1; year += 1) years.push(year);
  return years;
}

function downloadFile(filename: string, mime: string, body: string) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function PersonalUseNightsDesk({
  reservations = [],
  hideLindon = false,
  todayIso,
}: PersonalUseNightsDeskProps) {
  const anchorYear = resolvePersonalUseYear(todayIso);
  const houses = React.useMemo(() => visiblePersonalUseHouses(hideLindon), [hideLindon]);
  const [year, setYear] = React.useState(anchorYear);
  const [house, setHouse] = React.useState<PersonalUseHouseFilter>('all');
  const [blocks, setBlocks] = React.useState<OwnerStayBlock[]>([]);
  const [notice, setNotice] = React.useState('');
  const [draft, setDraft] = React.useState<Draft>({
    house: 'river',
    kind: 'owner_personal',
    checkIn: '',
    checkOut: '',
    note: '',
  });
  const skipSave = React.useRef(true);
  const houseFilter: PersonalUseHouseFilter = house !== 'all' && houses.includes(house) ? house : 'all';
  const draftHouse = houses.includes(draft.house) ? draft.house : (houses[0] ?? 'river');

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    skipSave.current = true;
    const loaded = loadPersonalUse(window.localStorage, { hideLindon });
    setBlocks(loaded.blocks);
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    savePersonalUse(window.localStorage, { version: 1, blocks }, { hideLindon });
  }, [blocks, hideLindon]);

  const view = React.useMemo(
    () => buildPersonalUseView({ reservations, blocks, year, hideLindon, todayIso, house: houseFilter }),
    [reservations, blocks, year, hideLindon, todayIso, houseFilter],
  );
  const years = yearChoices(anchorYear);
  const query = { reservations, blocks, year, hideLindon, todayIso, house: houseFilter };

  function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = addOwnerBlock({ version: 1, blocks }, { ...draft, house: draftHouse }, { hideLindon });
    if (!result.ok) {
      setNotice(personalUseRefusalMessage(result.reason));
      return;
    }
    setBlocks(result.state.blocks);
    setDraft((current) => ({ ...current, checkIn: '', checkOut: '', note: '' }));
    setNotice('Logged the stay block.');
  }

  function onDelete(id: string) {
    const result = deleteOwnerBlock({ version: 1, blocks }, id, { hideLindon });
    if (!result.ok) {
      setNotice(personalUseRefusalMessage(result.reason));
      return;
    }
    setBlocks(result.state.blocks);
    setNotice('Removed the stay block.');
  }

  function onReset() {
    const next = resetVisibleBlocks({ version: 1, blocks }, { hideLindon });
    setBlocks(next.blocks);
    setNotice('Cleared the visible stay blocks.');
  }

  async function onCopy() {
    const text = formatPersonalUseSummaryText(query);
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice('Copied the CPA night-count summary.');
    } catch {
      setNotice('Clipboard was blocked. Use Export CSV or Export JSON.');
    }
  }

  function onCsv() {
    downloadFile(`uml-personal-use-nights-${year}.csv`, 'text/csv;charset=utf-8', exportPersonalUseCsv(query));
    setNotice('Downloaded the CPA night-count CSV for this view.');
  }

  function onJson() {
    downloadFile(`uml-personal-use-nights-${year}.json`, 'application/json', exportPersonalUseJson(query));
    setNotice('Downloaded the CPA night-count JSON for this view.');
  }

  return (
    <section
      data-bot="personal-use-nights-desk"
      data-year={year}
      data-houses={houses.join(',')}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Owner personal-use night counter"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner books · IRC §280A</p>
          <h2 className="font-display mt-1 flex items-center gap-2 text-3xl text-[var(--uml-ink)]">
            <CalendarDays aria-hidden="true" className="h-7 w-7 text-[var(--uml-gold)]" />
            Personal-use nights
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">
            {houses.map((id) => HOUSE_LABEL[id]).join(' · ')}. Fair-market rental nights come from confirmed guest
            stays. Owner, family, maintenance, and promo blocks are logged here and start empty.
          </p>
        </div>
      </header>

      <p
        data-bot="personal-use-disclaimer"
        role="note"
        className="mt-4 rounded-2xl border border-[var(--uml-gold)] bg-[var(--uml-surface-2)] px-4 py-3 text-sm leading-6 text-[var(--uml-ink)]"
      >
        {PERSONAL_USE_DISCLAIMER}
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="personal-use-year">
          Year
        </label>
        <select
          id="personal-use-year"
          data-bot="personal-use-year"
          className="rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-1.5 text-sm text-[var(--uml-ink)]"
          value={String(year)}
          onChange={(event) => setYear(Number(event.target.value))}
        >
          {years.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <div data-bot="personal-use-house-filter" className="flex flex-wrap gap-2" role="group" aria-label="House">
          <button type="button" className={houseFilter === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
            All
          </button>
          {houses.map((id) => (
            <button
              key={id}
              type="button"
              className={houseFilter === id ? chipOn : chipIdle}
              onClick={() => setHouse(id)}
            >
              {HOUSE_SHORT[id]}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {view.cards.map((card) => (
          <article
            key={card.house}
            data-bot="personal-use-card"
            data-house={card.house}
            data-status={card.status}
            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="font-display text-xl text-[var(--uml-ink)]">{card.houseLabel}</h3>
              <StatusPill status={card.status} />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              <Count label="Fair-market rental nights" value={card.fairMarketRentalNights} />
              <Count label="Personal-use nights" value={card.personalUseNights} />
              <Count label="Maintenance-only nights" value={card.maintenanceNights} />
              <Count label="Charity or promo nights" value={card.charityNights} />
              <Count label="§280A reference threshold" value={card.thresholdNights} detail="Greater of 14 or 10%" />
              <Count label="Remaining margin" value={card.remainingBeforeThreshold} />
            </dl>
          </article>
        ))}
      </div>

      <p className="mt-3 text-sm leading-6 text-[var(--uml-muted)]">
        Maintenance-only nights stay on their own line until your CPA confirms the primary purpose was repair or
        maintenance.
      </p>

      <form data-bot="personal-use-form" onSubmit={onCreate} className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4">
        <h3 className="font-display text-xl text-[var(--uml-ink)]">Log owner / maintenance block</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select
              className={field}
              value={draftHouse}
              onChange={(event) => setDraft((current) => ({ ...current, house: event.target.value as PersonalUseHouseId }))}
            >
              {houses.map((id) => (
                <option key={id} value={id}>
                  {HOUSE_LABEL[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Classification
            <select
              className={field}
              value={draft.kind}
              onChange={(event) => setDraft((current) => ({ ...current, kind: event.target.value as OwnerBlockKind }))}
            >
              {OWNER_BLOCK_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {KIND_LABEL[kind]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Check-in
            <input
              className={field}
              type="date"
              required
              value={draft.checkIn}
              onChange={(event) => setDraft((current) => ({ ...current, checkIn: event.target.value }))}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Check-out
            <input
              className={field}
              type="date"
              required
              value={draft.checkOut}
              onChange={(event) => setDraft((current) => ({ ...current, checkOut: event.target.value }))}
            />
          </label>
        </div>
        <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Purpose or work note
          <textarea
            className={field}
            rows={2}
            maxLength={280}
            autoComplete="off"
            value={draft.note}
            onChange={(event) => setDraft((current) => ({ ...current, note: event.target.value }))}
          />
        </label>
        <button
          type="submit"
          data-bot="personal-use-add"
          className="mt-3 rounded-full border border-[var(--uml-gold)] bg-[var(--uml-surface-2)] px-4 py-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-ink)]"
        >
          Log block
        </button>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-bot="personal-use-copy" className={actionBtn} onClick={() => void onCopy()}>
          <Copy aria-hidden="true" className="h-3.5 w-3.5" />
          Copy CPA summary
        </button>
        <button type="button" data-bot="personal-use-csv" className={actionBtn} onClick={onCsv}>
          <Download aria-hidden="true" className="h-3.5 w-3.5" />
          Export CSV
        </button>
        <button type="button" data-bot="personal-use-json" className={actionBtn} onClick={onJson}>
          <Download aria-hidden="true" className="h-3.5 w-3.5" />
          Export JSON
        </button>
        <button type="button" data-bot="personal-use-reset" className={actionBtn} onClick={onReset}>
          Reset visible
        </button>
      </div>
      {notice ? (
        <p role="status" className="mt-3 text-sm text-[var(--uml-muted)]">
          {notice}
        </p>
      ) : null}

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            <tr>
              <th className="py-2 pr-3 font-medium">House</th>
              <th className="py-2 pr-3 font-medium">Classification</th>
              <th className="py-2 pr-3 font-medium">Check-in</th>
              <th className="py-2 pr-3 font-medium">Check-out</th>
              <th className="py-2 pr-3 font-medium">Nights</th>
              <th className="py-2 pr-3 font-medium">Purpose</th>
              <th className="py-2 font-medium">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {view.rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-4 text-[var(--uml-muted)]">
                  No owner, family, maintenance, or promo blocks are logged for {year}.
                </td>
              </tr>
            ) : (
              view.rows.map((row) => (
                <tr key={row.id} className="border-t border-[var(--uml-line)]">
                  <td className="py-2 pr-3">{HOUSE_SHORT[row.house]}</td>
                  <td className="py-2 pr-3">{KIND_LABEL[row.kind]}</td>
                  <td className="py-2 pr-3">{row.checkIn}</td>
                  <td className="py-2 pr-3">{row.checkOut}</td>
                  <td className="py-2 pr-3">{row.nightsInYear}</td>
                  <td className="py-2 pr-3">{row.note}</td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      data-bot="personal-use-delete"
                      className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]"
                      onClick={() => onDelete(row.id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function StatusPill({ status }: { status: PersonalUseStatus }) {
  return (
    <span className="shrink-0 rounded-full border border-[var(--uml-line)] px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-[var(--uml-ink)]">
      {STATUS_LABEL[status]}
    </span>
  );
}

function Count({ label, value, detail }: { label: string; value: number; detail?: string }) {
  return (
    <div>
      <dt className="text-[var(--uml-muted)]">{label}</dt>
      <dd className="text-lg text-[var(--uml-ink)]">
        {value}
        {detail ? <span className="ml-2 text-xs uppercase tracking-[0.12em] text-[var(--uml-muted)]">{detail}</span> : null}
      </dd>
    </div>
  );
}
