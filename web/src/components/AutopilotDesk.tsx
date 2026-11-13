import { useEffect, useState } from 'react';

type Desk = {
  houses?: { house: string; trusted: boolean; review: string }[];
  seam?: { reason: string };
  wallet?: { reason: string };
  identity?: { reason: string };
  cleaner?: string;
  line?: string;
  trustReadable?: boolean;
};

/** Host controls for text-accept, trust, and the things that are not connected yet. */
export function AutopilotDesk() {
  const [desk, setDesk] = useState<Desk | null>(null);
  const [token, setToken] = useState('');
  const [line, setLine] = useState('');

  function load() {
    fetch('/api/platform/autopilot')
      .then((response) => response.json())
      .then((body: Desk) => setDesk(body))
      .catch(() => setDesk({ line: 'The desk could not be read.' }));
  }

  useEffect(() => {
    load();
  }, []);

  async function trust(house: string, enabled: boolean) {
    await fetch('/api/platform/autopilot', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'trust', house, enabled }),
    });
    load();
  }

  async function run() {
    const response = await fetch('/api/platform/autopilot', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'run', token }),
    });
    const body = (await response.json().catch(() => null)) as { reason?: string; error?: string; send?: boolean } | null;
    setLine(body?.send ? 'One due message was sent.' : body?.reason ?? body?.error ?? 'Nothing was sent.');
  }

  return (
    <section className="uml-panel rounded-3xl p-6" data-bot="autopilot-desk">
      <p className="uml-kicker">Booking autopilot</p>
      <p className="mt-2 text-sm">{desk?.line}</p>
      <ul className="mt-4 space-y-2 text-sm">
        {(desk?.houses ?? []).map((house) => (
          <li key={house.house} data-bot={`autopilot-${house.house}`}>
            {house.house}: {house.trusted ? 'trusted' : 'send by hand'}.{' '}
            <button type="button" className="underline" onClick={() => void trust(house.house, !house.trusted)}>
              {house.trusted ? 'Turn trust off' : 'Trust this house'}
            </button>
            <p className="text-xs text-[var(--uml-muted)]">{house.review}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm">{desk?.seam?.reason}</p>
      <p className="mt-1 text-sm">{desk?.wallet?.reason}</p>
      <p className="mt-1 text-sm">{desk?.identity?.reason}</p>
      <p className="mt-1 text-sm">{desk?.cleaner}</p>
      <p className="mt-3 text-xs text-[var(--uml-muted)]">From the host phone, text YES and the request id, or NO and the request id. A text from any other number does nothing.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <input value={token} onChange={(event) => setToken(event.target.value)} placeholder="Stay token" className="rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2 text-sm" />
        <button type="button" className="uml-gold-btn rounded-full px-4 py-2 text-xs uppercase tracking-[0.14em]" onClick={() => void run()}>
          Run one due message
        </button>
      </div>
      {line ? <p className="mt-2 text-sm" data-bot="autopilot-line">{line}</p> : null}
    </section>
  );
}
