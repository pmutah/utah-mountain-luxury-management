/**
 * Side 1 owner desk for direct-booking rental agreement clauses and event addenda.
 *
 * Alpine Pine and Fresh Snow both read `--uml-*` tokens. A partner session
 * passes `hideLindon` and never sees the Lindon House.
 */
import * as React from 'react';
import { AlertCircle, Copy, Download, Trash2 } from 'lucide-react';
import { currentDayIso } from '../lib/months';
import {
  MAX_CUSTOM_RIDERS,
  RIDER_IDS,
  RIDER_LABEL,
  RIVER_ON_SITE_CHARGERS,
  SCOPE_PILL,
  agreementDeskLead,
  agreementFailureMessage,
  assembleAgreementPacket,
  customRiderConflicts,
  deleteAgreementPreset,
  emptyAgreementStore,
  exportAgreementPresetsCsv,
  exportAgreementPresetsJson,
  formatAgreementBrief,
  formatAgreementDraft,
  isAgreementDate,
  loadAgreementPresets,
  presetRefusalMessage,
  riderEligible,
  riderFitGuide,
  riderFitNote,
  saveAgreementPresets,
  scrubAgreementText,
  upsertAgreementPreset,
  visibleAgreementScopes,
  type AgreementPreset,
  type AgreementScope,
  type AgreementStore,
  type CustomRider,
  type RiderId,
} from '../lib/agreement-clauses';

export type AgreementClausesDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

const DESK_CSS = `
[data-bot="agreement-clauses-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-bg);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="agreement-clauses-desk"] button,
[data-bot="agreement-clauses-desk"] input,
[data-bot="agreement-clauses-desk"] textarea {
  transition: background-color 160ms ease, color 160ms ease, border-color 160ms ease;
}
[data-bot="agreement-clauses-desk"] button:disabled {
  cursor: not-allowed;
}
[data-bot="agreement-clauses-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="agreement-clauses-desk"] *,
  [data-bot="agreement-clauses-desk"] *::before,
  [data-bot="agreement-clauses-desk"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
`;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)] outline-none';

function blankRiders(): Record<AgreementScope, RiderId[]> {
  return { river: [], ranch: [], lindon: [], together: [] };
}

function blankCustom(): Record<AgreementScope, CustomRider[]> {
  return { river: [], ranch: [], lindon: [], together: [] };
}

function readInitial(hideLindon: boolean): AgreementStore {
  if (typeof window === 'undefined') return emptyAgreementStore();
  return loadAgreementPresets(window.localStorage, { hideLindon });
}

function download(filename: string, mime: string, body: string) {
  if (typeof document === 'undefined') return;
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

function Stat({ id, label, value }: { id: string; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-3 py-3" data-bot={`agreement-stat-${id}`}>
      <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--uml-muted)]">{label}</p>
      <p className="mt-1 font-display text-2xl text-[var(--uml-ink)]">{value}</p>
    </div>
  );
}

export function AgreementClausesDesk({ hideLindon = false, todayIso }: AgreementClausesDeskProps) {
  const today = todayIso && isAgreementDate(todayIso) ? todayIso : currentDayIso();
  const scopes = visibleAgreementScopes(hideLindon);
  const [store, setStore] = React.useState<AgreementStore>(() => readInitial(hideLindon));
  const [scope, setScope] = React.useState<AgreementScope>('river');
  const [groupTitle, setGroupTitle] = React.useState('');
  const [arrive, setArrive] = React.useState('');
  const [depart, setDepart] = React.useState('');
  const [ridersByScope, setRidersByScope] = React.useState(blankRiders);
  const [customByScope, setCustomByScope] = React.useState(blankCustom);
  const [customDraft, setCustomDraft] = React.useState('');
  const [presetName, setPresetName] = React.useState('');
  const [notice, setNotice] = React.useState('');
  const hideRef = React.useRef(hideLindon);
  const draftRef = React.useRef<HTMLTextAreaElement>(null);
  const pendingSelect = React.useRef(false);
  const deskScope = scopes.includes(scope) ? scope : (scopes[0] ?? 'river');
  const selectedRiders = ridersByScope[deskScope];
  const selectedCustom = customByScope[deskScope];
  const packet = React.useMemo(
    () =>
      assembleAgreementPacket({
        scope: deskScope,
        groupTitle,
        arriveIso: arrive,
        departIso: depart,
        riders: selectedRiders,
        customRiders: selectedCustom,
        hideLindon,
        todayIso: today,
      }),
    [deskScope, groupTitle, arrive, depart, selectedRiders, selectedCustom, hideLindon, today],
  );
  const draft = formatAgreementDraft(packet);
  const brief = formatAgreementBrief(packet);
  const fitGuide = riderFitGuide(hideLindon);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (hideRef.current !== hideLindon) {
      hideRef.current = hideLindon;
      setScope('river');
      setStore(readInitial(hideLindon));
      return;
    }
    saveAgreementPresets(window.localStorage, store, { hideLindon });
  }, [store, hideLindon]);

  React.useEffect(() => {
    if (!pendingSelect.current) return;
    pendingSelect.current = false;
    draftRef.current?.focus();
    draftRef.current?.select();
  }, [draft, notice]);

  function stripHiddenHouse(value: string): string {
    if (deskScope === 'ranch' && hideLindon) return value.replace(/\blindon\s+house\b/gi, '');
    if (deskScope === 'ranch' || deskScope === 'lindon') return value;
    return value.replace(/\blindon(?:\s+house)?\b/gi, '');
  }

  function chooseScope(next: AgreementScope) {
    if (!scopes.includes(next)) return;
    setScope(next);
    setRidersByScope((prev) => ({
      ...prev,
      [next]: prev[next].filter((id) => riderEligible(next, id)),
    }));
  }

  function toggleRider(id: RiderId) {
    if (!riderEligible(deskScope, id)) return;
    setRidersByScope((prev) => {
      const current = prev[deskScope];
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      return { ...prev, [deskScope]: next };
    });
  }

  function addCustom(event: React.FormEvent) {
    event.preventDefault();
    const clean = scrubAgreementText(stripHiddenHouse(customDraft));
    if (!clean) {
      setCustomDraft('');
      setNotice('That note was removed because it had private details or booking language.');
      return;
    }
    if (customRiderConflicts(deskScope, clean)) {
      setCustomDraft('');
      setNotice('That note was left off because it does not match this house.');
      return;
    }
    if (selectedCustom.length >= MAX_CUSTOM_RIDERS) {
      setNotice(`This house already has ${MAX_CUSTOM_RIDERS} custom riders.`);
      return;
    }
    const id = `custom-${Date.now().toString(36)}`;
    setCustomByScope((prev) => ({ ...prev, [deskScope]: [...prev[deskScope], { id, text: clean }] }));
    setCustomDraft('');
    setNotice('Custom rider added.');
  }

  function removeCustom(id: string) {
    setCustomByScope((prev) => ({
      ...prev,
      [deskScope]: prev[deskScope].filter((item) => item.id !== id),
    }));
    setNotice('Custom rider removed.');
  }

  function savePreset(event: React.FormEvent) {
    event.preventDefault();
    const result = upsertAgreementPreset(
      store,
      {
        name: stripHiddenHouse(presetName),
        scope: deskScope,
        groupTitle: stripHiddenHouse(groupTitle),
        arriveIso: arrive,
        departIso: depart,
        riders: selectedRiders,
        customRiders: selectedCustom,
      },
      { hideLindon },
    );
    if (!result.ok) {
      setNotice(presetRefusalMessage(result.reason));
      return;
    }
    setStore(result.store);
    setPresetName(result.preset.name);
    setNotice(`Saved preset ${result.preset.name}.`);
  }

  function loadPreset(preset: AgreementPreset) {
    if (!scopes.includes(preset.scope)) {
      setNotice('That house is not on this desk.');
      return;
    }
    setScope(preset.scope);
    setGroupTitle(preset.groupTitle);
    setArrive(preset.arriveIso);
    setDepart(preset.departIso);
    setRidersByScope((prev) => ({
      ...prev,
      [preset.scope]: preset.riders.filter((id) => riderEligible(preset.scope, id)),
    }));
    setCustomByScope((prev) => ({ ...prev, [preset.scope]: preset.customRiders }));
    setPresetName(preset.name);
    setNotice(`Loaded ${preset.name}.`);
  }

  function removePreset(id: string) {
    setStore(deleteAgreementPreset(store, id, { hideLindon }));
    setNotice('Preset removed.');
  }

  async function copyDraft() {
    if (!draft) {
      setNotice(packet.ok ? 'The agreement draft is not ready.' : agreementFailureMessage(packet.reason));
      return;
    }
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(draft);
      setNotice('Copied the full agreement draft.');
    } catch {
      pendingSelect.current = true;
      draftRef.current?.focus();
      draftRef.current?.select();
      setNotice('Clipboard was blocked. The draft is selected in the box.');
    }
  }

  function downloadTxt() {
    if (!draft || !packet.ok) {
      setNotice('The agreement draft is not ready.');
      return;
    }
    download(`uml-agreement-draft-${packet.scope}-${today}.txt`, 'text/plain;charset=utf-8', draft);
    setNotice('Downloaded the agreement draft.');
  }

  function exportJson() {
    download(
      `uml-agreement-presets-${today}.json`,
      'application/json',
      exportAgreementPresetsJson(store, { hideLindon }),
    );
    setNotice('Exported the agreement presets JSON.');
  }

  function exportCsv() {
    download(
      `uml-agreement-presets-${today}.csv`,
      'text/csv;charset=utf-8',
      exportAgreementPresetsCsv(store, { hideLindon }),
    );
    setNotice('Exported the agreement presets CSV.');
  }

  const sleepsLabel = packet.ok ? String(packet.sleeps) : '—';
  const clauseLabel = packet.ok ? String(packet.counts.total) : '—';
  const riderLabel = packet.ok ? String(packet.counts.riders) : '—';
  const customLabel = packet.ok ? String(packet.counts.custom) : '—';

  return (
    <section
      data-bot="agreement-clauses-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-scope={deskScope}
      data-sleeps={packet.ok ? String(packet.sleeps) : ''}
      data-clause-count={packet.ok ? String(packet.counts.total) : '0'}
      data-ev-chargers={deskScope === 'river' || deskScope === 'together' ? String(RIVER_ON_SITE_CHARGERS) : undefined}
      className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Owner direct-booking rental agreement clauses"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner operations</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)]">Agreement clauses</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">{agreementDeskLead(hideLindon)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" data-bot="agreement-export-json" className={chipIdle} onClick={exportJson}>
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Export JSON
          </button>
          <button type="button" data-bot="agreement-export-csv" className={chipIdle} onClick={exportCsv}>
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </header>

      <p
        data-bot="agreement-disclaimer"
        role="note"
        className="mt-4 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3 text-sm leading-6 text-[var(--uml-muted)]"
      >
        {packet.ok ? packet.disclaimer : agreementFailureMessage(packet.reason)}
      </p>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat id="sleeps" label="Overnight cap" value={sleepsLabel} />
        <Stat id="clauses" label="Clauses" value={clauseLabel} />
        <Stat id="riders" label="Riders on" value={riderLabel} />
        <Stat id="custom" label="Custom riders" value={customLabel} />
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Agreement house">
        {scopes.map((item) => (
          <button
            key={item}
            type="button"
            data-bot={`agreement-scope-${item}`}
            aria-pressed={deskScope === item}
            className={deskScope === item ? chipOn : chipIdle}
            onClick={() => chooseScope(item)}
          >
            {SCOPE_PILL[item]}
          </button>
        ))}
      </div>

      <p data-bot="agreement-fit-guide" className="mt-4 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">
        {fitGuide}
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-3">
          Guest or group
          <input
            id="agreement-group-title"
            data-bot="agreement-group-title"
            value={groupTitle}
            maxLength={80}
            autoComplete="off"
            onChange={(event) => setGroupTitle(stripHiddenHouse(event.target.value))}
            placeholder="Guest or group name. Phone numbers and prices are removed."
            className={field}
          />
        </label>
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Arrival
          <input
            id="agreement-arrive"
            data-bot="agreement-arrive"
            type="date"
            value={arrive}
            onChange={(event) => setArrive(event.target.value)}
            className={field}
          />
        </label>
        <label className="block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Departure
          <input
            id="agreement-depart"
            data-bot="agreement-depart"
            type="date"
            value={depart}
            onChange={(event) => setDepart(event.target.value)}
            className={field}
          />
        </label>
      </div>
      {packet.ok && packet.dateNotice ? (
        <p data-bot="agreement-date-notice" className="mt-2 text-sm text-[var(--uml-gold)]" role="status">
          {packet.dateNotice}
        </p>
      ) : null}

      <div className="mt-5 grid gap-3 sm:grid-cols-2" role="group" aria-label="Optional stay riders">
        {RIDER_IDS.map((id) => {
          const eligible = riderEligible(deskScope, id);
          const on = eligible && selectedRiders.includes(id);
          const note = riderFitNote(deskScope, id);
          return (
            <div key={id} className="rounded-2xl border border-[var(--uml-line)] px-3 py-3">
              <button
                type="button"
                data-bot={`agreement-rider-${id}`}
                aria-pressed={eligible ? on : undefined}
                aria-disabled={!eligible}
                disabled={!eligible}
                className={!eligible ? `${chipIdle} opacity-60` : on ? chipOn : chipIdle}
                onClick={() => toggleRider(id)}
              >
                {RIDER_LABEL[id]}
              </button>
              {note ? (
                <p data-bot={`agreement-rider-note-${id}`} className="mt-2 flex items-start gap-2 text-sm leading-6 text-[var(--uml-muted)]">
                  {!eligible ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--uml-gold)]" aria-hidden="true" /> : null}
                  <span>{note}</span>
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      <form className="mt-5 rounded-2xl border border-[var(--uml-line)] p-4" onSubmit={addCustom} data-bot="agreement-custom-form">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Custom host riders</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">
          Up to {MAX_CUSTOM_RIDERS} notes for this house. Codes, prices, phone numbers, and booking language are removed.
        </p>
        <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Note
          <textarea
            id="agreement-custom-text"
            data-bot="agreement-custom-text"
            value={customDraft}
            rows={3}
            maxLength={360}
            onChange={(event) => setCustomDraft(stripHiddenHouse(event.target.value))}
            className={field}
          />
        </label>
        <button
          type="submit"
          data-bot="agreement-custom-add"
          disabled={selectedCustom.length >= MAX_CUSTOM_RIDERS}
          className="mt-3 rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-4 py-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)] disabled:opacity-60"
        >
          Add custom rider
        </button>
        <ul data-bot="agreement-custom-list" className="mt-3 space-y-2">
          {selectedCustom.length === 0 ? (
            <li className="text-sm text-[var(--uml-muted)]">No custom riders on this house yet.</li>
          ) : (
            selectedCustom.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 text-sm leading-6 text-[var(--uml-ink)]">
                <span>{item.text}</span>
                <button
                  type="button"
                  data-bot={`agreement-custom-remove-${item.id}`}
                  className={chipIdle}
                  onClick={() => removeCustom(item.id)}
                >
                  <Trash2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                  Remove
                </button>
              </li>
            ))
          )}
        </ul>
      </form>

      <form className="mt-5 rounded-2xl border border-[var(--uml-line)] p-4" onSubmit={savePreset} data-bot="agreement-preset-form">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Saved presets</h3>
        <p className="mt-1 text-sm text-[var(--uml-muted)]">Presets stay in this browser.</p>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="block min-w-48 flex-1 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
            Preset name
            <input
              id="agreement-preset-name"
              data-bot="agreement-preset-name"
              value={presetName}
              maxLength={60}
              autoComplete="off"
              onChange={(event) => setPresetName(stripHiddenHouse(event.target.value))}
              className={field}
            />
          </label>
          <button
            type="submit"
            data-bot="agreement-preset-save"
            className="rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-4 py-2 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]"
          >
            Save preset
          </button>
        </div>
        <ul data-bot="agreement-preset-list" className="mt-3 flex flex-wrap gap-2">
          {store.presets.length === 0 ? (
            <li className="text-sm text-[var(--uml-muted)]">No saved presets yet. Name this draft to keep it on this browser.</li>
          ) : (
            store.presets.map((preset) => (
              <li key={preset.id} className="flex items-center gap-2">
                <button
                  type="button"
                  data-bot={`agreement-preset-load-${preset.id}`}
                  className={chipIdle}
                  onClick={() => loadPreset(preset)}
                >
                  {preset.name}
                  <span className="ml-2 normal-case tracking-normal text-[var(--uml-muted)]">{SCOPE_PILL[preset.scope]}</span>
                </button>
                <button
                  type="button"
                  data-bot={`agreement-preset-delete-${preset.id}`}
                  className={chipIdle}
                  onClick={() => removePreset(preset.id)}
                  aria-label={`Delete preset ${preset.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))
          )}
        </ul>
      </form>

      {packet.ok && packet.warnings.length > 0 ? (
        <ul data-bot="agreement-warnings" className="mt-4 space-y-2">
          {packet.warnings.map((warning) => (
            <li key={warning.riderId} className="flex items-start gap-2 text-sm leading-6 text-[var(--uml-gold)]" role="status">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{warning.reason}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {packet.ok && packet.droppedCustom > 0 ? (
        <p className="mt-3 text-sm text-[var(--uml-gold)]" role="status">
          A custom note was left off because it does not match this house or it had private details.
        </p>
      ) : null}

      <div className="mt-5" data-bot="agreement-preview">
        <h3 className="font-display text-2xl text-[var(--uml-ink)]">Clause preview</h3>
        {packet.ok ? (
          <ol className="mt-3 space-y-3">
            {packet.clauses.map((item, index) => (
              <li key={item.id} data-bot={`agreement-clause-${item.id}`} className="rounded-2xl border border-[var(--uml-line)] px-4 py-3">
                <p className="text-[11px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">
                  {index + 1}. {item.title}
                </p>
                <p className="mt-1 text-sm leading-6 text-[var(--uml-ink)]">{item.body}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-[var(--uml-gold)]" role="status">
            {agreementFailureMessage(packet.reason)}
          </p>
        )}
      </div>

      <div className="mt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl text-[var(--uml-ink)]">Full agreement draft</h3>
          <div className="flex flex-wrap gap-2">
            <button type="button" data-bot="agreement-copy-draft" className={chipIdle} onClick={() => void copyDraft()}>
              <Copy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Copy full agreement draft
            </button>
            <button type="button" data-bot="agreement-download-txt" className={chipIdle} onClick={downloadTxt}>
              <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Download TXT
            </button>
          </div>
        </div>
        <textarea
          ref={draftRef}
          data-bot="agreement-draft"
          readOnly
          value={draft}
          rows={16}
          aria-label="Full agreement draft"
          className={`${field} font-serif leading-6`}
        />
        <p data-bot="agreement-brief" className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[var(--uml-muted)]">
          {brief}
        </p>
      </div>

      <p
        data-bot="agreement-disclaimer-footer"
        role="note"
        className="mt-4 border-t border-[var(--uml-line)] pt-4 text-sm leading-6 text-[var(--uml-muted)]"
      >
        {packet.ok ? packet.disclaimer : ''}
      </p>
      <p data-bot="agreement-notice" className="mt-3 text-sm text-[var(--uml-gold)]" role="status" aria-live="polite">
        {notice}
      </p>
    </section>
  );
}
