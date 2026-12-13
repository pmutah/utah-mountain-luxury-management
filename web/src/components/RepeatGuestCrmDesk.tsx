/**
 * Side 1 owner desk for repeat guests and annual reunion re-invites.
 *
 * Alpine Pine and Fresh Snow both read `--uml-*` tokens. A session that hides
 * Lindon never sees that house in the pills, the draft, or the exports, and a
 * save leaves Lindon rows already in storage untouched. The roster starts empty.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Copy, Download, Snowflake, Trash2 } from 'lucide-react';
import {
  CHANNEL_LABEL,
  CONTACT_CHANNELS,
  HOUSE_LABEL,
  HOUSE_PILL,
  MONTH_CHOICES,
  OUTREACH_RECENT_DAYS,
  REACH_OUT_MAX_AHEAD,
  REBOOKING_STATUSES,
  STATUS_LABEL,
  STAY_LABEL,
  STAY_TYPES,
  UPCOMING_MIN_AHEAD,
  WINBACK_AFTER_MONTHS,
  composeReinvite,
  emptyRoster,
  formatReinvite,
  isContactChannel,
  isRepeatHouse,
  isStayType,
  listGroups,
  loadRoster,
  markOutreachSent,
  rebookingSummary,
  refusalMessage,
  removeGroup,
  resolveCrmToday,
  rosterToCsv,
  rosterToJson,
  saveRoster,
  upsertGroup,
  visibleRepeatHouses,
  type ContactChannel,
  type RebookingStatus,
  type ReinviteDraft,
  type RepeatDraft,
  type RepeatGroup,
  type RepeatHouseId,
  type RepeatRefusal,
  type RepeatRoster,
  type StayType,
} from '../lib/repeat-guest-crm';

export type RepeatGuestCrmDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

type FormState = {
  id: string;
  groupLabel: string;
  house: RepeatHouseId;
  stayType: StayType;
  targetMonth: string;
  lastCheckoutIso: string;
  lastOutreachIso: string;
  typicalGuests: string;
  contactChannel: ContactChannel;
  notes: string;
};

type Preview =
  | { ok: true; draft: ReinviteDraft }
  | { ok: false; reason: RepeatRefusal };

const DESK_CSS = `
[data-bot="repeat-guest-crm-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(90% 48% at 100% 0%, var(--uml-bg-glow), transparent 46%),
    var(--uml-card);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="repeat-guest-crm-desk"] button,
[data-bot="repeat-guest-crm-desk"] textarea,
[data-bot="repeat-guest-crm-desk"] input,
[data-bot="repeat-guest-crm-desk"] select,
[data-bot="repeat-guest-crm-desk"] a,
[data-bot="repeat-guest-crm-desk"] summary {
  transition: border-color 160ms ease, background-color 160ms ease, color 160ms ease;
}
[data-bot="repeat-guest-crm-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 3px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="repeat-guest-crm-desk"] button,
  [data-bot="repeat-guest-crm-desk"] textarea,
  [data-bot="repeat-guest-crm-desk"] input,
  [data-bot="repeat-guest-crm-desk"] select,
  [data-bot="repeat-guest-crm-desk"] a,
  [data-bot="repeat-guest-crm-desk"] summary {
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
const actionIdle = `${chipIdle} inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-40`;
const actionOn = `${chipOn} inline-flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-40`;

function readInitial(hideLindon: boolean): RepeatRoster {
  if (typeof window === 'undefined') return emptyRoster();
  return loadRoster(window.localStorage, { hideLindon });
}

function blankForm(house: RepeatHouseId): FormState {
  return {
    id: '',
    groupLabel: '',
    house,
    stayType: 'reunion',
    targetMonth: '',
    lastCheckoutIso: '',
    lastOutreachIso: '',
    typicalGuests: '',
    contactChannel: 'email',
    notes: '',
  };
}

function formFromGroup(group: RepeatGroup): FormState {
  return {
    id: group.id,
    groupLabel: group.groupLabel,
    house: group.house,
    stayType: group.stayType,
    targetMonth: group.targetMonth === null ? '' : String(group.targetMonth),
    lastCheckoutIso: group.lastCheckoutIso,
    lastOutreachIso: group.lastOutreachIso,
    typicalGuests: group.typicalGuests === null ? '' : String(group.typicalGuests),
    contactChannel: group.contactChannel,
    notes: group.notes,
  };
}

function formToDraft(form: FormState): RepeatDraft {
  return {
    id: form.id || undefined,
    groupLabel: form.groupLabel,
    house: form.house,
    stayType: form.stayType,
    targetMonth: form.targetMonth,
    lastCheckoutIso: form.lastCheckoutIso,
    lastOutreachIso: form.lastOutreachIso,
    typicalGuests: form.typicalGuests,
    contactChannel: form.contactChannel,
    notes: form.notes,
  };
}

function buildPreview(roster: RepeatRoster, form: FormState, hideLindon: boolean, todayIso?: string): Preview {
  const result = upsertGroup(roster, formToDraft(form), { hideLindon, todayIso });
  if (!result.ok) return { ok: false, reason: result.reason };
  const draft = composeReinvite(result.group, { hideLindon, todayIso });
  if (!draft) return { ok: false, reason: hideLindon && form.house === 'lindon' ? 'hidden' : 'unsafe' };
  return { ok: true, draft };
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

function aheadLabel(months: number | null): string {
  if (months === null) return 'No month';
  if (months === 0) return 'This month';
  if (months === 1) return 'Next month';
  return `${months} months out`;
}

export function RepeatGuestCrmDesk({ hideLindon = false, todayIso }: RepeatGuestCrmDeskProps) {
  const houses = useMemo(() => visibleRepeatHouses(hideLindon), [hideLindon]);
  const today = resolveCrmToday(todayIso);
  const [roster, setRoster] = useState<RepeatRoster>(() => readInitial(hideLindon));
  const [form, setForm] = useState<FormState>(() => blankForm('river'));
  const [houseFilter, setHouseFilter] = useState<RepeatHouseId | 'all'>('all');
  const [stayFilter, setStayFilter] = useState<StayType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<RebookingStatus | 'all'>('all');
  const [notice, setNotice] = useState('');
  const hideRef = useRef(hideLindon);
  const copyRef = useRef<HTMLTextAreaElement | null>(null);
  const summary = useMemo(
    () => rebookingSummary(roster, { hideLindon, todayIso, house: houseFilter, stayType: stayFilter }),
    [roster, hideLindon, todayIso, houseFilter, stayFilter],
  );
  const rows = useMemo(
    () =>
      listGroups(roster, {
        hideLindon,
        todayIso,
        house: houseFilter,
        stayType: stayFilter,
        status: statusFilter,
      }),
    [roster, hideLindon, todayIso, houseFilter, stayFilter, statusFilter],
  );
  const preview = useMemo(
    () => buildPreview(roster, form, hideLindon, todayIso),
    [roster, form, hideLindon, todayIso],
  );
  const draftText = preview.ok ? formatReinvite(preview.draft) : '';

  useEffect(() => {
    if (hideLindon && houseFilter === 'lindon') setHouseFilter('all');
  }, [hideLindon, houseFilter]);

  useEffect(() => {
    setForm((current) => {
      const missing = current.id !== '' && !roster.groups.some((group) => group.id === current.id);
      const hiddenHouse = hideLindon && current.house === 'lindon';
      if (!missing && !hiddenHouse) return current;
      if (missing) return blankForm('river');
      return { ...current, house: 'river' };
    });
  }, [roster, hideLindon]);

  useEffect(() => {
    if (hideRef.current !== hideLindon) {
      hideRef.current = hideLindon;
      setRoster(readInitial(hideLindon));
      return;
    }
    if (typeof window === 'undefined') return;
    saveRoster(window.localStorage, roster, { hideLindon });
  }, [roster, hideLindon]);

  function patch(partial: Partial<FormState>) {
    setForm((current) => ({ ...current, ...partial }));
  }

  function onSave() {
    const result = upsertGroup(roster, formToDraft(form), { hideLindon, todayIso });
    if (!result.ok) {
      setNotice(refusalMessage(result.reason));
      return;
    }
    setRoster(result.roster);
    setForm(formFromGroup(result.group));
    setNotice(`Saved ${result.group.groupLabel}.`);
  }

  function onMarkOutreach() {
    const saved = upsertGroup(roster, formToDraft(form), { hideLindon, todayIso });
    if (!saved.ok) {
      setNotice(refusalMessage(saved.reason));
      return;
    }
    const marked = markOutreachSent(saved.roster, saved.group.id, { hideLindon, todayIso });
    if (!marked.ok) {
      setNotice(refusalMessage(marked.reason));
      return;
    }
    setRoster(marked.roster);
    setForm(formFromGroup(marked.group));
    setNotice(`Outreach logged for ${marked.group.groupLabel}.`);
  }

  function onRemove() {
    if (!form.id) {
      setForm(blankForm('river'));
      setNotice('Cleared the draft.');
      return;
    }
    setRoster(removeGroup(roster, form.id, { hideLindon }));
    setForm(blankForm('river'));
    setNotice('Removed that group.');
  }

  async function onCopy() {
    if (!preview.ok) {
      setNotice(refusalMessage(preview.reason));
      return;
    }
    const text = formatReinvite(preview.draft);
    const node = copyRef.current;
    if (node) node.value = text;
    try {
      if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      setNotice('Copied the re-invite.');
    } catch {
      node?.focus();
      node?.select();
      setNotice('Clipboard was blocked. The text is selected.');
    }
  }

  function onExportCsv() {
    download(
      'uml-repeat-guest-crm.csv',
      'text/csv;charset=utf-8',
      rosterToCsv(roster, { hideLindon, todayIso }),
    );
    setNotice('Exported the CSV for the houses on this desk.');
  }

  function onExportJson() {
    download(
      'uml-repeat-guest-crm.json',
      'application/json',
      rosterToJson(roster, { hideLindon, todayIso }),
    );
    setNotice('Exported the JSON for the houses on this desk.');
  }

  return (
    <section
      data-bot="repeat-guest-crm-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-total={summary.total}
      data-reach-out={summary.reach_out_now}
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Repeat guest re-engagement"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="uml-kicker">Owner operations</p>
          <h2 className="mt-1 font-display text-3xl text-[var(--uml-ink)] sm:text-4xl">Repeat guests</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--uml-muted)]">
            Annual reunions, ski weeks, and the other groups who already know the houses. The roster starts empty. A re-invite uses the live gallery, holds dates with no card, and does not invent a discount.
          </p>
        </div>
        <Snowflake className="h-8 w-8 text-[var(--uml-gold)]" aria-hidden="true" />
      </header>

      <details className="mt-4 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] px-4 py-3">
        <summary className="cursor-pointer text-[10px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">
          How the window is scored
        </summary>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--uml-muted)]">
          {`Reach out now means the target month is this month or up to ${REACH_OUT_MAX_AHEAD} months ahead, and no outreach was logged in the last ${OUTREACH_RECENT_DAYS} days. Upcoming means the target month is ${UPCOMING_MIN_AHEAD} or more months ahead. Win back means the last checkout was more than ${WINBACK_AFTER_MONTHS} months ago and nobody was reached in that ${OUTREACH_RECENT_DAYS}-day window. A missing month or checkout stays unscheduled, unless that checkout is already a win-back or outreach was just logged.`}
        </p>
      </details>

      <div
        className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
        data-bot="repeat-guest-crm-counts"
        data-total={summary.total}
      >
        <button
          type="button"
          data-bot="repeat-guest-crm-status-all"
          aria-pressed={statusFilter === 'all'}
          className={`rounded-2xl border px-4 py-3 text-left ${statusFilter === 'all' ? 'border-[var(--uml-gold)] bg-[var(--uml-bg)]' : 'border-[var(--uml-line)] bg-[var(--uml-bg)]'}`}
          onClick={() => setStatusFilter('all')}
        >
          <p className="font-display text-3xl text-[var(--uml-ink)]">{summary.total}</p>
          <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">On the desk</p>
        </button>
        {REBOOKING_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            data-bot={`repeat-guest-crm-status-${status}`}
            data-count={summary[status]}
            aria-pressed={statusFilter === status}
            className={`rounded-2xl border px-4 py-3 text-left ${statusFilter === status ? 'border-[var(--uml-gold)] bg-[var(--uml-bg)]' : 'border-[var(--uml-line)] bg-[var(--uml-bg)]'}`}
            onClick={() => setStatusFilter((current) => (current === status ? 'all' : status))}
          >
            <p
              className={`font-display text-3xl ${status === 'reach_out_now' ? 'text-[var(--uml-gold)]' : status === 'upcoming' ? 'text-[var(--uml-glacier)]' : 'text-[var(--uml-ink)]'}`}
            >
              {summary[status]}
            </p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{STATUS_LABEL[status]}</p>
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="House filter">
        <button
          type="button"
          data-bot="repeat-guest-crm-filter-house-all"
          aria-pressed={houseFilter === 'all'}
          className={houseFilter === 'all' ? chipOn : chipIdle}
          onClick={() => setHouseFilter('all')}
        >
          All houses
        </button>
        {houses.map((id) => (
          <button
            key={id}
            type="button"
            data-bot={`repeat-guest-crm-filter-house-${id}`}
            aria-pressed={houseFilter === id}
            className={houseFilter === id ? chipOn : chipIdle}
            onClick={() => setHouseFilter(id)}
          >
            {HOUSE_PILL[id]}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Stay type filter">
        <button
          type="button"
          data-bot="repeat-guest-crm-filter-stay-all"
          aria-pressed={stayFilter === 'all'}
          className={stayFilter === 'all' ? chipOn : chipIdle}
          onClick={() => setStayFilter('all')}
        >
          All stays
        </button>
        {STAY_TYPES.map((stay) => (
          <button
            key={stay}
            type="button"
            data-bot={`repeat-guest-crm-filter-stay-${stay}`}
            aria-pressed={stayFilter === stay}
            className={stayFilter === stay ? chipOn : chipIdle}
            onClick={() => setStayFilter(stay)}
          >
            {STAY_LABEL[stay]}
          </button>
        ))}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4">
          <h3 className="font-display text-2xl text-[var(--uml-ink)]">Roster</h3>
          {roster.groups.length === 0 ? (
            <p data-bot="repeat-guest-crm-empty" className="mt-3 text-sm leading-6 text-[var(--uml-muted)]">
              No repeat groups yet. Add a family or a group when you want to invite them back.
            </p>
          ) : rows.length === 0 ? (
            <p className="mt-3 text-sm leading-6 text-[var(--uml-muted)]">No groups match these filters.</p>
          ) : (
            <ul className="mt-3 space-y-2" aria-label="Repeat groups">
              {rows.map((group) => {
                const pressed = form.id === group.id;
                return (
                  <li key={group.id}>
                    <button
                      type="button"
                      data-bot="repeat-guest-crm-group"
                      data-id={group.id}
                      data-status={group.status}
                      data-house={group.house}
                      aria-pressed={pressed}
                      className={`uml-focus-ring w-full rounded-2xl border px-4 py-3 text-left ${pressed ? 'border-[var(--uml-gold)] bg-[var(--uml-card)]' : 'border-[var(--uml-line)] bg-transparent'}`}
                      onClick={() => {
                        setForm(formFromGroup(group));
                        setNotice('');
                      }}
                    >
                      <span className="font-display text-lg text-[var(--uml-ink)]">{group.groupLabel}</span>
                      <span className="mt-1 block text-[10px] uppercase tracking-[0.14em] text-[var(--uml-gold)]">
                        {group.houseLabel} · {group.stayTypeLabel} · {group.statusLabel}
                      </span>
                      <span className="mt-1 block text-sm text-[var(--uml-muted)]">
                        {group.monthLabel ? group.monthLabel : 'No target month'}
                        {` · ${aheadLabel(group.monthsAhead)}`}
                        {group.typicalGuests === null ? '' : ` · ${group.typicalGuests} guests`}
                        {group.lastCheckoutIso ? ` · Checkout ${group.lastCheckoutIso}` : ''}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <form
          className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4"
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-2xl text-[var(--uml-ink)]">{form.id ? 'Edit group' : 'New group'}</h3>
            <button
              type="button"
              data-bot="repeat-guest-crm-new"
              className={actionIdle}
              onClick={() => {
                setForm(blankForm('river'));
                setNotice('');
              }}
            >
              New group
            </button>
          </div>

          <label className="mt-4 block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="repeat-guest-crm-label">
            Family or group
            <input
              id="repeat-guest-crm-label"
              data-bot="repeat-guest-crm-label"
              value={form.groupLabel}
              maxLength={80}
              autoComplete="off"
              onChange={(event) => patch({ groupLabel: event.target.value })}
              className={field}
            />
          </label>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="repeat-guest-crm-house">
              House
              <select
                id="repeat-guest-crm-house"
                data-bot="repeat-guest-crm-house"
                value={houses.includes(form.house) ? form.house : 'river'}
                onChange={(event) => {
                  if (isRepeatHouse(event.target.value)) patch({ house: event.target.value });
                }}
                className={field}
              >
                {houses.map((id) => (
                  <option key={id} value={id}>
                    {HOUSE_LABEL[id]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="repeat-guest-crm-stay">
              Stay
              <select
                id="repeat-guest-crm-stay"
                data-bot="repeat-guest-crm-stay"
                value={form.stayType}
                onChange={(event) => {
                  if (isStayType(event.target.value)) patch({ stayType: event.target.value });
                }}
                className={field}
              >
                {STAY_TYPES.map((stay) => (
                  <option key={stay} value={stay}>
                    {STAY_LABEL[stay]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="repeat-guest-crm-month">
              Target month
              <select
                id="repeat-guest-crm-month"
                data-bot="repeat-guest-crm-month"
                value={form.targetMonth}
                onChange={(event) => patch({ targetMonth: event.target.value })}
                className={field}
              >
                <option value="">No month yet</option>
                {MONTH_CHOICES.map((month) => (
                  <option key={month.value} value={month.value}>
                    {month.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="repeat-guest-crm-channel">
              Channel
              <select
                id="repeat-guest-crm-channel"
                data-bot="repeat-guest-crm-channel"
                value={form.contactChannel}
                onChange={(event) => {
                  if (isContactChannel(event.target.value)) patch({ contactChannel: event.target.value });
                }}
                className={field}
              >
                {CONTACT_CHANNELS.map((channel) => (
                  <option key={channel} value={channel}>
                    {CHANNEL_LABEL[channel]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="repeat-guest-crm-checkout">
              Last checkout
              <input
                id="repeat-guest-crm-checkout"
                data-bot="repeat-guest-crm-checkout"
                type="date"
                value={form.lastCheckoutIso}
                onChange={(event) => patch({ lastCheckoutIso: event.target.value })}
                className={field}
              />
            </label>
            <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="repeat-guest-crm-outreach">
              Last outreach
              <input
                id="repeat-guest-crm-outreach"
                data-bot="repeat-guest-crm-outreach"
                type="date"
                value={form.lastOutreachIso}
                onChange={(event) => patch({ lastOutreachIso: event.target.value })}
                className={field}
              />
            </label>
          </div>

          <label className="mt-3 block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="repeat-guest-crm-guests">
            Typical guests
            <input
              id="repeat-guest-crm-guests"
              data-bot="repeat-guest-crm-guests"
              inputMode="numeric"
              value={form.typicalGuests}
              maxLength={2}
              autoComplete="off"
              onChange={(event) => patch({ typicalGuests: event.target.value.replace(/\D/g, '').slice(0, 2) })}
              className={field}
            />
          </label>

          <label className="mt-3 block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="repeat-guest-crm-notes">
            Notes
            <textarea
              id="repeat-guest-crm-notes"
              data-bot="repeat-guest-crm-notes"
              value={form.notes}
              maxLength={600}
              rows={3}
              autoComplete="off"
              placeholder="A private note. Codes, passwords, phone numbers, and card numbers are removed."
              onChange={(event) => patch({ notes: event.target.value })}
              className={field}
            />
          </label>

          {!preview.ok && form.groupLabel.trim() ? (
            <p data-bot="repeat-guest-crm-form-hint" className="mt-3 text-sm text-[var(--uml-muted)]">
              {refusalMessage(preview.reason)}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" data-bot="repeat-guest-crm-save" className={actionOn}>
              Save group
            </button>
            <button type="button" data-bot="repeat-guest-crm-remove" className={actionIdle} onClick={onRemove}>
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Remove group
            </button>
          </div>
        </form>
      </div>

      <div className="mt-5 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-bg)] p-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h3 className="font-display text-2xl text-[var(--uml-ink)]">Re-invite</h3>
          {preview.ok ? (
            <p data-bot="repeat-guest-crm-draft-status" className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">
              {preview.draft.statusLabel}
            </p>
          ) : (
            <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Waiting for a group</p>
          )}
        </div>
        <label className="mt-3 block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]" htmlFor="repeat-guest-crm-copy-box">
          Copy source
          <textarea
            id="repeat-guest-crm-copy-box"
            data-bot="repeat-guest-crm-copy-box"
            ref={copyRef}
            readOnly
            rows={12}
            value={draftText}
            className={`${field} font-sans leading-6`}
          />
        </label>

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" data-bot="repeat-guest-crm-mark-outreach" className={actionOn} onClick={onMarkOutreach}>
            Mark Outreach Sent Today
          </button>
          <button type="button" data-bot="repeat-guest-crm-copy" className={actionIdle} onClick={() => void onCopy()}>
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Re-Invite Draft
          </button>
          <button type="button" data-bot="repeat-guest-crm-export-csv" className={actionIdle} onClick={onExportCsv}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button type="button" data-bot="repeat-guest-crm-export-json" className={actionIdle} onClick={onExportJson}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export JSON
          </button>
        </div>

        {notice ? (
          <p data-bot="repeat-guest-crm-notice" className="mt-4 text-sm text-[var(--uml-glacier)]" role="status">
            {notice}
          </p>
        ) : null}

        {preview.ok ? (
          <ul className="mt-4 space-y-1" data-bot="repeat-guest-crm-galleries">
            {preview.draft.galleryUrls.map((url) => (
              <li key={url}>
                <a
                  data-bot="repeat-guest-crm-gallery-link"
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-[var(--uml-glacier)] underline-offset-4 hover:underline"
                >
                  {url}
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
