import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const listingId = searchParams.get("listingId");

  if (!listingId) {
    return NextResponse.json({ status: "error", message: "listingId is required" }, { status: 400 });
  }

  const reviews = await prisma.review.findMany({
    where: { listingId, approved: true },
    include: { listing: true },
    orderBy: { submittedAt: "desc" },
  });

  const normalized = reviews.map((r) => ({
    id: r.id,
    listing: {
      id: r.listingId,
      name: r.listing.name,
      channel: r.listing.channel as "hostaway",
    },
    reviewType: r.reviewType,
    status: r.status,
    rating: r.rating,
    categories: JSON.parse(r.categoriesJson) as { category: string; rating: number }[],
    submittedAt: r.submittedAt.toISOString(),
    guestName: r.guestName,
    publicText: r.publicText,
    approved: r.approved,
  }));

  return NextResponse.json({ status: "success", result: normalized });
}
