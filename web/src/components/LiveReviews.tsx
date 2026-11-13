import { useEffect, useState } from 'react';
import type { PublicReview } from '../lib/elite-reviews';
import type { HouseId } from '../lib/market/types';

/** Approved reviews from guests who wrote them here. An unread list is not shown as "no reviews". */
export function LiveReviews({ house }: { house: HouseId }) {
  const [state, setState] = useState<'loading' | 'ready' | 'unread'>('loading');
  const [reviews, setReviews] = useState<PublicReview[]>([]);

  useEffect(() => {
    fetch(`/api/public/reviews?house=${house}`)
      .then(async (response) => {
        const body = (await response.json().catch(() => null)) as { reviews?: PublicReview[] | null } | null;
        if (!response.ok || !body || body.reviews === null || body.reviews === undefined) {
          setState('unread');
          return;
        }
        setReviews(body.reviews);
        setState('ready');
      })
      .catch(() => setState('unread'));
  }, [house]);

  if (state === 'loading') return null;
  if (state === 'unread') {
    return <p className="mt-4 text-sm text-[var(--uml-muted)]" data-bot="live-reviews-unread">Reviews could not be read.</p>;
  }
  if (reviews.length === 0) return null;
  return (
    <section className="mt-6" data-bot="live-reviews">
      <h2 className="font-display text-3xl">From guests</h2>
      <ul className="mt-3 space-y-3">
        {reviews.map((review) => (
          <li key={`${review.who}-${review.when}`} className="uml-panel rounded-2xl p-4">
            <p className="text-sm">{review.text}</p>
            <p className="mt-2 text-xs text-[var(--uml-muted)]">{review.who} · {review.when}{review.rating ? ` · ${review.rating} of 5` : ''}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
