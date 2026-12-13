/**
 * Side 1 owner desk for the five-stage guest messaging cadence.
 *
 * Alpine Pine and Fresh Snow both read `--uml-*` tokens. A partner session
 * passes `hideLindon` and never sees Lindon in the pills, preview, or exports.
 * Entry details typed into a note are removed before they render.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Download, RotateCcw, Snowflake } from 'lucide-react';
import type { Reservation } from '../lib/api';
import { isActiveCalendarStay } from '../lib/calendar-parity';
import { guestDossierHash } from '../lib/bot-nav';
import { denverToday } from '../lib/market/dates';
import {
  CADENCE_HOUSE_PILL,
  CADENCE_SAMPLE_CHECK_IN,
  CADENCE_SAMPLE_CHECK_OUT,
  CADENCE_SAMPLE_GUEST,
  CADENCE_STAGES,
  CADENCE_STAGE_LABEL,
  arrivalHref,
  cadenceCounts,
  cadenceSequenceBrief,
  emptyCadence,
  exportCadenceCsv,
  exportCadenceJson,
  formatStageCopy,
  loadCadence,
  renderCadence,
  resetStage,
  saveCadence,
  setCustomNote,
  setStageEnabled,
  visibleCadenceHouses,
  type CadenceHouseId,
  type CadenceStageId,
  type GuestCadenceState,
} from '../lib/guest-cadence';

export type GuestCadenceDeskProps = {
  hideLindon?: boolean;
  reservations?: Reservation[];
};

const DESK_CSS = `
[data-bot="guest-cadence-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="guest-cadence-desk"] button,
[data-bot="guest-cadence-desk"] textarea,
[data-bot="guest-cadence-desk"] input {
  transition: border-color 160ms ease, background-color 160ms ease, color 160ms ease;
}
[data-bot="guest-cadence-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="guest-cadence-desk"] button,
  [data-bot="guest-cadence-desk"] textarea,
  [data-bot="guest-cadence-desk"] input {
    transition: none;
    animation: none;
  }
}
`;

const chipIdle =
  'uml-focus-ring rounded-full border border-[var(--uml-line)] bg-transparent px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn =
  'uml-focus-ring rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field =
  'uml-focus-ring mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)] outline-none';

function readInitial(hideLindon: boolean): GuestCadenceState {
  if (typeof window === 'undefined') return emptyCadence();
  return loadCadence(window.localStorage, { hideLindon });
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

export function GuestCadenceDesk({ hideLindon = false, reservations = [] }: GuestCadenceDeskProps) {
  const houses = useMemo(() => visibleCadenceHouses(hideLindon), [hideLindon]);
  const [state, setState] = useState<GuestCadenceState>(() => readInitial(hideLindon));
  const [house, setHouse] = useState<CadenceHouseId>(houses[0] ?? 'river');
  const [stage, setStage] = useState<CadenceStageId>('confirmed');
  const [winter, setWinter] = useState(false);
  const [guestFirstName, setGuestFirstName] = useState(CADENCE_SAMPLE_GUEST);
  const [checkIn, setCheckIn] = useState(CADENCE_SAMPLE_CHECK_IN);
  const [checkOut, setCheckOut] = useState(CADENCE_SAMPLE_CHECK_OUT);
  const [notice, setNotice] = useState('');
  const [copyBox, setCopyBox] = useState('');
  const hideRef = useRef(hideLindon);
  const copyRef = useRef<HTMLTextAreaElement | null>(null);
  const pendingSelect = useRef(false);
  const activeHouse: CadenceHouseId = hideLindon && house === 'lindon' ? 'river' : house;
  const [reservationId, setReservationId] = useState('');
  const today = denverToday();
  const stays = reservations.filter((stay) =>
    !hideLindon && stay.propertyId === activeHouse && stay.checkOut > today && isActiveCalendarStay(stay)
  ).sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  const reservation = stays.find((stay) => stay.id === reservationId);
  const preview = useMemo(
    () => ({ hideLindon, house: activeHouse, guestFirstName, checkIn, checkOut, winter, reservation }),
    [hideLindon, activeHouse, guestFirstName, checkIn, checkOut, winter, reservation],
  );
  const messages = useMemo(() => renderCadence(state, preview), [state, preview]);
  const counts = useMemo(() => cadenceCounts(messages), [messages]);
  const current = messages.find((message) => message.stage === stage) ?? messages[0];
  const sequence = useMemo(() => cadenceSequenceBrief(state, preview), [state, preview]);

  useEffect(() => {
    if (!hideLindon || house !== 'lindon') return;
    setHouse('river');
  }, [hideLindon, house]);

  useEffect(() => {
    if (hideRef.current !== hideLindon) {
      hideRef.current = hideLindon;
      setState(readInitial(hideLindon));
      return;
    }
    if (typeof window === 'undefined') return;
    saveCadence(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  useEffect(() => {
    if (!current) return;
    setCopyBox(formatStageCopy(current));
  }, [current]);

  useEffect(() => {
    if (!pendingSelect.current) return;
    pendingSelect.current = false;
    const node = copyRef.current;
    node?.focus();
    node?.select();
  }, [copyBox, notice]);

  async function copyText(text: string, success: string) {
    setCopyBox(text);
    const node = copyRef.current;
    if (node) node.value = text;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      pendingSelect.current = false;
      setNotice(success);
    } catch {
      pendingSelect.current = true;
      setNotice('Clipboard was blocked. The text is selected.');
      node?.focus();
      node?.select();
    }
  }

  function exportCsv() {
    download(
      'uml-guest-cadence.csv',
      'text/csv;charset=utf-8',
      exportCadenceCsv(state, { hideLindon, guestFirstName, checkIn, checkOut, winter }),
    );
    setNotice('Exported the CSV for the houses in this view.');
  }

  function exportJson() {
    download(
      'uml-guest-cadence.json',
      'application/json',
      exportCadenceJson(state, { hideLindon, guestFirstName, checkIn, checkOut, winter }),
    );
    setNotice('Exported the JSON for the houses in this view.');
  }

  return (
    <section
      data-bot="guest-cadence-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-house={activeHouse}
      data-stage={current?.stage ?? stage}
      data-winter={winter ? 'yes' : 'no'}
      data-ready={counts.ready}
      data-paused={counts.paused}
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Guest messaging cadence"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="uml-kicker">Owner operations</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)] sm:text-4xl">Guest cadence</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">
            Five notes from confirmation through checkout. Arrival access stays in the private stay app. A custom note is cleaned before it is shown or exported.
          </p>
        </div>
        <Snowflake className="h-8 w-8 text-[var(--uml-gold)]" aria-hidden="true" />
      </header>

      <div className="mt-5 grid grid-cols-3 gap-3" data-bot="guest-cadence-counts" data-ready={counts.ready} data-paused={counts.paused} data-houses={houses.length}>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3">
          <p className="font-display text-3xl text-[var(--uml-gold)]">{counts.ready}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Ready</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3">
          <p className="font-display text-3xl text-[var(--uml-ink)]">{counts.paused}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Paused</p>
        </div>
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3">
          <p className="font-display text-3xl text-[var(--uml-glacier)]">{houses.length}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Houses</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House">
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`guest-cadence-house-${id}`}
            aria-pressed={activeHouse === id}
            className={activeHouse === id ? chipOn : chipIdle}
            onClick={() => { setReservationId(''); setHouse(id); }}
          >
            {CADENCE_HOUSE_PILL[id]}
          </button>
        ))}
        <button
          type="button"
          data-bot="guest-cadence-winter"
          aria-pressed={winter}
          className={winter ? chipOn : chipIdle}
          onClick={() => setWinter((value) => !value)}
        >
          Winter canyon
        </button>
      </div>

      {!hideLindon && (
        <div className="mt-4">
          <label className="uml-kicker" htmlFor="cadence-reservation">Stay for the private three-day note</label>
          <select id="cadence-reservation" className={field} value={reservation?.id ?? ''} onChange={(event) => {
            const stay = stays.find((row) => row.id === event.target.value);
            setReservationId(stay?.id ?? '');
            setGuestFirstName(stay?.guestName.split(/\s+/)[0] ?? CADENCE_SAMPLE_GUEST);
            setCheckIn(stay?.checkIn ?? CADENCE_SAMPLE_CHECK_IN);
            setCheckOut(stay?.checkOut ?? CADENCE_SAMPLE_CHECK_OUT);
            if (stay) setStage('three_days');
          }}>
            <option value="">Sample only · no private link</option>
            {stays.map((stay) => <option key={stay.id} value={stay.id}>{stay.checkIn} · {stay.guestName} · until {stay.checkOut}</option>)}
          </select>
          <p className="mt-2 text-xs text-[var(--uml-muted)]" role="status">
            {reservation && !arrivalHref(preview)
              ? <a className="underline" href={guestDossierHash(reservation.id)}>Open the guest record to issue a stay link.</a>
              : 'Only the individual arrival note includes a private link. Shared templates and exports omit it.'}
          </p>
        </div>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="guest-cadence-guest">
          Guest first name
          <input
            id="guest-cadence-guest"
            readOnly={Boolean(reservation)}
            data-bot="guest-cadence-guest"
            value={guestFirstName}
            maxLength={40}
            autoComplete="off"
            spellCheck={false}
            onChange={(event) => setGuestFirstName(event.target.value.replace(/[^A-Za-z' -]/g, '').slice(0, 40))}
            className={field}
          />
        </label>
        <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="guest-cadence-check-in">
          Check-in
          <input
            id="guest-cadence-check-in"
            readOnly={Boolean(reservation)}
            data-bot="guest-cadence-check-in"
            type="date"
            value={checkIn}
            onChange={(event) => setCheckIn(event.target.value)}
            className={field}
          />
        </label>
        <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="guest-cadence-check-out">
          Check-out
          <input
            id="guest-cadence-check-out"
            readOnly={Boolean(reservation)}
            data-bot="guest-cadence-check-out"
            type="date"
            value={checkOut}
            onChange={(event) => setCheckOut(event.target.value)}
            className={field}
          />
        </label>
      </div>

      <ol className="mt-5 grid gap-2" aria-label="Cadence stages">
        {CADENCE_STAGES.map((id, index) => {
          const message = messages.find((item) => item.stage === id);
          const pressed = (current?.stage ?? stage) === id;
          return (
            <li key={id}>
              <button
                type="button"
                data-bot={`guest-cadence-stage-${id}`}
                data-enabled={message?.enabled ? 'yes' : 'no'}
                aria-pressed={pressed}
                className={`uml-focus-ring flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left ${
                  pressed ? 'border-[var(--uml-gold)] bg-[var(--uml-bg)]' : 'border-[var(--uml-line)] bg-transparent'
                }`}
                onClick={() => setStage(id)}
              >
                <span>
                  <span className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">
                    {index + 1 < 10 ? `0${index + 1}` : String(index + 1)}
                  </span>
                  <span className="mt-1 block font-display text-lg text-[var(--uml-ink)]">{CADENCE_STAGE_LABEL[id]}</span>
                </span>
                <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                  {message?.enabled ? 'Ready' : 'Paused'}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {current ? (
        <div className="mt-5 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-2xl text-[var(--uml-ink)]">{current.stageLabel}</h3>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-bot="guest-cadence-enabled"
                aria-pressed={current.enabled}
                className={current.enabled ? chipOn : chipIdle}
                onClick={() => setState((prev) => setStageEnabled(prev, current.stage, !current.enabled))}
              >
                {current.enabled ? 'Stage on' : 'Stage paused'}
              </button>
              <button
                type="button"
                data-bot="guest-cadence-reset"
                className={`${chipIdle} inline-flex items-center gap-2`}
                onClick={() => {
                  setState((prev) => resetStage(prev, current.stage, { hideLindon }));
                  setNotice('Restored the default note for this stage.');
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset stage
              </button>
            </div>
          </div>
          <p className="mt-2 text-sm text-[var(--uml-muted)]">{current.timing}</p>
          <label className="mt-4 block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="guest-cadence-note">
            House note
            <textarea
              id="guest-cadence-note"
              data-bot="guest-cadence-note"
              value={current.customNote}
              maxLength={280}
              rows={3}
              autoComplete="off"
              spellCheck={false}
              placeholder="A short house note. Private details are removed."
              onChange={(event) =>
                setState((prev) => setCustomNote(prev, current.stage, activeHouse, event.target.value, { hideLindon }))
              }
              className={field}
            />
          </label>

          <article className="mt-4" aria-label="Message preview" data-bot="guest-cadence-preview">
            <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-gold)]" data-bot="guest-cadence-subject">
              {current.subject}
            </p>
            <pre
              data-bot="guest-cadence-email"
              className="mt-3 whitespace-pre-wrap rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4 font-sans text-sm leading-6 text-[var(--uml-ink)]"
            >
              {current.email}
            </pre>
            <p className="mt-3 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">SMS</p>
            <p data-bot="guest-cadence-sms" className="mt-2 text-sm leading-6 text-[var(--uml-ink)]">
              {current.sms}
            </p>
          </article>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          data-bot="guest-cadence-copy-stage"
          className={`${chipOn} inline-flex items-center gap-2`}
          onClick={() => {
            if (!current) return;
            void copyText(formatStageCopy(current), 'Copied this stage.');
          }}
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy stage
        </button>
        <button
          type="button"
          data-bot="guest-cadence-copy-sequence"
          className={`${chipIdle} inline-flex items-center gap-2`}
          onClick={() => void copyText(sequence, 'Copied the five-stage sequence.')}
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          Copy full sequence
        </button>
        <button type="button" data-bot="guest-cadence-export-csv" onClick={exportCsv} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          CSV
        </button>
        <button type="button" data-bot="guest-cadence-export-json" onClick={exportJson} className={`${chipIdle} inline-flex items-center gap-2`}>
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          JSON
        </button>
      </div>

      {notice ? (
        <p data-bot="guest-cadence-notice" className="mt-4 text-sm text-[var(--uml-glacier)]" role="status">
          {notice}
        </p>
      ) : null}

      <label className="mt-4 block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="guest-cadence-copy-box">
        Copy source
        <textarea
          id="guest-cadence-copy-box"
          data-bot="guest-cadence-copy-box"
          ref={copyRef}
          readOnly
          rows={8}
          value={copyBox}
          className={`${field} font-sans leading-6`}
        />
      </label>
    </section>
  );
}
