import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { api, formatCurrency, PROPERTIES } from '../lib/api';
import { payoutPlatform, receivedPayoutView, usesChannelPayout } from '../lib/channel-payout';
import { useViewer } from '../lib/platform/viewer';
import { guestPartySize, QUICK_SURVEY_TEXT_FIELDS } from '../lib/quick-guest-survey';
import { ChannelPayoutVerification } from './ChannelPayoutImport';
import { GuestStayCard } from './GuestStayCard';
import { StayHostThread } from './StayHostThread';
import { StayMessageSender } from './StayMessageSender';

type DossierData = Awaited<ReturnType<typeof api.getGuestSurveys>>;
type Notice = { text: string; error?: boolean };
type Contact = { guestEmail: string; guestPhone: string; confirmationCode: string };
const PANEL = 'uml-panel rounded-3xl p-4 sm:p-6';
const MUTED = 'text-sm text-[var(--uml-muted)]';
const INPUT = 'mt-1 w-full min-w-0 rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-2 text-base';

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-semibold text-[var(--uml-muted)]">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium">{children}</dd>
    </div>
  );
}

function dateLabel(day: string): string {
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.valueOf()) ? day : date.toLocaleDateString('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
}

async function copyLink(link: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(link);
    return true;
  } catch {
    return false;
  }
}

async function readDossier(reservationId: string): Promise<DossierData> {
  const result = await api.getGuestSurveys(reservationId);
  if (result.storageReads === 'paused') throw new Error(result.error ?? 'Saved bookings could not be read.');
  return result;
}

export function GuestDossierPage({
  reservationId,
  onPayoutsChanged,
}: {
  reservationId: string;
  onPayoutsChanged?: () => void | Promise<void>;
}) {
  const [data, setData] = useState<DossierData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const [draft, setDraft] = useState<Contact | null>(null);
  const [contactNotice, setContactNotice] = useState<Notice | null>(null);
  const [deliveryNotice, setDeliveryNotice] = useState<(Notice & { kind: 'quick' | 'portal'; link?: string }) | null>(null);
  const [issuedToken, setIssuedToken] = useState<string>();
  const [busy, setBusy] = useState('');
  const [importNote, setImportNote] = useState('');
  const contactImportTried = useRef(new Set<string>());
  const viewer = useViewer();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [reservationId]);

  useEffect(() => {
    let active = true;
    void readDossier(reservationId).then((result) => {
      if (!active) return;
      setData(result);
      setLoadError('');
    }).catch((err: unknown) => {
      if (!active) return;
      setData(null);
      setLoadError(err instanceof Error ? err.message : 'This guest stay could not be opened.');
    });
    return () => { active = false; };
  }, [reservationId, revision]);

  const stay = data?.reservations.find((row) => row.id === reservationId);
  const survey = data?.surveys.find((row) => row.reservationId === reservationId && row.propertyId === stay?.propertyId);
  const token = issuedToken ?? survey?.token ?? stay?.surveyToken;
  const quick = survey?.quickSurvey;
  const answers = survey?.answers;
  const contact: Contact = draft ?? {
    guestEmail: stay?.guestEmail ?? '',
    guestPhone: stay?.guestPhone ?? '',
    confirmationCode: stay?.confirmationCode ?? survey?.confirmationCode ?? '',
  };
  const canEmail = Boolean(stay?.guestEmail?.trim() && data?.gmail?.connected);
  const canText = Boolean(stay?.guestPhone?.trim() && data?.sms?.configured);
  const canWrite = Boolean(stay && !viewer.readOnly && stay.status !== 'cancelled' && stay.status !== 'blocked');

  async function reloadAfterPayout() {
    const [result] = await Promise.all([readDossier(reservationId), onPayoutsChanged?.()]);
    setData(result);
    setLoadError('');
  }

  useEffect(() => {
    if (!stay || !canWrite) return;
    if (stay.guestEmail?.trim() && stay.guestPhone?.trim()) return;
    if (stay.propertyId !== 'lindon' && stay.propertyId !== 'river') return;
    const source = (stay.source ?? '').toLowerCase();
    if (source.trim() && !/airbnb|vrbo|homeaway|hospitable/.test(source)) return;
    if (contactImportTried.current.has(stay.id)) return;
    contactImportTried.current.add(stay.id);
    let active = true;
    void api.importChannelContacts(stay.id).then((result) => {
      if (!active) return;
      if (result.updated > 0) {
        setImportNote('');
        setRevision((n) => n + 1);
        return;
      }
      if (result.reason && result.reason !== 'Every stay already has an email and a phone.') setImportNote(result.reason);
    }).catch((err: unknown) => {
      if (active) setImportNote(err instanceof Error ? err.message : 'Airbnb and VRBO contacts could not be read.');
    });
    return () => { active = false; };
  }, [stay, canWrite]);

  async function saveContacts(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stay || !draft || !canWrite || busy) return;
    setBusy('contacts');
    setContactNotice(null);
    try {
      const saved = await api.updateReservationContacts(reservationId, draft, stay.version);
      setData((current) => current && { ...current, reservations: [receivedPayoutView(saved)] });
      setDraft(null);
      setContactNotice({ text: 'Contact details saved.' });
    } catch (err) {
      setContactNotice({ text: err instanceof Error ? err.message : 'Could not save contact details.', error: true });
    } finally {
      setBusy('');
    }
  }

  async function sendQuick() {
    if (!stay || !canWrite || busy) return;
    const channels: Array<'sms' | 'email'> = [];
    if (canText) channels.push('sms');
    if (canEmail) channels.push('email');
    if (channels.length === 0) {
      await deliver('quick', 'none');
      return;
    }
    setBusy('quick-send');
    setDeliveryNotice(null);
    const done: string[] = [];
    const problems: string[] = [];
    let link: string | undefined;
    let token: string | undefined;
    for (const channel of channels) {
      try {
        const result = await api.sendGuestSurvey({ reservationId, channel, form: 'quick' });
        token = result.token;
        link = result.link;
        done.push(channel === 'sms' ? `texted ${stay.guestPhone}` : `emailed ${stay.guestEmail}`);
      } catch (err) {
        const failure = err as { link?: string; token?: string } | null;
        if (failure?.token) token = failure.token;
        if (failure?.link) link = failure.link;
        problems.push(err instanceof Error ? err.message : 'The message could not be sent.');
      }
    }
    if (token) setIssuedToken(token);
    let fallback = '';
    if (problems.length > 0 && link) fallback = (await copyLink(link)) ? ' Link copied.' : ' You can still copy the link below.';
    const text = [done.length ? `Sent: ${done.join(' and ')}.` : '', problems.join(' '), fallback.trim()]
      .filter(Boolean)
      .join(' ');
    setDeliveryNotice({ kind: 'quick', link, text, error: done.length === 0 });
    setBusy('');
  }

  async function deliver(kind: 'quick' | 'portal', channel: 'email' | 'sms' | 'none') {
    if (!stay || !canWrite || busy) return;
    setBusy(`${kind}-${channel}`);
    setDeliveryNotice(null);
    try {
      const result = await api.sendGuestSurvey({
        reservationId,
        channel,
        ...(kind === 'quick' ? { form: 'quick' } : {}),
      });
      setIssuedToken(result.token);
      if (channel === 'none') {
        const copied = await copyLink(result.link);
        setDeliveryNotice({ kind, link: result.link, text: copied ? 'Link copied. No message was sent.' : 'Link ready to copy. No message was sent.' });
      } else {
        const to = channel === 'email' ? stay.guestEmail : stay.guestPhone;
        setDeliveryNotice({ kind, text: `Sent by ${channel === 'email' ? 'email' : 'text'} to ${to}.` });
      }
    } catch (err) {
      const failure = err as { link?: string; token?: string; alternatives?: string } | null;
      if (failure?.token) setIssuedToken(failure.token);
      const fallback = failure?.link
        ? (await copyLink(failure.link) ? ' Link copied.' : ' You can still copy the link below.')
        : '';
      setDeliveryNotice({
        kind,
        link: failure?.link,
        text: `${err instanceof Error ? err.message : 'The message could not be sent.'}${fallback}${failure?.alternatives ? ` ${failure.alternatives}` : ''}`,
        error: true,
      });
    } finally {
      setBusy('');
    }
  }

  function deliveryFeedback(kind: 'quick' | 'portal') {
    if (deliveryNotice?.kind !== kind) return null;
    return (
      <div className="mt-3 space-y-2">
        <p role={deliveryNotice.error ? 'alert' : 'status'} className={deliveryNotice.error ? 'text-sm text-rose-400' : MUTED}>
          {deliveryNotice.text}
        </p>
        {deliveryNotice.link && (
          <label className="block text-xs">
            {kind === 'quick' ? 'Survey link' : 'Guest app link'}
            <input readOnly value={deliveryNotice.link} onFocus={(event) => event.target.select()} className={INPUT} />
          </label>
        )}
      </div>
    );
  }

  if (!stay) {
    return (
      <section className={`${PANEL} space-y-4`}>
        <a href="#/guests" className="uml-nav inline-flex">← Back to Guests</a>
        <p role={loadError ? 'alert' : 'status'}>{loadError || (data ? 'This guest stay is not available.' : 'Opening guest dossier…')}</p>
        {loadError && <button type="button" className="uml-nav" onClick={() => setRevision((n) => n + 1)}>Retry</button>}
      </section>
    );
  }

  const property = PROPERTIES[stay.propertyId]?.name ?? stay.propertyId;
  const party = guestPartySize(quick, answers, stay.note);
  const occasion = answers?.occasionNote || answers?.celebrationDetail || answers?.occasions?.join(', ') || answers?.celebration;
  const guestTotal = typeof stay.guestTotal === 'number' && Number.isFinite(stay.guestTotal) && stay.guestTotal > 0
    ? formatCurrency(stay.guestTotal) : 'Not recorded';
  const cancelled = stay.status === 'cancelled';
  const payoutVerified = stay.status !== 'blocked' && !stay.channelPayoutPending && Boolean(stay.channelPayout);
  const payoutPending = !cancelled && stay.channelPayoutPending;
  const payout = cancelled ? stay.cancellationIncome : stay.payout;
  const payoutValue = payoutPending
    ? 'Not yet verified'
    : typeof payout === 'number' && Number.isFinite(payout) && (payoutVerified || payout > 0)
      ? formatCurrency(payout)
      : 'Not recorded';
  const canRecordPayout = canWrite && viewer.role === 'admin' && Boolean(payoutPlatform(stay.source)) && (payoutPending || payoutVerified);
  const hasPostedTransactions = payoutVerified && Boolean(stay.channelPayout?.entries?.length);
  const payoutFormHint = hasPostedTransactions
    ? 'This payout has posted transactions. To correct it, import the adjusting transaction.'
    : !stay.confirmationCode?.trim()
      ? 'Save the platform confirmation code under Edit contact details before recording a payout.'
      : null;
  const phone = stay.guestPhone?.trim() || (answers?.cell?.trim() ? `${answers.cell.trim()} (guest preferences)` : 'Not on file');
  const portalPath = token ? `/stay/${encodeURIComponent(token)}` : null;

  return (
    <div className="space-y-5" data-bot="guest-dossier">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <a href="#/guests" className="uml-nav inline-flex">← Back to Guests</a>
        <button type="button" className="uml-nav" disabled={Boolean(busy)} onClick={() => setRevision((n) => n + 1)}>Refresh dossier</button>
      </div>
      <header className={PANEL}>
        <p className="uml-kicker">{property}</p>
        <h1 className="mt-1 break-words font-display text-4xl">{stay.guestName}</h1>
        <p className={`mt-2 ${MUTED}`}>{stay.source || 'Booking source not recorded'} · <span className="capitalize">{stay.status ?? 'confirmed'}</span></p>
        <dl className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Fact label="Check-in"><time dateTime={stay.checkIn}>{dateLabel(stay.checkIn)}</time></Fact>
          <Fact label="Check-out"><time dateTime={stay.checkOut}>{dateLabel(stay.checkOut)}</time></Fact>
          <Fact label="Overnight guests">{party ?? 'Not recorded'}</Fact>
          {!usesChannelPayout(stay.source) && <Fact label="Booking amount (before tax)">{guestTotal}</Fact>}
          <Fact label={cancelled ? 'Cancellation income' : payoutVerified ? 'Host payout (received)' : 'Host payout'}>{payoutValue}</Fact>
          <Fact label="Confirmation code">{stay.confirmationCode || survey?.confirmationCode || 'Not on file'}</Fact>
          {stay.units && stay.units.length > 0 && <Fact label="Booked spaces">{stay.units.join(', ')}</Fact>}
        </dl>
        {canRecordPayout && (payoutFormHint
          ? <p className={`mt-4 ${MUTED}`}>{payoutFormHint}</p>
          : <ChannelPayoutVerification
              stay={stay}
              disabled={Boolean(busy)}
              saving={busy === 'payout'}
              onSavingChange={(saving) => setBusy(saving ? 'payout' : '')}
              onSaved={reloadAfterPayout}
            />)}
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-5">
          <section className={PANEL}>
            <h2 className="font-display text-2xl">Contact details</h2>
            <dl className="mt-3 grid grid-cols-2 gap-4">
              <Fact label="Phone">{phone}</Fact>
              <Fact label="Email">{stay.guestEmail?.trim() || 'Not on file'}</Fact>
            </dl>
            {importNote && <p className={`mt-3 ${MUTED}`}>{importNote}</p>}
            {canWrite && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-semibold">Edit contact details</summary>
                <form className="mt-3 space-y-3" onSubmit={(event) => void saveContacts(event)}>
                  <label className="block text-sm">Email<input type="email" value={contact.guestEmail} className={INPUT} onChange={(event) => setDraft({ ...contact, guestEmail: event.target.value })} /></label>
                  <label className="block text-sm">Phone<input type="tel" value={contact.guestPhone} className={INPUT} onChange={(event) => setDraft({ ...contact, guestPhone: event.target.value })} /></label>
                  <label className="block text-sm">Confirmation code<input value={contact.confirmationCode} className={INPUT} onChange={(event) => setDraft({ ...contact, confirmationCode: event.target.value })} /></label>
                  <button type="submit" className="uml-nav" disabled={!draft || Boolean(busy)}>{busy === 'contacts' ? 'Saving…' : 'Save contact details'}</button>
                  {contactNotice && <p role={contactNotice.error ? 'alert' : 'status'} className={MUTED}>{contactNotice.text}</p>}
                </form>
              </details>
            )}
          </section>

          <section className={PANEL}>
            <h2 className="font-display text-2xl">Send Survey</h2>
            <p className={`mt-2 ${MUTED}`}>A short form: who’s coming, arrival and departure, food, plans, and anything else. The guest count is filled in when the booking already has it.</p>
            <p className={`mt-2 ${MUTED}`}>{quick ? 'Survey completed.' : 'No survey response yet.'}</p>
            {canWrite && (
              <>
                <p className={`mt-2 ${MUTED}`}>
                  {canText && canEmail
                    ? `Texts ${stay.guestPhone} and emails ${stay.guestEmail}.`
                    : canText
                      ? `Texts ${stay.guestPhone}.`
                      : canEmail
                        ? `Emails ${stay.guestEmail}.`
                        : 'No reachable email or phone is on file. Send Survey prepares a link you can share.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className="uml-gold-btn rounded-full px-4 py-2 text-sm disabled:opacity-50" data-bot="quick-survey-send" disabled={Boolean(busy)} onClick={() => void sendQuick()}>
                    {busy.startsWith('quick-') ? 'Sending…' : 'Send Survey'}
                  </button>
                  <button type="button" className="uml-nav" data-bot="quick-survey-copy" disabled={Boolean(busy)} onClick={() => void deliver('quick', 'none')}>Copy survey link</button>
                </div>
              </>
            )}
            {deliveryFeedback('quick')}
            {quick && (
              <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-[var(--uml-line)] pt-4 sm:grid-cols-2" data-bot="quick-survey-answers">
                <Fact label="Overnight guests">{quick.answers.partySize}</Fact>
                {QUICK_SURVEY_TEXT_FIELDS.filter(({ key }) => quick.answers[key]).map(({ key, label }) => (
                  <Fact key={key} label={label}>{quick.answers[key]}</Fact>
                ))}
              </dl>
            )}
          </section>

          <section className={PANEL}>
            <h2 className="font-display text-2xl">Notes and requests</h2>
            <dl className="mt-3 space-y-3">
              <Fact label="Booking notes"><span className="whitespace-pre-wrap">{stay.note?.trim() || 'Not on file'}</span></Fact>
              <Fact label="Occasion">{occasion || 'Not on file'}</Fact>
              <Fact label="Special requests">{[answers?.accessibility, answers?.anythingElse].filter(Boolean).join(' · ') || 'Not on file'}</Fact>
            </dl>
            {(answers || stay.propertyId === 'river') && (
              <details className="mt-4" data-bot="survey-answers">
                <summary className="cursor-pointer text-sm font-semibold">Arrival card and other preferences</summary>
                <div className="mt-3">
                  <GuestStayCard guestName={stay.guestName} propertyName={property} checkIn={stay.checkIn} checkOut={stay.checkOut} confirmationCode={stay.confirmationCode ?? survey?.confirmationCode} propertyId={stay.propertyId} variant={survey?.variant} answers={answers ?? {}} />
                </div>
              </details>
            )}
          </section>
        </div>

        <div className="min-w-0 space-y-5">
          <section className={PANEL}>
            {token ? <StayHostThread key={token} token={token} embedded readOnly={!canWrite} /> : (
              <>
                <h2 className="font-display text-2xl">Guest app messages</h2>
                <p className={`mt-2 ${MUTED}`}>No guest app link yet. Create one below to start a thread.</p>
              </>
            )}
            <p className={`mt-3 border-t border-[var(--uml-line)] pt-3 ${MUTED}`}>Airbnb and Vrbo messages aren’t imported. Check the original booking inbox for those conversations.</p>
            {portalPath && canWrite && <a className="mt-3 inline-flex underline" href={`${portalPath}/host`} data-bot="stay-host-open">Open full guest app thread</a>}
          </section>
          <section className={PANEL}>
            <h2 className="font-display text-2xl">Guest app link</h2>
            <p className={`mt-2 ${MUTED}`}>This opens the full stay guide, separate from the short survey.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {canWrite && <>
                <button type="button" className="uml-nav" data-bot="survey-copy-link" disabled={Boolean(busy)} onClick={() => void deliver('portal', 'none')}>Copy guest app link</button>
                {stay.guestEmail && <button type="button" className="uml-nav" data-bot="survey-email" disabled={Boolean(busy)} onClick={() => void deliver('portal', 'email')}>Email guest app link</button>}
                {stay.guestPhone && <button type="button" className="uml-nav" data-bot="survey-sms" disabled={Boolean(busy)} onClick={() => void deliver('portal', 'sms')}>Text guest app link</button>}
              </>}
              {portalPath && <a className="uml-nav" data-bot="guest-app-preview" href={`${portalPath}?preview=1`} target="_blank" rel="noreferrer">Preview app</a>}
            </div>
            {deliveryFeedback('portal')}
            {token && canWrite && <StayMessageSender key={`${token}:${stay.guestEmail ?? ''}`} token={token} email={stay.guestEmail ?? ''} />}
          </section>
        </div>
      </div>
    </div>
  );
}
