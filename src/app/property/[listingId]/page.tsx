'use client';

import { use, useEffect, useMemo, useState } from 'react';

type Category = { category: string; rating: number };
type Listing = { id: string; name: string; channel: string };
type Review = {
  id: string;
  listing: Listing;
  reviewType: string;
  status: string;
  rating: number | null;
  categories: Category[];
  submittedAt: string; // ISO
  guestName?: string | null;
  publicText?: string | null;
  approved?: boolean;
};

// simple star renderer (no external libs)
function Stars({ value }: { value: number | null }) {
  if (value == null) return <span className="text-gray-500">—</span>;
  const filled = Math.round(value); // 0–10 → rough to 10, but we’ll show as /10 and stars as 5 scale
  const fiveScale = Math.round((value / 10) * 5);
  return (
    <span aria-label={`${value}/10`}>
      {'★'.repeat(fiveScale)}
      {'☆'.repeat(5 - fiveScale)}
      <span className="ml-2 text-sm text-gray-600">{value.toFixed(1)}/10</span>
    </span>
  );
}

export default function PropertyPage({
  params,
}: {
  // Next.js 15 — params is a Promise in client components
  params: Promise<{ listingId: string }>;
}) {
  const { listingId } = use(params);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const run = async () => {
      try {
        const res = await fetch(`/api/reviews/approved?listingId=${listingId}`, { cache: 'no-store' });
        const data = await res.json();
        setReviews((data.result as Review[]) ?? []);
      } catch (e) {
        console.error(e);
        alert('Failed to load approved reviews');
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [listingId]);

  // average overall rating across approved reviews (ignores nulls)
  const avgRating = useMemo(() => {
    const vals = reviews.map(r => r.rating).filter((x): x is number => typeof x === 'number');
    if (vals.length === 0) return null;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  }, [reviews]);

  // category averages across approved reviews
  const categoryAverages = useMemo(() => {
    const sums = new Map<string, { total: number; count: number }>();
    for (const r of reviews) {
      for (const c of r.categories ?? []) {
        const prev = sums.get(c.category) ?? { total: 0, count: 0 };
        prev.total += c.rating;
        prev.count += 1;
        sums.set(c.category, prev);
      }
    }
    return [...sums.entries()]
      .map(([category, { total, count }]) => ({ category, avg: total / count }))
      .sort((a, b) => a.category.localeCompare(b.category));
  }, [reviews]);

  const propertyName = reviews[0]?.listing.name ?? 'Property';
  const channel = reviews[0]?.listing.channel ?? '—';
  const totalApproved = reviews.length;
  const lastReviewDate =
    reviews.length > 0
      ? new Date(
          Math.max(...reviews.map(r => new Date(r.submittedAt).getTime()))
        ).toLocaleDateString()
      : '—';

  return (
    <main className="max-w-6xl mx-auto">
      {/* HERO / HEADER */}
      <section className="relative">
        {/* optional banner — add a file public/property-hero.jpg to show an image */}
        <div className="h-40 w-full bg-gradient-to-r from-indigo-100 to-white rounded-b-3xl" />
        <div className="px-6 md:px-8 -mt-12">
          <div className="bg-white rounded-2xl shadow p-5 md:p-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div>
                <div className="text-xs text-gray-500">Flex Living • Property</div>
                <h1 className="text-2xl md:text-3xl font-semibold">{propertyName}</h1>
                <div className="text-gray-600">Channel: {channel}</div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-lg">
                  <Stars value={avgRating} />
                </div>
                <div className="text-sm text-gray-600">
                  {totalApproved} approved review{totalApproved === 1 ? '' : 's'}
                </div>
              </div>
            </div>

            {/* STATS CARDS */}
            <div className="mt-4 grid grid-cols-2 md:grid-cols-3 gap-3">
              <div className="rounded-xl border p-3">
                <div className="text-xs text-gray-500">Average Rating</div>
                <div className="text-xl font-medium">{avgRating == null ? '—' : avgRating.toFixed(1)} / 10</div>
              </div>
              <div className="rounded-xl border p-3">
                <div className="text-xs text-gray-500">Approved Reviews</div>
                <div className="text-xl font-medium">{totalApproved}</div>
              </div>
              <div className="rounded-xl border p-3">
                <div className="text-xs text-gray-500">Last Review</div>
                <div className="text-xl font-medium">{lastReviewDate}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORY AVERAGES */}
      <section className="px-6 md:px-8 mt-6">
        <h2 className="text-lg font-medium mb-2">Category Breakdown</h2>
        {loading ? (
          <div className="text-gray-500">Loading…</div>
        ) : categoryAverages.length === 0 ? (
          <div className="text-gray-600">No category data.</div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {categoryAverages.map((c) => (
              <span key={c.category} className="px-3 py-1 rounded-full border text-sm bg-gray-50">
                {c.category}: <span className="font-medium ml-1">{c.avg.toFixed(1)}/10</span>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* REVIEWS LIST */}
      <section className="px-6 md:px-8 mt-6 mb-10">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-medium">Guest Reviews</h2>
          <a href="/dashboard" className="text-sm text-blue-600 underline">← Back to Dashboard</a>
        </div>

        {loading ? (
          <div className="text-gray-500">Loading…</div>
        ) : reviews.length === 0 ? (
          <div className="text-gray-600">No approved reviews yet.</div>
        ) : (
          <ul className="space-y-3">
            {reviews
              .slice()
              .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime())
              .map((r) => (
                <li key={r.id} className="border rounded-2xl p-4 hover:shadow-sm transition">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="font-medium">{r.guestName ?? 'Guest'}</div>
                      <div className="text-sm text-gray-600">
                        {new Date(r.submittedAt).toLocaleDateString()} • {r.reviewType.replaceAll('-', ' ')}
                      </div>
                    </div>
                    <div className="text-sm text-gray-700">
                      <Stars value={r.rating ?? null} />
                    </div>
                  </div>

                  {r.publicText && <p className="mt-3 text-gray-800">{r.publicText}</p>}

                  {r.categories?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {r.categories.map((c, i) => (
                        <span key={i} className="text-xs bg-gray-100 rounded-full px-2 py-1">
                          {c.category}: {c.rating}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
          </ul>
        )}
      </section>
    </main>
  );
}
