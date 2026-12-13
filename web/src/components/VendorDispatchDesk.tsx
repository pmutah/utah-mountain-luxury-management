import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Copy, Download, Trash2 } from 'lucide-react';
import {
  HOUSE_LABEL,
  RANK_LABEL,
  TRADE_LABEL,
  VENDOR_RANKS,
  coverageAttention,
  coverageMatrix,
  filterVendors,
  gapLabel,
  loadDirectory,
  refusalMessage,
  removeVendor,
  requiredTrades,
  saveDirectory,
  setVendorRank,
  tradeFit,
  tradesForHouse,
  upsertVendor,
  vendorsToCsv,
  vendorsToJson,
  visibleHouses,
  workOrderBrief,
  type CoverageStatus,
  type VendorDirectory,
  type VendorHouseId,
  type VendorRank,
  type VendorRecord,
  type VendorTrade,
} from '../lib/vendor-directory';

/**
 * Owner desk for the local vendor roster.
 * Alpine Pine and Fresh Snow both come from `--uml-*` tokens.
 * The roster starts empty. Lindon stays off a partner desk.
 */

const chipIdle = 'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn = 'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field = 'w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)] outline-none';

const EMPTY_FORM = {
  id: '',
  house: 'river' as VendorHouseId,
  name: '',
  trade: 'spa_sauna' as VendorTrade,
  rank: 'primary' as VendorRank,
  phone: '',
  email: '',
  rateNote: '',
  notes: '',
  when: '',
  task: '',
};

function readInitial(hideLindon: boolean): VendorDirectory {
  if (typeof window === 'undefined') return { version: 1, vendors: [] };
  return loadDirectory(window.localStorage, { hideLindon });
}

function download(filename: string, mime: string, body: string) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function statusTone(status: CoverageStatus): { color: string; label: string } {
  if (status === 'covered') return { color: 'var(--uml-glacier)', label: 'Primary on file' };
  if (status === 'backup_only') return { color: 'var(--uml-gold)', label: 'Backup only' };
  if (status === 'gap') return { color: 'var(--uml-gold)', label: 'Needs a contact' };
  if (status === 'optional') return { color: 'var(--uml-muted)', label: 'Optional' };
  return { color: 'var(--uml-muted)', label: 'Closed for this house' };
}

function addLabel(status: CoverageStatus): string {
  if (status === 'covered') return 'Add backup';
  if (status === 'backup_only') return 'Add primary';
  return 'Add contact';
}

function addRank(status: CoverageStatus): VendorRank {
  return status === 'covered' ? 'backup' : 'primary';
}

export function VendorDispatchDesk({ hideLindon = false }: { hideLindon?: boolean }) {
  const [directory, setDirectory] = useState<VendorDirectory>(() => readInitial(hideLindon));
  const [houseFilter, setHouseFilter] = useState<VendorHouseId | 'all'>('all');
  const [tradeFilter, setTradeFilter] = useState<VendorTrade | 'all'>('all');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [notice, setNotice] = useState('');
  const loadedFor = useRef(hideLindon);
  const briefRef = useRef<HTMLTextAreaElement | null>(null);

  const houses = visibleHouses(hideLindon);
  const shownHouse: VendorHouseId | 'all' = hideLindon && houseFilter === 'lindon' ? 'all' : houseFilter;
  const deskHouse: VendorHouseId = hideLindon && form.house === 'lindon' ? 'river' : form.house;
  const deskTrade = tradeFit(deskHouse, form.trade).allowed ? form.trade : (requiredTrades(deskHouse)[0] ?? 'handyman');
  const fit = tradeFit(deskHouse, deskTrade);

  const matrix = useMemo(() => coverageMatrix(directory, { hideLindon }), [directory, hideLindon]);
  const attention = useMemo(() => coverageAttention(directory, { hideLindon }), [directory, hideLindon]);
  const vendors = useMemo(
    () => filterVendors(directory, { hideLindon, house: shownHouse, trade: tradeFilter, text: query }),
    [directory, hideLindon, shownHouse, tradeFilter, query],
  );
  const brief = useMemo(() => {
    if (!form.id) return null;
    return workOrderBrief(directory, { vendorId: form.id, when: form.when, task: form.task }, { hideLindon });
  }, [directory, form.id, form.when, form.task, hideLindon]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (loadedFor.current !== hideLindon) {
      loadedFor.current = hideLindon;
      setDirectory(loadDirectory(window.localStorage, { hideLindon }));
      return;
    }
    saveDirectory(window.localStorage, directory, { hideLindon });
  }, [directory, hideLindon]);

  useEffect(() => {
    if (!hideLindon) return;
    setHouseFilter((current) => (current === 'lindon' ? 'all' : current));
    setForm((current) => (current.house === 'lindon' ? { ...EMPTY_FORM } : current));
  }, [hideLindon]);

  function prefill(house: VendorHouseId, trade: VendorTrade, rank: VendorRank) {
    if (hideLindon && house === 'lindon') return;
    if (!tradeFit(house, trade).allowed) return;
    setForm({ ...EMPTY_FORM, house, trade, rank });
    setNotice('');
  }

  function edit(vendor: VendorRecord) {
    if (hideLindon && vendor.house === 'lindon') return;
    setForm((current) => ({
      id: vendor.id,
      house: vendor.house,
      name: vendor.name,
      trade: vendor.trade,
      rank: vendor.rank,
      phone: vendor.phone,
      email: vendor.email,
      rateNote: vendor.rateNote,
      notes: vendor.notes,
      when: current.id === vendor.id ? current.when : '',
      task: current.id === vendor.id ? current.task : '',
    }));
    setNotice('');
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const result = upsertVendor(
      directory,
      {
        id: form.id || undefined,
        house: deskHouse,
        name: form.name,
        trade: deskTrade,
        rank: form.rank,
        phone: form.phone,
        email: form.email,
        rateNote: form.rateNote,
        notes: form.notes,
      },
      { hideLindon, at: new Date().toISOString() },
    );
    if (!result.ok) {
      setNotice(refusalMessage(result.reason));
      return;
    }
    setDirectory(result.directory);
    setForm((current) => ({
      ...current,
      id: result.vendor.id,
      house: result.vendor.house,
      trade: result.vendor.trade,
      name: result.vendor.name,
      phone: result.vendor.phone,
      email: result.vendor.email,
      rateNote: result.vendor.rateNote,
      notes: result.vendor.notes,
    }));
    setNotice(form.id ? 'Vendor updated.' : 'Vendor added.');
  }

  function remove(id: string) {
    setDirectory(removeVendor(directory, id, { hideLindon }));
    setForm((current) => (current.id === id ? { ...EMPTY_FORM, house: deskHouse, trade: deskTrade } : current));
    setNotice('Vendor removed.');
  }

  function toggleRank(vendor: VendorRecord) {
    if (hideLindon && vendor.house === 'lindon') return;
    const rank: VendorRank = vendor.rank === 'primary' ? 'backup' : 'primary';
    setDirectory(setVendorRank(directory, vendor.id, rank, { hideLindon, at: new Date().toISOString() }));
    setForm((current) => (current.id === vendor.id ? { ...current, rank } : current));
  }

  async function copyBrief() {
    if (!brief || !brief.ok) {
      setNotice('Save the vendor, then copy the work order.');
      return;
    }
    const node = briefRef.current;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief.text);
      setNotice('Work order copied.');
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The brief is selected in the box.');
    }
  }

  const matrixHouses = houses.filter((house) => shownHouse === 'all' || house === shownHouse);
  const houseList = houses.map((house) => HOUSE_LABEL[house]).join(', ');

  return (
    <section
      data-bot="vendor-dispatch-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Vendor and trade dispatch"
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Mountain crew</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Vendor and trade dispatch</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">
            Your own contacts for {houseList}. The roster starts empty. A gold row still needs someone you know.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-bot="vendor-export-csv"
            className={chipIdle}
            onClick={() => download('vendor-directory.csv', 'text/csv', vendorsToCsv(directory, { hideLindon }))}
          >
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            CSV
          </button>
          <button
            type="button"
            data-bot="vendor-export-json"
            className={chipIdle}
            onClick={() => download('vendor-directory.json', 'application/json', vendorsToJson(directory, { hideLindon }))}
          >
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            JSON
          </button>
        </div>
      </header>

      <div className="mt-5" data-bot="vendor-attention" data-count={attention.length}>
        <p className="text-sm text-[var(--uml-muted)]" data-bot="vendor-gap-count">
          {attention.length === 0 ? 'Every required trade has a primary.' : `${attention.length} trades still need a primary contact.`}
        </p>
        {attention.length > 0 ? (
          <ul className="mt-3 space-y-2">
            {attention.map((cell) => (
              <li
                key={`${cell.house}-${cell.trade}`}
                data-bot="vendor-gap"
                data-house={cell.house}
                data-trade={cell.trade}
                data-status={cell.status}
                className="flex items-start gap-2 text-sm"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--uml-gold)]" aria-hidden="true" />
                <span>{gapLabel(cell)}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3" data-bot="vendor-coverage-matrix">
        {matrixHouses.map((house) => (
          <article key={house} data-bot={`vendor-house-coverage-${house}`} className="rounded-2xl border border-[var(--uml-line)] p-4">
            <h3 className="font-display text-2xl">{HOUSE_LABEL[house]}</h3>
            <ul className="mt-3 space-y-3">
              {matrix
                .filter((cell) => cell.house === house && (tradeFilter === 'all' || cell.trade === tradeFilter))
                .map((cell) => {
                  const tone = statusTone(cell.status);
                  return (
                    <li
                      key={cell.trade}
                      data-bot={`vendor-coverage-${cell.house}-${cell.trade}`}
                      data-status={cell.status}
                      className="border-t border-[var(--uml-line)] pt-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm">{cell.tradeLabel}</p>
                          {cell.focus ? <p className="mt-1 text-xs leading-5 text-[var(--uml-muted)]">{cell.focus}</p> : null}
                        </div>
                        <span className="text-[10px] uppercase tracking-[0.14em]" style={{ color: tone.color }}>
                          {cell.status === 'covered' ? <CheckCircle2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" /> : null}
                          {tone.label}
                        </span>
                      </div>
                      {cell.primaryName ? <p className="mt-1 text-sm">{cell.primaryName}</p> : null}
                      {cell.backupNames.length > 0 ? (
                        <p className="mt-1 text-xs text-[var(--uml-muted)]">Backup: {cell.backupNames.join(', ')}</p>
                      ) : null}
                      {cell.allowed ? (
                        <button
                          type="button"
                          data-bot={`vendor-add-${cell.house}-${cell.trade}`}
                          className={`${chipIdle} mt-2`}
                          onClick={() => prefill(cell.house, cell.trade, addRank(cell.status))}
                        >
                          {addLabel(cell.status)}
                        </button>
                      ) : (
                        <p className="mt-2 text-xs text-[var(--uml-muted)]">Closed for this house.</p>
                      )}
                    </li>
                  );
                })}
            </ul>
          </article>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="House">
        <button
          type="button"
          data-bot="vendor-filter-house-all"
          aria-pressed={shownHouse === 'all'}
          className={shownHouse === 'all' ? chipOn : chipIdle}
          onClick={() => setHouseFilter('all')}
        >
          All houses
        </button>
        {houses.map((house) => (
          <button
            key={house}
            type="button"
            data-bot={`vendor-filter-house-${house}`}
            aria-pressed={shownHouse === house}
            className={shownHouse === house ? chipOn : chipIdle}
            onClick={() => setHouseFilter(house)}
          >
            {HOUSE_LABEL[house]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Trade">
        <button
          type="button"
          data-bot="vendor-filter-trade-all"
          aria-pressed={tradeFilter === 'all'}
          className={tradeFilter === 'all' ? chipOn : chipIdle}
          onClick={() => setTradeFilter('all')}
        >
          All trades
        </button>
        {tradesForHouse(deskHouse).length > 0
          ? (['housekeeping', 'spa_sauna', 'snow_plow', 'hvac', 'plumbing_septic', 'electrical_ev', 'landscaping', 'handyman', 'emergency'] as const)
              .filter((trade) => houses.some((house) => tradeFit(house, trade).allowed))
              .map((trade) => (
                <button
                  key={trade}
                  type="button"
                  data-bot={`vendor-filter-trade-${trade}`}
                  aria-pressed={tradeFilter === trade}
                  className={tradeFilter === trade ? chipOn : chipIdle}
                  onClick={() => setTradeFilter(trade)}
                >
                  {TRADE_LABEL[trade]}
                </button>
              ))
          : null}
      </div>

      <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="vendor-search">
        Search contacts
      </label>
      <input
        id="vendor-search"
        data-bot="vendor-search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className={`${field} mt-2`}
        placeholder="Name, phone, or trade"
      />

      <div className="mt-4 space-y-3" data-bot="vendor-list">
        {vendors.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]">No vendors yet. Add a real contact for each open trade. Nothing here is prefilled.</p>
        ) : (
          vendors.map((vendor) => (
            <article
              key={vendor.id}
              data-bot="vendor-row"
              data-house={vendor.house}
              data-trade={vendor.trade}
              data-rank={vendor.rank}
              className="rounded-2xl border border-[var(--uml-line)] p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <button type="button" data-bot={`vendor-edit-${vendor.id}`} onClick={() => edit(vendor)} className="text-left">
                  <p className="font-display text-2xl">{vendor.name}</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                    {HOUSE_LABEL[vendor.house]} · {tradeFit(vendor.house, vendor.trade).focus || TRADE_LABEL[vendor.trade]} · {RANK_LABEL[vendor.rank]}
                  </p>
                </button>
                <div className="flex flex-wrap gap-2">
                  <button type="button" data-bot={`vendor-rank-toggle-${vendor.id}`} className={chipIdle} onClick={() => toggleRank(vendor)}>
                    {vendor.rank === 'primary' ? 'Make backup' : 'Make primary'}
                  </button>
                  <button type="button" data-bot={`vendor-remove-${vendor.id}`} className={chipIdle} onClick={() => remove(vendor.id)}>
                    <Trash2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>
              <p className="mt-2 text-sm text-[var(--uml-muted)]">
                {vendor.phone ? <a href={`tel:${vendor.phone.replace(/[^\d+]/g, '')}`}>{vendor.phone}</a> : 'No phone yet'}
                {vendor.email ? ` · ${vendor.email}` : ''}
              </p>
              {vendor.rateNote ? <p className="mt-1 text-sm">Rate note: {vendor.rateNote}</p> : null}
            </article>
          ))
        )}
      </div>

      <form data-bot="vendor-form" className="mt-6 rounded-2xl border border-[var(--uml-line)] p-4" onSubmit={onSubmit} autoComplete="off">
        <h3 className="font-display text-2xl">{form.id ? 'Edit vendor' : 'Add vendor'}</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]" data-bot="vendor-trade-focus">
          {fit.allowed ? fit.focus : 'Closed for this house.'}
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="vendor-name">
            Name
            <input
              id="vendor-name"
              data-bot="vendor-name"
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              className={`${field} mt-2 normal-case tracking-normal`}
              maxLength={80}
              required
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="vendor-house">
            House
            <select
              id="vendor-house"
              data-bot="vendor-house"
              value={deskHouse}
              disabled={Boolean(form.id)}
              onChange={(event) => {
                const house = houses.find((item) => item === event.target.value);
                if (!house) return;
                setForm((current) => {
                  const trade = tradeFit(house, current.trade).allowed ? current.trade : (requiredTrades(house)[0] ?? 'handyman');
                  return { ...current, house, trade, id: current.house === house ? current.id : '' };
                });
              }}
              className={`${field} mt-2 normal-case tracking-normal`}
            >
              {houses.map((house) => (
                <option key={house} value={house}>
                  {HOUSE_LABEL[house]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="vendor-trade">
            Trade
            <select
              id="vendor-trade"
              data-bot="vendor-trade"
              value={deskTrade}
              onChange={(event) => {
                const trade = tradesForHouse(deskHouse).find((item) => item === event.target.value);
                if (!trade) return;
                setForm((current) => ({ ...current, trade }));
              }}
              className={`${field} mt-2 normal-case tracking-normal`}
            >
              {tradesForHouse(deskHouse).map((trade) => (
                <option key={trade} value={trade}>
                  {TRADE_LABEL[trade]}
                </option>
              ))}
            </select>
          </label>
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">Rank</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {VENDOR_RANKS.map((rank) => (
                <button
                  key={rank}
                  type="button"
                  data-bot={`vendor-rank-${rank}`}
                  aria-pressed={form.rank === rank}
                  className={form.rank === rank ? chipOn : chipIdle}
                  onClick={() => setForm((current) => ({ ...current, rank }))}
                >
                  {RANK_LABEL[rank]}
                </button>
              ))}
            </div>
          </div>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="vendor-phone">
            Phone
            <input
              id="vendor-phone"
              data-bot="vendor-phone"
              value={form.phone}
              onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
              className={`${field} mt-2 normal-case tracking-normal`}
              maxLength={40}
              inputMode="tel"
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="vendor-email">
            Email
            <input
              id="vendor-email"
              data-bot="vendor-email"
              value={form.email}
              onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
              className={`${field} mt-2 normal-case tracking-normal`}
              maxLength={120}
              inputMode="email"
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2" htmlFor="vendor-rate">
            Rate note
            <input
              id="vendor-rate"
              data-bot="vendor-rate"
              value={form.rateNote}
              onChange={(event) => setForm((current) => ({ ...current, rateNote: event.target.value }))}
              className={`${field} mt-2 normal-case tracking-normal`}
              maxLength={160}
              placeholder="Optional note you type yourself"
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-2" htmlFor="vendor-notes">
            Notes
            <textarea
              id="vendor-notes"
              data-bot="vendor-notes"
              value={form.notes}
              onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
              className={`${field} mt-2 min-h-20 normal-case tracking-normal`}
              maxLength={600}
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="vendor-when">
            When
            <input
              id="vendor-when"
              data-bot="vendor-when"
              value={form.when}
              onChange={(event) => setForm((current) => ({ ...current, when: event.target.value }))}
              className={`${field} mt-2 normal-case tracking-normal`}
              maxLength={120}
              placeholder="Tuesday after checkout"
            />
          </label>
          <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="vendor-task">
            Job
            <input
              id="vendor-task"
              data-bot="vendor-task"
              value={form.task}
              onChange={(event) => setForm((current) => ({ ...current, task: event.target.value }))}
              className={`${field} mt-2 normal-case tracking-normal`}
              maxLength={600}
              placeholder="Clear the driveway and the walk"
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="submit" data-bot="vendor-save" className={chipOn}>
            {form.id ? 'Save vendor' : 'Add vendor'}
          </button>
          <button
            type="button"
            data-bot="vendor-form-clear"
            className={chipIdle}
            onClick={() => setForm({ ...EMPTY_FORM, house: deskHouse, trade: deskTrade })}
          >
            Clear
          </button>
          <button type="button" data-bot="vendor-brief-copy" className={chipIdle} onClick={() => void copyBrief()}>
            <Copy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Copy work order
          </button>
        </div>
        <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]" htmlFor="vendor-brief">
          Work-order brief
          <textarea
            id="vendor-brief"
            data-bot="vendor-brief"
            ref={briefRef}
            readOnly
            value={brief && brief.ok ? brief.text : ''}
            className={`${field} mt-2 min-h-36 whitespace-pre-wrap normal-case tracking-normal`}
          />
        </label>
        <p className="mt-2 text-xs leading-5 text-[var(--uml-muted)]">The handoff lists the house, the trade, and the job.</p>
      </form>

      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status" data-bot="vendor-notice">
          {notice}
        </p>
      ) : null}
    </section>
  );
}
