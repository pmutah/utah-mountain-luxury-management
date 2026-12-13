import { useEffect, useId, useRef, useState } from 'react';
import { BrandMark } from './BrandMark';
import { parseHousePath, readHouseDates, readHouseParty } from '../lib/house-page';
import {
  conciergeStarterPrompts,
  localConciergeReply,
  sanitizeConciergeReply,
  type ConciergeAction,
  type ConciergeContext,
  type ConciergeReply,
} from '../lib/public-concierge';
import type { HouseId } from '../lib/market/types';

const HOUSE_NAME: Record<HouseId, string> = {
  river: 'River House',
  ranch: 'Ranch House',
  lindon: 'Lindon House',
};

type Bubble = {
  id: string;
  from: 'guest' | 'nora';
  text: string;
  suggestions?: ConciergeAction[];
  followUps?: string[];
};

export type LuxuryConciergeDrawerProps = {
  house?: HouseId;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  children?: number;
  /** Render the panel in the page instead of the floating button. */
  embedded?: boolean;
};

function pageContext(): ConciergeContext {
  if (typeof window === 'undefined') return {};
  const path = parseHousePath(window.location.pathname);
  const dates = readHouseDates(window.location.search);
  const party = readHouseParty(window.location.search);
  const guests = /^\d+$/.test(party.guests) ? Number(party.guests) : undefined;
  const children = /^\d+$/.test(party.children) ? Number(party.children) : undefined;
  return {
    ...(path && path !== 'index' ? { house: path } : {}),
    ...(dates.checkIn ? { checkIn: dates.checkIn } : {}),
    ...(dates.checkOut ? { checkOut: dates.checkOut } : {}),
    ...(guests ? { guests } : {}),
    ...(children != null && children > 0 ? { children } : {}),
  };
}

function mergeContext(props: LuxuryConciergeDrawerProps): ConciergeContext {
  const fromPage = pageContext();
  return {
    house: props.house ?? fromPage.house,
    checkIn: props.checkIn || fromPage.checkIn,
    checkOut: props.checkOut || fromPage.checkOut,
    guests: props.guests ?? fromPage.guests,
    children: props.children ?? fromPage.children,
  };
}

function shortDate(iso: string | undefined): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(Date.UTC(year, (month ?? 1) - 1, day)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function contextPill(context: ConciergeContext): string {
  const house = context.house ? HOUSE_NAME[context.house] : 'All three houses';
  const stay =
    context.checkIn && context.checkOut ? `${shortDate(context.checkIn)} – ${shortDate(context.checkOut)}` : '';
  const party = context.guests ? `${context.guests} guests` : '';
  return [house, stay, party].filter(Boolean).join(' · ');
}

function isAction(value: unknown): value is ConciergeAction {
  if (!value || typeof value !== 'object') return false;
  const row = value as ConciergeAction;
  return (
    (row.kind === 'house' || row.kind === 'section' || row.kind === 'prompt') &&
    typeof row.label === 'string' &&
    row.label.trim().length > 0
  );
}

function uid(): string {
  return crypto.randomUUID();
}

/**
 * Floating Nora for the public house pages, and an inline panel when `embedded` is set.
 * Any button can open her with `window.dispatchEvent(new CustomEvent('uml:open-concierge', { detail: { prompt } }))`.
 */
export function LuxuryConciergeDrawer(props: LuxuryConciergeDrawerProps) {
  const { embedded = false } = props;
  const titleId = useId();
  const panelId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<HTMLDivElement>(null);
  const fabRef = useRef<HTMLButtonElement>(null);
  const pendingRef = useRef(false);
  const [open, setOpen] = useState(embedded);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState(false);
  const [messages, setMessages] = useState<Bubble[]>([]);
  const [context, setContext] = useState<ConciergeContext>(() => mergeContext(props));
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  async function ask(text: string) {
    const message = text.trim();
    if (!message || pendingRef.current) return;
    pendingRef.current = true;
    setPending(true);
    setDraft('');
    setOpen(true);
    const prior = messagesRef.current;
    const stay = mergeContext(props);
    setContext(stay);
    setMessages((current) => [...current, { id: uid(), from: 'guest', text: message }]);
    let result: ConciergeReply;
    try {
      const res = await fetch('/api/public/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          history: prior.slice(-6).map((item) => ({
            role: item.from === 'guest' ? 'user' : 'assistant',
            text: item.text,
          })),
          context: stay,
        }),
      });
      if (!res.ok) throw new Error('concierge');
      const body = (await res.json()) as Partial<ConciergeReply>;
      if (typeof body.reply !== 'string' || !body.reply.trim()) throw new Error('shape');
      result = {
        reply: sanitizeConciergeReply(body.reply),
        suggestions: Array.isArray(body.suggestions) ? body.suggestions.filter(isAction) : [],
        followUps: Array.isArray(body.followUps) ? body.followUps.filter((item) => typeof item === 'string') : [],
        source: body.source === 'ai' ? 'ai' : 'guide',
      };
    } catch {
      result = localConciergeReply(message, stay);
    }
    setMessages((current) => [
      ...current,
      {
        id: uid(),
        from: 'nora',
        text: result.reply,
        suggestions: result.suggestions,
        followUps: result.followUps,
      },
    ]);
    pendingRef.current = false;
    setPending(false);
  }

  const askRef = useRef(ask);
  askRef.current = ask;

  useEffect(() => {
    const onOpen = (event: Event) => {
      const prompt = (event as CustomEvent<{ prompt?: string }>).detail?.prompt?.trim();
      setOpen(true);
      setContext(mergeContext(props));
      if (prompt) askRef.current(prompt);
    };
    window.addEventListener('uml:open-concierge', onOpen);
    return () => window.removeEventListener('uml:open-concierge', onOpen);
  }, [props]);

  useEffect(() => {
    if (!open || embedded) return;
    const panel = panelRef.current;
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const focusable = [...panel.querySelectorAll<HTMLElement>('button, input, a[href], [tabindex]:not([tabindex="-1"])')].filter(
        (el) => !el.hasAttribute('disabled'),
      );
      if (focusable.length === 0) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      window.setTimeout(() => fabRef.current?.focus(), 0);
    };
  }, [open, embedded]);

  useEffect(() => {
    streamRef.current?.scrollTo({ top: streamRef.current.scrollHeight });
  }, [messages, pending, open]);

  function activate(action: ConciergeAction) {
    if (action.kind === 'prompt' && action.prompt) {
      void ask(action.prompt);
      return;
    }
    const href = action.href ?? '';
    if (href.startsWith('#')) {
      if (!embedded) setOpen(false);
      const id = href.slice(1);
      window.setTimeout(() => {
        const indexTargets: Record<string, string> = {
          dates: 'check-dates', availability: 'check-dates', itinerary: 'group-consensus',
          canyon: 'live-canyon', rooms: 'houses-grid',
        };
        const el = document.getElementById(id) ?? (indexTargets[id] && document.getElementById(indexTargets[id]));
        if (el) {
          const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
          return;
        }
        const house = mergeContext(props).house;
        if (house) window.location.assign(`/houses/${house}/${href}`);
      }, 40);
      return;
    }
    if (href.startsWith('/')) window.location.assign(href);
  }

  const starters = conciergeStarterPrompts(context.house ?? 'all');
  const showPanel = embedded || open;

  return (
    <div data-bot="luxury-concierge" data-house={context.house ?? 'all'} data-embedded={embedded ? 'true' : 'false'}>
      {showPanel ? (
        <>
          {embedded ? null : (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Close concierge"
              className="fixed inset-0 z-50 bg-[color-mix(in_srgb,var(--uml-bg)_45%,transparent)]"
              onClick={() => setOpen(false)}
            />
          )}
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-modal={embedded ? undefined : true}
            aria-labelledby={titleId}
            data-bot="concierge-panel"
            className={
              embedded
                ? 'relative flex h-[min(640px,70vh)] w-full flex-col overflow-hidden rounded-3xl border border-[var(--uml-gold)]/70 bg-[color-mix(in_srgb,var(--uml-card)_88%,transparent)] text-[var(--uml-ink)] shadow-[var(--uml-shadow)] backdrop-blur-xl'
                : 'fixed z-50 flex flex-col overflow-hidden border border-[var(--uml-gold)]/70 bg-[color-mix(in_srgb,var(--uml-card)_88%,transparent)] text-[var(--uml-ink)] shadow-[var(--uml-shadow)] backdrop-blur-xl inset-x-0 bottom-0 max-h-[min(88vh,720px)] rounded-t-3xl lg:inset-auto lg:bottom-6 lg:right-6 lg:h-[min(640px,calc(100vh-3rem))] lg:w-[min(420px,calc(100vw-3rem))] lg:rounded-3xl'
            }
          >
            <header className="flex items-start gap-3 border-b border-[var(--uml-line)] px-4 py-3">
              <BrandMark className="h-10 w-10 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="uml-kicker text-[var(--uml-gold)]">Utah Mountain Luxury</p>
                <h2 id={titleId} className="font-display text-[1.65rem] leading-none">
                  Nora · Mountain Concierge
                </h2>
                <p className="mt-1 truncate text-xs text-[var(--uml-muted)]">{contextPill(context)}</p>
              </div>
              {embedded ? null : (
                <button
                  type="button"
                  data-bot="concierge-close"
                  className="rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-[10px] uppercase tracking-[0.16em] text-[var(--uml-muted)] hover:border-[var(--uml-gold)] hover:text-[var(--uml-gold)]"
                  onClick={() => setOpen(false)}
                >
                  Close
                </button>
              )}
            </header>
            <div ref={streamRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
              {messages.length === 0 ? (
                <div>
                  <p className="text-sm leading-relaxed text-[var(--uml-muted)]">
                    I know the three houses, the canyon, and how a request holds dates. Ask me anything before you book.
                  </p>
                  <div className="mt-3 flex flex-col gap-2">
                    {starters.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className="rounded-2xl border border-[var(--uml-line)] px-3 py-2 text-left text-sm text-[var(--uml-ink)] hover:border-[var(--uml-gold)]"
                        onClick={() => void ask(prompt)}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {messages.map((bubble) =>
                bubble.from === 'guest' ? (
                  <p
                    key={bubble.id}
                    className="ml-8 rounded-2xl rounded-br-md bg-[color-mix(in_srgb,var(--uml-gold)_18%,transparent)] px-3 py-2 text-sm leading-relaxed"
                  >
                    {bubble.text}
                  </p>
                ) : (
                  <div key={bubble.id} className="mr-6" data-bot="concierge-reply">
                    <p className="uml-kicker text-[var(--uml-gold)]">Nora</p>
                    <p className="mt-1 whitespace-pre-wrap rounded-2xl rounded-bl-md bg-[var(--uml-surface-2)] px-3 py-2 text-sm leading-relaxed">
                      {bubble.text}
                    </p>
                    {bubble.suggestions && bubble.suggestions.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {bubble.suggestions.map((action) => (
                          <button
                            key={`${action.kind}-${action.label}`}
                            type="button"
                            className="rounded-full border border-[var(--uml-gold)]/60 px-3 py-1.5 text-left text-xs text-[var(--uml-gold)] hover:bg-[var(--uml-gold)] hover:text-[var(--uml-gold-ink)]"
                            onClick={() => activate(action)}
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    {bubble.followUps && bubble.followUps.length > 0 ? (
                      <div className="mt-2 flex flex-col gap-1.5">
                        {bubble.followUps.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            className="text-left text-xs text-[var(--uml-muted)] underline-offset-2 hover:text-[var(--uml-ink)] hover:underline"
                            onClick={() => void ask(prompt)}
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ),
              )}
              {pending ? <p className="text-xs uppercase tracking-[0.16em] text-[var(--uml-gold)]">Nora is composing…</p> : null}
            </div>
            <form
              className="flex gap-2 border-t border-[var(--uml-line)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
              onSubmit={(event) => {
                event.preventDefault();
                void ask(draft);
              }}
            >
              <label className="sr-only" htmlFor={`${panelId}-input`}>
                Ask Nora
              </label>
              <input
                id={`${panelId}-input`}
                ref={inputRef}
                data-bot="concierge-input"
                value={draft}
                maxLength={600}
                autoComplete="off"
                enterKeyHint="send"
                placeholder="Ask about a house, the canyon, or dates"
                className="min-w-0 flex-1 rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-4 py-3 text-sm text-[var(--uml-ink)] outline-none focus:border-[var(--uml-gold)]"
                onChange={(event) => setDraft(event.target.value)}
              />
              <button
                type="submit"
                data-bot="concierge-send"
                disabled={pending || draft.trim().length === 0}
                className="uml-gold-btn rounded-full px-4 py-3 text-[10px] uppercase tracking-[0.16em] disabled:opacity-40"
              >
                Send
              </button>
            </form>
          </div>
        </>
      ) : null}
      {embedded ? null : (
        <button
          ref={fabRef}
          type="button"
          data-bot="concierge-fab"
          aria-expanded={open}
          aria-controls={panelId}
          aria-hidden={open}
          tabIndex={open ? -1 : 0}
          className={`fixed bottom-20 right-4 z-30 inline-flex items-center gap-2 rounded-full border border-[var(--uml-gold)] bg-[color-mix(in_srgb,var(--uml-card)_92%,transparent)] px-4 py-3 text-sm text-[var(--uml-ink)] shadow-[var(--uml-shadow)] backdrop-blur-md sm:right-6 lg:bottom-6 ${open ? 'pointer-events-none opacity-0' : ''}`}
          onClick={() => {
            setContext(mergeContext(props));
            setOpen(true);
          }}
        >
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full motion-safe:animate-ping rounded-full bg-[var(--uml-gold)] opacity-60" />
            <span className="relative h-2 w-2 rounded-full bg-[var(--uml-gold)]" />
          </span>
          Ask Nora · Concierge
        </button>
      )}
    </div>
  );
}
