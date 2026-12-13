import { useId, useState } from 'react';
import { BrandMark } from './BrandMark';
import {
  ALUMNI_TIERS,
  ANNIVERSARY_HELP,
  ANNIVERSARY_LINK_NOTE,
  ANNIVERSARY_YEARS,
  CLUB_LABELS,
  HONESTY_LINE,
  PASS_FOOTNOTE,
  REFERRAL_CHANNELS,
  VIP_HOUSES,
  anniversaryWindow,
  chosenDateNote,
  composeReferralMessage,
  dateFieldValue,
  directBookingHref,
  displayGuestName,
  galleryHostNote,
  galleryShareUrl,
  houseDisplayName,
  nightsLabel,
  recognizeAlumni,
  referralLeadLabel,
  seasonalCaption,
  seasonalWindows,
  shareNoteState,
  sleepsLine,
  suggestNextAnniversaryWindow,
  tierRangeLabel,
  type AlumniRecognition,
  type HouseId,
  type ReferralChannel,
} from '../lib/vip-loyalty';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * The membership pass stays obsidian and gold in both themes.
 * Motion is a sheen on the pass. prefers-reduced-motion removes it.
 */
const CLUB_CSS = `
[data-bot="returning-guest-club"] {
  color: var(--uml-ink, #f4f1ea);
  background:
    radial-gradient(90% 42% at 0% 0%, rgba(212, 181, 106, 0.1), transparent 52%),
    var(--uml-card, #101614);
}
:root:not([data-theme="snow"]) [data-bot="returning-guest-club"] {
  background-color: var(--uml-card, #07110f);
}
html[data-theme="snow"] [data-bot="returning-guest-club"] {
  color: var(--uml-ink, #1c2b27);
  background:
    radial-gradient(90% 42% at 0% 0%, rgba(212, 181, 106, 0.18), transparent 48%),
    var(--uml-card, #f6f3ec);
}
.vip-club {
  max-width: 72rem;
  margin-inline: auto;
  padding: 3.5rem 1.25rem 4rem;
}
.vip-club * { box-sizing: border-box; }
.vip-club h2, .vip-club h3, .vip-club p { margin: 0; }
.vip-kicker {
  letter-spacing: 0.22em;
  text-transform: uppercase;
  font-size: 0.68rem;
  color: var(--uml-muted, #b7b1a6);
}
.vip-title {
  margin-top: 0.45rem;
  font-size: clamp(2.4rem, 5vw, 4.4rem);
  line-height: 0.95;
  letter-spacing: -0.035em;
  max-width: 14ch;
}
.vip-deck {
  margin-top: 1rem;
  max-width: 38rem;
  line-height: 1.6;
  color: var(--uml-muted, #b7b1a6);
}
.vip-hero {
  display: grid;
  gap: 1.25rem;
  margin-top: 2rem;
}
.vip-pass {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  min-height: 18rem;
  border-radius: 1.75rem;
  padding: 1.35rem 1.35rem 1.2rem;
  color: #f6f3ec;
  background:
    radial-gradient(120% 80% at 100% -10%, rgba(212, 181, 106, 0.38), transparent 46%),
    linear-gradient(168deg, #2a2318 0%, #141816 42%, #07110f 100%);
  border: 1px solid rgba(212, 181, 106, 0.62);
  box-shadow:
    inset 0 1px 0 rgba(246, 243, 236, 0.18),
    0 24px 50px rgba(0, 0, 0, 0.28);
}
html[data-theme="snow"] [data-bot="returning-guest-club"] .vip-pass {
  box-shadow:
    inset 0 1px 0 rgba(246, 243, 236, 0.22),
    0 22px 44px rgba(28, 43, 39, 0.14);
}
.vip-pass::before {
  content: "";
  position: absolute;
  inset: 0.55rem;
  border-radius: 1.25rem;
  border: 1px solid rgba(212, 181, 106, 0.32);
  pointer-events: none;
}
.vip-pass::after {
  content: "";
  position: absolute;
  inset: 0;
  background: linear-gradient(115deg, transparent 36%, rgba(246, 243, 236, 0.18) 50%, transparent 64%);
  transform: translateX(-55%);
  opacity: 0;
  pointer-events: none;
}
.vip-pass-top, .vip-pass-body, .vip-pass-list { position: relative; z-index: 1; }
.vip-pass-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}
.vip-pass-brand {
  letter-spacing: 0.22em;
  text-transform: uppercase;
  font-size: 0.68rem;
  color: #d4b56a;
}
.vip-mark { width: 2.6rem; height: 2.6rem; }
.vip-pass-kicker {
  margin-top: 1.4rem;
  color: rgba(246, 243, 236, 0.72);
  letter-spacing: 0.16em;
  text-transform: uppercase;
  font-size: 0.68rem;
}
.vip-pass-tier {
  margin-top: 0.35rem;
  font-size: clamp(1.8rem, 3vw, 2.5rem);
  line-height: 1;
  letter-spacing: -0.03em;
  color: #f6f3ec;
}
.vip-pass-guest { margin-top: 0.45rem; color: #d4b56a; }
.vip-pass-count {
  margin-top: 1rem;
  color: #d4b56a;
  font-size: 3.2rem;
  line-height: 0.85;
  letter-spacing: -0.04em;
}
.vip-pass-count-label {
  margin-top: 0.3rem;
  color: rgba(246, 243, 236, 0.72);
  font-size: 0.78rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.vip-pass-line {
  margin-top: 0.8rem;
  max-width: 36rem;
  line-height: 1.45;
  color: rgba(246, 243, 236, 0.86);
  font-size: 0.92rem;
}
.vip-pass-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin: 1rem 0 0;
  padding: 0;
  list-style: none;
}
.vip-pass-list li {
  border: 1px solid rgba(212, 181, 106, 0.35);
  border-radius: 999px;
  padding: 0.28rem 0.65rem;
  font-size: 0.75rem;
  color: #f6f3ec;
}
.vip-pass-list li[data-active="no"] { opacity: 0.55; }
.vip-pass-foot {
  position: relative;
  z-index: 1;
  margin-top: 1rem;
  color: rgba(246, 243, 236, 0.62);
  font-size: 0.78rem;
}
.vip-tiers, .vip-privileges, .vip-seasons, .vip-shares {
  display: grid;
  gap: 0.75rem;
}
.vip-tier, .vip-privilege, .vip-season, .vip-share, .vip-panel {
  border: 1px solid var(--uml-line, rgba(212, 181, 106, 0.28));
  border-radius: 1.25rem;
  padding: 1rem 1.05rem 1.05rem;
  background: color-mix(in srgb, var(--uml-bg, transparent) 55%, transparent);
}
.vip-tier[data-current="yes"] { border-color: #d4b56a; }
.vip-tier h3, .vip-season h3, .vip-share h3 { font-size: 1.35rem; letter-spacing: -0.03em; }
.vip-muted { margin-top: 0.35rem; color: var(--uml-muted, #b7b1a6); line-height: 1.5; }
.vip-section { margin-top: 2.25rem; }
.vip-section h2 { font-size: clamp(1.8rem, 3vw, 2.6rem); letter-spacing: -0.03em; }
.vip-privilege dt {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  align-items: baseline;
  font-size: 1.05rem;
}
.vip-privilege dd { margin: 0.4rem 0 0; color: var(--uml-muted, #b7b1a6); line-height: 1.55; }
.vip-status {
  flex: none;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  font-size: 0.68rem;
  color: #d4b56a;
}
.vip-privilege[data-status="later"] { opacity: 0.72; }
.vip-fields, .vip-actions, .vip-chips { display: flex; flex-wrap: wrap; gap: 0.6rem; }
.vip-fields { margin-top: 0.8rem; }
.vip-field { display: grid; gap: 0.3rem; min-width: min(100%, 12rem); flex: 1; }
.vip-field span, .vip-legend {
  letter-spacing: 0.14em;
  text-transform: uppercase;
  font-size: 0.68rem;
  color: var(--uml-muted, #b7b1a6);
}
.vip-club fieldset { border: 0; margin: 0.8rem 0 0; padding: 0; min-inline-size: 0; }
.vip-club input, .vip-club textarea, .vip-club button { font: inherit; color: inherit; }
.vip-club input, .vip-club textarea {
  width: 100%;
  border: 1px solid var(--uml-line, rgba(212, 181, 106, 0.35));
  background: transparent;
  border-radius: 0.85rem;
  padding: 0.7rem 0.75rem;
}
html[data-theme="snow"] [data-bot="returning-guest-club"] input,
html[data-theme="snow"] [data-bot="returning-guest-club"] textarea {
  background: rgba(255, 255, 255, 0.62);
}
.vip-club textarea { min-height: 5.5rem; resize: vertical; }
.vip-club :focus-visible {
  outline: 2px solid #d4b56a;
  outline-offset: 3px;
}
.vip-chip, .vip-ghost, .vip-solid {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
  padding: 0.65rem 0.95rem;
  cursor: pointer;
  text-decoration: none;
}
.vip-chip, .vip-ghost {
  border: 1px solid var(--uml-gold, #d4b56a);
  background: transparent;
  color: inherit;
}
.vip-chip[aria-checked="true"], .vip-solid {
  background: #d4b56a;
  border: 1px solid #d4b56a;
  color: #1a1408;
}
.vip-url {
  margin-top: 0.55rem;
  overflow-wrap: anywhere;
  font-size: 0.82rem;
  color: var(--uml-muted, #b7b1a6);
}
.vip-preview {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: inherit;
  line-height: 1.55;
  margin-top: 0.8rem;
}
.vip-live {
  min-height: 1.2rem;
  margin-top: 0.45rem;
  color: #d4b56a;
  font-size: 0.82rem;
}
@media (min-width: 900px) {
  .vip-hero { grid-template-columns: minmax(18rem, 24rem) minmax(0, 1fr); align-items: stretch; }
  .vip-tiers { grid-template-columns: 1fr; }
  .vip-seasons, .vip-shares { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="returning-guest-club"] .vip-pass::after {
    animation: vip-pass-sheen 8s ease-in-out infinite;
  }
  [data-bot="returning-guest-club"] .vip-chip,
  [data-bot="returning-guest-club"] .vip-ghost,
  [data-bot="returning-guest-club"] .vip-solid {
    transition: transform 160ms ease, background-color 160ms ease;
  }
}
@keyframes vip-pass-sheen {
  0%, 70%, 100% { transform: translateX(-55%); opacity: 0; }
  82% { opacity: 0.9; }
  92% { transform: translateX(55%); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="returning-guest-club"] .vip-pass,
  [data-bot="returning-guest-club"] .vip-pass::before,
  [data-bot="returning-guest-club"] .vip-pass::after,
  [data-bot="returning-guest-club"] .vip-chip,
  [data-bot="returning-guest-club"] .vip-ghost,
  [data-bot="returning-guest-club"] .vip-solid {
    animation: none !important;
    transition: none !important;
    transform: none !important;
  }
}
`;

type Notice = { token: string; ok: boolean } | null;

async function writeClipboard(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // A refused async clipboard still has the textarea path below.
  }
  try {
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

function copyLabel(token: string, idle: string, notice: Notice): string {
  if (notice?.token !== token) return idle;
  return notice.ok ? CLUB_LABELS.copied : CLUB_LABELS.copyFailed;
}

function MembershipPass({ recognition, guestName }: { recognition: AlumniRecognition; guestName: string }) {
  const tierName = recognition.tier?.name ?? CLUB_LABELS.stayCountMissing;
  return (
    <article className="vip-pass" data-bot="vip-pass" data-tier={recognition.tier?.id ?? 'unplaced'} data-known={recognition.known ? 'yes' : 'no'} aria-label={`${tierName} pass`}>
      <div className="vip-pass-top">
        <p className="vip-pass-brand">{CLUB_LABELS.brand}</p>
        <BrandMark className="vip-mark" />
      </div>
      <div className="vip-pass-body">
        <p className="vip-pass-kicker">{CLUB_LABELS.passKicker}</p>
        <h3 className="font-display vip-pass-tier">{tierName}</h3>
        <p className="vip-pass-guest" data-bot="vip-pass-guest">{guestName}</p>
        <p className="vip-pass-count uml-num font-display" data-bot="vip-stay-count">
          {recognition.known ? recognition.stays : '—'}
        </p>
        <p className="vip-pass-count-label">{recognition.known ? CLUB_LABELS.staysOnRecord : CLUB_LABELS.stayCountMissing}</p>
        <p className="vip-pass-line" data-bot="vip-recognition">{recognition.line}</p>
      </div>
      <ul className="vip-pass-list">
        {recognition.privileges.map((item) => (
          <li key={item.id} data-active={item.status === 'yours' ? 'yes' : 'no'}>
            {item.title}
          </li>
        ))}
      </ul>
      <p className="vip-pass-foot">{PASS_FOOTNOTE}</p>
    </article>
  );
}

function TierBoard({ recognition }: { recognition: AlumniRecognition }) {
  return (
    <div className="vip-tiers">
      {ALUMNI_TIERS.map((tier) => {
        const current = recognition.tier?.id === tier.id;
        return (
          <article key={tier.id} className="vip-tier" data-bot={`vip-tier-${tier.id}`} data-current={current ? 'yes' : 'no'} aria-current={current ? 'true' : undefined}>
            <p className="vip-kicker">{tierRangeLabel(tier)}</p>
            <h3 className="font-display">{tier.name}</h3>
            <p className="vip-muted">{tier.summary}</p>
          </article>
        );
      })}
    </div>
  );
}

function HousePicker({ house, onHouse }: { house: HouseId; onHouse: (house: HouseId) => void }) {
  return (
    <div className="vip-section" data-bot="vip-house-picker">
      <p className="vip-kicker">{CLUB_LABELS.house}</p>
      <div className="vip-chips" role="radiogroup" aria-label={CLUB_LABELS.house} style={{ marginTop: '0.7rem' }}>
        {VIP_HOUSES.map((id) => {
          const name = houseDisplayName(id) ?? id;
          return (
            <button key={id} type="button" className="vip-chip" role="radio" aria-checked={house === id} data-bot={`vip-house-${id}`} onClick={() => onHouse(id)}>
              {name}
            </button>
          );
        })}
      </div>
      <p className="vip-muted" data-bot="vip-house-sleeps">{sleepsLine(house)}</p>
    </div>
  );
}

function AnniversaryDesk({
  house,
  initialCheckIn,
  initialCheckOut,
}: {
  house: HouseId;
  initialCheckIn: string;
  initialCheckOut: string;
}) {
  const uid = useId();
  const propKey = `${initialCheckIn}|${initialCheckOut}`;
  const [seenProp, setSeenProp] = useState(propKey);
  const [lastIn, setLastIn] = useState(() => dateFieldValue(initialCheckIn));
  const [lastOut, setLastOut] = useState(() => dateFieldValue(initialCheckOut));
  const [yearsAhead, setYearsAhead] = useState<(typeof ANNIVERSARY_YEARS)[number]>(1);
  const [override, setOverride] = useState<{ checkIn: string; checkOut: string } | null>(null);
  if (seenProp !== propKey) {
    setSeenProp(propKey);
    setLastIn(dateFieldValue(initialCheckIn));
    setLastOut(dateFieldValue(initialCheckOut));
    setOverride(null);
  }
  const stayKey = `${lastIn}|${lastOut}|${yearsAhead}`;
  const [seenKey, setSeenKey] = useState(stayKey);
  if (seenKey !== stayKey) {
    setSeenKey(stayKey);
    setOverride(null);
  }
  const suggestion = lastIn || lastOut
    ? yearsAhead === 1
      ? suggestNextAnniversaryWindow(lastIn, lastOut)
      : anniversaryWindow(lastIn, lastOut, yearsAhead)
    : null;
  const checkIn = override?.checkIn ?? (suggestion && suggestion.ok ? suggestion.checkIn : '');
  const checkOut = override?.checkOut ?? (suggestion && suggestion.ok ? suggestion.checkOut : '');
  const href = directBookingHref(house, checkIn, checkOut);
  const openHref = href ?? `/houses/${house}/`;
  const nights = nightsLabel(checkIn, checkOut);
  const guidance = override
    ? chosenDateNote(checkIn, checkOut)
    : suggestion
      ? suggestion.ok
        ? suggestion.note
        : suggestion.reason
      : ANNIVERSARY_HELP;

  return (
    <div className="vip-section" data-bot="vip-anniversary">
      <p className="vip-kicker">{CLUB_LABELS.returnStay}</p>
      <h2 className="font-display">The same week, next year</h2>
      <fieldset>
        <legend className="vip-legend">{CLUB_LABELS.lastStay}</legend>
        <div className="vip-fields">
          <label className="vip-field" htmlFor={`${uid}-last-in`}>
            <span>{CLUB_LABELS.checkIn}</span>
            <input id={`${uid}-last-in`} type="date" data-bot="vip-last-in" value={lastIn} min="2000-01-01" max="2099-12-31" onChange={(event) => setLastIn(event.target.value)} />
          </label>
          <label className="vip-field" htmlFor={`${uid}-last-out`}>
            <span>{CLUB_LABELS.checkOut}</span>
            <input id={`${uid}-last-out`} type="date" data-bot="vip-last-out" value={lastOut} min="2000-01-01" max="2099-12-31" onChange={(event) => setLastOut(event.target.value)} />
          </label>
        </div>
      </fieldset>
      <div className="vip-chips" role="radiogroup" aria-label={CLUB_LABELS.years} style={{ marginTop: '0.8rem' }}>
        {ANNIVERSARY_YEARS.map((year) => (
          <button key={year} type="button" className="vip-chip" role="radio" aria-checked={yearsAhead === year} data-bot={`vip-year-${year}`} onClick={() => setYearsAhead(year)}>
            {year}
          </button>
        ))}
      </div>
      <fieldset>
        <legend className="vip-legend">{CLUB_LABELS.returnStay}</legend>
        <div className="vip-fields">
          <label className="vip-field" htmlFor={`${uid}-return-in`}>
            <span>{CLUB_LABELS.checkIn}</span>
            <input
              id={`${uid}-return-in`}
              type="date"
              data-bot="vip-return-in"
              value={checkIn}
              min="2000-01-01"
              max="2099-12-31"
              onChange={(event) => setOverride({ checkIn: event.target.value, checkOut })}
            />
          </label>
          <label className="vip-field" htmlFor={`${uid}-return-out`}>
            <span>{CLUB_LABELS.checkOut}</span>
            <input
              id={`${uid}-return-out`}
              type="date"
              data-bot="vip-return-out"
              value={checkOut}
              min="2000-01-01"
              max="2099-12-31"
              onChange={(event) => setOverride({ checkIn, checkOut: event.target.value })}
            />
          </label>
        </div>
      </fieldset>
      {nights ? <p className="vip-muted" data-bot="vip-anniversary-nights">{nights}</p> : null}
      <p className="vip-muted" data-bot="vip-anniversary-note">{guidance}</p>
      <div className="vip-actions" style={{ marginTop: '0.9rem' }}>
        <a className="vip-solid" data-bot="vip-anniversary-open" href={openHref}>
          {href ? CLUB_LABELS.openDates : CLUB_LABELS.openHouse}
        </a>
        {override && suggestion?.ok ? (
          <button type="button" className="vip-ghost" data-bot="vip-anniversary-reset" onClick={() => setOverride(null)}>
            {CLUB_LABELS.resetDates}
          </button>
        ) : null}
      </div>
      <p className="vip-url" data-bot="vip-anniversary-href">{openHref}</p>
      <p className="vip-muted" data-bot="vip-anniversary-link-note">{ANNIVERSARY_LINK_NOTE}</p>
    </div>
  );
}

function ReferralDesk({ house, name, onName }: { house: HouseId; name: string; onName: (name: string) => void }) {
  const uid = useId();
  const [channel, setChannel] = useState<ReferralChannel>('imessage');
  const [note, setNote] = useState('');
  const [notice, setNotice] = useState<Notice>(null);
  const draft = composeReferralMessage({ channel, guestName: name, house, note });
  const noteState = shareNoteState(note);
  const active = REFERRAL_CHANNELS.find((item) => item.id === channel) ?? REFERRAL_CHANNELS[0];

  function copy(value: string, token: string) {
    void writeClipboard(value).then((ok) => {
      setNotice({ token, ok });
      window.setTimeout(() => {
        setNotice((current) => (current?.token === token ? null : current));
      }, 1800);
    });
  }

  return (
    <div className="vip-section" data-bot="vip-referral">
      <p className="vip-kicker">{CLUB_LABELS.shareTitle}</p>
      <h2 className="font-display">Pass the houses on</h2>
      <p className="vip-muted" data-bot="vip-referral-lead">{referralLeadLabel(house)}</p>
      <div className="vip-chips" role="radiogroup" aria-label={CLUB_LABELS.shareTitle} style={{ marginTop: '0.8rem' }}>
        {REFERRAL_CHANNELS.map((item) => (
          <button
            key={item.id}
            type="button"
            className="vip-chip"
            role="radio"
            aria-checked={channel === item.id}
            data-bot={`vip-channel-${item.id}`}
            onClick={() => setChannel(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="vip-fields">
        <label className="vip-field" htmlFor={`${uid}-name`}>
          <span>{CLUB_LABELS.yourName}</span>
          <input id={`${uid}-name`} data-bot="vip-guest-name" value={name} autoComplete="name" maxLength={40} onChange={(event) => onName(event.target.value)} />
        </label>
        <label className="vip-field" htmlFor={`${uid}-note`} style={{ flexBasis: '100%' }}>
          <span>{CLUB_LABELS.yourNote}</span>
          <textarea id={`${uid}-note`} data-bot="vip-guest-note" value={note} maxLength={180} placeholder={CLUB_LABELS.notePlaceholder} onChange={(event) => setNote(event.target.value)} />
        </label>
      </div>
      {noteState === 'omitted' ? <p className="vip-muted" data-bot="vip-note-omitted">{CLUB_LABELS.noteOmitted}</p> : null}
      {draft.subject ? <p className="vip-muted" data-bot="vip-referral-subject">{draft.subject}</p> : null}
      <pre className="vip-preview vip-panel" data-bot="vip-referral-preview">{draft.body}</pre>
      <div className="vip-actions" style={{ marginTop: '0.9rem' }}>
        <button type="button" className="vip-solid" data-bot="vip-copy-referral" onClick={() => copy(draft.body, 'referral')}>
          {copyLabel('referral', CLUB_LABELS.copyReferral, notice)}
        </button>
        <a
          className="vip-ghost"
          data-bot={`vip-open-${draft.channel}`}
          href={draft.href}
          target={draft.href.startsWith('http') ? '_blank' : undefined}
          rel={draft.href.startsWith('http') ? 'noreferrer' : undefined}
        >
          {active.action}
        </a>
      </div>
      <p className="vip-live" role="status" data-bot="vip-copy-status">{notice ? copyLabel(notice.token, '', notice) : ''}</p>
      <ul className="vip-shares" style={{ marginTop: '1.1rem', padding: 0, listStyle: 'none' }}>
        {VIP_HOUSES.map((id) => {
          const title = houseDisplayName(id);
          const url = galleryShareUrl(id);
          const sleeps = sleepsLine(id);
          if (!title || !url || !sleeps) return null;
          return (
            <li key={id} className="vip-share" data-bot={`vip-share-${id}`}>
              <h3 className="font-display">{title}</h3>
              <p className="vip-muted">{sleeps}</p>
              <p className="vip-url">{url}</p>
              <div className="vip-actions" style={{ marginTop: '0.75rem' }}>
                <button type="button" className="vip-ghost" data-bot={`vip-copy-gallery-${id}`} onClick={() => copy(url, `gallery-${id}`)}>
                  {copyLabel(`gallery-${id}`, CLUB_LABELS.copyGallery, notice)}
                </button>
                <a className="vip-ghost" href={url} target="_blank" rel="noreferrer">
                  {CLUB_LABELS.viewGallery}
                </a>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="vip-muted" data-bot="vip-gallery-host">{galleryHostNote()}</p>
    </div>
  );
}

export type ReturningGuestClubProps = {
  house?: HouseId;
  /** Whole direct stays already completed. Omit when the count is unknown. */
  completedDirectStays?: number;
  guestName?: string;
  lastCheckIn?: string;
  lastCheckOut?: string;
};

export function ReturningGuestClub(props: ReturningGuestClubProps) {
  const requested = props.house ?? 'river';
  const [house, setHouse] = useState<HouseId>(requested);
  const [seenHouse, setSeenHouse] = useState(requested);
  if (seenHouse !== requested) {
    setSeenHouse(requested);
    setHouse(requested);
  }
  const propName = props.guestName ?? '';
  const [name, setName] = useState(propName);
  const [seenName, setSeenName] = useState(propName);
  if (seenName !== propName) {
    setSeenName(propName);
    setName(propName);
  }
  const recognition = recognizeAlumni(props.completedDirectStays);
  const guestName = displayGuestName(name);

  return (
    <section
      id="returning-guest-club"
      className="vip-club"
      data-bot="returning-guest-club"
      data-themes="alpine-pine fresh-snow"
      data-house={house}
      data-tier={recognition.tier?.id ?? 'unplaced'}
      data-known={recognition.known ? 'yes' : 'no'}
      aria-label="Returning guest club and referral hub"
    >
      <style>{CLUB_CSS}</style>
      <header>
        <p className="uml-kicker">{CLUB_LABELS.kicker}</p>
        <h2 className="font-display vip-title">{CLUB_LABELS.title}</h2>
        <p className="vip-deck" data-bot="vip-honesty">{HONESTY_LINE}</p>
      </header>
      <div className="vip-hero">
        <MembershipPass recognition={recognition} guestName={guestName} />
        <TierBoard recognition={recognition} />
      </div>
      <div className="vip-section">
        <p className="vip-kicker">{CLUB_LABELS.privilegesTitle}</p>
        <h2 className="font-display">What the pass includes</h2>
        <dl className="vip-privileges" style={{ marginTop: '0.9rem' }}>
          {recognition.privileges.map((item) => (
            <div key={item.id} className="vip-privilege" data-bot={`vip-privilege-${item.id}`} data-status={item.status}>
              <dt>
                <span>{item.title}</span>
                <span className="vip-status">{item.statusLabel}</span>
              </dt>
              <dd>{item.detail}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="vip-section">
        <p className="vip-kicker">Seasonal windows</p>
        <h2 className="font-display">First look, when it is yours</h2>
        <ul className="vip-seasons" style={{ marginTop: '0.9rem', padding: 0, listStyle: 'none' }}>
          {seasonalWindows().map((item) => (
            <li key={item.id} className="vip-season" data-bot={`vip-season-${item.id}`}>
              <h3 className="font-display">{item.title}</h3>
              <p className="vip-muted">{item.detail}</p>
            </li>
          ))}
        </ul>
        <p className="vip-muted" data-bot="vip-season-caption">{seasonalCaption(recognition)}</p>
      </div>
      <HousePicker house={house} onHouse={setHouse} />
      <AnniversaryDesk house={house} initialCheckIn={props.lastCheckIn ?? ''} initialCheckOut={props.lastCheckOut ?? ''} />
      <ReferralDesk house={house} name={name} onName={setName} />
    </section>
  );
}
