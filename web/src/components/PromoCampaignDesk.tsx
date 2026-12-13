/**
 * Side 1 owner studio for seasonal direct-stay campaigns.
 *
 * Alpine Pine and Fresh Snow both read `--uml-*`. A partner session passes
 * `hideLindon` and never sees the Lindon House. Dates and perks stay blank
 * until someone types them. Copy is an invitation to reply, not a charge.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Archive, ClipboardList, Copy, Download, Mail, MessageSquare, Plus, Trash2 } from 'lucide-react';
import { currentDayIso } from '../lib/months';
import {
  AUDIENCE_LABEL,
  AUDIENCE_TAGS,
  CAMPAIGN_STATUSES,
  HOUSE_LABEL,
  STATUS_LABEL,
  campaignBlueprints,
  campaignCounts,
  campaignIssues,
  channelText,
  createCampaign,
  createCampaignId,
  deleteCampaign,
  emptyCampaigns,
  exportCampaignCsv,
  exportCampaignJson,
  filterCampaigns,
  isIsoDate,
  loadCampaigns,
  previewCampaign,
  saveCampaigns,
  startBlueprint,
  updateCampaign,
  visibleHouses,
  type AudienceTag,
  type BlueprintId,
  type CampaignInput,
  type CampaignRefusal,
  type CampaignStatus,
  type CopyChannel,
  type PromoCampaign,
  type PromoCampaignState,
  type PromoHouseId,
} from '../lib/promo-campaign';

export type PromoCampaignDeskProps = {
  hideLindon?: boolean;
  todayIso?: string;
};

type HouseFilter = PromoHouseId | 'all';
type StatusFilter = CampaignStatus | 'all';

type Draft = {
  blueprint: BlueprintId | 'custom';
  title: string;
  status: CampaignStatus;
  houses: PromoHouseId[];
  audience: AudienceTag[];
  arriveOn: string;
  departOn: string;
  minNights: string;
  perkNote: string;
  ownerNote: string;
};

const DESK_CSS = `
[data-bot="promo-campaign-desk"] {
  color: var(--uml-ink);
  background:
    radial-gradient(80% 42% at 100% 0%, var(--uml-bg-glow), transparent 55%),
    var(--uml-bg);
  border: 1px solid var(--uml-line);
  box-shadow: var(--uml-shadow);
}
[data-bot="promo-campaign-desk"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
[data-bot="promo-campaign-desk"] button,
[data-bot="promo-campaign-desk"] textarea,
[data-bot="promo-campaign-desk"] input,
[data-bot="promo-campaign-desk"] select {
  transition: border-color 160ms ease, background-color 160ms ease, color 160ms ease;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="promo-campaign-desk"] button,
  [data-bot="promo-campaign-desk"] textarea,
  [data-bot="promo-campaign-desk"] input,
  [data-bot="promo-campaign-desk"] select {
    transition: none;
  }
}
`;

const chipIdle =
  'rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] hover:border-[var(--uml-gold)]';
const chipOn =
  'rounded-full border border-[var(--uml-gold)] bg-[var(--uml-gold)] px-3 py-1.5 text-xs uppercase tracking-[0.14em] text-[var(--uml-gold-ink)]';
const field =
  'mt-1 w-full rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm text-[var(--uml-ink)] outline-none placeholder:text-[var(--uml-muted)]';

function emptyDraft(): Draft {
  return {
    blueprint: 'custom',
    title: '',
    status: 'draft',
    houses: ['river'],
    audience: ['returning_guests'],
    arriveOn: '',
    departOn: '',
    minNights: '',
    perkNote: '',
    ownerNote: '',
  };
}

function fromCampaign(campaign: PromoCampaign): Draft {
  return {
    blueprint: campaign.blueprint,
    title: campaign.title,
    status: campaign.status,
    houses: campaign.houses,
    audience: campaign.audience,
    arriveOn: campaign.arriveOn,
    departOn: campaign.departOn,
    minNights: campaign.minNights == null ? '' : String(campaign.minNights),
    perkNote: campaign.perkNote,
    ownerNote: campaign.ownerNote,
  };
}

function toInput(draft: Draft, hideLindon: boolean): CampaignInput {
  const min = draft.minNights.trim();
  return {
    blueprint: draft.blueprint,
    title: draft.title,
    status: draft.status,
    houses: draft.houses.filter((house) => visibleHouses(hideLindon).includes(house)),
    audience: draft.audience,
    arriveOn: draft.arriveOn,
    departOn: draft.departOn,
    minNights: min === '' ? null : Number(min),
    perkNote: draft.perkNote,
    ownerNote: draft.ownerNote,
  };
}

function readInitial(hideLindon: boolean): PromoCampaignState {
  if (typeof window === 'undefined') return emptyCampaigns();
  return loadCampaigns(window.localStorage, { hideLindon });
}

function refusalCopy(reason: CampaignRefusal): string {
  if (reason === 'hidden') return 'That house is not on this desk.';
  if (reason === 'missing') return 'That campaign is no longer on the desk.';
  if (reason === 'duplicate') return 'That campaign is already saved.';
  if (reason === 'invalid_date') return 'Enter a real date, or clear the field.';
  if (reason === 'date_order') return 'Departure has to be after arrival.';
  if (reason === 'min_nights') return 'Minimum nights has to be a whole number from 1 to 45, and it has to fit inside the dates.';
  if (reason === 'no_house') return 'Choose at least one house.';
  if (reason === 'no_audience') return 'Choose at least one audience.';
  if (reason === 'empty_title') return 'Give the campaign a title.';
  if (reason === 'dates_required') return 'Ready and live campaigns need an arrival and a departure.';
  return 'The campaign needs a small correction before it can be saved.';
}

function countClass(status: CampaignStatus): string {
  if (status === 'live') return 'text-[var(--uml-glacier)]';
  if (status === 'ready') return 'text-[var(--uml-gold)]';
  if (status === 'archived') return 'text-[var(--uml-muted)]';
  return 'text-[var(--uml-ink)]';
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

export function PromoCampaignDesk({ hideLindon = false, todayIso }: PromoCampaignDeskProps) {
  const today = todayIso && isIsoDate(todayIso) ? todayIso : currentDayIso();
  const [state, setState] = useState<PromoCampaignState>(() => readInitial(hideLindon));
  const [houseFilter, setHouseFilter] = useState<HouseFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [channel, setChannel] = useState<CopyChannel>('email');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);
  const hideRef = useRef(hideLindon);
  const skipSave = useRef(true);
  const copyRef = useRef<HTMLTextAreaElement>(null);
  const activeHouse: HouseFilter = hideLindon && houseFilter === 'lindon' ? 'all' : houseFilter;
  const blueprints = useMemo(() => campaignBlueprints({ hideLindon }), [hideLindon]);
  const houseRows = useMemo(
    () => filterCampaigns(state, { hideLindon, house: activeHouse, status: 'all' }),
    [state, hideLindon, activeHouse],
  );
  const counts = useMemo(() => campaignCounts(houseRows, { hideLindon }), [houseRows, hideLindon]);
  const rows = useMemo(
    () => filterCampaigns(state, { hideLindon, house: activeHouse, status: statusFilter }),
    [state, hideLindon, activeHouse, statusFilter],
  );
  const preview = useMemo(
    () => previewCampaign(toInput(draft, hideLindon), { hideLindon, todayIso: today, id: selectedId ?? 'preview' }),
    [draft, hideLindon, today, selectedId],
  );
  const issues = preview.ok ? campaignIssues(preview.campaign) : [preview.reason];
  const activeText = preview.ok ? channelText(preview.copy, channel) : '';

  useEffect(() => {
    if (hideLindon && houseFilter === 'lindon') setHouseFilter('all');
  }, [hideLindon, houseFilter]);

  useEffect(() => {
    if (hideRef.current === hideLindon) return;
    hideRef.current = hideLindon;
    setState(readInitial(hideLindon));
    setSelectedId(null);
    setDraft(emptyDraft());
    setHouseFilter('all');
  }, [hideLindon]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    saveCampaigns(window.localStorage, state, { hideLindon });
  }, [state, hideLindon]);

  useEffect(() => {
    setCopied(false);
  }, [activeText, channel]);

  useEffect(() => {
    if (!copied || typeof window === 'undefined') return;
    const id = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(id);
  }, [copied]);

  function toggleHouse(house: PromoHouseId) {
    setDraft((current) => {
      const has = current.houses.includes(house);
      const houses = has ? current.houses.filter((item) => item !== house) : [...current.houses, house];
      return { ...current, houses };
    });
  }

  function toggleAudience(tag: AudienceTag) {
    setDraft((current) => {
      const has = current.audience.includes(tag);
      const audience = has ? current.audience.filter((item) => item !== tag) : [...current.audience, tag];
      return { ...current, audience };
    });
  }

  function applyResult(result: { ok: true; state: PromoCampaignState; campaign: PromoCampaign }, message: string) {
    setState(result.state);
    setSelectedId(result.campaign.id);
    setDraft(fromCampaign(result.campaign));
    setNotice(message);
  }

  function onSave() {
    const input = toInput(draft, hideLindon);
    const result = selectedId
      ? updateCampaign(state, selectedId, input, { hideLindon, todayIso: today })
      : createCampaign(state, input, { hideLindon, todayIso: today, id: createCampaignId() });
    if (!result.ok) {
      setNotice(refusalCopy(result.reason));
      return;
    }
    applyResult(result, 'Saved this campaign.');
  }

  function onArchive() {
    if (!selectedId) {
      setNotice('Save the campaign before you archive it.');
      return;
    }
    const result = updateCampaign(state, selectedId, { ...toInput(draft, hideLindon), status: 'archived' }, { hideLindon, todayIso: today });
    if (!result.ok) {
      setNotice(refusalCopy(result.reason));
      return;
    }
    applyResult(result, 'Archived the campaign. It stays on the desk under Archived.');
  }

  function onDelete() {
    if (!selectedId) return;
    const result = deleteCampaign(state, selectedId, { hideLindon });
    if (!result.ok) {
      setNotice(refusalCopy(result.reason));
      return;
    }
    setState(result.state);
    setSelectedId(null);
    setDraft(emptyDraft());
    setNotice('Removed the campaign from this desk.');
  }

  function onBlueprint(id: BlueprintId) {
    const result = startBlueprint(state, id, { hideLindon, todayIso: today, id: createCampaignId() });
    if (!result.ok) {
      setNotice(refusalCopy(result.reason));
      return;
    }
    setChannel('email');
    applyResult(result, `Started ${result.campaign.title}. Add dates when you have them.`);
  }

  function onNew() {
    setSelectedId(null);
    setDraft(emptyDraft());
    setChannel('email');
    setNotice('A blank direct-stay note. Nothing is saved until you save it.');
  }

  function selectCampaign(campaign: PromoCampaign) {
    setSelectedId(campaign.id);
    setDraft(fromCampaign(campaign));
    setNotice('');
  }

  async function copyActive() {
    if (!activeText) {
      setNotice('There is no note to copy yet.');
      return;
    }
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(activeText);
      setCopied(true);
      setNotice('Copied the note.');
    } catch {
      const node = copyRef.current;
      node?.focus();
      node?.select();
      setCopied(false);
      setNotice('Clipboard was blocked. The note is selected in the box.');
    }
  }

  function exportCsv() {
    download(`uml-promo-campaigns-${today}.csv`, 'text/csv;charset=utf-8', exportCampaignCsv(state, { hideLindon, house: activeHouse, status: statusFilter, todayIso: today }));
    setNotice('Exported the campaign CSV for this view.');
  }

  function exportJson() {
    download(
      `uml-promo-campaigns-${today}.json`,
      'application/json',
      exportCampaignJson(state, { hideLindon, house: activeHouse, status: statusFilter, todayIso: today }),
    );
    setNotice('Exported the campaign JSON for this view.');
  }

  const channelTabs: Array<{ id: CopyChannel; label: string; icon: typeof Mail }> = [
    { id: 'email', label: 'Email', icon: Mail },
    { id: 'sms', label: 'Text', icon: MessageSquare },
    { id: 'brief', label: 'Brief', icon: ClipboardList },
  ];

  return (
    <section
      data-bot="promo-campaign-desk"
      data-hide-lindon={hideLindon ? 'yes' : 'no'}
      data-today={today}
      data-status={draft.status}
      data-channel={channel}
      data-campaign-count={rows.length}
      className="rounded-3xl p-4 text-[var(--uml-ink)] sm:p-6"
      aria-label="Seasonal campaign desk"
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Owner direct booking</p>
          <h2 className="mt-1 font-display text-4xl sm:text-5xl">Seasonal campaign desk</h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--uml-muted)]">
            Direct-stay notes for a season. You fill in the dates. A perk line stays empty until you type one.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" data-bot="promo-export-csv" className={chipIdle} onClick={exportCsv}>
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            CSV
          </button>
          <button type="button" data-bot="promo-export-json" className={chipIdle} onClick={exportJson}>
            <Download className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
            JSON
          </button>
        </div>
      </header>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {CAMPAIGN_STATUSES.map((status) => (
          <div key={status} data-bot={`promo-count-${status}`} data-count={counts.byStatus[status]} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3">
            <p className={`font-display text-3xl ${countClass(status)}`}>{counts.byStatus[status]}</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">{STATUS_LABEL[status]}</p>
          </div>
        ))}
      </div>

      <div className="mt-6">
        <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Seasonal blueprints</p>
        <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {blueprints.map((blueprint) => (
            <button
              key={blueprint.id}
              type="button"
              data-bot={`promo-blueprint-${blueprint.id}`}
              className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-card)] px-4 py-3 text-left"
              onClick={() => onBlueprint(blueprint.id)}
            >
              <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-gold)]">{blueprint.kicker}</p>
              <p className="mt-1 font-display text-2xl leading-tight">{blueprint.title}</p>
              <p className="mt-2 text-sm text-[var(--uml-muted)]">{blueprint.summary}</p>
              <p className="mt-2 text-[10px] uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                {blueprint.houses.map((house) => HOUSE_LABEL[house]).join(' · ')}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="House filter">
        <button type="button" data-bot="promo-house-all" aria-pressed={activeHouse === 'all'} className={activeHouse === 'all' ? chipOn : chipIdle} onClick={() => setHouseFilter('all')}>
          All houses
        </button>
        {visibleHouses(hideLindon).map((house) => (
          <button
            key={house}
            type="button"
            data-bot={`promo-house-${house}`}
            data-count={counts.byHouse[house] ?? 0}
            aria-pressed={activeHouse === house}
            className={activeHouse === house ? chipOn : chipIdle}
            onClick={() => setHouseFilter(house)}
          >
            {HOUSE_LABEL[house]}
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Status filter">
        <button type="button" data-bot="promo-status-all" aria-pressed={statusFilter === 'all'} className={statusFilter === 'all' ? chipOn : chipIdle} onClick={() => setStatusFilter('all')}>
          All statuses
        </button>
        {CAMPAIGN_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            data-bot={`promo-status-${status}`}
            aria-pressed={statusFilter === status}
            className={statusFilter === status ? chipOn : chipIdle}
            onClick={() => setStatusFilter(status)}
          >
            {STATUS_LABEL[status]}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div>
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-display text-2xl">Campaigns</h3>
            <button type="button" data-bot="promo-new" className={chipIdle} onClick={onNew}>
              <Plus className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Blank note
            </button>
          </div>
          {rows.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--uml-muted)]" data-bot="promo-empty">
              No campaigns in this view. Start from a seasonal blueprint. The desk stays empty until you do.
            </p>
          ) : (
            <ul className="mt-3 max-h-[32rem] space-y-2 overflow-auto" data-bot="promo-campaign-list">
              {rows.map((campaign) => {
                const selected = campaign.id === selectedId;
                return (
                  <li key={campaign.id}>
                    <button
                      type="button"
                      data-bot={`promo-campaign-${campaign.id}`}
                      data-selected={selected ? 'yes' : 'no'}
                      aria-pressed={selected}
                      className={`w-full rounded-2xl border px-4 py-3 text-left ${selected ? 'border-[var(--uml-gold)] bg-[var(--uml-card)]' : 'border-[var(--uml-line)]'}`}
                      onClick={() => selectCampaign(campaign)}
                    >
                      <p className="font-display text-2xl leading-tight">{campaign.title}</p>
                      <p className="mt-1 text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
                        {STATUS_LABEL[campaign.status]}
                        {' · '}
                        {campaign.houses.map((house) => HOUSE_LABEL[house]).join(', ')}
                        {campaign.arriveOn ? ` · ${campaign.arriveOn}` : ''}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <form
          data-bot="promo-form"
          className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-card)] p-4 sm:p-5"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onSave();
          }}
        >
          <h3 className="font-display text-2xl">{selectedId ? 'Edit campaign' : 'New campaign'}</h3>
          <label className="mt-4 block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            Title
            <input
              data-bot="promo-title"
              className={field}
              value={draft.title}
              maxLength={120}
              onChange={(event) => setDraft({ ...draft, title: event.target.value.slice(0, 120) })}
              placeholder="A seasonal title"
            />
          </label>
          <label className="mt-4 block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            Status
            <select
              data-bot="promo-edit-status"
              className={field}
              value={draft.status}
              onChange={(event) => setDraft({ ...draft, status: event.target.value as CampaignStatus })}
            >
              {CAMPAIGN_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {STATUS_LABEL[status]}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="mt-4">
            <legend className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Houses</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {visibleHouses(hideLindon).map((house) => (
                <button
                  key={house}
                  type="button"
                  data-bot={`promo-edit-house-${house}`}
                  aria-pressed={draft.houses.includes(house)}
                  className={draft.houses.includes(house) ? chipOn : chipIdle}
                  onClick={() => toggleHouse(house)}
                >
                  {HOUSE_LABEL[house]}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="mt-4">
            <legend className="text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">Audience</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {AUDIENCE_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  data-bot={`promo-edit-audience-${tag}`}
                  aria-pressed={draft.audience.includes(tag)}
                  className={draft.audience.includes(tag) ? chipOn : chipIdle}
                  onClick={() => toggleAudience(tag)}
                >
                  {AUDIENCE_LABEL[tag]}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
              Arrive
              <input data-bot="promo-arrive" className={field} type="date" value={draft.arriveOn} onChange={(event) => setDraft({ ...draft, arriveOn: event.target.value })} />
            </label>
            <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
              Depart
              <input data-bot="promo-depart" className={field} type="date" value={draft.departOn} onChange={(event) => setDraft({ ...draft, departOn: event.target.value })} />
            </label>
            <label className="block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
              Minimum nights
              <input
                data-bot="promo-min-nights"
                className={field}
                inputMode="numeric"
                value={draft.minNights}
                placeholder="Optional"
                onChange={(event) => setDraft({ ...draft, minNights: event.target.value.replace(/\D/g, '').slice(0, 2) })}
              />
            </label>
          </div>
          <label className="mt-4 block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            Perk note
            <textarea
              data-bot="promo-perk"
              className={`${field} min-h-20`}
              maxLength={400}
              value={draft.perkNote}
              placeholder="Optional. Leave blank if there is no perk."
              onChange={(event) => setDraft({ ...draft, perkNote: event.target.value.slice(0, 400) })}
            />
          </label>
          <label className="mt-4 block text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)]">
            Owner note
            <textarea
              data-bot="promo-owner-note"
              className={`${field} min-h-16`}
              maxLength={400}
              value={draft.ownerNote}
              placeholder="Stays on the concierge brief."
              onChange={(event) => setDraft({ ...draft, ownerNote: event.target.value.slice(0, 400) })}
            />
          </label>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="submit" data-bot="promo-save" className={chipOn}>
              Save
            </button>
            <button type="button" data-bot="promo-archive" className={chipIdle} onClick={onArchive}>
              <Archive className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Archive
            </button>
            <button type="button" data-bot="promo-delete" className={chipIdle} onClick={onDelete} disabled={!selectedId}>
              <Trash2 className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>
          </div>

          <div className="mt-6 border-t border-[var(--uml-line)] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div role="tablist" aria-label="Campaign notes" className="flex flex-wrap gap-2">
                {channelTabs.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      data-bot={`promo-copy-${tab.id}`}
                      aria-selected={channel === tab.id}
                      className={channel === tab.id ? chipOn : chipIdle}
                      onClick={() => setChannel(tab.id)}
                    >
                      <Icon className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <button type="button" data-bot="promo-copy-button" className={chipOn} onClick={() => void copyActive()}>
                <Copy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            {issues.length > 0 ? (
              <ul data-bot="promo-issues" className="mt-3 list-disc pl-5 text-sm text-[var(--uml-gold)]">
                {issues.map((issue) => (
                  <li key={issue}>{refusalCopy(issue)}</li>
                ))}
              </ul>
            ) : null}
            <textarea
              ref={copyRef}
              readOnly
              data-bot="promo-copy-text"
              aria-readonly="true"
              className={`${field} mt-3 min-h-64 font-sans`}
              value={activeText}
              placeholder="The note will appear here when the campaign has a house and an audience."
              onFocus={(event) => event.currentTarget.select()}
            />
          </div>
        </form>
      </div>
      <p className="mt-4 text-sm text-[var(--uml-gold)]" role="status" aria-live="polite" data-bot="promo-notice">
        {notice}
      </p>
    </section>
  );
}
