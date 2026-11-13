import { useEffect, useState, type FormEvent } from 'react';
import { BOARD_HOLD_LINE } from '../lib/elite-board';

type Board = {
  house?: string;
  checkIn?: string;
  checkOut?: string;
  total?: number | null;
  votes?: { choice: string; count: number }[];
  rooms?: { room: string; guest: string }[];
  roomChoices?: { name: string; beds: string }[];
  shares?: { name: string; amount: number }[] | null;
  paid?: { guest: string; cents: number }[];
  hold?: string;
  error?: string;
};

/** A shareable board. Votes and rooms first. A paid share does not book the house. */
export function GroupBoard({ token }: { token: string }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [voter, setVoter] = useState('');
  const [choice, setChoice] = useState('');
  const [guest, setGuest] = useState('');
  const [room, setRoom] = useState('');
  const [line, setLine] = useState('');

  function load() {
    fetch(`/api/public/trip/${token}`)
      .then((response) => response.json())
      .then((body: Board) => setBoard(body))
      .catch(() => setBoard({ error: 'The board could not be read.' }));
  }

  useEffect(() => {
    load();
    const session = new URLSearchParams(window.location.search).get('session_id');
    if (!session) return;
    fetch(`/api/public/trip/${token}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'confirm', sessionId: session }),
    })
      .then((response) => response.json())
      .then((body: { line?: string; error?: string }) => {
        setLine(body.line ?? body.error ?? '');
        load();
      })
      .catch(() => setLine('The payment could not be confirmed.'));
  }, [token]);

  async function post(body: Record<string, string>) {
    const response = await fetch(`/api/public/trip/${token}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    const payload = (await response?.json().catch(() => null)) as { error?: string; url?: string; line?: string; hold?: string } | null;
    if (payload?.url) window.location.assign(payload.url);
    setLine(payload?.line ?? payload?.error ?? payload?.hold ?? '');
    load();
  }

  function vote(event: FormEvent) {
    event.preventDefault();
    void post({ action: 'vote', voter, choice });
  }

  if (!board) return <p className="p-8" data-bot="trip-board">Reading the board…</p>;
  if (board.error) return <p className="p-8" data-bot="trip-board">{board.error}</p>;

  return (
    <main className="min-h-screen bg-[var(--uml-bg)] px-5 py-12 text-[var(--uml-ink)]" data-bot="trip-board">
      <p className="uml-kicker">Group trip</p>
      <h1 className="mt-2 font-display text-5xl">{board.house}</h1>
      <p className="mt-2 text-sm text-[var(--uml-muted)]">{board.checkIn} to {board.checkOut}</p>
      <p className="mt-4 max-w-xl text-sm" data-bot="trip-hold">{board.hold ?? BOARD_HOLD_LINE}</p>
      {board.total ? <p className="mt-2 text-sm" data-bot="trip-total">The quoted total is ${board.total}. Shares below use that figure.</p> : <p className="mt-2 text-sm">No total is stored, so there is no per-person share.</p>}
      <section className="mt-8">
        <h2 className="font-display text-3xl">Votes</h2>
        <ul className="mt-2 text-sm">{(board.votes ?? []).map((vote) => <li key={vote.choice}>{vote.choice}: {vote.count}</li>)}</ul>
        <form onSubmit={vote} className="mt-3 flex flex-wrap gap-2">
          <input value={voter} onChange={(event) => setVoter(event.target.value)} placeholder="Your name" className="rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2" />
          <input value={choice} onChange={(event) => setChoice(event.target.value)} placeholder="Date or house" className="rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2" />
          <button className="uml-gold-btn rounded-full px-4 py-2 text-xs uppercase tracking-[0.14em]" type="submit">Vote</button>
        </form>
      </section>
      <section className="mt-8">
        <h2 className="font-display text-3xl">Rooms</h2>
        <ul className="mt-2 text-sm">{(board.rooms ?? []).map((row) => <li key={row.room}>{row.room}: {row.guest}</li>)}</ul>
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void post({ action: 'claim', room, guest });
          }}
        >
          <select value={room} onChange={(event) => setRoom(event.target.value)} className="rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2">
            <option value="">Room</option>
            {(board.roomChoices ?? []).map((choice) => <option key={choice.name} value={choice.name}>{choice.name} · {choice.beds}</option>)}
          </select>
          <input value={guest} onChange={(event) => setGuest(event.target.value)} placeholder="Name" className="rounded-xl border border-[var(--uml-line)] bg-transparent px-3 py-2" />
          <button className="rounded-full border border-[var(--uml-line)] px-4 py-2 text-xs uppercase tracking-[0.14em]" type="submit">Claim</button>
        </form>
      </section>
      {board.shares && (
        <section className="mt-8" data-bot="trip-shares">
          <h2 className="font-display text-3xl">Shares</h2>
          <ul className="mt-2 text-sm">
            {board.shares.map((share) => (
              <li key={share.name} className="mt-2 flex items-center gap-3">
                <span>{share.name}: ${share.amount.toFixed(2)}</span>
                <button type="button" className="text-xs uppercase tracking-[0.14em] underline" onClick={() => void post({ action: 'pay', guest: share.name })}>Pay your share</button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-[var(--uml-muted)]">Paying a share does not book the house.</p>
        </section>
      )}
      {line ? <p className="mt-4 text-sm" data-bot="trip-line">{line}</p> : null}
    </main>
  );
}
