'use client';

import { useEffect, useMemo, useState } from 'react';

type Category = { category: string; rating: number };
type Listing = { id: string; name: string; channel: 'hostaway' | string };
type Review = {
  id: string;
  listing: Listing;
  reviewType: string;
  status: string;
  rating: number | null;       // our UI uses 0–10 scale (Hostaway), we'll scale Google 1–5 -> 2–10
  categories: Category[];
  submittedAt: string;         // ISO
  guestName?: string | null;
  publicText?: string | null;
  approved?: boolean;          // DB-backed for Hostaway; read-only for Google
};

/** Tiny SVG sparkline path */
function sparkPath(values: number[], width = 100, height = 28): string {
  if (!values.length) return '';
  const max = Math.max(1, ...values);
  const stepX = width / Math.max(1, values.length - 1);
  return values
    .map((v, i) => {
      const x = i * stepX;
      const y = height - (v / max) * height;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

/** Normalize Google Place Details response to our Review[] shape */
function normalizeGoogle(result: any, placeId: string): Review[] {
  const placeName = result?.name ?? 'Google Place';
  const reviews: any[] = result?.reviews ?? [];
  return reviews.map((r: any, idx: number): Review => ({
    id: r.author_url || `google_${idx}`,
    listing: { id: placeId, name: placeName, channel: 'google' },
    reviewType: 'public',
    status: 'published',
    // Google ratings are 1..5; scale to 0..10 for consistency with Hostaway
    rating: typeof r.rating === 'number' ? r.rating * 2 : null,
    categories: [], // Google doesn't provide category breakdowns
    submittedAt: r.time ? new Date(r.time * 1000).toISOString() : new Date().toISOString(),
    guestName: r.author_name || null,
    publicText: r.text || null,
    approved: true, // read-only; we won't toggle this
  }));
}

export default function DashboardPage() {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  // search/sort/filters
  const [query, setQuery] = useState('');
  const [minRating, setMinRating] = useState<string>('0');
  const [approvalFilter, setApprovalFilter] =
    useState<'all' | 'approved' | 'unapproved'>('all');
  const [sortBy, setSortBy] =
    useState<'date_desc' | 'date_asc' | 'rating_desc' | 'rating_asc'>('date_desc');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // channel + time range
  const [channelFilter, setChannelFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState<string>(''); // YYYY-MM-DD
  const [toDate, setToDate] = useState<string>('');     // YYYY-MM-DD

  // 🔹 LOAD: Hostaway (DB) + Google (live) and merge
  useEffect(() => {
    const run = async () => {
      try {
        // Hostaway (normalized from your DB)
        const hostawayRes = await fetch('/api/reviews/hostaway', { cache: 'no-store' });
        const hostawayData = await hostawayRes.json();
        const hostawayReviews = (hostawayData.result ?? []) as Review[];

        // Google (live), optional if NEXT_PUBLIC_GOOGLE_PLACE_ID is set
        const placeId = process.env.NEXT_PUBLIC_GOOGLE_PLACE_ID || '';
        let googleReviews: Review[] = [];
        if (placeId) {
          const googleRes = await fetch(`/api/reviews/google?placeId=${placeId}`, { cache: 'no-store' });
          const googleData = await googleRes.json();
          // google route currently returns { result: { name, rating, reviews: [...] } }
          if (googleData?.result) {
            googleReviews = normalizeGoogle(googleData.result, placeId);
          } else if (Array.isArray(googleData?.result)) {
            // in case you switch your route to already return normalized array
            googleReviews = googleData.result as Review[];
          }
        }

        setReviews([...hostawayReviews, ...googleReviews]);
      } catch (e) {
        console.error(e);
        alert('Failed to load reviews');
      } finally {
        setLoading(false);
      }
    };
    run();
  }, []);

  // Categories for filter
  const allCategories = useMemo(() => {
    const set = new Set<string>();
    reviews.forEach((r) => (r.categories || []).forEach((c) => set.add(c.category)));
    return ['all', ...Array.from(set).sort()];
  }, [reviews]);

  // Channels for filter (e.g., hostaway, google)
  const allChannels = useMemo(() => {
    const set = new Set<string>();
    reviews.forEach((r) => set.add(r.listing.channel));
    return ['all', ...Array.from(set).sort()];
  }, [reviews]);

  // Per-property performance summaries
  type ListingSummary = {
    listingId: string;
    name: string;
    channel: string;
    avg: number | null;
    count: number;
    monthlyCounts: number[];
    monthlyLabels: string[];
  };

  const listingSummaries: ListingSummary[] = useMemo(() => {
    const byId = new Map<
      string,
      { name: string; channel: string; ratings: number[]; dates: Date[] }
    >();
    for (const r of reviews) {
      const bucket =
        byId.get(r.listing.id) ??
        { name: r.listing.name, channel: r.listing.channel, ratings: [], dates: [] };
      if (typeof r.rating === 'number') bucket.ratings.push(r.rating);
      bucket.dates.push(new Date(r.submittedAt));
      byId.set(r.listing.id, bucket);
    }
    const allDates = reviews.map((r) => new Date(r.submittedAt));
    if (allDates.length === 0) return [];
    const minTime = Math.min(...allDates.map((d) => d.getTime()));
    const maxTime = Math.max(...allDates.map((d) => d.getTime()));
    const cursor = new Date(minTime);
    cursor.setDate(1);
    const end = new Date(maxTime);
    end.setDate(1);

    const months: string[] = [];
    while (cursor <= end) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, '0');
      months.push(`${y}-${m}`);
      cursor.setMonth(cursor.getMonth() + 1);
    }

    return Array.from(byId.entries())
      .map(([listingId, v]) => {
        const avg =
          v.ratings.length > 0
            ? v.ratings.reduce((a, b) => a + b, 0) / v.ratings.length
            : null;
        const counts = months.map(
          (ym) =>
            v.dates.filter(
              (d) =>
                `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` === ym
            ).length
        );
        return {
          listingId,
          name: v.name,
          channel: v.channel,
          avg,
          count: v.dates.length,
          monthlyCounts: counts,
          monthlyLabels: months,
        };
      })
      .sort((a, b) => (b.avg ?? -1) - (a.avg ?? -1));
  }, [reviews]);

  // Filters + sorting for the main list
  const filtered = useMemo(() => {
    let list = reviews.slice();

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) =>
          r.listing.name.toLowerCase().includes(q) ||
          (r.guestName ?? '').toLowerCase().includes(q) ||
          (r.publicText ?? '').toLowerCase().includes(q)
      );
    }

    const min = Number(minRating || '0');
    if (!Number.isNaN(min) && min > 0) {
      list = list.filter((r) => (r.rating ?? -1) >= min);
    }

    if (approvalFilter === 'approved') {
      list = list.filter((r) => r.approved === true);
    } else if (approvalFilter === 'unapproved') {
      list = list.filter((r) => r.approved !== true);
    }

    if (categoryFilter !== 'all') {
      list = list.filter((r) =>
        (r.categories || []).some((c) => c.category === categoryFilter)
      );
    }

    if (channelFilter !== 'all') {
      list = list.filter((r) => r.listing.channel === channelFilter);
    }

    if (fromDate) {
      const start = new Date(fromDate + 'T00:00:00');
      list = list.filter((r) => new Date(r.submittedAt) >= start);
    }
    if (toDate) {
      const end = new Date(toDate + 'T23:59:59');
      list = list.filter((r) => new Date(r.submittedAt) <= end);
    }

    list.sort((a, b) => {
      if (sortBy === 'date_desc') {
        return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
      }
      if (sortBy === 'date_asc') {
        return new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime();
      }
      const ar = a.rating ?? -1;
      const br = b.rating ?? -1;
      if (sortBy === 'rating_desc') return br - ar;
      if (sortBy === 'rating_asc') return ar - br;
      return 0;
    });

    return list;
  }, [reviews, query, minRating, approvalFilter, categoryFilter, channelFilter, fromDate, toDate, sortBy]);

  // Approve/Unapprove (disabled for google)
  async function toggleApprove(reviewId: string, nextApproved: boolean) {
    setReviews((prev) =>
      prev.map((r) => (r.id === reviewId ? { ...r, approved: nextApproved } : r))
    );
    try {
      const res = await fetch('/api/reviews/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reviewId, approved: nextApproved }),
      });
      const data = await res.json();
      if (data?.status !== 'success') throw new Error('Approve API failed');
    } catch (e) {
      setReviews((prev) =>
        prev.map((r) => (r.id === reviewId ? { ...r, approved: !nextApproved } : r))
      );
      alert('Could not update approval. Try again.');
      console.error(e);
    }
  }

  return (
    <main className="p-6 max-w-6xl mx-auto">
      <h1 className="text-2xl font-semibold mb-4">Flex Living — Reviews Dashboard</h1>

      {/* Per-property performance cards */}
      {listingSummaries.length > 0 && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
          {listingSummaries.map((s) => (
            <a
              key={s.listingId}
              href={`/property/${s.listingId}`}
              className="border rounded-2xl p-4 hover:shadow-sm transition block"
              title="Open public property page"
            >
              <div className="text-sm text-gray-500">
                {s.name} — {s.channel}
              </div>
              <div className="mt-1 text-lg">
                Avg: <b>{s.avg == null ? '—' : s.avg.toFixed(1)}</b> / 10
              </div>
              <div className="text-sm text-gray-600 mb-2">
                {s.count} review{s.count === 1 ? '' : 's'}
              </div>
              <svg width="100%" height="32" viewBox="0 0 100 28" preserveAspectRatio="none" aria-label="reviews trend">
                <path d={sparkPath(s.monthlyCounts, 100, 28)} fill="none" stroke="currentColor" strokeWidth="1.5" />
              </svg>
              <div className="mt-1 text-xs text-gray-500">
                {s.monthlyLabels[0]} → {s.monthlyLabels[s.monthlyLabels.length - 1]}
              </div>
            </a>
          ))}
        </div>
      )}

      {/* Controls */}
      <div className="grid lg:grid-cols-7 md:grid-cols-4 grid-cols-1 gap-3 mb-6">
        <input
          className="border rounded-xl px-3 py-2"
          placeholder="Search (listing, guest, text)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <select
          className="border rounded-xl px-3 py-2"
          value={approvalFilter}
          onChange={(e) => setApprovalFilter(e.target.value as any)}
        >
          <option value="all">All (approved + unapproved)</option>
          <option value="approved">Approved only</option>
          <option value="unapproved">Unapproved only</option>
        </select>

        <select
          className="border rounded-xl px-3 py-2"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as any)}
        >
          <option value="date_desc">Newest first</option>
          <option value="date_asc">Oldest first</option>
          <option value="rating_desc">Highest rating first</option>
          <option value="rating_asc">Lowest rating first</option>
        </select>

        <input
          className="border rounded-xl px-3 py-2"
          type="number"
          min={0}
          max={10}
          step={1}
          placeholder="Min rating (0-10)"
          value={minRating}
          onChange={(e) => setMinRating(e.target.value)}
        />

        {/* Category */}
        <select
          className="border rounded-xl px-3 py-2"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          {allCategories.map((c) => (
            <option key={c} value={c}>
              {c === 'all' ? 'All categories' : c}
            </option>
          ))}
        </select>

        {/* Channel */}
        <select
          className="border rounded-xl px-3 py-2"
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value)}
        >
          {allChannels.map((ch) => (
            <option key={ch} value={ch}>
              {ch === 'all' ? 'All channels' : ch}
            </option>
          ))}
        </select>

        {/* Time range */}
        <div className="flex items-center gap-2">
          <input
            type="date"
            className="border rounded-xl px-3 py-2 w-full"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            aria-label="From date"
          />
          <span className="text-gray-400">→</span>
          <input
            type="date"
            className="border rounded-xl px-3 py-2 w-full"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            aria-label="To date"
          />
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="text-gray-500">Loading reviews…</div>
      ) : filtered.length === 0 ? (
        <div className="text-gray-500">No reviews found.</div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((r) => (
            <li key={r.id} className="border rounded-2xl p-4 hover:shadow-sm transition">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                <div>
                  <div className="text-sm text-gray-500">
                    <a
                      href={`/property/${r.listing.id}`}
                      className="underline hover:no-underline"
                      title="Open public property page"
                    >
                      {r.listing.name}
                    </a>{' '}
                    — {r.listing.channel}
                  </div>
                  <div className="font-medium">{r.guestName ?? 'Guest'}</div>
                  <div className="text-sm text-gray-600">
                    {new Date(r.submittedAt).toLocaleDateString()} • Type: {r.reviewType} • Status: {r.status}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-sm">
                    Rating: <b>{r.rating ?? '—'}</b>
                  </span>

                  {r.listing.channel === 'google' ? (
                    <button
                      disabled
                      title="Google reviews are read-only in this demo"
                      className="px-3 py-1.5 rounded-xl text-sm border bg-gray-100 text-gray-400 cursor-not-allowed"
                    >
                      Read-only
                    </button>
                  ) : (
                    <button
                      onClick={() => toggleApprove(r.id, !(r.approved ?? false))}
                      className={`px-3 py-1.5 rounded-xl text-sm border ${
                        r.approved ? 'bg-green-600 text-white border-green-600' : 'bg-white text-gray-700'
                      }`}
                    >
                      {r.approved ? 'Approved' : 'Approve'}
                    </button>
                  )}
                </div>
              </div>

              {r.publicText && <p className="mt-3 text-gray-800">{r.publicText}</p>}

              {r.categories?.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {r.categories.map((c, idx) => (
                    <span key={idx} className="text-xs bg-gray-100 rounded-full px-2 py-1">
                      {c.category}: {c.rating}
                    </span>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
