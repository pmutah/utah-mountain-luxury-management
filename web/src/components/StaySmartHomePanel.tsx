import { useEffect, useState } from 'react';
import { Lock, Thermometer } from 'lucide-react';
import {
  HVAC_MODES,
  UNIT_LABELS,
  type DeviceLiveState,
  type HvacMode,
  type SceneId,
  type SmartAction,
  type SmartCommandResult,
} from '../lib/smart-home-types';

type GuestDevice = {
  id: string;
  name: string;
  propertyId: 'river' | 'ranch' | 'lindon';
  unitScope: 'whole' | 'main' | 'rec' | 'garage';
  category: 'thermostat' | 'lock' | 'light' | 'switch' | 'climate_spa' | 'scene' | 'sensor';
  room: string;
  allowedGuestActions: SmartAction[];
};

type GuestPayload = {
  unlocked: boolean;
  opensOn: string;
  propertyName: string;
  propertyId: string;
  units: string[] | null;
  devices: GuestDevice[];
  states: DeviceLiveState[];
  scenes: Array<{ id: SceneId; name: string; summary: string }>;
  status: string;
};

async function readBody(res: Response): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await res.json();
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function loadStay(token: string): Promise<{ ok: true; data: GuestPayload } | { ok: false; error: string }> {
  try {
    const res = await fetch(`/api/stay-guide/${encodeURIComponent(token)}/devices`);
    const body = await readBody(res);
    if (!res.ok || !body) {
      return { ok: false, error: typeof body?.error === 'string' ? body.error : 'These house controls could not be opened.' };
    }
    return { ok: true, data: body as unknown as GuestPayload };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'These house controls could not be opened.' };
  }
}

function modeLabel(mode: HvacMode): string {
  if (mode === 'heat_cool') return 'Heat / cool';
  if (mode === 'heat') return 'Heat';
  if (mode === 'cool') return 'Cool';
  return 'Off';
}

/**
 * Guest controls for the wing this stay actually booked.
 *
 * Before the check-in window the panel stays locked and does not list devices.
 */
export function StaySmartHomePanel({ token }: { token: string }) {
  const [payload, setPayload] = useState<GuestPayload | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState('');
  const [targets, setTargets] = useState<Record<string, number>>({});

  const refresh = async () => {
    const result = await loadStay(token);
    if (!result.ok) setError(result.error);
    else {
      setPayload(result.data);
      setError('');
    }
  };

  useEffect(() => {
    let cancel = false;
    void loadStay(token).then((result) => {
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
  }, [token]);

  const send = async (body: Record<string, unknown>, key: string) => {
    setBusy(key);
    setNotice('');
    try {
      const res = await fetch(`/api/stay-guide/${encodeURIComponent(token)}/devices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const result = (await readBody(res)) as (SmartCommandResult & { error?: string }) | null;
      setNotice(result?.status ?? result?.error ?? 'That control did not answer.');
      await refresh();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'That control did not answer.');
    } finally {
      setBusy('');
    }
  };

  if (error) {
    return (
      <section className="uml-panel rounded-3xl p-5" data-bot="stay-smart-home">
        <p className="text-sm text-[var(--uml-danger)]">{error}</p>
      </section>
    );
  }

  if (!payload) {
    return (
      <section className="uml-panel rounded-3xl p-5" data-bot="stay-smart-home">
        <p className="text-sm text-[var(--uml-muted)]">Opening house controls…</p>
      </section>
    );
  }

  if (!payload.unlocked) {
    return (
      <section className="uml-panel rounded-3xl p-6" data-bot="stay-smart-home">
        <div data-bot="stay-smart-locked" className="mx-auto max-w-md text-center">
          <Lock className="mx-auto h-8 w-8 text-[var(--uml-gold)]" aria-hidden="true" />
          <p className="uml-kicker mt-4">Your stay</p>
          <h2 className="font-display mt-2 text-4xl text-[var(--uml-ink)]">Controls open with check-in</h2>
          <p className="mt-3 text-sm leading-6 text-[var(--uml-muted)]">{payload.status}</p>
        </div>
      </section>
    );
  }

  const wing = payload.propertyId === 'river' && payload.units && payload.units.length > 0
    ? payload.units.map((unit) => (unit in UNIT_LABELS ? UNIT_LABELS[unit as keyof typeof UNIT_LABELS] : unit)).join(' · ')
    : payload.propertyName;

  return (
    <section className="uml-panel rounded-3xl p-4 sm:p-6" data-bot="stay-smart-home">
      <p className="uml-kicker">{wing}</p>
      <h2 className="font-display mt-1 text-4xl text-[var(--uml-ink)]">The house</h2>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">{payload.status}</p>
      {payload.scenes.length > 0 ? (
        <div className="mt-4 flex flex-col gap-2">
          {payload.scenes.map((scene) => (
            <button
              key={scene.id}
              type="button"
              data-bot={`stay-smart-scene-${scene.id}`}
              disabled={busy === scene.id}
              className="min-h-14 rounded-2xl border border-[var(--uml-line)] px-4 text-left"
              onClick={() => void send({ sceneId: scene.id }, scene.id)}
            >
              <span className="block text-base text-[var(--uml-ink)]">{scene.name}</span>
              <span className="block text-xs text-[var(--uml-muted)]">{scene.summary}</span>
            </button>
          ))}
        </div>
      ) : null}
      {notice ? <p className="mt-4 text-sm text-[var(--uml-ink)]" data-bot="stay-smart-status">{notice}</p> : null}
      <div className="mt-4 space-y-3">
        {payload.devices.map((device) => {
          const live = payload.states.find((row) => row.deviceId === device.id);
          const current = targets[device.id] ?? live?.targetTemperatureF ?? live?.spaTempF ?? (device.category === 'climate_spa' ? 100 : 70);
          const allowed = new Set(device.allowedGuestActions);
          return (
            <article key={device.id} className="rounded-3xl border border-[var(--uml-line)] bg-[var(--uml-surface-2)] p-4" data-bot={`stay-smart-device-${device.id}`}>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg text-[var(--uml-ink)]">{device.name}</h3>
                  <p className="text-xs text-[var(--uml-muted)]">{device.room}</p>
                </div>
                {device.category === 'thermostat' || device.category === 'climate_spa' ? <Thermometer className="h-5 w-5 text-[var(--uml-gold)]" aria-hidden="true" /> : null}
              </div>
              <p className="mt-2 text-sm text-[var(--uml-ink)]">{live?.status ?? 'Not connected yet.'}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                {device.category === 'thermostat' && allowed.has('set_temperature') ? (
                  <>
                    <button type="button" className="min-h-12 min-w-12 rounded-full border border-[var(--uml-line)] text-lg" disabled={busy === device.id} onClick={() => { const next = current - 1; setTargets((prev) => ({ ...prev, [device.id]: next })); void send({ deviceId: device.id, action: 'set_temperature', value: next }, device.id); }}>−</button>
                    <span className="uml-num min-w-16 text-center text-3xl">{Math.round(current)}°</span>
                    <button type="button" className="min-h-12 min-w-12 rounded-full border border-[var(--uml-line)] text-lg" data-bot={`stay-smart-temp-up-${device.id}`} disabled={busy === device.id} onClick={() => { const next = current + 1; setTargets((prev) => ({ ...prev, [device.id]: next })); void send({ deviceId: device.id, action: 'set_temperature', value: next }, device.id); }}>+</button>
                  </>
                ) : null}
                {device.category === 'thermostat' && allowed.has('set_hvac_mode') ? (
                  <select
                    className="min-h-12 rounded-full border border-[var(--uml-line)] bg-[var(--uml-surface-input)] px-3 text-sm text-[var(--uml-ink)]"
                    value={live?.hvacMode ?? 'heat_cool'}
                    onChange={(event) => void send({ deviceId: device.id, action: 'set_hvac_mode', mode: event.target.value }, device.id)}
                  >
                    {HVAC_MODES.map((mode) => <option key={mode} value={mode}>{modeLabel(mode)}</option>)}
                  </select>
                ) : null}
                {device.category === 'lock' ? (
                  <>
                    {allowed.has('lock') ? <button type="button" className="uml-gold-btn min-h-12 rounded-full px-5" disabled={busy === device.id} onClick={() => void send({ deviceId: device.id, action: 'lock' }, device.id)}>Lock</button> : null}
                    {allowed.has('unlock') ? <button type="button" className="min-h-12 rounded-full border border-[var(--uml-line)] px-5" data-bot={`stay-smart-unlock-${device.id}`} disabled={busy === device.id} onClick={() => void send({ deviceId: device.id, action: 'unlock' }, device.id)}>Unlock</button> : null}
                  </>
                ) : null}
                {device.category === 'light' ? (
                  <>
                    {allowed.has('turn_on') ? <button type="button" className="min-h-12 rounded-full border border-[var(--uml-line)] px-4" disabled={busy === device.id} onClick={() => void send({ deviceId: device.id, action: 'turn_on' }, device.id)}>On</button> : null}
                    {allowed.has('turn_off') ? <button type="button" className="min-h-12 rounded-full border border-[var(--uml-line)] px-4" disabled={busy === device.id} onClick={() => void send({ deviceId: device.id, action: 'turn_off' }, device.id)}>Off</button> : null}
                    {allowed.has('set_brightness') ? (
                      <input
                        className="min-w-32"
                        type="range"
                        min={1}
                        max={100}
                        defaultValue={live?.brightness ?? 40}
                        aria-label={`${device.name} brightness`}
                        data-bot={`stay-smart-dim-${device.id}`}
                        onPointerUp={(event) => void send({ deviceId: device.id, action: 'set_brightness', value: Number((event.target as HTMLInputElement).value) }, device.id)}
                      />
                    ) : null}
                  </>
                ) : null}
                {device.category === 'climate_spa' ? (
                  <>
                    {allowed.has('turn_on') ? <button type="button" className="min-h-12 rounded-full border border-[var(--uml-line)] px-4" disabled={busy === device.id} onClick={() => void send({ deviceId: device.id, action: 'turn_on' }, device.id)}>Heat</button> : null}
                    {allowed.has('turn_off') ? <button type="button" className="min-h-12 rounded-full border border-[var(--uml-line)] px-4" disabled={busy === device.id} onClick={() => void send({ deviceId: device.id, action: 'turn_off' }, device.id)}>Off</button> : null}
                    {allowed.has('set_spa_temp') ? (
                      <>
                        <button type="button" className="min-h-12 min-w-12 rounded-full border border-[var(--uml-line)]" disabled={busy === device.id} onClick={() => { const next = current - 1; setTargets((prev) => ({ ...prev, [device.id]: next })); void send({ deviceId: device.id, action: 'set_spa_temp', value: next }, device.id); }}>−</button>
                        <span className="uml-num text-3xl">{Math.round(current)}°</span>
                        <button type="button" className="min-h-12 min-w-12 rounded-full border border-[var(--uml-line)]" disabled={busy === device.id} onClick={() => { const next = current + 1; setTargets((prev) => ({ ...prev, [device.id]: next })); void send({ deviceId: device.id, action: 'set_spa_temp', value: next }, device.id); }}>+</button>
                      </>
                    ) : null}
                  </>
                ) : null}
                {device.category === 'switch' ? (
                  <>
                    {allowed.has('turn_on') ? <button type="button" className="min-h-12 rounded-full border border-[var(--uml-line)] px-4" disabled={busy === device.id} onClick={() => void send({ deviceId: device.id, action: 'turn_on' }, device.id)}>On</button> : null}
                    {allowed.has('turn_off') ? <button type="button" className="min-h-12 rounded-full border border-[var(--uml-line)] px-4" disabled={busy === device.id} onClick={() => void send({ deviceId: device.id, action: 'turn_off' }, device.id)}>Off</button> : null}
                  </>
                ) : null}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
