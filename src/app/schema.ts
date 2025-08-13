// src/schema.ts
import { z } from "zod";

// pieces
export const CategorySchema = z.object({
  category: z.string(),
  rating: z.number(),
});

export const ListingSchema = z.object({
  id: z.string(),
  name: z.string(),
  channel: z.string(), // "hostaway" | "google" | ...
});

// full review (the normalized shape your UI expects)
export const ReviewSchema = z.object({
  id: z.string(),
  listing: ListingSchema,
  reviewType: z.string(), // e.g., "guest-to-host", "host-to-guest", "public"
  status: z.string(),     // e.g., "published"
  rating: z.number().nullable(), // 0..10 or null
  categories: z.array(CategorySchema),
  submittedAt: z.string(), // ISO
  guestName: z.string().nullable().optional(),
  publicText: z.string().nullable().optional(),
  approved: z.boolean().optional(), // db-backed for hostaway; read-only for google
});

export const ReviewsSchema = z.array(ReviewSchema);

// (optional) Google Place Details (just the bits we use)
export const GooglePlaceDetailsSchema = z.object({
  result: z.object({
    name: z.string().optional(),
    rating: z.number().optional(),
    reviews: z
      .array(z.object({
        author_name: z.string().optional(),
        author_url: z.string().optional(),
        rating: z.number().optional(),    // 1..5
        text: z.string().optional(),
        time: z.number().optional(),      // unix seconds
      }))
      .optional(),
  }),
});
