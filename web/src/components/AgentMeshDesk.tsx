import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AGENT_IDENTITIES,
  AGENT_LABEL,
  AGENT_ROLE,
  ALERT_PRIORITIES,
  BUS_STATUSES,
  CATEGORY_LABEL,
  PRIORITY_LABEL,
  type AgentBusMessage,
  type AgentIdentity,
  type AlertPriority,
  type BusStatus,
  type DailyPhoneBriefing,
  type UnifiedAgentSnapshot,
} from '../lib/agent-mesh-types';

/**
 * Alpine Pine is the dark theme on :root.
 * Fresh Snow is the light theme on html[data-theme="snow"].
 * Both read the same tokens, so the desk does not keep a second palette.
 */
const DESK_CSS = `
/* Alpine Pine: dark tokens on :root. Fresh Snow: light tokens on html[data-theme="snow"]. */
[data-bot="agent-mesh-desk"] {
  color: var(--uml-ink);
  background: var(--uml-card);
}
[data-bot="agent-mesh-desk"] .mesh-link {
  height: 1px;
  flex: 1 1 24px;
  background: var(--uml-line);
}
html[data-theme="snow"] [data-bot="agent-mesh-desk"] .mesh-p0 {
  background: rgba(155, 59, 52, 0.08);
  border-color: rgba(155, 59, 52, 0.35);
}
:root:not([data-theme="snow"]) [data-bot="agent-mesh-desk"] .mesh-p0 {
  background: rgba(196, 85, 74, 0.14);
  border-color: rgba(196, 85, 74, 0.45);
}
html[data-theme="snow"] [data-bot="agent-mesh-desk"] .mesh-p1 {
  background: rgba(140, 107, 47, 0.1);
}
:root:not([data-theme="snow"]) [data-bot="agent-mesh-desk"] .mesh-p1 {
  background: rgba(212, 181, 106, 0.1);
}
@media (prefers-reduced-motion: reduce) {
  [data-bot="agent-mesh-desk"] .mesh-live {
    animation: none !important;
  }
}
`;

type ListResponse = { messages: AgentBusMessage[] };
type SnapshotResponse = { snapshot: UnifiedAgentSnapshot };
type BriefingResponse = { briefing: DailyPhoneBriefing };

const NODES: AgentIdentity[] = ['muse', 'amanda', 'nora', 'marketing_genius'];

async function mesh<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  const response = await fetch(path, { credentials: 'include', ...init, headers });
  const text = await response.text();
  const payload = text ? (JSON.parse(text) as { error?: string }) : {};
  if (!response.ok) throw new Error(payload.error || `The desk could not load (${response.status}).`);
  return payload as T;
}

function tone(priority: AlertPriority): string {
  if (priority === 'P0_URGENT') return 'mesh-p0';
  if (priority === 'P1_HIGH') return 'mesh-p1';
  return '';
}

function smsLine(message: AgentBusMessage): string {
  if (message.smsStatus === 'sent') return 'Text sent';
  if (message.smsStatus === 'not_configured') return 'Phone not configured';
  if (message.smsStatus === 'failed') return 'Text failed';
  if (message.priority === 'P2_ROUTINE') return 'Nora has this';
  if (message.priority === 'P3_DIGEST') return 'In the daily briefing';
  return 'On the queue';
}

export function AgentMeshDesk() {
  const [messages, setMessages] = useState<AgentBusMessage[]>([]);
  const [snapshot, setSnapshot] = useState<UnifiedAgentSnapshot | null>(null);
  const [briefing, setBriefing] = useState<DailyPhoneBriefing | null>(null);
  const [priority, setPriority] = useState<'' | AlertPriority>('');
  const [status, setStatus] = useState<'' | BusStatus>('');
  const [agent, setAgent] = useState<'' | AgentIdentity>('');
  const [reply, setReply] = useState('I have this from here.');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const [list, snap, brief] = await Promise.all([
      mesh<ListResponse>('/api/agents/bus'),
      mesh<SnapshotResponse>('/api/agents/bus?view=snapshot'),
      mesh<BriefingResponse>('/api/agents/bus?view=briefing'),
    ]);
    setMessages(list.messages);
    setSnapshot(snap.snapshot);
    setBriefing(brief.briefing);
  }, []);

  useEffect(() => {
    let cancel = false;
    const run = () => {
      load()
        .then(() => {
          if (!cancel) {
            setError('');
            setLoading(false);
          }
        })
        .catch((err: unknown) => {
          if (!cancel) {
            setError(err instanceof Error ? err.message : 'The desk could not load.');
            setLoading(false);
          }
        });
    };
    run();
    const timer = window.setInterval(run, 20000);
    return () => {
      cancel = true;
      window.clearInterval(timer);
    };
  }, [load]);

  const stream = useMemo(
    () =>
      messages.filter((message) => {
        if (priority && message.priority !== priority) return false;
        if (status && message.status !== status) return false;
        if (agent && message.sender !== agent && !message.recipients.includes(agent)) return false;
        return true;
      }),
    [messages, priority, status, agent],
  );

  const urgent = [...(snapshot?.openP0 ?? []), ...(snapshot?.openP1 ?? [])];

  async function run(id: string, task: () => Promise<void>) {
    setBusy(id);
    setError('');
    try {
      await task();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not go through.');
    } finally {
      setBusy('');
    }
  }

  function acknowledge(message: AgentBusMessage) {
    return run(`ack:${message.id}`, () =>
      mesh('/api/agents/bus', {
        method: 'PATCH',
        body: JSON.stringify({ id: message.id, action: 'acknowledge', actor: 'owner' }),
      }),
    );
  }

  function takeover(message: AgentBusMessage) {
    const stayToken = message.context.stayToken;
    if (!stayToken) return;
    return run(`take:${message.id}`, () =>
      mesh('/api/agents/bus', {
        method: 'POST',
        body: JSON.stringify({
          action: 'takeover_thread',
          messageId: message.id,
          stayToken,
          reply,
          actor: 'owner',
        }),
      }),
    );
  }

  function relay(message: AgentBusMessage) {
    return run(`relay:${message.id}`, () =>
      mesh('/api/agents/bus', {
        method: 'POST',
        body: JSON.stringify({ action: 'relay_to_owner_phone', messageId: message.id, sender: 'owner' }),
      }),
    );
  }

  return (
    <section
      className="uml-panel rounded-3xl p-5 sm:p-6 space-y-6"
      data-bot="agent-mesh-desk"
      data-themes="alpine-pine fresh-snow"
      data-state={loading ? 'loading' : error ? 'error' : 'ready'}
    >
      <style>{DESK_CSS}</style>
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="uml-kicker">Host & agent command</p>
          <h2 className="font-display mt-1 text-3xl">One loop for the house</h2>
          <p className="mt-1 max-w-2xl text-sm text-[var(--uml-muted)]">
            Muse, Amanda, Nora, and Apex share one priority bus. Alpine Pine and Fresh Snow use the same desk.
          </p>
        </div>
        <button
          type="button"
          data-bot="agent-mesh-refresh"
          onClick={() => void run('refresh', load)}
          className="rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs text-[var(--uml-ink)]"
        >
          Refresh
        </button>
      </header>

      {error ? (
        <p className="text-sm text-[var(--uml-danger)]" data-bot="agent-mesh-error" role="alert">
          {error}
        </p>
      ) : null}

      <div data-bot="agent-mesh-topology" className="flex flex-wrap items-center gap-2">
        {NODES.map((id, index) => {
          const open = messages.filter(
            (message) => message.status !== 'resolved' && (message.sender === id || message.recipients.includes(id)),
          ).length;
          return (
            <div key={id} className="contents">
              <article
                data-bot={`agent-mesh-node-${id === 'marketing_genius' ? 'marketing' : id}`}
                data-agent={id}
                data-open={open}
                className="min-w-36 rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-3"
              >
                <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--uml-muted)]">{AGENT_ROLE[id]}</p>
                <p className="font-display text-2xl">{AGENT_LABEL[id]}</p>
                <p className="text-xs text-[var(--uml-muted)]">
                  <span className="mesh-live mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[var(--uml-gold)]" />
                  {open} open
                </p>
              </article>
              {index < NODES.length - 1 ? <span className="mesh-link" aria-hidden="true" /> : null}
            </div>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
        <div data-bot="agent-mesh-queue" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h3 className="font-display text-2xl">Urgent queue</h3>
            <label className="block text-xs text-[var(--uml-muted)]">
              Reply when taking a thread
              <input
                data-bot="agent-mesh-reply"
                value={reply}
                onChange={(event) => setReply(event.target.value)}
                className="mt-1 w-64 rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]"
              />
            </label>
          </div>
          {urgent.length === 0 ? (
            <p className="text-sm text-[var(--uml-muted)]" data-bot="agent-mesh-queue-empty">
              No urgent escalations are open.
            </p>
          ) : (
            urgent.map((message) => (
              <article
                key={message.id}
                data-bot="agent-mesh-alert"
                data-message-id={message.id}
                data-priority={message.priority}
                data-status={message.status}
                className={`rounded-2xl border border-[var(--uml-line)] p-4 ${tone(message.priority)}`}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-xs uppercase tracking-[0.16em] text-[var(--uml-muted)]">
                    {PRIORITY_LABEL[message.priority]} · {CATEGORY_LABEL[message.category]}
                  </p>
                  <p className="text-xs text-[var(--uml-muted)]" data-bot="agent-mesh-sms">
                    {smsLine(message)}
                  </p>
                </div>
                <p className="mt-2 text-sm">{message.summary}</p>
                <p className="mt-1 text-xs text-[var(--uml-muted)]">
                  {[message.context.propertyId, message.context.guestFirstName].filter(Boolean).join(' · ') || 'House not named'}
                  {message.context.suggestedActions?.length ? ` · ${message.context.suggestedActions[0]}` : ''}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-bot="agent-mesh-ack"
                    data-message-id={message.id}
                    disabled={busy !== '' || message.status !== 'open'}
                    onClick={() => void acknowledge(message)}
                    className="rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs disabled:opacity-40"
                  >
                    Acknowledge
                  </button>
                  <button
                    type="button"
                    data-bot="agent-mesh-takeover"
                    data-message-id={message.id}
                    data-stay-token={message.context.stayToken ?? ''}
                    disabled={busy !== '' || !message.context.stayToken}
                    onClick={() => void takeover(message)}
                    className="rounded-full bg-[var(--uml-gold)] px-3 py-1.5 text-xs font-semibold text-[var(--uml-gold-ink)] disabled:opacity-40"
                  >
                    Take over guest thread
                  </button>
                  <button
                    type="button"
                    data-bot="agent-mesh-relay"
                    data-message-id={message.id}
                    disabled={busy !== ''}
                    onClick={() => void relay(message)}
                    className="rounded-full border border-[var(--uml-line)] px-3 py-1.5 text-xs disabled:opacity-40"
                  >
                    Relay to phone
                  </button>
                </div>
              </article>
            ))
          )}
        </div>

        <aside className="space-y-4">
          <article data-bot="agent-mesh-briefing" className="rounded-2xl border border-[var(--uml-line)] p-4">
            <p className="uml-kicker">Daily Muse phone briefing</p>
            <h3 className="font-display mt-1 text-2xl">{briefing?.headline ?? 'Reading the day'}</h3>
            <p className="mt-2 text-sm" data-bot="agent-mesh-briefing-digest">
              {briefing?.digest ?? 'The briefing is still loading.'}
            </p>
            {briefing ? (
              <ul className="mt-3 space-y-1 text-xs text-[var(--uml-muted)]">
                <li>{briefing.occupancyLine}</li>
                <li>{briefing.roiLine}</li>
              </ul>
            ) : null}
          </article>
          <article data-bot="agent-mesh-smart-home" className="rounded-2xl border border-[var(--uml-line)] p-4">
            <p className="uml-kicker">Smart home</p>
            <p className="mt-2 text-sm">{snapshot?.smartHome.line ?? 'Reading devices.'}</p>
          </article>
          <article data-bot="agent-mesh-budget" className="rounded-2xl border border-[var(--uml-line)] p-4">
            <p className="uml-kicker">Concierge budget</p>
            <p className="mt-2 text-sm">{snapshot?.conciergeBudget.line ?? 'Reading the cap.'}</p>
          </article>
          <article data-bot="agent-mesh-nora-threads" className="rounded-2xl border border-[var(--uml-line)] p-4">
            <p className="uml-kicker">Nora threads</p>
            {(snapshot?.noraThreads.length ?? 0) === 0 ? (
              <p className="mt-2 text-sm text-[var(--uml-muted)]">No guest thread is on the bus.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-sm">
                {snapshot?.noraThreads.map((thread) => (
                  <li key={thread.stayToken}>
                    <span className="font-medium">{thread.guestFirstName}</span>
                    {thread.propertyId ? ` · ${thread.propertyId}` : ''}
                    <span className="block text-xs text-[var(--uml-muted)]">{thread.lastLine}</span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </aside>
      </div>

      <div data-bot="agent-mesh-stream" className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <label className="text-xs text-[var(--uml-muted)]">
            Priority
            <select
              data-bot="agent-mesh-filter-priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value as '' | AlertPriority)}
              className="ml-2 rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-2 py-1 text-xs text-[var(--uml-ink)]"
            >
              <option value="">All</option>
              {ALERT_PRIORITIES.map((item) => (
                <option key={item} value={item}>
                  {PRIORITY_LABEL[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-[var(--uml-muted)]">
            Status
            <select
              data-bot="agent-mesh-filter-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as '' | BusStatus)}
              className="ml-2 rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-2 py-1 text-xs text-[var(--uml-ink)]"
            >
              <option value="">All</option>
              {BUS_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item.replace('_', ' ')}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-[var(--uml-muted)]">
            Agent
            <select
              data-bot="agent-mesh-filter-agent"
              value={agent}
              onChange={(event) => setAgent(event.target.value as '' | AgentIdentity)}
              className="ml-2 rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-2 py-1 text-xs text-[var(--uml-ink)]"
            >
              <option value="">All</option>
              {AGENT_IDENTITIES.map((item) => (
                <option key={item} value={item}>
                  {AGENT_LABEL[item]}
                </option>
              ))}
            </select>
          </label>
        </div>
        {stream.length === 0 ? (
          <p className="text-sm text-[var(--uml-muted)]">The bus is quiet for this filter.</p>
        ) : (
          <ol className="space-y-2">
            {stream.map((message) => (
              <li
                key={message.id}
                data-bot="agent-mesh-event"
                data-message-id={message.id}
                data-priority={message.priority}
                data-status={message.status}
                data-sender={message.sender}
                className="rounded-2xl border border-[var(--uml-line)] px-3 py-2 text-sm"
              >
                <span className="text-[var(--uml-muted)]">
                  {AGENT_LABEL[message.sender]} → {message.recipients.map((id) => AGENT_LABEL[id]).join(', ')} ·{' '}
                  {PRIORITY_LABEL[message.priority]} · {message.status.replace('_', ' ')}
                </span>
                <span className="mt-1 block">{message.summary}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
