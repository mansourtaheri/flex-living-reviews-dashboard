import { NextResponse } from "next/server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import prisma from "../../../lib/prisma";


import { z } from "zod";

// --- Zod (inline) ---
const CategorySchema = z.object({ category: z.string(), rating: z.number() });
const ReviewOutSchema = z.object({
  id: z.string(),
  listing: z.object({
    id: z.string(),
    name: z.string(),
    channel: z.string(), // "hostaway" | "google"
  }),
  reviewType: z.string(),
  status: z.string(),
  rating: z.number().nullable(),              // 0..10 or null
  categories: z.array(CategorySchema),
  submittedAt: z.string(),                    // ISO
  guestName: z.string().nullable().optional(),
  publicText: z.string().nullable().optional(),
  approved: z.boolean().optional(),           // hostaway only
});
const ReviewsSchema = z.array(ReviewOutSchema);

type ReviewOut = z.infer<typeof ReviewOutSchema>;
type Category = z.infer<typeof CategorySchema>;

function safeParseCategories(json?: string | null): Category[] {
  if (!json) return [];
  try {
    const val = JSON.parse(json);
    return Array.isArray(val) ? (val as Category[]) : [];
  } catch {
    return [];
  }
}

export async function GET(req: Request) {
  try {
    // 1) Hostaway from DB
    const db = await prisma.review.findMany({
      include: { listing: true },
      orderBy: { submittedAt: "desc" },
    });

    const hostaway: ReviewOut[] = db.map((r) => ({
      id: r.id,
      listing: {
        id: r.listingId,
        name: r.listing?.name ?? "Unknown listing",
        channel: r.listing?.channel ?? "hostaway",
      },
      reviewType: r.reviewType,
      status: r.status,
      rating: r.rating,
      categories: safeParseCategories(r.categoriesJson),
      submittedAt: r.submittedAt.toISOString(),
      guestName: r.guestName ?? null,
      publicText: r.publicText ?? null,
      approved: r.approved,
    }));

    // 2) Google (optional — only if env keys are present)
    const u = new URL(req.url);
    const placeId =
      u.searchParams.get("placeId") ||
      process.env.GOOGLE_PLACE_ID ||
      process.env.NEXT_PUBLIC_GOOGLE_PLACE_ID ||
      "";
    const apiKey = process.env.GOOGLE_API_KEY;

    let google: ReviewOut[] = [];
    if (apiKey && placeId) {
      const url =
        "https://maps.googleapis.com/maps/api/place/details/json?" +
        new URLSearchParams({
          place_id: placeId,
          fields: "name,reviews",
          key: apiKey,
        });

      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const name: string = data?.result?.name ?? "Google Place";
        const gReviews: any[] = Array.isArray(data?.result?.reviews)
          ? data.result.reviews
          : [];

        google = gReviews.map((gr: any, i: number): ReviewOut => ({
          id: gr.author_url || `google_${i}`,
          listing: { id: placeId, name, channel: "google" },
          reviewType: "public",
          status: "published",
          rating: typeof gr.rating === "number" ? gr.rating * 2 : null, // 1–5 -> 0–10
          categories: [],
          submittedAt: gr.time
            ? new Date(gr.time * 1000).toISOString()
            : new Date().toISOString(),
          guestName: gr.author_name || null,
          publicText: gr.text || null,
          approved: true,
        }));
      }
    }

    // 3) Merge + validate + return
    const merged = [...hostaway, ...google].sort(
      (a, b) =>
        new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
    );

    const check = ReviewsSchema.safeParse(merged);
    if (!check.success) {
      console.error("Zod failed (/api/reviews/all):", check.error.flatten());
      return NextResponse.json(
        { status: "error", message: "Invalid merged shape" },
        { status: 500 }
      );
    }

    return NextResponse.json({ status: "success", result: check.data });
  } catch (e) {
    console.error("GET /api/reviews/all error:", e);
    return NextResponse.json(
      { status: "error", message: "Failed to load merged reviews" },
      { status: 500 }
    );
  }
}
