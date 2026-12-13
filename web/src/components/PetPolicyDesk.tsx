/**
 * Side 1 owner desk for pet-stay screening, owner-entered fees, and post-checkout allergen reset.
 *
 * River, Ranch, and the third house each keep their own containment rules.
 * The stay ledger starts empty. A partner session passes `hideLindon` and never
 * sees the third house. Persists through savePetPolicyDesk at uml-pet-policy-desk-v1.
 */
import * as React from 'react';
import type { Reservation } from '../lib/api';
import { Copy, Download, RotateCcw } from 'lucide-react';
import {
  ADA_SERVICE_ANIMAL_NOTICE,
  PET_ANIMAL_KINDS,
  PET_HOUSE_RULES,
  PET_POLICY_STORAGE_KEY,
  advancePetStay,
  completePetReset,
  deletePetStay,
  exportPetCsv,
  exportPetJson,
  formatPetTurnoverAlert,
  listPetReservationPicks,
  listPetStays,
  loadPetPolicyDesk,
  logPetStay,
  petDeskLead,
  petRefusalMessage,
  requiredPetReset,
  resetVisiblePetStays,
  resolvePetToday,
  savePetPolicyDesk,
  setPetChecklist,
  starterPetPolicyState,
  summarizePetStays,
  visiblePetHouses,
  type ListedPetStay,
  type PetAnimalKind,
  type PetHouseId,
  type PetPolicyState,
  type PetResetId,
} from '../lib/pet-policy-desk';

export type PetPolicyDeskProps = {
  reservations?: Reservation[];
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="pet-policy-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="pet-policy-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
[data-bot="pet-policy-desk"] button,
[data-bot="pet-policy-desk"] input,
[data-bot="pet-policy-desk"] select,
[data-bot="pet-policy-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="pet-policy-desk"] *,
  [data-bot="pet-policy-desk"] *::before,
  [data-bot="pet-policy-desk"] *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]';
const actionBtn =
  'inline-flex items-center gap-2 rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-ink)]';

type HouseFilter = PetHouseId | 'all';

type Draft = {
  house: PetHouseId;
  animalKind: PetAnimalKind;
  fee: string;
  reservationId: string;
  bookingRef: string;
  guestRef: string;
  petRef: string;
  checkIn: string;
  checkOut: string;
  notes: string;
};

function blankDraft(hideLindon: boolean): Draft {
  return {
    house: visiblePetHouses(hideLindon)[0] ?? 'river',
    animalKind: 'pet',
    fee: '',
    reservationId: '',
    bookingRef: '',
    guestRef: '',
    petRef: '',
    checkIn: '',
    checkOut: '',
    notes: '',
  };
}

function readInitial(hideLindon: boolean): PetPolicyState {
  if (typeof window === 'undefined') return starterPetPolicyState();
  try {
    return loadPetPolicyDesk(window.localStorage, { hideLindon });
  } catch {
    return starterPetPolicyState();
  }
}

function parseFee(raw: string): number | null | 'bad' {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return 'bad';
  const value = Number(trimmed);
  if (!Number.isFinite(value)) return 'bad';
  return value;
}

function download(filename: string, mime: string, body: string) {
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function StayRow({
  stay,
  onAdvance,
  onToggle,
  onClear,
  onDelete,
}: {
  stay: ListedPetStay;
  onAdvance: (id: string) => void;
  onToggle: (id: string, key: PetResetId, done: boolean) => void;
  onClear: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const dates = stay.checkIn && stay.checkOut ? `${stay.checkIn} to ${stay.checkOut}` : 'Dates not recorded';
  return (
    <article
      data-bot="pet-stay-row"
      data-stay-id={stay.id}
      data-house={stay.house}
      data-status={stay.status}
      className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-2xl">{stay.houseLabel}</h3>
          <p className="mt-1 text-sm text-[var(--uml-muted)]">
            {stay.statusLabel} · {stay.animalLabel} · {dates}
          </p>
        </div>
        <p className="text-sm text-[var(--uml-ink)]" data-bot="pet-stay-fee">
          Fee: {stay.feeLabel}
        </p>
      </div>
      <dl className="mt-3 grid gap-1 text-sm text-[var(--uml-ink)]">
        {stay.bookingRef ? (
          <div>
            <dt className="inline text-[var(--uml-muted)]">Booking ref </dt>
            <dd className="inline">{stay.bookingRef}</dd>
          </div>
        ) : null}
        {stay.guestRef ? (
          <div>
            <dt className="inline text-[var(--uml-muted)]">Guest ref </dt>
            <dd className="inline">{stay.guestRef}</dd>
          </div>
        ) : null}
        {stay.petRef ? (
          <div>
            <dt className="inline text-[var(--uml-muted)]">Pet ref </dt>
            <dd className="inline">{stay.petRef}</dd>
          </div>
        ) : null}
        {stay.notes ? <p className="text-[var(--uml-muted)]">{stay.notes}</p> : null}
      </dl>
      {stay.status === 'post_clean_pending' || stay.status === 'cleared' ? (
        <ul className="mt-3 flex flex-wrap gap-2" data-bot="pet-stay-checklist">
          {stay.reset.map((item) => {
            const done = stay.checklist[item.id] === true;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={done ? chipOn : chipIdle}
                  data-check={item.id}
                  aria-pressed={done}
                  disabled={stay.status !== 'post_clean_pending'}
                  onClick={() => onToggle(stay.id, item.id, !done)}
                >
                  {item.label}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        {stay.status === 'pending_screening' ? (
          <button type="button" className={actionBtn} onClick={() => onAdvance(stay.id)}>
            Approve screening
          </button>
        ) : null}
        {stay.status === 'approved' ? (
          <button type="button" className={actionBtn} onClick={() => onAdvance(stay.id)}>
            Start post-checkout reset
          </button>
        ) : null}
        {stay.status === 'post_clean_pending' ? (
          <button type="button" className={actionBtn} disabled={!stay.resetComplete} onClick={() => onClear(stay.id)}>
            Mark cleared
          </button>
        ) : null}
        <button type="button" className={actionBtn} onClick={() => onDelete(stay.id)}>
          Remove
        </button>
      </div>
    </article>
  );
}

export function PetPolicyDesk({
  reservations = [],
  hideLindon = false,
  todayIso,
}: PetPolicyDeskProps) {
  const today = React.useMemo(() => resolvePetToday(todayIso), [todayIso]);
  const [state, setState] = React.useState<PetPolicyState>(() => readInitial(hideLindon));
  const [house, setHouse] = React.useState<HouseFilter>('all');
  const [draft, setDraft] = React.useState<Draft>(() => blankDraft(hideLindon));
  const [notice, setNotice] = React.useState('');
  const [copied, setCopied] = React.useState(false);
  const briefRef = React.useRef<HTMLTextAreaElement | null>(null);
  const hideRef = React.useRef(hideLindon);
  const skipSave = React.useRef(false);
  const houses = visiblePetHouses(hideLindon);
  const activeHouse: HouseFilter = hideLindon && house === 'lindon' ? 'all' : house;
  const rules = PET_HOUSE_RULES.filter((rule) => houses.includes(rule.house));
  const screenQuery = React.useMemo(
    () => ({ hideLindon, todayIso: today, house: activeHouse }),
    [hideLindon, today, activeHouse],
  );
  const auditQuery = React.useMemo(() => ({ hideLindon, todayIso: today }), [hideLindon, today]);
  const summary = React.useMemo(() => summarizePetStays(state, auditQuery), [state, auditQuery]);
  const stays = React.useMemo(() => listPetStays(state, screenQuery), [state, screenQuery]);
  const picks = React.useMemo(
    () => listPetReservationPicks(reservations, { hideLindon, todayIso: today }),
    [reservations, hideLindon, today],
  );
  const brief = React.useMemo(() => formatPetTurnoverAlert(state, auditQuery), [state, auditQuery]);
  const writeOpts = React.useMemo(
    () => ({ hideLindon, todayIso: today, reservations }),
    [hideLindon, today, reservations],
  );

  React.useEffect(() => {
    setCopied(false);
  }, [brief]);

  React.useEffect(() => {
    if (!copied || typeof window === 'undefined') return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  React.useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    skipSave.current = true;
    setState(readInitial(hideLindon));
    setHouse('all');
    setDraft(blankDraft(hideLindon));
    setNotice('');
  }, [hideLindon]);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    savePetPolicyDesk(window.localStorage, state, { hideLindon, todayIso: today });
  }, [state, hideLindon, today]);

  function onAdvance(id: string) {
    const result = advancePetStay(state, id, writeOpts);
    if (!result.ok) {
      setNotice(petRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Status updated.');
  }

  function onToggle(id: string, key: PetResetId, done: boolean) {
    const result = setPetChecklist(state, id, key, done, writeOpts);
    if (!result.ok) {
      setNotice(petRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice(done ? 'Reset item marked done.' : 'Reset item cleared.');
  }

  function onClear(id: string) {
    const result = completePetReset(state, id, writeOpts);
    if (!result.ok) {
      setNotice(petRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Post-checkout reset cleared.');
  }

  function onDelete(id: string) {
    const result = deletePetStay(state, id, writeOpts);
    if (!result.ok) {
      setNotice(petRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setNotice('Pet stay removed.');
  }

  function onPick(reservationId: string) {
    const pick = picks.find((row) => row.reservationId === reservationId);
    if (!pick) {
      setDraft((current) => ({ ...current, reservationId: '' }));
      return;
    }
    setDraft((current) => ({
      ...current,
      reservationId: pick.reservationId,
      house: pick.house,
      checkIn: pick.checkIn,
      checkOut: pick.checkOut,
      guestRef: pick.guestRef,
      bookingRef: current.bookingRef.length >= 2 ? current.bookingRef : pick.reservationId,
    }));
  }

  function onAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.animalKind === 'service_animal' && draft.fee.trim()) {
      setNotice(petRefusalMessage('service_fee'));
      return;
    }
    const feeUsd = parseFee(draft.fee);
    if (feeUsd === 'bad') {
      setNotice(petRefusalMessage('invalid'));
      return;
    }
    const result = logPetStay(
      state,
      {
        house: draft.house,
        animalKind: draft.animalKind,
        feeUsd: draft.animalKind === 'service_animal' ? null : feeUsd,
        reservationId: draft.reservationId || null,
        bookingRef: draft.bookingRef,
        guestRef: draft.guestRef,
        petRef: draft.petRef,
        checkIn: draft.checkIn,
        checkOut: draft.checkOut,
        notes: draft.notes,
      },
      writeOpts,
    );
    if (!result.ok) {
      setNotice(petRefusalMessage(result.reason));
      return;
    }
    setState(result.state);
    setDraft({ ...blankDraft(hideLindon), house: draft.house, animalKind: draft.animalKind });
    setNotice('Pet stay logged for screening.');
  }

  function onReset() {
    setState(resetVisiblePetStays(state, { hideLindon, todayIso: today }));
    setNotice('Visible pet stays reset.');
  }

  function exportCsv() {
    download(`uml-pet-policy-desk-${today}.csv`, 'text/csv;charset=utf-8', exportPetCsv(state, auditQuery));
  }

  function exportJson() {
    download(`uml-pet-policy-desk-${today}.json`, 'application/json;charset=utf-8', exportPetJson(state, auditQuery));
  }

  async function copyAlert() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      setNotice('Housekeeper alert copied.');
    } catch {
      const node = briefRef.current;
      node?.focus();
      node?.select();
      let fallback = false;
      try {
        fallback = document.execCommand('copy');
      } catch {
        fallback = false;
      }
      setCopied(fallback);
      setNotice(fallback ? 'Housekeeper alert copied.' : 'Clipboard was blocked. The alert is selected in the box.');
    }
  }

  return (
    <section
      className="mx-auto w-full max-w-5xl rounded-3xl p-6 sm:p-8"
      data-bot="pet-policy-desk"
      data-storage-key={PET_POLICY_STORAGE_KEY}
      data-partner-view={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-houses={houses.join(',')}
      aria-label="Pet policy desk"
    >
      <style>{DESK_CSS}</style>
      <header>
        <p className="uml-kicker">Owner desk</p>
        <h2 className="font-display mt-2 text-4xl">Pet-stay policy and turnover</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{petDeskLead(hideLindon)}</p>
      </header>

      <p
        data-bot="pet-ada-notice"
        role="note"
        className="mt-4 rounded-2xl border border-[var(--uml-gold)] bg-[var(--uml-bg)] px-4 py-3 text-sm leading-6"
      >
        {ADA_SERVICE_ANIMAL_NOTICE}
      </p>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5" data-bot="pet-kpis" aria-label="Pet stay summary">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="pet-kpi-total" data-count={summary.total}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Pet stays</p>
          <p className="uml-num mt-1 text-3xl">{summary.total}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="pet-kpi-pending" data-count={summary.pendingScreening}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Pending screening</p>
          <p className="uml-num mt-1 text-3xl">{summary.pendingScreening}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="pet-kpi-approved" data-count={summary.approved}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Approved</p>
          <p className="uml-num mt-1 text-3xl">{summary.approved}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="pet-kpi-post-clean" data-count={summary.postCleanPending}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Post-clean pending</p>
          <p className="uml-num mt-1 text-3xl">{summary.postCleanPending}</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3" data-bot="pet-kpi-cleared" data-count={summary.cleared}>
          <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Cleared</p>
          <p className="uml-num mt-1 text-3xl">{summary.cleared}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2" data-bot="pet-house-tabs" role="group" aria-label="House">
        <button type="button" data-bot="pet-house-all" className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouse('all')}>
          All
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`pet-house-${id}`}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => setHouse(id)}
          >
            {PET_HOUSE_RULES.find((rule) => rule.house === id)?.chip}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3" data-bot="pet-house-rules">
        {rules.map((rule) => (
          <article
            key={rule.house}
            data-bot={`pet-rule-${rule.house}`}
            data-house={rule.house}
            data-fenced-yard={rule.hasFencedYard ? 'yes' : 'no'}
            data-hot-tub={rule.hasHotTub ? 'yes' : 'no'}
            data-barrel-sauna={rule.hasBarrelSauna ? 'yes' : 'no'}
            className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
          >
            <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{rule.setting}</p>
            <h3 className="font-display mt-1 text-2xl">{rule.label}</h3>
            <p className="mt-3 text-sm leading-6">{rule.containment}</p>
            <p className="mt-2 text-sm leading-6">{rule.pawStation}</p>
            {rule.waterRule ? <p className="mt-2 text-sm leading-6">{rule.waterRule}</p> : null}
            <p className="mt-2 text-sm leading-6">{rule.turnover}</p>
            <ul className="mt-3 grid gap-1 text-sm" data-bot={`pet-reset-template-${rule.house}`}>
              {requiredPetReset(rule.house).map((item) => (
                <li key={item.id} data-check={item.id}>
                  {item.label}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <form data-bot="pet-stay-form" className="mt-6 grid gap-3 rounded-2xl border border-[var(--uml-line)] p-4" onSubmit={onAdd} autoComplete="off">
        <h3 className="font-display text-2xl">Log a pet stay</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            House
            <select
              data-bot="pet-house-select"
              className={field}
              value={draft.house}
              disabled={draft.reservationId !== ''}
              onChange={(event) => setDraft({ ...draft, house: event.target.value as PetHouseId })}
            >
              {houses.map((id) => (
                <option key={id} value={id}>
                  {PET_HOUSE_RULES.find((rule) => rule.house === id)?.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Animal
            <select
              data-bot="pet-animal-kind"
              className={field}
              value={draft.animalKind}
              onChange={(event) => {
                const animalKind = event.target.value as PetAnimalKind;
                setDraft({ ...draft, animalKind, fee: animalKind === 'service_animal' ? '' : draft.fee });
              }}
            >
              {PET_ANIMAL_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {kind === 'service_animal' ? 'ADA service animal' : 'Ordinary pet'}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Upcoming confirmed stay
            <select
              data-bot="pet-reservation-picker"
              className={field}
              value={draft.reservationId}
              onChange={(event) => onPick(event.target.value)}
            >
              <option value="">Manual booking reference</option>
              {picks.map((pick) => (
                <option key={pick.reservationId} value={pick.reservationId}>
                  {pick.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Ordinary pet fee, owner entered
            <input
              data-bot="pet-fee-input"
              className={field}
              inputMode="decimal"
              value={draft.fee}
              disabled={draft.animalKind === 'service_animal'}
              onChange={(event) => setDraft({ ...draft, fee: event.target.value })}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Booking reference
            <input
              data-bot="pet-booking-ref"
              className={field}
              value={draft.bookingRef}
              onChange={(event) => setDraft({ ...draft, bookingRef: event.target.value })}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Guest reference
            <input
              data-bot="pet-guest-ref"
              className={field}
              value={draft.guestRef}
              onChange={(event) => setDraft({ ...draft, guestRef: event.target.value })}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Pet reference
            <input
              data-bot="pet-pet-ref"
              className={field}
              value={draft.petRef}
              onChange={(event) => setDraft({ ...draft, petRef: event.target.value })}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Check in
            <input
              data-bot="pet-check-in"
              className={field}
              type="date"
              value={draft.checkIn}
              onChange={(event) => setDraft({ ...draft, checkIn: event.target.value })}
            />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Check out
            <input
              data-bot="pet-check-out"
              className={field}
              type="date"
              value={draft.checkOut}
              onChange={(event) => setDraft({ ...draft, checkOut: event.target.value })}
            />
          </label>
        </div>
        <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Notes
          <textarea
            data-bot="pet-notes"
            className={field}
            rows={3}
            value={draft.notes}
            onChange={(event) => setDraft({ ...draft, notes: event.target.value })}
          />
        </label>
        {picks.length === 0 ? (
          <p data-bot="pet-picker-empty" className="text-sm text-[var(--uml-muted)]">
            No upcoming confirmed stays.
          </p>
        ) : null}
        <button type="submit" data-bot="pet-log-stay" className={actionBtn}>
          Log pet stay
        </button>
      </form>

      <div className="mt-6 grid gap-3" data-bot="pet-stay-list">
        {stays.length === 0 ? (
          <p data-bot="pet-stay-empty" className="text-sm text-[var(--uml-muted)]">
            No pet stays logged.
          </p>
        ) : (
          stays.map((stay) => (
            <StayRow key={stay.id} stay={stay} onAdvance={onAdvance} onToggle={onToggle} onClear={onClear} onDelete={onDelete} />
          ))
        )}
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" className={actionBtn} data-bot="pet-copy-alert" onClick={() => void copyAlert()}>
          <Copy aria-hidden="true" className="h-4 w-4" />
          {copied ? 'Copied' : 'Copy Housekeeper Alert'}
        </button>
        <button type="button" className={actionBtn} data-bot="pet-export-csv" onClick={exportCsv}>
          <Download aria-hidden="true" className="h-4 w-4" />
          Export CSV
        </button>
        <button type="button" className={actionBtn} data-bot="pet-export-json" onClick={exportJson}>
          <Download aria-hidden="true" className="h-4 w-4" />
          Export JSON
        </button>
        <button type="button" className={actionBtn} data-bot="pet-reset-visible" onClick={onReset}>
          <RotateCcw aria-hidden="true" className="h-4 w-4" />
          Reset Visible
        </button>
      </div>
      {notice ? (
        <p data-bot="pet-notice" className="mt-3 text-sm text-[var(--uml-ink)]" role="status">
          {notice}
        </p>
      ) : null}

      <h3 className="font-display mt-6 text-2xl">Housekeeper Pet-Turnover Alert</h3>
      <textarea
        ref={briefRef}
        readOnly
        value={brief}
        data-bot="pet-turnover-alert"
        aria-label="Housekeeper pet-turnover alert"
        className={`${field} min-h-48 font-mono text-xs`}
      />
    </section>
  );
}
