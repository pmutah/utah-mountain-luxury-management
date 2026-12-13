/**
 * Side 1 turnover studio.
 *
 * Brandon, Muse, or Amanda review room readiness, log spa checks, watch par levels,
 * and triage maintenance tickets. A read-only partner passes `hideLindon` and never
 * sees Lindon rows. Nothing here stores entry credentials, network logins, or phone numbers.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Download, Droplets, Lock, Thermometer } from 'lucide-react';
import {
  HOUSE_LABEL,
  HOT_TUB_PH,
  HOT_TUB_TEMP_F,
  PRIORITY_LABEL,
  SAUNA_TEMP_F,
  SPA_SANITIZER_PPM,
  STATUS_LABEL,
  TICKET_PRIORITIES,
  TRADE_LABEL,
  VENDOR_TRADES,
  WING_LABEL,
  addTicket,
  applyWaterLog,
  consumableCatalog,
  createTicket,
  emptyVault,
  exportVaultJson,
  groupByRoom,
  interpretWaterCheck,
  isHidden,
  loadVault,
  projectVault,
  readiness,
  readinessBoard,
  reorderAlerts,
  saveVault,
  setCheckStatus,
  setOnHand,
  spaAmenitiesFor,
  ticketReadyToClose,
  ticketsInScopes,
  updateTicket,
  visibleHouses,
  visibleScopes,
  type CheckStatus,
  type ConsumableSpec,
  type MaintenanceTicket,
  type RiverWing,
  type SpaAmenity,
  type SpaSanitizer,
  type TicketPriority,
  type TicketStatus,
  type TurnoverHouseId,
  type TurnoverVaultState,
  type VendorTrade,
  type WaterCheckRefusal,
} from '../lib/turnover-vault';

type HouseFilter = TurnoverHouseId | 'all';
type WingFilter = RiverWing | 'all';

const chipIdle = 'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn = 'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field =
  'w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)] outline-none';

function readInitial(hideLindon: boolean): TurnoverVaultState {
  if (typeof window === 'undefined') return projectVault(emptyVault(), { hideLindon });
  return loadVault(window.localStorage, { hideLindon });
}

function scopeLabel(house: TurnoverHouseId, wing: RiverWing): string {
  if (house !== 'river') return HOUSE_LABEL[house];
  return `${HOUSE_LABEL[house]} · ${WING_LABEL[wing]}`;
}

function onHandFor(state: TurnoverVaultState, spec: ConsumableSpec): number {
  const found = state.counts.find((row) => row.kind === spec.kind && row.house === spec.house && row.wing === spec.wing);
  return found ? found.onHand : 0;
}

function refusalCopy(reason: WaterCheckRefusal): string {
  if (reason === 'no_sauna') return 'This scope has no sauna, so that check was not saved.';
  if (reason === 'no_hot_tub') return 'This scope has no hot tub, so that water check was not saved.';
  if (reason === 'chemistry_not_applicable') return 'The barrel sauna is dry heat. Leave water chemistry off that log.';
  if (reason === 'invalid_temp') return 'Enter a temperature in the measurable range.';
  return 'That house is not on this desk.';
}

function downloadJson(json: string) {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'turnover-vault.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function TurnoverVaultDesk({ hideLindon = false }: { hideLindon?: boolean }) {
  const [state, setState] = useState<TurnoverVaultState>(() => readInitial(hideLindon));
  const [houseFilter, setHouseFilter] = useState<HouseFilter>('all');
  const [wingFilter, setWingFilter] = useState<WingFilter>('all');
  const [picked, setPicked] = useState<{ house: TurnoverHouseId; wing: RiverWing }>({ house: 'river', wing: 'whole' });
  const [showClosed, setShowClosed] = useState(false);
  const [notice, setNotice] = useState('');
  const hideRef = useRef(hideLindon);

  const view = useMemo(() => projectVault(state, { hideLindon }), [state, hideLindon]);
  const wingQuery: WingFilter = houseFilter === 'ranch' || houseFilter === 'lindon' ? 'all' : wingFilter;
  const scopes = useMemo(
    () => visibleScopes({ hideLindon, house: houseFilter, wing: wingQuery }),
    [hideLindon, houseFilter, wingQuery],
  );
  const focus = scopes.find((scope) => scope.house === picked.house && scope.wing === picked.wing) ?? scopes[0] ?? null;
  const board = useMemo(
    () => readinessBoard(view.checks, { hideLindon, house: houseFilter, wing: wingQuery }),
    [view.checks, hideLindon, houseFilter, wingQuery],
  );
  const alerts = useMemo(
    () => reorderAlerts(view.counts, { hideLindon, house: houseFilter, wing: wingQuery }),
    [view.counts, hideLindon, houseFilter, wingQuery],
  );
  const report = focus ? readiness(view.checks, focus.house, focus.wing, { hideLindon }) : null;
  const openReport = report && !isHidden(report) ? report : null;
  const rooms = openReport ? groupByRoom(openReport.items) : [];
  const specs = focus ? consumableCatalog({ hideLindon, house: focus.house, wing: focus.wing }) : [];
  const tickets = ticketsInScopes(view.tickets, scopes).filter((ticket) => showClosed || ticket.status !== 'closed');

  useEffect(() => {
    if (hideLindon && houseFilter === 'lindon') setHouseFilter('all');
  }, [hideLindon, houseFilter]);

  useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    setState(readInitial(hideLindon));
  }, [hideLindon]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    saveVault(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  function mark(itemId: string, status: CheckStatus | 'clear') {
    setState((current) => setCheckStatus(current, itemId, status, new Date().toISOString(), { hideLindon }));
  }

  function exportJson() {
    downloadJson(exportVaultJson(view, { hideLindon }));
    setNotice('Exported the turnover vault for this desk.');
  }

  return (
    <section
      data-bot="turnover-vault-desk"
      className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Turnover inspection"
    >
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Turnover studio</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Inspection, spa log, and maintenance</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
            Room-by-room readiness before check-in, hot tub and sauna logs, consumables under par, and vendor dispatch.
          </p>
        </div>
        <button type="button" data-bot="turnover-export" onClick={exportJson} className={`${chipOn} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Export JSON
        </button>
      </header>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
        <button type="button" data-bot="turnover-house-all" aria-pressed={houseFilter === 'all'} className={houseFilter === 'all' ? chipOn : chipIdle} onClick={() => setHouseFilter('all')}>
          All houses
        </button>
        {visibleHouses(hideLindon).map((house) => (
          <button
            key={house}
            type="button"
            data-bot={`turnover-house-${house}`}
            aria-pressed={houseFilter === house}
            className={houseFilter === house ? chipOn : chipIdle}
            onClick={() => setHouseFilter(house)}
          >
            {HOUSE_LABEL[house]}
          </button>
        ))}
      </div>

      {houseFilter === 'all' || houseFilter === 'river' ? (
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="River wing">
          <button type="button" data-bot="turnover-wing-all" aria-pressed={wingFilter === 'all'} className={wingFilter === 'all' ? chipOn : chipIdle} onClick={() => setWingFilter('all')}>
            All wings
          </button>
          {(['whole', 'main', 'rec', 'garage'] as const).map((wing) => (
            <button
              key={wing}
              type="button"
              data-bot={`turnover-wing-${wing}`}
              aria-pressed={wingFilter === wing}
              className={wingFilter === wing ? chipOn : chipIdle}
              onClick={() => setWingFilter(wing)}
            >
              {WING_LABEL[wing]}
            </button>
          ))}
        </div>
      ) : null}

      {notice ? (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]" role="status">
          {notice}
        </p>
      ) : null}

      {alerts.length > 0 ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-[var(--uml-gold)]" data-bot="turnover-reorder-count" role="status">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {alerts.length} consumable {alerts.length === 1 ? 'line is' : 'lines are'} under par.
        </p>
      ) : (
        <p className="mt-4 text-sm text-[var(--uml-glacier)]">Consumables in this view are at par.</p>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {board.map((card) => {
          const selected = focus?.house === card.house && focus.wing === card.wing;
          return (
            <button
              key={`${card.house}-${card.wing}`}
              type="button"
              data-bot={`turnover-score-${card.house}-${card.wing}`}
              aria-pressed={selected}
              onClick={() => setPicked({ house: card.house, wing: card.wing })}
              className={`rounded-2xl border bg-[var(--uml-card)] p-4 text-left ${selected ? 'border-[var(--uml-gold)]' : 'border-[var(--uml-line)]'}`}
            >
              <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{scopeLabel(card.house, card.wing)}</p>
              <p className={`mt-2 font-display text-4xl ${card.readyForCheckIn ? 'text-[var(--uml-glacier)]' : 'text-[var(--uml-gold)]'}`}>{card.score}</p>
              <p className="mt-1 text-xs text-[var(--uml-muted)]">
                {card.readyForCheckIn ? 'Critical checks passed' : `${card.missingCritical.length} critical still open`} · {card.passed}/{card.total} checks
              </p>
            </button>
          );
        })}
      </div>

      {openReport && focus ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)]">
          <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4">
            <div className="flex items-center gap-2 text-[var(--uml-gold)]">
              <Lock className="h-4 w-4" aria-hidden="true" />
              <h3 className="text-sm uppercase tracking-[0.16em]">Readiness · {scopeLabel(focus.house, focus.wing)}</h3>
            </div>
            <div className="mt-4 space-y-4">
              {rooms.map((group) => (
                <div key={group.room}>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{group.room}</p>
                  <ul className="mt-2 space-y-2">
                    {group.items.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--uml-line)] px-3 py-2" data-bot={`turnover-check-${item.id}`}>
                        <div>
                          <p className="text-sm text-[var(--uml-ink)]">{item.label}</p>
                          <p className="text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                            {item.critical ? 'Critical' : 'Standard'} · {item.status === 'pending' ? 'Not checked' : item.status === 'pass' ? 'Pass' : 'Fail'}
                          </p>
                        </div>
                        <div className="flex gap-1">
                          <button type="button" className={item.status === 'pass' ? chipOn : chipIdle} onClick={() => mark(item.id, 'pass')}>
                            Pass
                          </button>
                          <button type="button" className={item.status === 'fail' ? chipOn : chipIdle} onClick={() => mark(item.id, 'fail')}>
                            Fail
                          </button>
                          <button type="button" className={chipIdle} onClick={() => mark(item.id, 'clear')}>
                            Clear
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-6">
            <SpaLogForm
              key={`${focus.house}-${focus.wing}`}
              house={focus.house}
              wing={focus.wing}
              logs={view.waterLogs.filter((log) => log.house === focus.house && log.wing === focus.wing)}
              onNotice={setNotice}
              onSave={(log) => setState((current) => applyWaterLog(current, log, { hideLindon }))}
            />
            <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4">
              <h3 className="text-sm uppercase tracking-[0.16em] text-[var(--uml-gold)]">Consumables</h3>
              <ul className="mt-3 space-y-3">
                {specs.map((spec) => {
                  const onHand = onHandFor(view, spec);
                  const low = onHand < spec.par;
                  return (
                    <li key={`${spec.kind}-${spec.wing}`} className="grid grid-cols-[1fr_5.5rem] items-center gap-3">
                      <label className="text-sm text-[var(--uml-ink)]" htmlFor={`turnover-count-${spec.kind}-${spec.house}-${spec.wing}`}>
                        {spec.label}
                        <span className={`mt-0.5 block text-[11px] uppercase tracking-[0.14em] ${low ? 'text-[var(--uml-gold)]' : 'text-[var(--uml-muted)]'}`}>
                          Par {spec.par} {spec.unit}
                          {low ? ` · short ${spec.par - onHand}` : ''}
                        </span>
                      </label>
                      <input
                        id={`turnover-count-${spec.kind}-${spec.house}-${spec.wing}`}
                        data-bot={`turnover-count-${spec.kind}-${spec.house}-${spec.wing}`}
                        className={field}
                        type="number"
                        min={0}
                        max={9999}
                        value={onHand}
                        onChange={(event) => {
                          const onHandNext = Number(event.target.value);
                          setState((current) =>
                            setOnHand(current, { kind: spec.kind, house: spec.house, wing: spec.wing, onHand: onHandNext }, { hideLindon }),
                          );
                        }}
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      ) : (
        <p className="mt-6 text-sm text-[var(--uml-muted)]">Choose a house on this desk.</p>
      )}

      <div className="mt-6 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm uppercase tracking-[0.16em] text-[var(--uml-gold)]">Maintenance tickets</h3>
          <button type="button" className={showClosed ? chipOn : chipIdle} aria-pressed={showClosed} onClick={() => setShowClosed((value) => !value)}>
            {showClosed ? 'Showing closed' : 'Show closed'}
          </button>
        </div>
        {focus ? (
          <TicketForm
            key={`${focus.house}-${focus.wing}`}
            house={focus.house}
            wing={focus.wing}
            hideLindon={hideLindon}
            onNotice={setNotice}
            onCreate={(ticket) => setState((current) => addTicket(current, ticket, { hideLindon }))}
          />
        ) : null}
        <ul className="mt-4 space-y-3">
          {tickets.length === 0 ? <li className="text-sm text-[var(--uml-muted)]">No maintenance tickets in this view.</li> : null}
          {tickets.map((ticket) => (
            <TicketCard
              key={ticket.id}
              ticket={ticket}
              onStatus={(status) => setState((current) => updateTicket(current, ticket.id, { status }, { hideLindon }))}
              onStep={(stepId) => setState((current) => updateTicket(current, ticket.id, { stepId }, { hideLindon }))}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}

function SpaLogForm({
  house,
  wing,
  logs,
  onNotice,
  onSave,
}: {
  house: TurnoverHouseId;
  wing: RiverWing;
  logs: TurnoverVaultState['waterLogs'];
  onNotice: (message: string) => void;
  onSave: (log: TurnoverVaultState['waterLogs'][number]) => void;
}) {
  const amenities = spaAmenitiesFor(house, wing);
  const [amenity, setAmenity] = useState<SpaAmenity>(amenities[0] ?? 'hot_tub');
  const [tempF, setTempF] = useState('');
  const [ph, setPh] = useState('');
  const [sanitizer, setSanitizer] = useState<SpaSanitizer>('bromine');
  const [ppm, setPpm] = useState('');
  const [note, setNote] = useState('');
  const active = amenities.includes(amenity) ? amenity : amenities[0];

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!active) return;
    const temp = Number(tempF);
    const result = interpretWaterCheck({
      house,
      wing,
      amenity: active,
      tempF: temp,
      ph: active === 'hot_tub' && ph.trim() ? Number(ph) : null,
      sanitizer: active === 'hot_tub' ? sanitizer : null,
      sanitizerPpm: active === 'hot_tub' && ppm.trim() ? Number(ppm) : null,
      note,
    });
    if (!result.ok) {
      onNotice(refusalCopy(result.reason));
      return;
    }
    onSave(result.log);
    onNotice(result.log.ok ? 'Spa check is in the guest range.' : 'Spa check saved. It is outside the guest range.');
    setTempF('');
    setPh('');
    setPpm('');
    setNote('');
  }

  const latest = [...logs].reverse().slice(0, 3);

  return (
    <form onSubmit={submit} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4" data-bot="turnover-spa-form">
      <div className="flex items-center gap-2 text-[var(--uml-gold)]">
        {active === 'sauna' ? <Thermometer className="h-4 w-4" aria-hidden="true" /> : <Droplets className="h-4 w-4" aria-hidden="true" />}
        <h3 className="text-sm uppercase tracking-[0.16em]">Hot tub and sauna</h3>
      </div>
      {amenities.length === 0 || !active ? (
        <p className="mt-3 text-sm text-[var(--uml-muted)]">This scope has no hot tub or sauna check.</p>
      ) : (
        <div className="mt-3 space-y-3">
          <label className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Amenity
            <select data-bot="turnover-spa-amenity" className={`${field} mt-1`} value={active} onChange={(event) => setAmenity(event.target.value as SpaAmenity)}>
              {amenities.map((option) => (
                <option key={option} value={option}>
                  {option === 'hot_tub' ? 'Hot tub' : 'Barrel sauna'}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Temperature °F
            <input data-bot="turnover-spa-temp" className={`${field} mt-1`} inputMode="decimal" value={tempF} onChange={(event) => setTempF(event.target.value)} required />
            <span className="mt-1 block normal-case tracking-normal text-[var(--uml-muted)]">
              {active === 'hot_tub'
                ? `Guest range ${HOT_TUB_TEMP_F.min}–${HOT_TUB_TEMP_F.max}°F`
                : `Guest range ${SAUNA_TEMP_F.min}–${SAUNA_TEMP_F.max}°F`}
            </span>
          </label>
          {active === 'hot_tub' ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                pH
                <input data-bot="turnover-spa-ph" className={`${field} mt-1`} inputMode="decimal" value={ph} onChange={(event) => setPh(event.target.value)} />
                <span className="mt-1 block normal-case tracking-normal">{HOT_TUB_PH.min}–{HOT_TUB_PH.max}</span>
              </label>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                Sanitizer
                <select data-bot="turnover-spa-sanitizer" className={`${field} mt-1`} value={sanitizer} onChange={(event) => setSanitizer(event.target.value as SpaSanitizer)}>
                  <option value="bromine">Bromine</option>
                  <option value="chlorine">Chlorine</option>
                </select>
              </label>
              <label className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                ppm
                <input data-bot="turnover-spa-ppm" className={`${field} mt-1`} inputMode="decimal" value={ppm} onChange={(event) => setPpm(event.target.value)} />
                <span className="mt-1 block normal-case tracking-normal">{SPA_SANITIZER_PPM.min}–{SPA_SANITIZER_PPM.max}</span>
              </label>
            </div>
          ) : null}
          <label className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Note
            <input data-bot="turnover-spa-note" className={`${field} mt-1`} value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <button type="submit" data-bot="turnover-spa-save" className={chipOn}>
            Save water check
          </button>
        </div>
      )}
      {latest.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {latest.map((log) => (
            <li key={log.id} className="text-xs text-[var(--uml-muted)]">
              <CheckCircle2 className={`mr-1 inline h-3.5 w-3.5 ${log.ok ? 'text-[var(--uml-glacier)]' : 'text-[var(--uml-gold)]'}`} aria-hidden="true" />
              {log.amenity === 'hot_tub' ? 'Hot tub' : 'Sauna'} {log.tempF}°F · {log.ok ? 'In range' : 'Out of range'}
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}

function TicketForm({
  house,
  wing,
  hideLindon,
  onNotice,
  onCreate,
}: {
  house: TurnoverHouseId;
  wing: RiverWing;
  hideLindon: boolean;
  onNotice: (message: string) => void;
  onCreate: (ticket: MaintenanceTicket) => void;
}) {
  const [title, setTitle] = useState('');
  const [room, setRoom] = useState('');
  const [detail, setDetail] = useState('');
  const [priority, setPriority] = useState<TicketPriority>('P1_guest_impact');
  const [trade, setTrade] = useState<VendorTrade>('general');

  function submit(event: FormEvent) {
    event.preventDefault();
    const result = createTicket({ house, wing, priority, trade, room, title, detail }, { hideLindon });
    if (!result.ok) {
      onNotice(result.reason === 'hidden' ? 'That house is not on this desk.' : 'Add a title before opening a ticket.');
      return;
    }
    onCreate(result.ticket);
    setTitle('');
    setRoom('');
    setDetail('');
    onNotice(`Opened ${PRIORITY_LABEL[result.ticket.priority]} on ${scopeLabel(result.ticket.house, result.ticket.wing)}.`);
  }

  return (
    <form onSubmit={submit} className="mt-4 grid gap-3 md:grid-cols-2" data-bot="turnover-ticket-form">
      <p className="md:col-span-2 text-xs text-[var(--uml-muted)]">Filing on {scopeLabel(house, wing)}</p>
      <label className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)] md:col-span-2">
        Title
        <input data-bot="turnover-ticket-title" className={`${field} mt-1`} value={title} onChange={(event) => setTitle(event.target.value)} required />
      </label>
      <label className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        Room
        <input data-bot="turnover-ticket-room" className={`${field} mt-1`} value={room} onChange={(event) => setRoom(event.target.value)} />
      </label>
      <label className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        Priority
        <select data-bot="turnover-ticket-priority" className={`${field} mt-1`} value={priority} onChange={(event) => setPriority(event.target.value as TicketPriority)}>
          {TICKET_PRIORITIES.map((item) => (
            <option key={item} value={item}>
              {PRIORITY_LABEL[item]}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
        Trade
        <select data-bot="turnover-ticket-trade" className={`${field} mt-1`} value={trade} onChange={(event) => setTrade(event.target.value as VendorTrade)}>
          {VENDOR_TRADES.map((item) => (
            <option key={item} value={item}>
              {TRADE_LABEL[item]}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-[11px] uppercase tracking-[0.14em] text-[var(--uml-muted)] md:col-span-2">
        Detail
        <input data-bot="turnover-ticket-detail" className={`${field} mt-1`} value={detail} onChange={(event) => setDetail(event.target.value)} />
      </label>
      <div>
        <button type="submit" data-bot="turnover-ticket-save" className={chipOn}>
          Open ticket
        </button>
      </div>
    </form>
  );
}

function TicketCard({
  ticket,
  onStatus,
  onStep,
}: {
  ticket: MaintenanceTicket;
  onStatus: (status: TicketStatus) => void;
  onStep: (stepId: string) => void;
}) {
  const tone =
    ticket.priority === 'P0_safety'
      ? 'border-[var(--uml-gold)] text-[var(--uml-gold)]'
      : ticket.priority === 'P1_guest_impact'
        ? 'border-[var(--uml-glacier)] text-[var(--uml-glacier)]'
        : 'border-[var(--uml-line)] text-[var(--uml-muted)]';
  const canClose = ticketReadyToClose(ticket);

  return (
    <li className="rounded-xl border border-[var(--uml-line)] p-3" data-bot={`turnover-ticket-${ticket.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] ${tone}`}>{PRIORITY_LABEL[ticket.priority]}</p>
          <p className="mt-2 text-sm text-[var(--uml-ink)]">{ticket.title}</p>
          <p className="text-xs text-[var(--uml-muted)]">
            {scopeLabel(ticket.house, ticket.wing)} · {ticket.room} · {TRADE_LABEL[ticket.trade]} · {STATUS_LABEL[ticket.status]}
          </p>
          {ticket.detail ? <p className="mt-1 text-sm text-[var(--uml-muted)]">{ticket.detail}</p> : null}
        </div>
        <div className="flex flex-wrap gap-1">
          {(['triaged', 'dispatched', 'closed'] as const).map((status) => (
            <button
              key={status}
              type="button"
              data-bot={`turnover-ticket-${status}-${ticket.id}`}
              className={ticket.status === status ? chipOn : chipIdle}
              disabled={status === 'closed' && !canClose}
              onClick={() => onStatus(status)}
            >
              {STATUS_LABEL[status]}
            </button>
          ))}
        </div>
      </div>
      <ul className="mt-3 space-y-1">
        {ticket.dispatch.map((step) => (
          <li key={step.id}>
            <label className="flex items-start gap-2 text-sm text-[var(--uml-ink)]">
              <input
                type="checkbox"
                data-bot={`turnover-dispatch-${ticket.id}-${step.id}`}
                checked={step.done}
                onChange={() => onStep(step.id)}
              />
              <span>{step.label}</span>
            </label>
          </li>
        ))}
      </ul>
      {!canClose ? <p className="mt-2 text-xs text-[var(--uml-gold)]">Safety tickets stay open until every dispatch step is done.</p> : null}
    </li>
  );
}
