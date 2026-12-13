import { useEffect, useMemo, useState } from 'react';
import { Flame, Lightbulb, Lock, Plus, Thermometer, Waves } from 'lucide-react';
import {
  CATEGORY_ACTIONS,
  DEVICE_CATEGORIES,
  HVAC_MODES,
  PROPERTY_LABELS,
  SMART_PROVIDERS,
  UNIT_LABELS,
  type DeviceCategory,
  type DeviceLiveState,
  type HvacMode,
  type PropertyDeviceSummary,
  type PropertyId,
  type ProviderConnectivity,
  type RiverUnitScope,
  type SmartAction,
  type SmartAuditEntry,
  type SmartCommandResult,
  type SmartDevice,
  type SmartProvider,
  type SmartScene,
} from '../lib/smart-home-types';

type HouseFilter = 'all' | PropertyId;
type WingFilter = 'all' | RiverUnitScope;

type DeskPayload = {
  devices: SmartDevice[];
  states: DeviceLiveState[];
  summaries: PropertyDeviceSummary[];
  providers: ProviderConnectivity[];
  scenes: SmartScene[];
  audit: SmartAuditEntry[];
};

type Draft = {
  id?: string;
  name: string;
  propertyId: PropertyId;
  unitScope: RiverUnitScope;
  category: DeviceCategory;
  provider: SmartProvider;
  externalId: string;
  room: string;
  guestControllable: boolean;
  allowedGuestActions: SmartAction[];
};

const EMPTY_DRAFT: Draft = {
  name: '',
  propertyId: 'river',
  unitScope: 'main',
  category: 'light',
  provider: 'home_assistant',
  externalId: '',
  room: '',
  guestControllable: true,
  allowedGuestActions: ['turn_on', 'turn_off', 'set_brightness'],
};

async function readBody(res: Response): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await res.json();
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function loadDesk(): Promise<{ ok: true; data: DeskPayload } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/smart-home/devices', { credentials: 'include' });
    const body = await readBody(res);
    if (!res.ok || !body || !Array.isArray(body.devices)) {
      return { ok: false, error: typeof body?.error === 'string' ? body.error : 'The smart home list could not be read.' };
    }
    return { ok: true, data: body as unknown as DeskPayload };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'The smart home list could not be read.' };
  }
}

function stateFor(states: DeviceLiveState[], id: string): DeviceLiveState | undefined {
  return states.find((row) => row.deviceId === id);
}

function modeLabel(mode: HvacMode): string {
  if (mode === 'heat_cool') return 'Heat / cool';
  if (mode === 'heat') return 'Heat';
  if (mode === 'cool') return 'Cool';
  return 'Off';
}

/**
 * Host desk for locks, climate, lights, and spa across the three houses.
 *
 * Commands go to the server. A provider that is not connected stays labeled
 * that way, and the card does not pretend the house changed.
 */
export function SmartHomeDesk() {
  const [payload, setPayload] = useState<DeskPayload | null>(null);
  const [house, setHouse] = useState<HouseFilter>('all');
  const [wing, setWing] = useState<WingFilter>('all');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);

  const refresh = async () => {
    const result = await loadDesk();
    if (!result.ok) setError(result.error);
    else {
      setPayload(result.data);
      setError('');
    }
  };

  useEffect(() => {
    let cancel = false;
    void loadDesk().then((result) => {
      if (cancel) return;
      if (!result.ok) setError(result.error);
      else {
        setPayload(result.data);
        setError('');
      }
    });
    return () => {
      cancel = true;
    };
  }, []);

  const devices = useMemo(() => {
    const rows = payload?.devices ?? [];
    return rows.filter((device) => {
      if (house !== 'all' && device.propertyId !== house) return false;
      if (house === 'river' && wing !== 'all' && device.unitScope !== wing) return false;
      return true;
    });
  }, [payload, house, wing]);

  const run = async (body: Record<string, unknown>, busyKey: string) => {
    setBusy(busyKey);
    setNotice('');
    try {
      const res = await fetch('/api/smart-home/command', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = (await readBody(res)) as SmartCommandResult | null;
      setNotice(result?.status ?? 'The command did not return a status.');
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'The command could not be sent.');
    } finally {
      setBusy('');
    }
  };

  const saveDraft = async () => {
    if (!draft) return;
    setBusy('save');
    setNotice('');
    try {
      const res = await fetch('/api/smart-home/devices', {
        method: draft.id ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const body = await readBody(res);
      if (!res.ok) {
        setNotice(typeof body?.error === 'string' ? body.error : 'The device was not saved.');
        return;
      }
      setDraft(null);
      setNotice(draft.id ? 'Device updated.' : 'Device added.');
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'The device was not saved.');
    } finally {
      setBusy('');
    }
  };

  const removeDevice = async (id: string) => {
    setBusy(id);
    try {
      const res = await fetch(`/api/smart-home/devices?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const body = await readBody(res);
      setNotice(res.ok ? 'Device removed.' : (typeof body?.error === 'string' ? body.error : 'The device was not removed.'));
      await refresh();
    } finally {
      setBusy('');
    }
  };

  const sceneProperty: PropertyId | null = house === 'all' ? null : house;

  return (
    <section className="uml-panel rounded-3xl p-5 md:p-7" data-bot="smart-home-desk">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="uml-kicker">Smart home</p>
          <h2 className="font-display mt-1 text-4xl text-[var(--uml-ink)]">House controls</h2>
          <p className="mt-2 max-w-xl text-sm text-[var(--uml-muted)]">
            Locks, climate, lights, and the spa for River House, Ranch House, and Lindon House. A provider that is not connected will say so, and the house is left as it is.
          </p>
        </div>
        <button
          type="button"
          className="uml-gold-btn inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm"
          data-bot="smart-home-add"
          onClick={() => setDraft({ ...EMPTY_DRAFT, allowedGuestActions: [...EMPTY_DRAFT.allowedGuestActions] })}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add device
        </button>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {(payload?.providers ?? SMART_PROVIDERS.map((provider) => ({ provider, label: provider, configured: false }))).map((provider) => (
          <span
            key={provider.provider}
            data-bot={`smart-home-provider-${provider.provider}`}
            className="rounded-full border border-[var(--uml-line)] px-3 py-1 text-xs text-[var(--uml-ink)]"
          >
            {provider.label}
            <span className="ml-2 text-[var(--uml-muted)]">{provider.configured ? 'Connected' : 'Not connected'}</span>
          </span>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="House">
        {([
          ['all', 'All Houses', 'smart-home-property-all'],
          ['river', 'River House', 'smart-home-property-river'],
          ['ranch', 'Ranch House', 'smart-home-property-ranch'],
          ['lindon', 'Lindon House', 'smart-home-property-lindon'],
        ] as const).map(([id, label, bot]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={house === id}
            data-bot={bot}
            className={`min-h-11 rounded-full border px-4 text-sm ${house === id ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]' : 'border-[var(--uml-line)] text-[var(--uml-ink)]'}`}
            onClick={() => setHouse(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {house === 'river' ? (
        <div className="mt-3 flex flex-wrap gap-2" aria-label="River House wing">
          {([
            ['all', 'All parts', 'smart-home-unit-all'],
            ['whole', 'Whole', 'smart-home-unit-whole'],
            ['main', 'Main Lodge', 'smart-home-unit-main'],
            ['rec', 'Rec Wing', 'smart-home-unit-rec'],
            ['garage', 'Garage Suite', 'smart-home-unit-garage'],
          ] as const).map(([id, label, bot]) => (
            <button
              key={id}
              type="button"
              data-bot={bot}
              aria-pressed={wing === id}
              className={`min-h-10 rounded-full border px-3 text-xs ${wing === id ? 'border-[var(--uml-gold)] bg-[var(--uml-gold)] text-[var(--uml-gold-ink)]' : 'border-[var(--uml-line)] text-[var(--uml-muted)]'}`}
              onClick={() => setWing(id)}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-5">
        <p className="uml-kicker">Scenes</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {(payload?.scenes ?? []).map((scene) => (
            <button
              key={scene.id}
              type="button"
              data-bot={`smart-home-scene-${scene.id}`}
              disabled={!sceneProperty || busy === scene.id}
              title={scene.summary}
              className="min-h-11 rounded-2xl border border-[var(--uml-line)] px-3 text-left text-sm text-[var(--uml-ink)] disabled:opacity-50"
              onClick={() => {
                if (!sceneProperty) return;
                void run({
                  sceneId: scene.id,
                  propertyId: sceneProperty,
                  unitScope: house === 'river' && wing !== 'all' ? wing : undefined,
                }, scene.id);
              }}
            >
              <span className="block font-medium">{scene.name}</span>
              <span className="block text-xs text-[var(--uml-muted)]">{sceneProperty ? scene.summary : 'Choose a house first.'}</span>
            </button>
          ))}
        </div>
      </div>

      {error ? <p className="mt-4 text-sm text-[var(--uml-danger)]">{error}</p> : null}
      {notice ? <p className="mt-4 text-sm text-[var(--uml-ink)]" data-bot="smart-home-command-status">{notice}</p> : null}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {devices.map((device) => (
          <DeviceCard
            key={device.id}
            device={device}
            live={stateFor(payload?.states ?? [], device.id)}
            busy={busy === device.id}
            onCommand={(body) => run({ ...body, deviceId: device.id }, device.id)}
            onEdit={() => setDraft({
              id: device.id,
              name: device.name,
              propertyId: device.propertyId,
              unitScope: device.unitScope,
              category: device.category,
              provider: device.provider,
              externalId: device.externalId,
              room: device.room ?? '',
              guestControllable: device.guestControllable,
              allowedGuestActions: [...device.allowedGuestActions],
            })}
            onDelete={() => removeDevice(device.id)}
          />
        ))}
      </div>
      {payload && devices.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--uml-muted)]">No devices in this view yet.</p>
      ) : null}

      <div className="mt-8" data-bot="smart-home-audit">
        <p className="uml-kicker">Command audit</p>
        <ul className="mt-3 space-y-2">
          {(payload?.audit ?? []).map((entry) => (
            <li key={entry.id} className="rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] px-3 py-2 text-sm">
              <span className="text-[var(--uml-muted)]">{new Date(entry.at).toLocaleString()} · {entry.actor}</span>
              <span className="mt-1 block text-[var(--uml-ink)]">{entry.status}</span>
            </li>
          ))}
          {payload && payload.audit.length === 0 ? <li className="text-sm text-[var(--uml-muted)]">No commands yet.</li> : null}
        </ul>
      </div>

      {draft ? (
        <DeviceModal
          draft={draft}
          busy={busy === 'save'}
          onChange={setDraft}
          onClose={() => setDraft(null)}
          onSave={() => void saveDraft()}
        />
      ) : null}
    </section>
  );
}

function DeviceCard({
  device,
  live,
  busy,
  onCommand,
  onEdit,
  onDelete,
}: {
  device: SmartDevice;
  live?: DeviceLiveState;
  busy: boolean;
  onCommand: (body: Record<string, unknown>) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const [brightness, setBrightness] = useState(live?.brightness ?? 40);
  const [target, setTarget] = useState(live?.targetTemperatureF ?? live?.spaTempF ?? (device.category === 'climate_spa' ? 100 : 70));
  const connected = live?.connectionStatus === 'connected';
  const place = device.propertyId === 'river' ? `${PROPERTY_LABELS.river} · ${UNIT_LABELS[device.unitScope]}` : PROPERTY_LABELS[device.propertyId];

  return (
    <article className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4" data-bot={`smart-home-device-${device.id}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-[var(--uml-muted)]">{place}</p>
          <h3 className="mt-1 text-lg text-[var(--uml-ink)]">{device.name}</h3>
          <p className="text-xs text-[var(--uml-muted)]">{device.room ? `${device.room} · ` : ''}{device.provider.replace('_', ' ')}</p>
        </div>
        <DeviceIcon category={device.category} />
      </div>
      <p className="mt-3 text-sm text-[var(--uml-ink)]" data-bot={`smart-home-state-${device.id}`}>
        {live?.status ?? 'Waiting for a reading.'}
        {connected && live?.batteryPct !== undefined ? ` Battery ${live.batteryPct}%.` : ''}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {device.category === 'thermostat' ? (
          <>
            <button type="button" className="min-h-11 min-w-11 rounded-full border border-[var(--uml-line)]" data-bot={`smart-home-temp-down-${device.id}`} disabled={busy} onClick={() => { const next = target - 1; setTarget(next); onCommand({ action: 'set_temperature', value: next }); }}>−</button>
            <span className="uml-num min-w-16 text-center text-2xl">{Math.round(target)}°</span>
            <button type="button" className="min-h-11 min-w-11 rounded-full border border-[var(--uml-line)]" data-bot={`smart-home-temp-up-${device.id}`} disabled={busy} onClick={() => { const next = target + 1; setTarget(next); onCommand({ action: 'set_temperature', value: next }); }}>+</button>
            <select
              className="min-h-11 rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 text-sm text-[var(--uml-ink)]"
              data-bot={`smart-home-mode-${device.id}`}
              value={live?.hvacMode ?? 'heat_cool'}
              onChange={(event) => onCommand({ action: 'set_hvac_mode', mode: event.target.value })}
            >
              {HVAC_MODES.map((mode) => <option key={mode} value={mode}>{modeLabel(mode)}</option>)}
            </select>
          </>
        ) : null}
        {device.category === 'lock' ? (
          <>
            <button type="button" className="uml-gold-btn min-h-11 rounded-full px-4 text-sm" data-bot={`smart-home-lock-${device.id}`} disabled={busy} onClick={() => onCommand({ action: 'lock' })}>Lock</button>
            <button type="button" className="min-h-11 rounded-full border border-[var(--uml-line)] px-4 text-sm" data-bot={`smart-home-unlock-${device.id}`} disabled={busy} onClick={() => onCommand({ action: 'unlock' })}>Unlock</button>
          </>
        ) : null}
        {device.category === 'light' ? (
          <>
            <button type="button" className="min-h-11 rounded-full border border-[var(--uml-line)] px-3 text-sm" data-bot={`smart-home-on-${device.id}`} disabled={busy} onClick={() => onCommand({ action: 'turn_on' })}>On</button>
            <button type="button" className="min-h-11 rounded-full border border-[var(--uml-line)] px-3 text-sm" data-bot={`smart-home-off-${device.id}`} disabled={busy} onClick={() => onCommand({ action: 'turn_off' })}>Off</button>
            <label className="flex min-w-40 items-center gap-2 text-xs text-[var(--uml-muted)]">
              Dim
              <input
                type="range"
                min={1}
                max={100}
                value={brightness}
                data-bot={`smart-home-dim-${device.id}`}
                onChange={(event) => setBrightness(Number(event.target.value))}
                onPointerUp={(event) => onCommand({ action: 'set_brightness', value: Number((event.target as HTMLInputElement).value) })}
              />
            </label>
          </>
        ) : null}
        {device.category === 'switch' || device.category === 'climate_spa' ? (
          <>
            <button type="button" className="min-h-11 rounded-full border border-[var(--uml-line)] px-3 text-sm" data-bot={`smart-home-on-${device.id}`} disabled={busy} onClick={() => onCommand({ action: 'turn_on' })}>{device.category === 'climate_spa' ? 'Heat spa' : 'On'}</button>
            <button type="button" className="min-h-11 rounded-full border border-[var(--uml-line)] px-3 text-sm" data-bot={`smart-home-off-${device.id}`} disabled={busy} onClick={() => onCommand({ action: 'turn_off' })}>Off</button>
          </>
        ) : null}
        {device.category === 'climate_spa' ? (
          <>
            <button type="button" className="min-h-11 min-w-11 rounded-full border border-[var(--uml-line)]" disabled={busy} onClick={() => { const next = target - 1; setTarget(next); onCommand({ action: 'set_spa_temp', value: next }); }}>−</button>
            <span className="uml-num text-2xl">{Math.round(target)}°</span>
            <button type="button" className="min-h-11 min-w-11 rounded-full border border-[var(--uml-line)]" data-bot={`smart-home-spa-up-${device.id}`} disabled={busy} onClick={() => { const next = target + 1; setTarget(next); onCommand({ action: 'set_spa_temp', value: next }); }}>+</button>
          </>
        ) : null}
        {device.category === 'scene' ? (
          <button type="button" className="uml-gold-btn min-h-11 rounded-full px-4 text-sm" disabled={busy} onClick={() => onCommand({ action: 'activate' })}>Activate</button>
        ) : null}
      </div>
      <div className="mt-4 flex gap-3 text-xs">
        <button type="button" className="text-[var(--uml-gold)]" data-bot={`smart-home-edit-${device.id}`} onClick={onEdit}>Edit</button>
        <button type="button" className="text-[var(--uml-danger)]" data-bot={`smart-home-delete-${device.id}`} onClick={onDelete}>Remove</button>
      </div>
    </article>
  );
}

function DeviceIcon({ category }: { category: DeviceCategory }) {
  const className = 'h-5 w-5 text-[var(--uml-gold)]';
  if (category === 'lock') return <Lock className={className} aria-hidden="true" />;
  if (category === 'light') return <Lightbulb className={className} aria-hidden="true" />;
  if (category === 'climate_spa') return <Waves className={className} aria-hidden="true" />;
  if (category === 'switch') return <Flame className={className} aria-hidden="true" />;
  return <Thermometer className={className} aria-hidden="true" />;
}

function DeviceModal({
  draft,
  busy,
  onChange,
  onClose,
  onSave,
}: {
  draft: Draft;
  busy: boolean;
  onChange: (draft: Draft) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  const actions = CATEGORY_ACTIONS[draft.category];
  const patch = (next: Partial<Draft>) => onChange({ ...draft, ...next });
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 p-4 md:items-center" role="presentation">
      <form
        className="uml-panel max-h-[90vh] w-full max-w-lg overflow-auto rounded-3xl p-5"
        data-bot="smart-home-device-modal"
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
      >
        <h3 className="font-display text-3xl">{draft.id ? 'Edit device' : 'Add device'}</h3>
        <label className="mt-4 block text-sm">
          Name
          <input className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3 text-[var(--uml-ink)]" value={draft.name} onChange={(event) => patch({ name: event.target.value })} required />
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-sm">
            House
            <select className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" value={draft.propertyId} onChange={(event) => patch({ propertyId: event.target.value as PropertyId, unitScope: event.target.value === 'river' ? draft.unitScope : 'whole' })}>
              {(Object.keys(PROPERTY_LABELS) as PropertyId[]).map((id) => <option key={id} value={id}>{PROPERTY_LABELS[id]}</option>)}
            </select>
          </label>
          {draft.propertyId === 'river' ? (
            <label className="text-sm">
              Wing
              <select className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" value={draft.unitScope} onChange={(event) => patch({ unitScope: event.target.value as RiverUnitScope })}>
                {(Object.keys(UNIT_LABELS) as RiverUnitScope[]).map((id) => <option key={id} value={id}>{UNIT_LABELS[id]}</option>)}
              </select>
            </label>
          ) : null}
          <label className="text-sm">
            Type
            <select className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" value={draft.category} onChange={(event) => {
              const category = event.target.value as DeviceCategory;
              patch({ category, allowedGuestActions: [...CATEGORY_ACTIONS[category]] });
            }}>
              {DEVICE_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
            </select>
          </label>
          <label className="text-sm">
            Provider
            <select className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" value={draft.provider} onChange={(event) => patch({ provider: event.target.value as SmartProvider })}>
              {SMART_PROVIDERS.map((provider) => <option key={provider} value={provider}>{provider}</option>)}
            </select>
          </label>
        </div>
        <label className="mt-3 block text-sm">
          Provider id
          <input className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" value={draft.externalId} onChange={(event) => patch({ externalId: event.target.value })} placeholder="light.great_room" required />
        </label>
        <label className="mt-3 block text-sm">
          Room
          <input className="mt-1 w-full rounded-2xl border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 py-3" value={draft.room} onChange={(event) => patch({ room: event.target.value })} />
        </label>
        <label className="mt-3 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={draft.guestControllable} onChange={(event) => patch({ guestControllable: event.target.checked })} />
          Guests in this stay may use it
        </label>
        <fieldset className="mt-3">
          <legend className="text-sm">Guest actions</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {actions.map((action) => (
              <label key={action} className="flex items-center gap-1 text-xs">
                <input
                  type="checkbox"
                  checked={draft.allowedGuestActions.includes(action)}
                  onChange={(event) => {
                    const next = event.target.checked
                      ? [...draft.allowedGuestActions, action]
                      : draft.allowedGuestActions.filter((item) => item !== action);
                    patch({ allowedGuestActions: next });
                  }}
                />
                {action}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="min-h-11 rounded-full px-4 text-sm" data-bot="smart-home-cancel" onClick={onClose}>Cancel</button>
          <button type="submit" className="uml-gold-btn min-h-11 rounded-full px-4 text-sm" data-bot="smart-home-save" disabled={busy}>Save</button>
        </div>
      </form>
    </div>
  );
}
