import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { BedDouble, Compass, Flag, Home, MessageCircle } from 'lucide-react';
import { houseStay } from '../lib/house-stay';
import {
  GUEST_PWA_TABS,
  anniversaryWindow,
  arrivalEtaChoices,
  buildAmenityRequests,
  buildButlerGreeting,
  buildCheckInSteps,
  buildDepartureSteps,
  buildHouseGuideCards,
  buildPwaQuickActions,
  canyonCamSummary,
  checkInDoneCount,
  computeJourneyCompletionPct,
  conciergeCreditLine,
  controlsOpen,
  directRebookLine,
  driveTimeLabel,
  explorePlaces,
  EXPLORE_FILTERS,
  formatInstallPromptHint,
  formatStayDate,
  gatedAccessCopy,
  guestSafeText,
  guestSleeps,
  guestUnitScopeLabel,
  houseDirectionsUrl,
  noraGuideReply,
  normalizeEta,
  parseChecklist,
  parseDecisions,
  parseKeepsake,
  placeDirectionsUrl,
  presentProposal,
  proposalForPrompt,
  PROVO_RIVER_GAUGE,
  readChoice,
  readStoredText,
  resolveStayPhase,
  serializeKeepsake,
  sleepingChartLines,
  smartHomeLockLine,
  smartHomeReadyLine,
  stayPhaseCountdown,
  stayPhaseEyebrow,
  stayPrefKey,
  withProposalDecision,
  writeFlag,
  writeStoredText,
  type AmenityRequestId,
  type ConciergeProposal,
  type ExploreFilter,
  type GuestPwaTab,
  type StayKeepsake,
} from '../lib/guest-pwa';
import type { HouseId } from '../lib/market/types';
import { formatDayPill, formatRiverBadge, formatSundanceBadge, usePublicConditions } from '../lib/public-conditions';

/**
 * Mobile-first stay companion.
 *
 * Slots are how StayApp drops in the reel, the smart-home panel, order approval, the sleeping chart,
 * and the scrapbook. This shell owns the five-tab frame, the phase hero, and the unlock gate.
 * A door code is rendered only from `gatedAccessCopy`, which returns null until the server flag allows it.
 */

const GUEST_PWA_CSS = `
[data-bot="guest-stay-pwa"] {
  background: #07110f;
  color: #f4f1ea;
  color-scheme: dark;
  --uml-bg: #07110f;
  --uml-gold: #d4b56a;
  --uml-glacier: #3d8f8a;
  --uml-ink: #f4f1ea;
  --uml-muted: #b7c4bf;
  --uml-card: rgba(16, 36, 33, 0.94);
  --uml-line: rgba(212, 181, 106, 0.28);
  --uml-gold-ink: #1a1408;
}
html[data-theme="snow"] [data-bot="guest-stay-pwa"] {
  background: #f6f3ec;
  color: #1c2b27;
  color-scheme: light;
  --uml-bg: #f6f3ec;
  --uml-gold: #8c6b2f;
  --uml-glacier: #2e7a76;
  --uml-ink: #1c2b27;
  --uml-muted: #5e6f6a;
  --uml-card: rgba(255, 253, 248, 0.96);
  --uml-line: rgba(28, 43, 39, 0.14);
  --uml-gold-ink: #fffdf8;
}
[data-bot="guest-stay-pwa"] [data-touch="true"] {
  min-height: 44px;
}
[data-bot="guest-pwa-dock"] {
  padding-bottom: env(safe-area-inset-bottom);
  background: color-mix(in srgb, var(--uml-bg) 92%, transparent);
  border-top: 1px solid var(--uml-line);
  backdrop-filter: blur(16px);
}
[data-bot="guest-stay-pwa"] :focus-visible {
  outline: 2px solid var(--uml-gold);
  outline-offset: 2px;
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="guest-stay-pwa"] *,
  [data-bot="guest-stay-pwa"] *::before,
  [data-bot="guest-stay-pwa"] *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
@media (prefers-reduced-motion: no-preference) {
  [data-bot="guest-stay-pwa"] button:active {
    transform: scale(0.98);
  }
}
`;

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

type ChatLine = { id: string; from: 'guest' | 'nora'; text: string };

const TAB_ICON = {
  arrival: Home,
  house: BedDouble,
  nora: MessageCircle,
  explore: Compass,
  departure: Flag,
} as const;

export type GuestStayPwaShellProps = {
  token: string;
  house: HouseId;
  guestName?: string;
  checkIn: string;
  checkOut: string;
  /** Mountain calendar day, YYYY-MM-DD. */
  asOf: string;
  units?: readonly string[] | null;
  access: {
    unlocked: boolean;
    acknowledged?: boolean;
    agreementRead?: boolean;
    doorCode?: string | null;
    wifiName?: string | null;
    wifiPassword?: string | null;
    doorNotes?: string | null;
  };
  /** Whole units the desk already posted. Null means no credit has been posted. */
  creditRemaining?: number | null;
  orders?: readonly ConciergeProposal[];
  messages?: readonly ChatLine[];
  initialTab?: GuestPwaTab;
  rulesAcknowledged?: boolean;
  quietAcknowledged?: boolean;
  eta?: string | null;
  onRulesAcknowledged?: (value: boolean) => void;
  onQuietAcknowledged?: (value: boolean) => void;
  onEta?: (value: string) => void;
  onAmenityRequest?: (id: AmenityRequestId) => void;
  onNoraSend?: (text: string) => void;
  onConfirmOrder?: (id: string) => void;
  onDeclineOrder?: (id: string) => void;
  onRebook?: (request: { checkIn: string; checkOut: string; note: string }) => void;
  welcomeReel?: ReactNode;
  guestConcierge?: ReactNode;
  smartHome?: ReactNode;
  orderApproval?: ReactNode;
  scrapbook?: ReactNode;
  sleepingChart?: ReactNode;
};

function browserStorage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

function feelTap() {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  window.navigator.vibrate?.(10);
}

function isIos(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true;
}

export function GuestStayPwaShell({
  token,
  house,
  guestName,
  checkIn,
  checkOut,
  asOf,
  units,
  access,
  creditRemaining = null,
  orders = [],
  messages,
  initialTab,
  rulesAcknowledged,
  quietAcknowledged,
  eta,
  onRulesAcknowledged,
  onQuietAcknowledged,
  onEta,
  onAmenityRequest,
  onNoraSend,
  onConfirmOrder,
  onDeclineOrder,
  onRebook,
  welcomeReel,
  guestConcierge,
  smartHome,
  orderApproval,
  scrapbook,
  sleepingChart,
}: GuestStayPwaShellProps) {
  const phase = resolveStayPhase({ asOf, checkIn, checkOut });
  const [tab, setTab] = useState<GuestPwaTab>(initialTab ?? (phase === 'post_stay' || phase === 'checkout_day' ? 'departure' : 'arrival'));
  const [online, setOnline] = useState(true);
  const [installEvent, setInstallEvent] = useState<InstallPrompt | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [ios, setIos] = useState(false);
  const [rulesLocal, setRulesLocal] = useState(false);
  const [quietLocal, setQuietLocal] = useState(false);
  const [etaLocal, setEtaLocal] = useState('');
  const [checks, setChecks] = useState<boolean[]>([]);
  const [keepsake, setKeepsake] = useState<StayKeepsake>({ highlights: '', privateNote: '', publicNote: '', stars: null });
  const [decisions, setDecisions] = useState<Record<string, 'confirmed' | 'declined'>>({});
  const [localOrders, setLocalOrders] = useState<ConciergeProposal[]>([]);
  const [localThread, setLocalThread] = useState<ChatLine[]>([]);
  const [draft, setDraft] = useState('');
  const [filter, setFilter] = useState<ExploreFilter>('all');
  const [chartOpen, setChartOpen] = useState(false);
  const [asked, setAsked] = useState<Partial<Record<AmenityRequestId, boolean>>>({});
  const conditions = usePublicConditions();

  useEffect(() => {
    const storage = browserStorage();
    const rulesStored = readChoice(storage, stayPrefKey(token, 'rules'));
    const quietStored = readChoice(storage, stayPrefKey(token, 'quiet'));
    if (rulesAcknowledged === undefined) setRulesLocal(rulesStored ?? access.acknowledged === true);
    if (quietAcknowledged === undefined) setQuietLocal(quietStored ?? access.acknowledged === true);
    if (eta === undefined) setEtaLocal(normalizeEta(house, readStoredText(storage, stayPrefKey(token, 'eta'))));
    setChecks(parseChecklist(readStoredText(storage, stayPrefKey(token, 'checkout')), buildDepartureSteps(house).length));
    setKeepsake(parseKeepsake(readStoredText(storage, stayPrefKey(token, 'keepsake'))));
    setDecisions(parseDecisions(readStoredText(storage, stayPrefKey(token, 'orders'))));
  }, [token, house, eta, rulesAcknowledged, quietAcknowledged, access.acknowledged]);

  useEffect(() => {
    setLocalOrders([]);
    setLocalThread([]);
    setAsked({});
  }, [token, house]);

  useEffect(() => {
    const sync = () => setOnline(typeof navigator === 'undefined' ? true : navigator.onLine);
    sync();
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    return () => {
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', sync);
    };
  }, []);

  useEffect(() => {
    setStandalone(isStandalone());
    setIos(isIos());
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPrompt);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const rulesOn = rulesAcknowledged ?? rulesLocal;
  const quietOn = quietAcknowledged ?? quietLocal;
  const etaOn = normalizeEta(house, eta === undefined ? etaLocal : eta);
  const scope = guestUnitScopeLabel(house, units);
  const countdown = stayPhaseCountdown({ asOf, checkIn, checkOut, house });
  const checkInSteps = buildCheckInSteps({
    house,
    phase,
    etaChosen: Boolean(etaOn),
    rulesAcknowledged: rulesOn,
    quietAcknowledged: quietOn,
    unlocked: access.unlocked,
    agreementRead: access.agreementRead,
  });
  const departureSteps = useMemo(() => buildDepartureSteps(house), [house]);
  const departureDone = departureSteps.filter((_, index) => checks[index] === true).length;
  const completion = computeJourneyCompletionPct({
    phase,
    checkInDone: checkInDoneCount(checkInSteps),
    checkInTotal: checkInSteps.length,
    departureDone,
    departureTotal: departureSteps.length,
  });
  const accessCopy = gatedAccessCopy({
    phase,
    unlocked: access.unlocked,
    acknowledged: rulesOn && quietOn,
    agreementRead: access.agreementRead,
    doorCode: access.doorCode,
    wifiName: access.wifiName,
    wifiPassword: access.wifiPassword,
    doorNotes: access.doorNotes,
  });
  const liveSnow = conditions.kind === 'live' ? formatSundanceBadge(conditions.data.sundance) : '';
  const liveRiver = conditions.kind === 'live' ? formatRiverBadge(conditions.data.river) : '';
  const liveWeather =
    conditions.kind === 'live'
      ? (conditions.data.houses.find((item) => item.id === house)?.days ?? conditions.data.sundance?.days ?? [])
          .slice(0, 1)
          .map((day) => formatDayPill(day))
          .join(' ')
      : '';
  const greeting = buildButlerGreeting({
    guestName,
    house,
    phase,
    units,
    countdown,
    weatherLine: guestSafeText(liveWeather),
    snowLine: guestSafeText(liveSnow),
    riverLine: guestSafeText(liveRiver),
  });
  const actions = buildPwaQuickActions({ house, phase, units, unlocked: access.unlocked });
  const installHint = formatInstallPromptHint({ standalone, canPrompt: Boolean(installEvent), ios });
  const thread = messages ?? localThread;
  const shownOrders = withProposalDecision(
    [...orders, ...localOrders.filter((order) => !orders.some((parent) => parent.id === order.id))],
    decisions,
  );

  function openTab(next: GuestPwaTab) {
    feelTap();
    setTab(next);
  }

  function setRules(next: boolean) {
    if (rulesAcknowledged === undefined) {
      setRulesLocal(next);
      writeFlag(browserStorage(), stayPrefKey(token, 'rules'), next);
    }
    onRulesAcknowledged?.(next);
  }

  function setQuiet(next: boolean) {
    if (quietAcknowledged === undefined) {
      setQuietLocal(next);
      writeFlag(browserStorage(), stayPrefKey(token, 'quiet'), next);
    }
    onQuietAcknowledged?.(next);
  }

  function setEta(next: string) {
    const clean = normalizeEta(house, next);
    if (eta === undefined) {
      setEtaLocal(clean);
      writeStoredText(browserStorage(), stayPrefKey(token, 'eta'), clean);
    }
    onEta?.(clean);
  }

  function toggleCheck(index: number) {
    feelTap();
    const next = departureSteps.map((_, item) => (item === index ? checks[item] !== true : checks[item] === true));
    setChecks(next);
    writeStoredText(browserStorage(), stayPrefKey(token, 'checkout'), JSON.stringify(next));
  }

  function saveKeepsake(next: StayKeepsake) {
    const clean = parseKeepsake(serializeKeepsake(next));
    setKeepsake(clean);
    writeStoredText(browserStorage(), stayPrefKey(token, 'keepsake'), serializeKeepsake(clean));
  }

  function submit(raw: string) {
    const text = guestSafeText(raw);
    if (!text) {
      if (raw.trim()) {
        const refusal = noraGuideReply({ prompt: raw, house, phase, units, unlocked: access.unlocked });
        if (!messages) setLocalThread((prev) => [...prev, { id: `n-${prev.length}`, from: 'nora', text: refusal }]);
      }
      return;
    }
    onNoraSend?.(text);
    const proposal = proposalForPrompt(text);
    if (proposal) {
      setLocalOrders((prev) => (prev.some((order) => order.id === proposal.id) ? prev : [...prev, proposal]));
    }
    if (!messages) {
      const reply = noraGuideReply({ prompt: text, house, phase, units, unlocked: access.unlocked, snowLine: liveSnow });
      setLocalThread((prev) => [
        ...prev,
        { id: `g-${prev.length}`, from: 'guest', text },
        { id: `n-${prev.length}`, from: 'nora', text: reply },
      ]);
    }
    setDraft('');
    setTab('nora');
  }

  function decide(id: string, status: 'confirmed' | 'declined') {
    feelTap();
    const next = { ...decisions, [id]: status };
    setDecisions(next);
    writeStoredText(browserStorage(), stayPrefKey(token, 'orders'), JSON.stringify(next));
    if (status === 'confirmed') onConfirmOrder?.(id);
    else onDeclineOrder?.(id);
  }

  function rebook() {
    const note = directRebookLine(house, units, checkIn, checkOut);
    const window = anniversaryWindow(checkIn, checkOut);
    onRebook?.({ checkIn: window?.checkIn ?? checkIn, checkOut: window?.checkOut ?? checkOut, note });
    submit(note);
  }

  const openControls = controlsOpen(phase, access.unlocked);

  return (
    <div
      className="guest-pwa mx-auto flex min-h-dvh w-full max-w-lg flex-col"
      data-bot="guest-stay-pwa"
      data-themes="alpine-pine fresh-snow"
      data-phase={phase}
      data-house={house}
      data-access={accessCopy.revealed ? 'open' : 'locked'}
      data-online={online ? 'yes' : 'no'}
    >
      <style>{GUEST_PWA_CSS}</style>
      <div className="flex-1 space-y-4 px-4 pt-5 pb-4">
        {online ? null : (
          <p className="rounded-2xl border px-4 py-3 text-sm" style={{ borderColor: 'var(--uml-line)' }} data-bot="guest-pwa-offline" role="status">
            You are offline. Checklists saved on this phone still open. Live weather waits until the connection returns.
          </p>
        )}
        {tab === 'arrival' ? (
          <ArrivalPanel
            house={house}
            scope={scope}
            phase={phase}
            countdown={countdown}
            completion={completion}
            checkIn={checkIn}
            checkOut={checkOut}
            greeting={greeting}
            installHint={installHint}
            canInstall={Boolean(installEvent) && !standalone && !ios}
            onInstall={() => {
              feelTap();
              void installEvent?.prompt();
              setInstallEvent(null);
            }}
            welcomeReel={welcomeReel}
            units={units}
            steps={checkInSteps}
            eta={etaOn}
            etaChoices={arrivalEtaChoices(house)}
            onEta={setEta}
            rulesOn={rulesOn}
            quietOn={quietOn}
            onRules={setRules}
            onQuiet={setQuiet}
            notes={houseStay(house).notes}
            quietDetail={checkInSteps.find((step) => step.id === 'quiet_hours')?.detail ?? ''}
            access={accessCopy}
            emergency={houseStay(house).emergency}
          />
        ) : null}
        {tab === 'house' ? (
          <HousePanel
            house={house}
            units={units}
            scope={scope}
            openControls={openControls}
            smartHome={smartHome}
            sleepingChart={sleepingChart}
            chartOpen={chartOpen}
            onChart={() => {
              feelTap();
              setChartOpen((open) => !open);
            }}
            phase={phase}
            asked={asked}
            onAsk={(id) => {
              feelTap();
              setAsked((prev) => ({ ...prev, [id]: true }));
              onAmenityRequest?.(id);
            }}
          />
        ) : null}
        {tab === 'nora' ? guestConcierge ? <>{guestConcierge}{orderApproval}</> : (
          <NoraPanel
            greeting={greeting}
            actions={actions}
            onAsk={(prompt) => {
              feelTap();
              submit(prompt);
            }}
            thread={thread}
            draft={draft}
            onDraft={setDraft}
            onSend={() => {
              feelTap();
              submit(draft);
            }}
            credit={conciergeCreditLine(creditRemaining)}
            orders={shownOrders}
            onDecide={decide}
            orderApproval={orderApproval}
          />
        ) : null}
        {tab === 'explore' ? <ExplorePanel house={house} conditions={conditions} filter={filter} onFilter={setFilter} /> : null}
        {tab === 'departure' ? (
          <DeparturePanel
            house={house}
            phase={phase}
            steps={departureSteps}
            checks={checks}
            onToggle={toggleCheck}
            done={departureDone}
            keepsake={keepsake}
            onKeepsake={saveKeepsake}
            scrapbook={scrapbook}
            onRebook={() => {
              feelTap();
              rebook();
            }}
            anniversary={anniversaryWindow(checkIn, checkOut)}
            emergency={houseStay(house).emergency}
          />
        ) : null}
      </div>
      <nav className="sticky bottom-0 z-20 grid grid-cols-5" data-bot="guest-pwa-dock" role="tablist" aria-label="Stay">
        {GUEST_PWA_TABS.map((item) => {
          const Icon = TAB_ICON[item.id];
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              data-touch="true"
              data-bot={`guest-pwa-nav-${item.id}`}
              className="flex min-h-[44px] flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] font-semibold uppercase tracking-[0.14em]"
              style={{ color: selected ? 'var(--uml-gold-ink)' : 'var(--uml-muted)', background: selected ? 'var(--uml-gold)' : 'transparent' }}
              onClick={() => openTab(item.id)}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function Card({ children, bot }: { children: ReactNode; bot?: string }) {
  return (
    <section className="rounded-3xl border p-4" style={{ background: 'var(--uml-card)', borderColor: 'var(--uml-line)', color: 'var(--uml-ink)' }} data-bot={bot}>
      {children}
    </section>
  );
}

function Kicker({ children }: { children: ReactNode }) {
  return <p className="uml-kicker text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: 'var(--uml-gold)' }}>{children}</p>;
}

function ArrivalPanel(props: {
  house: HouseId;
  scope: string;
  phase: ReturnType<typeof resolveStayPhase>;
  countdown: string;
  completion: number;
  checkIn: string;
  checkOut: string;
  greeting: string;
  installHint: string;
  canInstall: boolean;
  onInstall: () => void;
  welcomeReel?: ReactNode;
  units?: readonly string[] | null;
  steps: ReturnType<typeof buildCheckInSteps>;
  eta: string;
  etaChoices: string[];
  onEta: (value: string) => void;
  rulesOn: boolean;
  quietOn: boolean;
  onRules: (value: boolean) => void;
  onQuiet: (value: boolean) => void;
  notes: Array<{ title: string; body: string }>;
  quietDetail: string;
  access: ReturnType<typeof gatedAccessCopy>;
  emergency: string;
}) {
  return (
    <div className="space-y-4" role="tabpanel" data-bot="guest-pwa-panel-arrival">
      <header>
        <Kicker>{stayPhaseEyebrow(props.phase)}</Kicker>
        <h1 className="font-display mt-2 text-4xl leading-none" data-bot="guest-pwa-scope">{props.scope}</h1>
        <p className="mt-2 text-sm" style={{ color: 'var(--uml-muted)' }} data-bot="guest-pwa-sleeps">
          Sleeps {guestSleeps(props.house, props.units)}.
        </p>
      </header>
      <Card bot="guest-pwa-hero">
        <p className="text-xs uppercase tracking-[0.18em]" style={{ color: 'var(--uml-glacier)' }} data-bot="guest-pwa-phase" data-phase={props.phase}>
          {stayPhaseEyebrow(props.phase)}
        </p>
        <p className="mt-2 text-lg" data-bot="guest-pwa-countdown">{props.countdown}</p>
        <p className="mt-1 text-sm" style={{ color: 'var(--uml-muted)' }}>
          {formatStayDate(props.checkIn)} to {formatStayDate(props.checkOut)}
        </p>
        <div className="mt-4 h-1.5 overflow-hidden rounded-full" style={{ background: 'color-mix(in srgb, var(--uml-ink) 12%, transparent)' }} data-bot="guest-pwa-progress">
          <div className="h-full rounded-full" style={{ width: `${props.completion}%`, background: 'var(--uml-glacier)' }} />
        </div>
        <p className="mt-2 text-sm" style={{ color: 'var(--uml-muted)' }}>{props.completion}% of the journey is in place.</p>
      </Card>
      <Card bot="guest-pwa-greeting">
        <Kicker>Nora</Kicker>
        <p className="mt-2 text-base leading-relaxed">{props.greeting}</p>
      </Card>
      <Card bot="guest-pwa-install">
        <Kicker>Home screen</Kicker>
        <p className="mt-2 text-sm leading-relaxed">{props.installHint}</p>
        {props.canInstall ? (
          <button type="button" data-touch="true" className="mt-3 min-h-[44px] rounded-full px-4 text-sm font-semibold" style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)' }} onClick={props.onInstall}>
            Add to Home Screen
          </button>
        ) : null}
      </Card>
      {props.welcomeReel ? <div data-bot="guest-pwa-welcome">{props.welcomeReel}</div> : null}
      <Card bot="guest-pwa-checkin">
        <Kicker>Check-in</Kicker>
        <ol className="mt-3 space-y-3">
          {props.steps.map((step) => (
            <li key={step.id} data-bot={`guest-pwa-step-${step.id}`} data-state={step.state}>
              <p className="text-sm font-semibold">{step.title}</p>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--uml-muted)' }}>{step.detail}</p>
              <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--uml-gold)' }}>{step.state}</p>
            </li>
          ))}
        </ol>
      </Card>
      <Card>
        <label className="block text-sm font-semibold" htmlFor="guest-pwa-eta">Arrival time</label>
        <select
          id="guest-pwa-eta"
          data-bot="guest-pwa-eta"
          data-touch="true"
          className="mt-2 w-full min-h-[44px] rounded-2xl border px-3"
          style={{ background: 'transparent', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' }}
          value={props.eta}
          onChange={(event) => props.onEta(event.target.value)}
        >
          <option value="">Choose a time at or after check-in</option>
          {props.etaChoices.map((choice) => (
            <option key={choice} value={choice}>{choice}</option>
          ))}
        </select>
        <p className="mt-2 text-sm" style={{ color: 'var(--uml-muted)' }}>Earlier than published check-in stays a request.</p>
      </Card>
      <Card>
        <Kicker>House rules</Kicker>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed">
          {props.notes.map((note) => (
            <li key={note.title}><span className="font-semibold">{note.title}. </span>{note.body}</li>
          ))}
        </ul>
        <p className="mt-3 text-sm">{props.quietDetail}</p>
        <label className="mt-3 flex min-h-[44px] items-center gap-3 text-sm" data-bot="guest-pwa-rules" data-touch="true">
          <input type="checkbox" className="h-5 w-5" checked={props.rulesOn} onChange={(event) => props.onRules(event.target.checked)} />
          I have read the house rules
        </label>
        <label className="flex min-h-[44px] items-center gap-3 text-sm" data-bot="guest-pwa-quiet" data-touch="true">
          <input type="checkbox" className="h-5 w-5" checked={props.quietOn} onChange={(event) => props.onQuiet(event.target.checked)} />
          I have read the quiet hours
        </label>
      </Card>
      <AccessCard access={props.access} />
      <Card bot="guest-pwa-directions">
        <Kicker>The drive</Kicker>
        <p className="mt-2 text-sm leading-relaxed">{props.steps.find((step) => step.id === 'directions')?.detail}</p>
        <p className="mt-2 text-sm leading-relaxed" data-bot="guest-pwa-parking">{props.steps.find((step) => step.id === 'parking')?.detail}</p>
        <a data-touch="true" className="mt-3 inline-flex min-h-[44px] items-center text-sm font-semibold" style={{ color: 'var(--uml-gold)' }} href={houseDirectionsUrl(props.house)} target="_blank" rel="noreferrer">
          Directions
        </a>
      </Card>
      <p className="text-sm leading-relaxed" data-bot="guest-pwa-emergency">{props.emergency}</p>
    </div>
  );
}

function AccessCard({ access }: { access: ReturnType<typeof gatedAccessCopy> }) {
  if (!access.revealed) {
    return (
      <Card bot="guest-pwa-door-locked">
        <Kicker>Door and Wi-Fi</Kicker>
        <p className="mt-2 text-sm leading-relaxed">{access.lockedLine}</p>
      </Card>
    );
  }
  return (
    <Card bot="guest-pwa-access-open">
      <Kicker>Door and Wi-Fi</Kicker>
      <Secret label="Door code" value={access.doorCode} empty="The house did not send a door code." bot="guest-pwa-door" />
      <Secret label="Wi-Fi name" value={access.wifiName} empty="The house did not send a Wi-Fi name." bot="guest-pwa-wifi-name" />
      <Secret label="Wi-Fi password" value={access.wifiPassword} empty="The house did not send a Wi-Fi password." bot="guest-pwa-wifi" />
      {access.doorNotes ? <p className="mt-3 text-sm leading-relaxed">{access.doorNotes}</p> : null}
    </Card>
  );
}

function Secret({ label, value, empty, bot }: { label: string; value: string | null; empty: string; bot: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3" data-bot={bot}>
      <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--uml-muted)' }}>{label}</p>
      <p className="font-display text-3xl tracking-wide">{value ?? empty}</p>
      {value ? (
        <button
          type="button"
          data-touch="true"
          className="mt-2 min-h-[44px] rounded-full border px-4 text-sm"
          style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-ink)' }}
          onClick={() => {
            void navigator.clipboard?.writeText(value).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1500);
            });
          }}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      ) : null}
    </div>
  );
}

function HousePanel(props: {
  house: HouseId;
  units?: readonly string[] | null;
  scope: string;
  openControls: boolean;
  smartHome?: ReactNode;
  sleepingChart?: ReactNode;
  chartOpen: boolean;
  onChart: () => void;
  phase: ReturnType<typeof resolveStayPhase>;
  asked: Partial<Record<AmenityRequestId, boolean>>;
  onAsk: (id: AmenityRequestId) => void;
}) {
  const cards = buildHouseGuideCards(props.house, props.units);
  const requests = buildAmenityRequests({ house: props.house, phase: props.phase });
  const chart = sleepingChartLines(props.house, props.units);
  return (
    <div className="space-y-4" role="tabpanel" data-bot="guest-pwa-panel-house">
      <header>
        <Kicker>The house</Kicker>
        <h1 className="font-display mt-2 text-4xl leading-none">{props.scope}</h1>
      </header>
      <div className="space-y-3" data-bot="guest-pwa-guide">
        {cards.map((card) => (
          <Card key={card.id} bot={`guest-pwa-card-${card.id}`}>
            <p className="text-sm font-semibold">{card.title}</p>
            <p className="mt-1 text-sm leading-relaxed" style={{ color: 'var(--uml-muted)' }}>{card.detail}</p>
          </Card>
        ))}
      </div>
      <Card bot={props.openControls ? 'guest-pwa-smart-home' : 'guest-pwa-smart-locked'}>
        <Kicker>House controls</Kicker>
        <p className="mt-2 text-sm leading-relaxed">{props.openControls ? smartHomeReadyLine(props.house, props.units) : smartHomeLockLine(props.house, props.units)}</p>
        {props.openControls ? <div className="mt-4" data-bot="guest-pwa-smart-slot">{props.smartHome ?? <p className="text-sm">The control panel for this stay mounts here.</p>}</div> : null}
      </Card>
      <Card bot="guest-pwa-sleeping-chart">
        <Kicker>Sleeping chart</Kicker>
        <button type="button" data-touch="true" data-bot="guest-pwa-sleeping-chart-open" className="mt-3 min-h-[44px] rounded-full px-4 text-sm font-semibold" style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)' }} onClick={props.onChart}>
          {props.chartOpen ? 'Hide the room chart' : 'Room-by-room sleeping chart'}
        </button>
        {props.chartOpen ? (
          <div className="mt-3 space-y-2 text-sm leading-relaxed">
            {chart.map((line) => <p key={line}>{line}</p>)}
            {props.sleepingChart}
          </div>
        ) : null}
      </Card>
      <Card bot="guest-pwa-amenities">
        <Kicker>Requests</Kicker>
        <div className="mt-3 space-y-2">
          {requests.map((request) => (
            <button
              key={request.id}
              type="button"
              data-touch="true"
              data-bot={`guest-pwa-amenity-${request.id}`}
              disabled={!request.available || props.asked[request.id] === true}
              className="flex min-h-[44px] w-full items-center justify-between rounded-2xl border px-3 text-left text-sm disabled:opacity-60"
              style={{ borderColor: 'var(--uml-line)' }}
              onClick={() => props.onAsk(request.id)}
            >
              <span>
                <span className="block font-semibold">{request.label}</span>
                <span className="block" style={{ color: 'var(--uml-muted)' }}>{props.asked[request.id] ? 'Held on this phone for the desk.' : request.detail}</span>
              </span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}

function NoraPanel(props: {
  greeting: string;
  actions: ReturnType<typeof buildPwaQuickActions>;
  onAsk: (prompt: string) => void;
  thread: readonly ChatLine[];
  draft: string;
  onDraft: (value: string) => void;
  onSend: () => void;
  credit: string;
  orders: ConciergeProposal[];
  onDecide: (id: string, status: 'confirmed' | 'declined') => void;
  orderApproval?: ReactNode;
}) {
  return (
    <div className="space-y-4" role="tabpanel" data-bot="guest-pwa-panel-nora">
      <header>
        <Kicker>Ask Nora</Kicker>
        <h1 className="font-display mt-2 text-4xl leading-none">Your butler</h1>
      </header>
      <Card bot="guest-pwa-greeting">
        <p className="text-base leading-relaxed">{props.greeting}</p>
      </Card>
      <div className="space-y-2" data-bot="guest-pwa-nora">
        {props.thread.map((line) => (
          <p key={line.id} className="rounded-2xl px-3 py-3 text-sm leading-relaxed" style={{ background: line.from === 'nora' ? 'var(--uml-card)' : 'transparent', border: '1px solid var(--uml-line)' }} data-bot={`guest-pwa-msg-${line.from}`}>
            {line.text}
          </p>
        ))}
        <div className="flex flex-col gap-2">
          {props.actions.map((action) => (
            <button
              key={action.id}
              type="button"
              data-touch="true"
              data-bot={`guest-pwa-chip-${action.id}`}
              disabled={!action.available}
              className="min-h-[44px] rounded-full border px-4 text-left text-sm disabled:opacity-50"
              style={{ borderColor: 'var(--uml-line)', color: 'var(--uml-ink)' }}
              onClick={() => props.onAsk(action.prompt)}
            >
              {action.label}
              {action.unavailableReason ? <span className="mt-1 block text-xs" style={{ color: 'var(--uml-muted)' }}>{action.unavailableReason}</span> : null}
            </button>
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            props.onSend();
          }}
        >
          <label className="sr-only" htmlFor="guest-pwa-nora-input">Message Nora</label>
          <input
            id="guest-pwa-nora-input"
            data-bot="guest-pwa-nora-input"
            data-touch="true"
            className="min-h-[44px] flex-1 rounded-full border px-4"
            style={{ background: 'transparent', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' }}
            value={props.draft}
            onChange={(event) => props.onDraft(event.target.value)}
            placeholder="Ask Nora"
          />
          <button type="submit" data-touch="true" data-bot="guest-pwa-nora-send" className="min-h-[44px] rounded-full px-4 text-sm font-semibold" style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)' }}>
            Send
          </button>
        </form>
      </div>
      <Card bot="guest-pwa-orders">
        <Kicker>Concierge orders</Kicker>
        <p className="mt-2 text-sm" data-bot="guest-pwa-credit">{props.credit}</p>
        <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--uml-muted)' }}>
          Amazon, Walmart, Uber Eats, and grocery proposals show here when Nora prepares one. Each one waits for Confirm or Decline. Nothing is purchased from this phone by itself.
        </p>
        {props.orderApproval ? <div className="mt-4" data-bot="guest-pwa-order-slot">{props.orderApproval}</div> : null}
        <div className="mt-4 space-y-3">
          {props.orders.map((order) => {
            const shown = presentProposal(order);
            if (!shown) return null;
            return (
              <article key={shown.id} className="rounded-2xl border p-3" style={{ borderColor: 'var(--uml-line)' }} data-bot={`guest-pwa-order-${shown.id}`}>
                <p className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--uml-gold)' }}>{shown.vendor}</p>
                <p className="mt-1 text-sm">{shown.summary}</p>
                <p className="mt-1 text-sm" style={{ color: 'var(--uml-muted)' }}>{shown.amountLabel}</p>
                {shown.status === 'proposed' ? (
                  <div className="mt-3 flex gap-2">
                    <button type="button" data-touch="true" data-bot={`guest-pwa-order-confirm-${shown.id}`} className="min-h-[44px] flex-1 rounded-full text-sm font-semibold" style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)' }} onClick={() => props.onDecide(shown.id, 'confirmed')}>
                      Confirm
                    </button>
                    <button type="button" data-touch="true" data-bot={`guest-pwa-order-decline-${shown.id}`} className="min-h-[44px] flex-1 rounded-full border text-sm" style={{ borderColor: 'var(--uml-line)' }} onClick={() => props.onDecide(shown.id, 'declined')}>
                      Decline
                    </button>
                  </div>
                ) : (
                  <p className="mt-3 text-sm" data-bot={`guest-pwa-order-status-${shown.id}`}>
                    {shown.status === 'confirmed' ? 'You confirmed this. It still waits for the desk. Nothing is purchased yet.' : 'You declined this. Nothing was ordered.'}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function ExplorePanel(props: {
  house: HouseId;
  conditions: ReturnType<typeof usePublicConditions>;
  filter: ExploreFilter;
  onFilter: (filter: ExploreFilter) => void;
}) {
  const places = explorePlaces(props.house, props.filter);
  const cams = canyonCamSummary(props.house);
  const forecastOff = props.conditions.kind === 'off' || (props.conditions.kind === 'live' && !props.conditions.data.ok && !props.conditions.data.river.ok);
  const days =
    props.conditions.kind === 'live'
      ? (props.conditions.data.houses.find((item) => item.id === props.house)?.days ?? props.conditions.data.sundance?.days ?? []).slice(0, 3)
      : [];
  return (
    <div className="space-y-4" role="tabpanel" data-bot="guest-pwa-panel-explore">
      <header>
        <Kicker>Canyon and trails</Kicker>
        <h1 className="font-display mt-2 text-4xl leading-none">Outside</h1>
      </header>
      <Card bot="guest-pwa-weather">
        <Kicker>National Weather Service</Kicker>
        {props.conditions.kind === 'loading' ? <p className="mt-2 text-sm">Reading the National Weather Service and the Provo River gauge.</p> : null}
        {forecastOff ? (
          <p className="mt-2 text-sm leading-relaxed">Live weather and river telemetry could not be read right now. That does not mean clear weather or an open canyon road.</p>
        ) : null}
        {props.conditions.kind === 'live' && !forecastOff ? (
          <ul className="mt-3 space-y-2 text-sm">
            {days.map((day) => <li key={day.name}>{formatDayPill(day)}</li>)}
            {props.conditions.data.alerts.slice(0, 2).map((alert) => (
              <li key={alert.headline}>{alert.event}. {alert.headline}</li>
            ))}
          </ul>
        ) : null}
      </Card>
      <Card bot="guest-pwa-snow">
        <Kicker>Sundance, 48 hours</Kicker>
        <p className="mt-2 text-sm leading-relaxed">
          {props.conditions.kind === 'live' && props.conditions.data.sundance && typeof props.conditions.data.sundance.snow48 === 'number'
            ? `${props.conditions.data.sundance.snow48} inches in the next 48 hours at Sundance.`
            : 'Sundance 48-hour snow is not in this read. A missing number is not a clear mountain.'}
        </p>
      </Card>
      <Card bot="guest-pwa-river">
        <Kicker>Provo River</Kicker>
        <p className="mt-2 text-sm">USGS gauge {PROVO_RIVER_GAUGE}.</p>
        <p className="mt-1 text-sm leading-relaxed">{props.conditions.kind === 'live' ? formatRiverBadge(props.conditions.data.river) : 'The gauge is not on this phone yet.'}</p>
      </Card>
      <Card bot="guest-pwa-udot">
        <Kicker>Canyon road cameras</Kicker>
        <div className="mt-3 space-y-4">
          {cams.map((group) => (
            <div key={group.id}>
              <p className="text-sm font-semibold">{group.label}</p>
              <p className="text-sm" style={{ color: 'var(--uml-muted)' }}>{group.blurb}</p>
              <ul className="mt-2 space-y-1">
                {group.cams.map((cam) => (
                  <li key={cam.key}>
                    <a data-touch="true" className="inline-flex min-h-[44px] items-center text-sm" style={{ color: 'var(--uml-gold)' }} href={cam.href} target="_blank" rel="noreferrer">
                      {cam.name}
                    </a>
                    <p className="text-sm" style={{ color: 'var(--uml-muted)' }}>{cam.note}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <a data-touch="true" className="mt-3 inline-flex min-h-[44px] items-center text-sm font-semibold" style={{ color: 'var(--uml-gold)' }} href="https://udottraffic.utah.gov/" target="_blank" rel="noreferrer">
          UDOT traffic map
        </a>
      </Card>
      <Card bot="guest-pwa-places">
        <Kicker>Nearby</Kicker>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {EXPLORE_FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              data-touch="true"
              data-bot={`guest-pwa-filter-${item.id}`}
              className="min-h-[44px] shrink-0 rounded-full border px-3 text-sm"
              style={{
                borderColor: props.filter === item.id ? 'var(--uml-gold)' : 'var(--uml-line)',
                background: props.filter === item.id ? 'var(--uml-gold)' : 'transparent',
                color: props.filter === item.id ? 'var(--uml-gold-ink)' : 'var(--uml-ink)',
              }}
              onClick={() => props.onFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        <ul className="mt-3 space-y-3">
          {places.length === 0 ? <li className="text-sm">Nothing in this list for that filter.</li> : null}
          {places.map((place) => {
            const drive = driveTimeLabel(place);
            return (
              <li key={`${place.name}-${place.note}`}>
                <p className="text-sm font-semibold">{place.name}</p>
                {drive ? <p className="text-xs" style={{ color: 'var(--uml-glacier)' }}>{drive}</p> : null}
                <p className="text-sm leading-relaxed" style={{ color: 'var(--uml-muted)' }}>{place.note}</p>
                <a data-touch="true" className="inline-flex min-h-[44px] items-center text-sm font-semibold" style={{ color: 'var(--uml-gold)' }} href={placeDirectionsUrl(place)} target="_blank" rel="noreferrer">
                  Directions
                </a>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

function DeparturePanel(props: {
  house: HouseId;
  phase: ReturnType<typeof resolveStayPhase>;
  steps: ReturnType<typeof buildDepartureSteps>;
  checks: boolean[];
  onToggle: (index: number) => void;
  done: number;
  keepsake: StayKeepsake;
  onKeepsake: (value: StayKeepsake) => void;
  scrapbook?: ReactNode;
  onRebook: () => void;
  anniversary: { checkIn: string; checkOut: string } | null;
  emergency: string;
}) {
  return (
    <div className="space-y-4" role="tabpanel" data-bot="guest-pwa-panel-departure">
      <header>
        <Kicker>{props.phase === 'post_stay' ? 'After the stay' : 'Departure'}</Kicker>
        <h1 className="font-display mt-2 text-4xl leading-none">Leave it well</h1>
      </header>
      <Card bot="guest-pwa-checkout">
        <Kicker>Checkout</Kicker>
        <p className="mt-2 text-sm" style={{ color: 'var(--uml-muted)' }}>{props.done} of {props.steps.length} ready. Checkout is {houseStay(props.house).checkOut}.</p>
        <ul className="mt-3 space-y-2">
          {props.steps.map((step, index) => (
            <li key={step.id}>
              <label className="flex min-h-[44px] items-center gap-3 text-sm" data-touch="true" data-bot={`guest-pwa-checkout-${step.id}`}>
                <input type="checkbox" className="h-5 w-5" checked={props.checks[index] === true} onChange={() => props.onToggle(index)} />
                {step.label}
              </label>
            </li>
          ))}
        </ul>
      </Card>
      {props.scrapbook ? <div data-bot="guest-pwa-scrapbook">{props.scrapbook}</div> : null}
      <Card bot="guest-pwa-feedback">
        <Kicker>Keepsake</Kicker>
        <label className="mt-3 block text-sm" htmlFor="guest-pwa-highlights">Highlights</label>
        <textarea id="guest-pwa-highlights" data-bot="guest-pwa-highlights" className="mt-1 w-full rounded-2xl border p-3 text-sm" style={{ background: 'transparent', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' }} rows={3} value={props.keepsake.highlights} onChange={(event) => props.onKeepsake({ ...props.keepsake, highlights: event.target.value })} />
        <p className="mt-3 text-sm">How was the stay?</p>
        <div className="mt-2 flex gap-2" data-bot="guest-pwa-stars">
          {([1, 2, 3, 4, 5] as const).map((star) => (
            <button
              key={star}
              type="button"
              data-touch="true"
              data-bot={`guest-pwa-star-${star}`}
              aria-pressed={props.keepsake.stars === star}
              className="min-h-[44px] min-w-[44px] rounded-full border text-sm font-semibold"
              style={{
                borderColor: 'var(--uml-gold)',
                background: props.keepsake.stars === star ? 'var(--uml-gold)' : 'transparent',
                color: props.keepsake.stars === star ? 'var(--uml-gold-ink)' : 'var(--uml-ink)',
              }}
              onClick={() => props.onKeepsake({ ...props.keepsake, stars: star })}
            >
              {star}
            </button>
          ))}
        </div>
        <label className="mt-3 block text-sm" htmlFor="guest-pwa-private">Private note for the desk</label>
        <textarea id="guest-pwa-private" data-bot="guest-pwa-private" className="mt-1 w-full rounded-2xl border p-3 text-sm" style={{ background: 'transparent', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' }} rows={3} value={props.keepsake.privateNote} onChange={(event) => props.onKeepsake({ ...props.keepsake, privateNote: event.target.value })} />
        <label className="mt-3 block text-sm" htmlFor="guest-pwa-public">Note we may share</label>
        <textarea id="guest-pwa-public" data-bot="guest-pwa-public" className="mt-1 w-full rounded-2xl border p-3 text-sm" style={{ background: 'transparent', color: 'var(--uml-ink)', borderColor: 'var(--uml-line)' }} rows={3} value={props.keepsake.publicNote} onChange={(event) => props.onKeepsake({ ...props.keepsake, publicNote: event.target.value })} />
      </Card>
      <Card bot="guest-pwa-rebook">
        <Kicker>Returning guest</Kicker>
        <p className="mt-2 text-sm leading-relaxed">
          A stay arranged with us directly is the same house, without a booking platform in the middle. This screen does not invent a discount, and it does not hold the dates.
        </p>
        {props.anniversary ? (
          <p className="mt-2 text-sm">Same nights next year: {formatStayDate(props.anniversary.checkIn)} through {formatStayDate(props.anniversary.checkOut)}.</p>
        ) : null}
        <button type="button" data-touch="true" data-bot="guest-pwa-rebook-send" className="mt-3 min-h-[44px] rounded-full px-4 text-sm font-semibold" style={{ background: 'var(--uml-gold)', color: 'var(--uml-gold-ink)' }} onClick={props.onRebook}>
          Ask Nora about these nights next year
        </button>
      </Card>
      <p className="text-sm" data-bot="guest-pwa-emergency">{props.emergency}</p>
    </div>
  );
}
