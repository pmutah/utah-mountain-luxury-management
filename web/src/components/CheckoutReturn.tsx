import { useEffect, useState } from 'react';

/** The page Stripe sends a guest back to. Confirming a paid session is what books the stay. */
export function CheckoutReturn() {
  const [line, setLine] = useState('Checking the payment…');

  useEffect(() => {
    const sessionId = new URLSearchParams(window.location.search).get('session_id');
    if (!sessionId) {
      setLine('There is no payment to confirm.');
      return;
    }
    fetch('/api/book/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId }),
    })
      .then((response) => response.json())
      .then((body: { booked?: boolean; paid?: boolean; reason?: string; error?: string }) => {
        if (body.booked) setLine('Paid, and the stay is booked. The confirmation email is the one the accept step sends.');
        else if (body.paid) setLine(body.reason ?? 'Paid. A person will confirm the stay.');
        else setLine(body.error ?? body.reason ?? 'The payment was not confirmed. Nothing new was booked.');
      })
      .catch(() => setLine('The payment could not be confirmed.'));
  }, []);

  return (
    <main className="min-h-screen bg-[var(--uml-bg)] px-5 py-16 text-[var(--uml-ink)]" data-bot="checkout-return">
      <p className="uml-kicker">Utah Mountain Luxury</p>
      <h1 className="mt-2 font-display text-5xl">Payment</h1>
      <p className="mt-4 max-w-xl" data-bot="checkout-line">{line}</p>
      <a href="/houses/" className="mt-8 inline-block underline">The houses</a>
    </main>
  );
}
