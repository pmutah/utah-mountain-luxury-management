import { useMemo, useState } from 'react';
import { Gift, BookOpen } from 'lucide-react';
import { formatCents } from '../lib/concierge-budget-types';
import { denverToday, addDays } from '../lib/market/dates';
import type { HouseId } from '../lib/market/types';
import { formatDayPill, formatRiverBadge, formatSundanceBadge, usePublicConditions } from '../lib/public-conditions';
import { HOUSE_LABEL } from '../lib/property-moods';
import {
  DELIGHT_BAND_MAX_CENTS,
  DELIGHT_BAND_MIN_CENTS,
  GUEST_CUES,
  NORA_DELIGHT_EVENT,
  addScrapbookMoment,
  createScrapbook,
  exportScrapbook,
  loadScrapbook,
  noraProposePayload,
  proposeDelights,
  saveScrapbook,
  scrapbookMagazine,
  stampStayFacts,
  type DelightProposal,
  type GuestCue,
  type KeyValueStore,
  type StayScrapbook,
} from '../lib/surprise-delight';

/**
 * Alpine Pine and Fresh Snow share these cards.
 * html[data-theme="snow"] is the light theme. prefers-reduced-motion removes transitions.
 * Proposals wait for Nora's host approval. The magazine export omits the stay token.
 */
const SCRAP_CSS = `
[data-bot="stay-scrapbook-delight"] { color: var(--uml-ink); background: var(--uml-card); border: 1px solid var(--uml-line); }
html[data-theme="snow"] [data-bot="stay-scrapbook-delight"] { box-shadow: 0 18px 40px rgba(28, 43, 39, 0.08); }
@media (prefers-reduced-motion: reduce) {
  [data-bot="stay-scrapbook-delight"] button { transition: none !important; animation: none !important; }
}
@media print {
  [data-bot="stay-scrapbook-delight"] .no-print { display: none !important; }
  [data-bot="scrapbook-magazine"] { color: #1c2b27; background: white; }
}
`;

const CUE_LABEL: Record<GuestCue, string> = {
  anniversary: 'Anniversary',
  celebration: 'Celebration',
  'family-kids': 'Family with kids',
  ski: 'Ski trip',
  'fly-fishing': 'Fly-fishing trip',
  executive: 'Executive offsite',
  dogs: 'Bringing dogs',
};

const HOUSES: HouseId[] = ['river', 'ranch', 'lindon'];

function browserStore(): KeyValueStore {
  return {
    get(key) {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, value);
      } catch {
        /* private mode */
      }
    },
  };
}

export function StayScrapbookAndDelight({
  token = '',
  house: initialHouse = 'river',
  guestName = 'Guest',
  checkIn,
  checkOut,
}: {
  token?: string;
  house?: HouseId;
  guestName?: string;
  checkIn?: string;
  checkOut?: string;
}) {
  const arrival = checkIn && checkIn.length === 10 ? checkIn : denverToday();
  const departure = checkOut && checkOut.length === 10 ? checkOut : addDays(arrival, 3);
  const live = usePublicConditions();
  const [house, setHouse] = useState<HouseId>(initialHouse);
  const [notes, setNotes] = useState('');
  const [checked, setChecked] = useState<GuestCue[]>([]);
  const [capCents, setCapCents] = useState(DELIGHT_BAND_MAX_CENTS);
  const [handNote, setHandNote] = useState('');
  const stayKey = `${token}|${initialHouse}|${guestName}|${arrival}|${departure}`;
  const [seenStay, setSeenStay] = useState(stayKey);
  const [book, setBook] = useState<StayScrapbook | null>(() => {
    const stored = token ? loadScrapbook(browserStore(), token) : null;
    return stored ?? createScrapbook({ token, house: initialHouse, guestName, checkIn: arrival, checkOut: departure });
  });
  if (stayKey !== seenStay) {
    setSeenStay(stayKey);
    const stored = token ? loadScrapbook(browserStore(), token) : null;
    setBook(stored ?? createScrapbook({ token, house: initialHouse, guestName, checkIn: arrival, checkOut: departure }));
  }
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [kind, setKind] = useState<'moment' | 'quote' | 'trail'>('moment');
  const [momentNote, setMomentNote] = useState('');
  const [exportText, setExportText] = useState('');

  const plan = useMemo(
    () =>
      proposeDelights({
        propertyId: house,
        guestName,
        stayKey: token,
        capCents,
        profile: { notes, tags: checked, children: checked.includes('family-kids') ? 1 : 0 },
      }),
    [house, guestName, token, capCents, notes, checked],
  );

  const magazine = book ? scrapbookMagazine(book) : null;

  function toggle(cue: GuestCue) {
    setChecked((current) => (current.includes(cue) ? current.filter((item) => item !== cue) : [...current, cue]));
  }

  function hand(proposal: DelightProposal) {
    const propose = noraProposePayload(proposal);
    window.dispatchEvent(new CustomEvent(NORA_DELIGHT_EVENT, { detail: { proposal, propose } }));
    const question = `Please review this pre-arrival welcome for host approval: ${proposal.title}. ${proposal.localTouch}. ${proposal.priceNote}`;
    const field = document.querySelector<HTMLTextAreaElement | HTMLInputElement>('[data-bot="stay-concierge-input"]');
    if (field) {
      const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(field, question);
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.focus();
    } else {
      window.dispatchEvent(new CustomEvent('uml-ask-nora', { detail: { question } }));
    }
    setHandNote(propose ? 'Handed to Nora for host approval. Nothing was purchased.' : 'The proposal is ready. Nora needs this stay link before the purchasing rail can file it.');
  }

  function persist(next: StayScrapbook) {
    setBook(next);
    if (next.token) saveScrapbook(browserStore(), next);
  }

  function addMoment() {
    if (!book) return;
    const today = denverToday();
    const on = today >= book.checkIn && today <= book.checkOut ? today : book.checkIn;
    const result = addScrapbookMoment(book, { kind, title, body, on });
    setMomentNote(result.reason);
    if (!result.accepted) return;
    persist(result.book);
    setTitle('');
    setBody('');
  }

  function stamp() {
    if (!book) return;
    if (live.kind !== 'live') {
      setMomentNote('Live weather was not read, so nothing was stamped.');
      return;
    }
    const day = live.data.houses.find((row) => row.id === book.house)?.days[0];
    const lines = [day ? formatDayPill(day) : '', live.data.sundance ? formatSundanceBadge(live.data.sundance) : '', formatRiverBadge(live.data.river)].filter(Boolean);
    const result = stampStayFacts(book, { observedOn: denverToday(), lines });
    setMomentNote(result.reason);
    if (result.stamped) persist(result.book);
  }

  return (
    <section data-bot="stay-scrapbook-delight" data-themes="alpine-pine fresh-snow" className="rounded-3xl p-5 sm:p-7" aria-label="Stay scrapbook and welcome">
      <style>{SCRAP_CSS}</style>
      <div className="no-print">
        <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Before they arrive</p>
        <h2 className="mt-1 flex items-center gap-2 font-display text-3xl text-[var(--uml-ink)]">
          <Gift size={22} aria-hidden="true" /> Surprise and delight
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">
          Alpine Pine and Fresh Snow both keep these cards readable. Each welcome stays inside the cap and waits for Nora&apos;s host approval.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {HOUSES.map((id) => (
            <button key={id} type="button" aria-pressed={house === id} onClick={() => setHouse(id)} className={`rounded-full border px-3 py-1.5 text-xs uppercase tracking-[0.14em] ${house === id ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]' : 'border-[var(--uml-line)] text-[var(--uml-muted)]'}`}>
              {HOUSE_LABEL[id]}
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {GUEST_CUES.map((cue) => (
            <button key={cue} type="button" data-bot={`delight-cue-${cue}`} aria-pressed={checked.includes(cue)} onClick={() => toggle(cue)} className={`rounded-full border px-3 py-1.5 text-xs ${checked.includes(cue) ? 'border-[var(--uml-gold)] text-[var(--uml-ink)]' : 'border-[var(--uml-line)] text-[var(--uml-muted)]'}`}>
              {CUE_LABEL[cue]}
            </button>
          ))}
        </div>
        <label className="mt-4 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Notes from the guest
          <textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm normal-case tracking-normal text-[var(--uml-ink)]" />
        </label>
        <label className="mt-3 block text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)]">
          Delight cap {formatCents(capCents)}
          <input data-bot="delight-cap" type="range" min={DELIGHT_BAND_MIN_CENTS} max={DELIGHT_BAND_MAX_CENTS} step={500} value={capCents} onChange={(event) => setCapCents(Number(event.target.value))} className="mt-2 w-full" />
        </label>
        <p className="mt-2 text-sm text-[var(--uml-muted)]">{plan.capNote} Remaining {formatCents(plan.remainingCents)}.</p>
        <div className="mt-4 grid gap-3">
          {plan.proposals.map((proposal) => (
            <article key={proposal.id} data-bot="delight-proposal" className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)]/80 p-4">
              <h3 className="font-display text-2xl text-[var(--uml-ink)]">{proposal.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{proposal.detail}</p>
              <p className="mt-2 text-xs uppercase tracking-[0.16em] text-[var(--uml-gold)]">{proposal.localTouch} · {formatCents(proposal.amountCents)} · Host approval pending</p>
              <button type="button" data-bot="delight-hand-nora" onClick={() => hand(proposal)} className="mt-3 rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)]">
                Hand to Nora for host approval
              </button>
            </article>
          ))}
          {plan.proposals.length === 0 ? <p className="text-sm text-[var(--uml-muted)]">Choose a cue. Nothing is proposed until it fits the cap.</p> : null}
        </div>
        {handNote ? <p className="mt-3 text-sm text-[var(--uml-ink)]" aria-live="polite">{handNote}</p> : null}
      </div>

      <div className="mt-8 border-t border-[var(--uml-line)] pt-6" data-bot="stay-scrapbook">
        <h2 className="flex items-center gap-2 font-display text-3xl text-[var(--uml-ink)]">
          <BookOpen size={22} aria-hidden="true" /> Digital stay scrapbook
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">
          Moments stay on this stay link in localStorage. A shared export leaves the stay token out.
        </p>
        <div className="no-print mt-4 grid gap-3 sm:grid-cols-4">
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-1">
            Kind
            <select value={kind} onChange={(event) => setKind(event.target.value as 'moment' | 'quote' | 'trail')} className="mt-1 w-full rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm normal-case tracking-normal text-[var(--uml-ink)]">
              <option value="moment">Moment</option>
              <option value="quote">Canyon quote</option>
              <option value="trail">Trail highlight</option>
            </select>
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-3">
            Title
            <input value={title} onChange={(event) => setTitle(event.target.value)} className="mt-1 w-full rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm normal-case tracking-normal text-[var(--uml-ink)]" />
          </label>
          <label className="text-xs uppercase tracking-[0.14em] text-[var(--uml-muted)] sm:col-span-4">
            Line
            <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={3} className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm normal-case tracking-normal text-[var(--uml-ink)]" />
          </label>
        </div>
        <div className="no-print mt-3 flex flex-wrap gap-2">
          <button type="button" data-bot="scrapbook-add" onClick={addMoment} className="rounded-full bg-[var(--uml-gold)] px-4 py-2 text-sm font-semibold text-[var(--uml-gold-ink)]">
            Keep this moment
          </button>
          <button type="button" data-bot="scrapbook-stamp" onClick={stamp} className="rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)]">
            Stamp today&apos;s canyon reading
          </button>
          <button
            type="button"
            onClick={() => {
              if (!book) return;
              setExportText(exportScrapbook(book));
            }}
            className="rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)]"
          >
            Export magazine JSON
          </button>
          <button type="button" onClick={() => window.print()} className="rounded-full border border-[var(--uml-line)] px-4 py-2 text-sm text-[var(--uml-ink)]">
            Print magazine
          </button>
        </div>
        {momentNote ? <p className="mt-3 text-sm text-[var(--uml-muted)]" aria-live="polite">{momentNote}</p> : null}
        {exportText ? <textarea readOnly value={exportText} rows={8} className="no-print mt-3 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] p-3 text-xs text-[var(--uml-ink)]" /> : null}
        {magazine ? (
          <article data-bot="scrapbook-magazine" className="mt-5 rounded-2xl border border-[var(--uml-line)] p-5">
            <p className="text-[11px] uppercase tracking-[0.22em] text-[var(--uml-gold)]">Keepsake</p>
            <h3 className="font-display text-3xl text-[var(--uml-ink)]">{magazine.title}</h3>
            <p className="mt-2 text-sm text-[var(--uml-muted)]">{magazine.dek}</p>
            {magazine.pages.map((page) => (
              <section key={page.heading} className="mt-4">
                <h4 className="font-display text-2xl text-[var(--uml-ink)]">{page.heading}</h4>
                {page.lines.map((line) => (
                  <p key={line} className="mt-1 text-sm leading-relaxed text-[var(--uml-muted)]">{line}</p>
                ))}
              </section>
            ))}
          </article>
        ) : null}
      </div>
    </section>
  );
}
