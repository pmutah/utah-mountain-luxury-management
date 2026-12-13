import { useEffect, useMemo, useState } from 'react';
import { Copy, Plus, X } from 'lucide-react';
import {
  CONNECTOR_CATEGORY_LABELS,
  type ConnectorAuthType,
  type ConnectorCategory,
  type ConnectorConfig,
  type ConnectorHttpMethod,
  type ConnectorMode,
  type ConnectorRegistryPayload,
  type ConnectorTemplate,
  type InboundWebhookLog,
} from '../lib/connector-types';

type FilterId = 'all' | ConnectorCategory;

const FILTERS: Array<{ id: FilterId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'smart_home', label: 'Smart Home' },
  { id: 'booking_channel', label: 'Booking' },
  { id: 'payment', label: 'Payments' },
  { id: 'delivery', label: 'Delivery' },
  { id: 'messaging', label: 'Messaging' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'crm', label: 'CRM' },
  { id: 'analytics', label: 'Analytics' },
];

const inputClass = 'w-full rounded-xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-2 text-sm text-[var(--uml-ink)]';

type PlugDraft = {
  templateId: string;
  name: string;
  baseUrl: string;
  category: ConnectorCategory;
  authType: ConnectorAuthType;
  method: ConnectorHttpMethod;
  path: string;
  allowLocal: boolean;
  apiKey: string;
  bearer: string;
  basicUser: string;
  basicPassword: string;
  clientId: string;
  clientSecret: string;
  hmac: string;
  webhookToken: string;
  envName: string;
  authorizeUrl: string;
  tokenUrl: string;
};

const EMPTY_PLUG: PlugDraft = {
  templateId: 'custom',
  name: '',
  baseUrl: 'https://api.example.com',
  category: 'custom',
  authType: 'api_key',
  method: 'GET',
  path: '/{{path}}',
  allowLocal: false,
  apiKey: '',
  bearer: '',
  basicUser: '',
  basicPassword: '',
  clientId: '',
  clientSecret: '',
  hmac: '',
  webhookToken: '',
  envName: '',
  authorizeUrl: '',
  tokenUrl: '',
};

async function readBody(res: Response): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await res.json();
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function loadRegistry(): Promise<{ ok: true; data: ConnectorRegistryPayload } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/connectors', { credentials: 'include' });
    const body = await readBody(res);
    if (!res.ok || !body || !Array.isArray(body.connectors)) {
      return { ok: false, error: typeof body?.error === 'string' ? body.error : 'Integrations could not be loaded.' };
    }
    return {
      ok: true,
      data: {
        connectors: body.connectors as ConnectorConfig[],
        templates: Array.isArray(body.templates) ? (body.templates as ConnectorTemplate[]) : [],
        events: Array.isArray(body.events) ? (body.events as InboundWebhookLog[]) : [],
      },
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Integrations could not be loaded.' };
  }
}

function webhookUrl(id: string): string {
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  return `${origin}/api/webhooks/connector/${id}`;
}

function redirectUriFor(id: string): string {
  return `${window.location.origin}/?umlConnector=${encodeURIComponent(id)}`;
}

function statusLabel(connector: ConnectorConfig): { label: string; tone: string } {
  if (connector.lastError) return { label: 'Error', tone: 'text-[var(--uml-danger)] border-[var(--uml-danger)]' };
  if (!connector.enabled) return { label: 'Off', tone: 'text-[var(--uml-muted)] border-[var(--uml-line)]' };
  if (connector.mode === 'sandbox') return { label: 'Sandbox', tone: 'text-[var(--uml-gold-ink)] bg-[var(--uml-gold)] border-[var(--uml-gold)]' };
  return { label: 'Live', tone: 'text-[var(--uml-success)] border-[var(--uml-success)]' };
}

function credentialBody(fields: Pick<PlugDraft, 'apiKey' | 'bearer' | 'basicUser' | 'basicPassword' | 'clientId' | 'clientSecret' | 'hmac' | 'webhookToken' | 'envName'>) {
  const credential: Record<string, string> = {};
  if (fields.apiKey.trim()) credential.apiKey = fields.apiKey.trim();
  if (fields.bearer.trim()) credential.bearerToken = fields.bearer.trim();
  if (fields.basicUser.trim()) credential.basicUser = fields.basicUser.trim();
  if (fields.basicPassword.trim()) credential.basicPassword = fields.basicPassword.trim();
  if (fields.clientId.trim()) credential.oauthClientId = fields.clientId.trim();
  if (fields.clientSecret.trim()) credential.oauthClientSecret = fields.clientSecret.trim();
  if (fields.hmac.trim()) credential.webhookHmacSecret = fields.hmac.trim();
  if (fields.webhookToken.trim()) credential.webhookToken = fields.webhookToken.trim();
  if (fields.envName.trim()) credential.envName = fields.envName.trim();
  return Object.keys(credential).length > 0 ? credential : undefined;
}

/**
 * Host desk for outside apps.
 *
 * Colors come from the Alpine Pine and Fresh Snow tokens on `html`, so the
 * same panel follows whichever theme is active. Saved secrets are never
 * filled back into the inputs.
 */
export function IntegrationsHub() {
  const [registry, setRegistry] = useState<ConnectorRegistryPayload | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<FilterId>('all');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<PlugDraft>(EMPTY_PLUG);
  const [busy, setBusy] = useState('');
  const [credFor, setCredFor] = useState('');
  const [cred, setCred] = useState(EMPTY_PLUG);
  const [confirmDelete, setConfirmDelete] = useState('');
  const [copied, setCopied] = useState('');
  const [consoleId, setConsoleId] = useState('');
  const [actionId, setActionId] = useState('');
  const [paramsText, setParamsText] = useState('{\n  \n}');
  const [trace, setTrace] = useState<unknown>(null);

  const refresh = async () => {
    const loaded = await loadRegistry();
    if (!loaded.ok) setError(loaded.error);
    else {
      setRegistry(loaded.data);
      setError('');
    }
  };

  useEffect(() => {
    let cancel = false;
    void (async () => {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('code');
      const state = params.get('state');
      const connectorId = params.get('umlConnector');
      if (code && state && connectorId) {
        const res = await fetch('/api/connectors', {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: connectorId,
            oauth: { action: 'callback', code, state, redirectUri: redirectUriFor(connectorId) },
          }),
        });
        const body = await readBody(res);
        if (!cancel) setNotice(res.ok ? 'The provider is connected.' : (typeof body?.error === 'string' ? body.error : 'The provider did not finish connecting.'));
        params.delete('code');
        params.delete('state');
        params.delete('umlConnector');
        const query = params.toString();
        window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`);
      }
      const loaded = await loadRegistry();
      if (cancel) return;
      if (!loaded.ok) setError(loaded.error);
      else setRegistry(loaded.data);
    })();
    return () => {
      cancel = true;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    if (consoleId || !registry?.connectors[0]) return;
    setConsoleId(registry.connectors[0].id);
    setActionId(registry.connectors[0].actions[0]?.id ?? '');
  }, [registry, consoleId]);

  const visible = useMemo(() => {
    const rows = registry?.connectors ?? [];
    if (filter === 'all') return rows;
    return rows.filter((row) => row.category === filter);
  }, [registry, filter]);

  const selected = registry?.connectors.find((row) => row.id === consoleId) ?? null;
  const selectedTemplate = registry?.templates.find((row) => row.id === draft.templateId) ?? null;

  const chooseTemplate = (template: ConnectorTemplate) => {
    setDraft({
      ...EMPTY_PLUG,
      templateId: template.id,
      name: template.name,
      baseUrl: template.defaultBaseUrl,
      category: template.category,
      authType: template.authType,
      method: template.actions[0]?.method ?? 'GET',
      path: template.actions[0]?.pathTemplate ?? '/{{path}}',
      authorizeUrl: template.oauth?.authorizeUrl ?? '',
      tokenUrl: template.oauth?.tokenUrl ?? '',
    });
  };

  const patch = async (body: Record<string, unknown>, busyKey: string) => {
    setBusy(busyKey);
    setNotice('');
    try {
      const res = await fetch('/api/connectors', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await readBody(res);
      if (!res.ok) {
        setNotice(typeof result?.error === 'string' ? result.error : 'That change was not saved.');
        return result;
      }
      await refresh();
      return result;
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'That change was not saved.');
      return null;
    } finally {
      setBusy('');
    }
  };

  const savePlug = async () => {
    const path = draft.path.trim().startsWith('/') ? draft.path.trim() : `/${draft.path.trim()}`;
    const credential = credentialBody(draft);
    const body: Record<string, unknown> = {
      name: draft.name.trim(),
      templateId: draft.templateId,
      baseUrl: draft.baseUrl.trim(),
      allowInsecureHttp: draft.allowLocal,
      credential,
    };
    if (draft.templateId === 'custom') {
      body.category = draft.category;
      body.authType = draft.authType;
      body.actions = [{
        id: 'request',
        name: 'Request',
        description: 'Custom request',
        method: draft.method,
        pathTemplate: path,
      }];
      if (draft.authType === 'oauth2') {
        body.oauth = { authorizeUrl: draft.authorizeUrl.trim(), tokenUrl: draft.tokenUrl.trim(), scopes: [] };
      }
    }
    setBusy('save');
    setNotice('');
    try {
      const res = await fetch('/api/connectors', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = await readBody(res);
      if (!res.ok) {
        setNotice(typeof result?.error === 'string' ? result.error : 'The connector was not saved.');
        return;
      }
      setOpen(false);
      setDraft(EMPTY_PLUG);
      setNotice('Connector saved. It stays in sandbox until you switch it live.');
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'The connector was not saved.');
    } finally {
      setBusy('');
    }
  };

  const saveCredential = async (id: string) => {
    const credential = credentialBody(cred);
    if (!credential) {
      setNotice('Enter a credential or an env name. Saved values stay hidden.');
      return;
    }
    const result = await patch({ id, credential }, `cred-${id}`);
    if (result && !result.error) {
      setCred(EMPTY_PLUG);
      setNotice('Credential saved. The previous value is not shown back.');
    }
  };

  const startOauth = async (id: string) => {
    const result = await patch({ id, oauth: { action: 'start', redirectUri: redirectUriFor(id) } }, `oauth-${id}`);
    const url = typeof result?.authorizeUrl === 'string' ? result.authorizeUrl : '';
    if (url) window.location.assign(url);
  };

  const remove = async (id: string) => {
    setBusy(id);
    try {
      const res = await fetch(`/api/connectors?id=${encodeURIComponent(id)}`, { method: 'DELETE', credentials: 'include' });
      const body = await readBody(res);
      setNotice(res.ok ? 'Connector removed.' : (typeof body?.error === 'string' ? body.error : 'The connector was not removed.'));
      setConfirmDelete('');
      if (consoleId === id) setConsoleId('');
      await refresh();
    } finally {
      setBusy('');
    }
  };

  const runTest = async (dryRun: boolean) => {
    if (!selected || !actionId) return;
    let params: Record<string, unknown> = {};
    try {
      const parsed: unknown = paramsText.trim() ? JSON.parse(paramsText) : {};
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setNotice('Params must be a JSON object.');
        return;
      }
      params = parsed as Record<string, unknown>;
    } catch {
      setNotice('Params are not valid JSON.');
      return;
    }
    setBusy(dryRun ? 'dry' : 'live');
    setNotice('');
    try {
      const res = await fetch('/api/connectors/test', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connectorId: selected.id, actionId, params, dryRun }),
      });
      setTrace(await readBody(res));
      if (!dryRun) await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'The test did not finish.');
    } finally {
      setBusy('');
    }
  };

  const copyWebhook = async (id: string) => {
    try {
      await navigator.clipboard.writeText(webhookUrl(id));
      setCopied(id);
    } catch {
      setNotice('Select the webhook URL and copy it.');
    }
  };

  return (
    <section className="uml-panel rounded-3xl p-5 text-[var(--uml-ink)] md:p-7" data-bot="integrations-hub">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="uml-kicker">Connectors</p>
          <h2 className="font-display mt-1 text-4xl">Integrations</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--uml-muted)]">
            Plug in a lock, a channel, a payment app, or any HTTPS API from the catalog. Sandbox checks the request here. Live sends it only after you switch that connector.
          </p>
        </div>
        <button
          type="button"
          className="uml-gold-btn inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm"
          data-bot="integrations-plug-in"
          onClick={() => {
            const first = registry?.templates[0];
            setDraft(first ? { ...EMPTY_PLUG, templateId: first.id, name: first.name, baseUrl: first.defaultBaseUrl, category: first.category, authType: first.authType } : EMPTY_PLUG);
            setOpen(true);
          }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Plug in new connector
        </button>
      </div>

      {error ? <p className="mt-4 text-sm text-[var(--uml-danger)]" role="alert" data-bot="integrations-error">{error}</p> : null}
      {notice ? <p className="mt-4 text-sm text-[var(--uml-ink)]" role="status" data-bot="integrations-notice">{notice}</p> : null}

      <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Connector category">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={filter === item.id}
            data-bot={`integrations-filter-${item.id}`}
            className={`min-h-11 rounded-full border px-4 text-sm ${filter === item.id ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]' : 'border-[var(--uml-line)] text-[var(--uml-ink)]'}`}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {registry && visible.length === 0 ? (
        <p className="mt-6 text-sm text-[var(--uml-muted)]" data-bot="integrations-empty">No connectors in this category yet.</p>
      ) : null}

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {visible.map((connector) => {
          const badge = statusLabel(connector);
          const url = webhookUrl(connector.id);
          return (
            <article key={connector.id} className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4" data-bot={`connector-card-${connector.id}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="uml-kicker">{CONNECTOR_CATEGORY_LABELS[connector.category]}</p>
                  <h3 className="font-display mt-1 text-3xl">{connector.name}</h3>
                </div>
                <span className={`rounded-full border px-3 py-1 text-xs ${badge.tone}`} data-bot="connector-status">{badge.label}</span>
              </div>
              <p className="mt-2 text-sm text-[var(--uml-muted)]">{connector.description}</p>
              <p className="mt-2 break-all text-xs text-[var(--uml-muted)]">{connector.baseUrl}</p>
              <p className="mt-3 text-sm" data-bot="integrations-credential-status">
                {connector.credential.configured
                  ? `Credential ${connector.credential.maskedHint ?? 'saved'}${connector.credential.envName ? ` · ${connector.credential.envName}` : ''}`
                  : 'No credential yet'}
                {connector.webhookAuth.configured ? ` · Webhook ${connector.webhookAuth.maskedHint ?? 'saved'}` : ''}
              </p>
              {connector.lastError ? <p className="mt-2 text-sm text-[var(--uml-danger)]">{connector.lastError}</p> : null}

              <div className="mt-4 flex flex-wrap gap-2" data-bot={`integrations-mode-${connector.id}`}>
                {(['sandbox', 'live'] as ConnectorMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={connector.mode === mode}
                    disabled={busy === connector.id}
                    className={`min-h-10 rounded-full border px-3 text-xs uppercase tracking-[0.14em] ${connector.mode === mode ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]' : 'border-[var(--uml-line)]'}`}
                    onClick={() => void patch({ id: connector.id, mode }, connector.id)}
                  >
                    {mode === 'sandbox' ? 'Sandbox' : 'Live'}
                  </button>
                ))}
                <button type="button" className="min-h-10 rounded-full border border-[var(--uml-line)] px-3 text-xs" data-bot="integrations-credentials" onClick={() => { setCredFor(credFor === connector.id ? '' : connector.id); setCred(EMPTY_PLUG); }}>
                  Credentials
                </button>
                {confirmDelete === connector.id ? (
                  <button type="button" className="min-h-10 rounded-full border border-[var(--uml-danger)] px-3 text-xs text-[var(--uml-danger)]" data-bot="integrations-delete" onClick={() => void remove(connector.id)}>
                    Confirm delete
                  </button>
                ) : (
                  <button type="button" className="min-h-10 rounded-full border border-[var(--uml-line)] px-3 text-xs" onClick={() => setConfirmDelete(connector.id)}>
                    Delete
                  </button>
                )}
              </div>

              {credFor === connector.id ? (
                <form className="mt-4 grid gap-3" data-bot="integrations-credential-form" onSubmit={(event) => { event.preventDefault(); void saveCredential(connector.id); }}>
                  <p className="text-xs text-[var(--uml-muted)]">Saved secrets stay masked. Leave a field blank to keep what is already stored.</p>
                  {connector.authType === 'api_key' ? <input className={inputClass} type="password" autoComplete="off" placeholder="API key" value={cred.apiKey} onChange={(event) => setCred({ ...cred, apiKey: event.target.value })} /> : null}
                  {connector.authType === 'bearer' ? <input className={inputClass} type="password" autoComplete="off" placeholder="Bearer token" value={cred.bearer} onChange={(event) => setCred({ ...cred, bearer: event.target.value })} /> : null}
                  {connector.authType === 'basic' ? (
                    <>
                      <input className={inputClass} autoComplete="off" placeholder="Username" value={cred.basicUser} onChange={(event) => setCred({ ...cred, basicUser: event.target.value })} />
                      <input className={inputClass} type="password" autoComplete="off" placeholder="Password" value={cred.basicPassword} onChange={(event) => setCred({ ...cred, basicPassword: event.target.value })} />
                    </>
                  ) : null}
                  {connector.authType === 'oauth2' ? (
                    <>
                      <input className={inputClass} autoComplete="off" placeholder="OAuth client id" value={cred.clientId} onChange={(event) => setCred({ ...cred, clientId: event.target.value })} />
                      <input className={inputClass} type="password" autoComplete="off" placeholder="OAuth client secret" value={cred.clientSecret} onChange={(event) => setCred({ ...cred, clientSecret: event.target.value })} />
                      <p className="break-all text-xs text-[var(--uml-muted)]" data-bot="integrations-oauth-redirect">{redirectUriFor(connector.id)}</p>
                      <button type="button" className="min-h-10 rounded-full border border-[var(--uml-line)] px-3 text-xs" onClick={() => void startOauth(connector.id)}>Open authorization link</button>
                    </>
                  ) : null}
                  {connector.authType !== 'oauth2' ? <input className={inputClass} autoComplete="off" placeholder="Or bind env:SEAM_API_KEY" value={cred.envName} onChange={(event) => setCred({ ...cred, envName: event.target.value })} /> : null}
                  <input className={inputClass} type="password" autoComplete="off" placeholder="Inbound HMAC secret" value={cred.hmac} onChange={(event) => setCred({ ...cred, hmac: event.target.value })} />
                  <input className={inputClass} type="password" autoComplete="off" placeholder="Or a shared webhook token" value={cred.webhookToken} onChange={(event) => setCred({ ...cred, webhookToken: event.target.value })} />
                  <button type="submit" className="uml-gold-btn min-h-10 rounded-full px-4 text-xs uppercase tracking-[0.14em]" disabled={busy === `cred-${connector.id}`}>Save credential</button>
                </form>
              ) : null}

              <div className="mt-4">
                <p className="uml-kicker">Inbound webhook</p>
                <p className="mt-2 break-all text-xs" data-bot="integrations-webhook-url">{url}</p>
                <button type="button" className="mt-2 inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--uml-line)] px-3 text-xs" data-bot="integrations-copy-webhook" onClick={() => void copyWebhook(connector.id)}>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  {copied === connector.id ? 'Copied' : 'Copy webhook URL'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <section className="rounded-3xl border border-[var(--uml-line)] p-4" data-bot="integrations-sandbox-console">
          <p className="uml-kicker">Sandbox</p>
          <h3 className="font-display mt-1 text-3xl">Test console</h3>
          <p className="mt-2 text-sm text-[var(--uml-muted)]">A dry run never calls the outside service. Live runs only when that connector is switched to live.</p>
          <label className="mt-4 block text-xs text-[var(--uml-muted)]" htmlFor="integrations-console-connector">Connector</label>
          <select id="integrations-console-connector" className={`${inputClass} mt-1`} value={consoleId} onChange={(event) => {
            const id = event.target.value;
            setConsoleId(id);
            const row = registry?.connectors.find((item) => item.id === id);
            setActionId(row?.actions[0]?.id ?? '');
          }}>
            {(registry?.connectors ?? []).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
          <label className="mt-3 block text-xs text-[var(--uml-muted)]" htmlFor="integrations-console-action">Action</label>
          <select id="integrations-console-action" className={`${inputClass} mt-1`} value={actionId} onChange={(event) => setActionId(event.target.value)}>
            {(selected?.actions ?? []).map((action) => <option key={action.id} value={action.id}>{action.name}</option>)}
          </select>
          <label className="mt-3 block text-xs text-[var(--uml-muted)]" htmlFor="integrations-console-params">Params JSON</label>
          <textarea id="integrations-console-params" className={`${inputClass} mt-1 min-h-28 font-mono`} value={paramsText} onChange={(event) => setParamsText(event.target.value)} />
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="uml-gold-btn min-h-10 rounded-full px-4 text-xs uppercase tracking-[0.14em]" data-bot="integrations-run-test" disabled={!selected || busy === 'dry'} onClick={() => void runTest(true)}>Run dry-run</button>
            <button type="button" className="min-h-10 rounded-full border border-[var(--uml-line)] px-4 text-xs uppercase tracking-[0.14em]" data-bot="integrations-run-live" disabled={!selected || selected.mode !== 'live' || busy === 'live'} onClick={() => void runTest(false)}>Run live</button>
          </div>
          {trace ? <pre className="mt-4 overflow-auto rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] p-3 text-xs" data-bot="integrations-trace">{JSON.stringify(trace, null, 2)}</pre> : null}
        </section>

        <section className="rounded-3xl border border-[var(--uml-line)] p-4" data-bot="integrations-event-stream">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="uml-kicker">Inbound</p>
              <h3 className="font-display mt-1 text-3xl">Webhook stream</h3>
            </div>
            <button type="button" className="min-h-10 rounded-full border border-[var(--uml-line)] px-3 text-xs" data-bot="integrations-refresh" onClick={() => void refresh()}>Refresh</button>
          </div>
          <ul className="mt-4 grid gap-3">
            {(registry?.events ?? []).length === 0 ? <li className="text-sm text-[var(--uml-muted)]">No signed events yet.</li> : null}
            {(registry?.events ?? []).map((event) => (
              <li key={event.id} className="rounded-2xl border border-[var(--uml-line)] p-3" data-bot="integrations-event">
                <p className="text-xs text-[var(--uml-muted)]">{event.receivedAt} · {event.sandbox ? 'Sandbox' : 'Live'} · {event.eventType ?? 'event'}</p>
                <p className="mt-1 break-all text-sm">{event.connectorId}</p>
                <pre className="mt-2 overflow-auto text-xs text-[var(--uml-muted)]">{JSON.stringify(event.payload)}</pre>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="integrations-modal-title"
            className="uml-panel max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl p-5"
            data-bot="integrations-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="uml-kicker">New connector</p>
                <h3 id="integrations-modal-title" className="font-display text-3xl">Plug in</h3>
              </div>
              <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--uml-line)]" aria-label="Close" onClick={() => setOpen(false)}>
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {(registry?.templates ?? []).map((template) => (
                <button
                  key={template.id}
                  type="button"
                  aria-pressed={draft.templateId === template.id}
                  data-bot={`integrations-template-${template.id}`}
                  className={`rounded-2xl border p-3 text-left ${draft.templateId === template.id ? 'border-[var(--uml-gold)]' : 'border-[var(--uml-line)]'}`}
                  onClick={() => chooseTemplate(template)}
                >
                  <span className="block text-sm">{template.name}</span>
                  <span className="mt-1 block text-xs text-[var(--uml-muted)]">{CONNECTOR_CATEGORY_LABELS[template.category]}</span>
                </button>
              ))}
            </div>
            <form className="mt-4 grid gap-3" onSubmit={(event) => { event.preventDefault(); void savePlug(); }}>
              <label className="text-xs text-[var(--uml-muted)]" htmlFor="integrations-name">Name</label>
              <input id="integrations-name" className={inputClass} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
              <label className="text-xs text-[var(--uml-muted)]" htmlFor="integrations-base">Base URL</label>
              <input id="integrations-base" className={inputClass} value={draft.baseUrl} onChange={(event) => setDraft({ ...draft, baseUrl: event.target.value })} />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={draft.allowLocal} onChange={(event) => setDraft({ ...draft, allowLocal: event.target.checked })} />
                Allow HTTP on localhost, .local, and a private LAN. Metadata addresses stay blocked.
              </label>
              {draft.templateId === 'custom' ? (
                <>
                  <label className="text-xs text-[var(--uml-muted)]" htmlFor="integrations-category">Category</label>
                  <select id="integrations-category" className={inputClass} value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value as ConnectorCategory })}>
                    {Object.entries(CONNECTOR_CATEGORY_LABELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                  </select>
                  <label className="text-xs text-[var(--uml-muted)]" htmlFor="integrations-auth">Auth</label>
                  <select id="integrations-auth" className={inputClass} value={draft.authType} onChange={(event) => setDraft({ ...draft, authType: event.target.value as ConnectorAuthType })}>
                    <option value="none">None</option>
                    <option value="api_key">API key</option>
                    <option value="bearer">Bearer</option>
                    <option value="oauth2">OAuth</option>
                    <option value="basic">Basic</option>
                    <option value="webhook_hmac">Webhook HMAC</option>
                  </select>
                  <label className="text-xs text-[var(--uml-muted)]" htmlFor="integrations-path">Path</label>
                  <div className="grid gap-2 sm:grid-cols-[8rem_1fr]">
                    <select id="integrations-method" className={inputClass} value={draft.method} onChange={(event) => setDraft({ ...draft, method: event.target.value as ConnectorHttpMethod })}>
                      {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((method) => <option key={method} value={method}>{method}</option>)}
                    </select>
                    <input id="integrations-path" className={inputClass} value={draft.path} onChange={(event) => setDraft({ ...draft, path: event.target.value })} />
                  </div>
                  {draft.authType === 'oauth2' ? (
                    <>
                      <input className={inputClass} placeholder="Authorize URL" value={draft.authorizeUrl} onChange={(event) => setDraft({ ...draft, authorizeUrl: event.target.value })} />
                      <input className={inputClass} placeholder="Token URL" value={draft.tokenUrl} onChange={(event) => setDraft({ ...draft, tokenUrl: event.target.value })} />
                    </>
                  ) : null}
                </>
              ) : null}
              {selectedTemplate?.docsUrl ? <a className="text-sm text-[var(--uml-gold)] underline" href={selectedTemplate.docsUrl} target="_blank" rel="noreferrer">Provider docs</a> : null}
              <p className="text-xs text-[var(--uml-muted)]">{selectedTemplate?.credentialLabel ?? 'Credential'} — optional now. You can add it after the connector exists. It is not shown again.</p>
              {draft.authType === 'api_key' || draft.authType === 'webhook_hmac' ? <input className={inputClass} type="password" autoComplete="off" placeholder={draft.authType === 'webhook_hmac' ? 'HMAC secret' : 'API key'} value={draft.authType === 'webhook_hmac' ? draft.hmac : draft.apiKey} onChange={(event) => setDraft(draft.authType === 'webhook_hmac' ? { ...draft, hmac: event.target.value } : { ...draft, apiKey: event.target.value })} /> : null}
              {draft.authType === 'bearer' ? <input className={inputClass} type="password" autoComplete="off" placeholder="Bearer token" value={draft.bearer} onChange={(event) => setDraft({ ...draft, bearer: event.target.value })} /> : null}
              {draft.authType === 'basic' ? (
                <>
                  <input className={inputClass} autoComplete="off" placeholder="Username" value={draft.basicUser} onChange={(event) => setDraft({ ...draft, basicUser: event.target.value })} />
                  <input className={inputClass} type="password" autoComplete="off" placeholder="Password" value={draft.basicPassword} onChange={(event) => setDraft({ ...draft, basicPassword: event.target.value })} />
                </>
              ) : null}
              {draft.authType === 'oauth2' ? (
                <>
                  <input className={inputClass} autoComplete="off" placeholder="OAuth client id" value={draft.clientId} onChange={(event) => setDraft({ ...draft, clientId: event.target.value })} />
                  <input className={inputClass} type="password" autoComplete="off" placeholder="OAuth client secret" value={draft.clientSecret} onChange={(event) => setDraft({ ...draft, clientSecret: event.target.value })} />
                </>
              ) : null}
              <button type="submit" className="uml-gold-btn min-h-11 rounded-full px-4 text-sm" data-bot="integrations-save" disabled={busy === 'save'}>Save connector</button>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}
