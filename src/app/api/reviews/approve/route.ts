import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";

export async function POST(req: Request) {
  const body = await req.json();
  const { reviewId, approved } = body as { reviewId: string; approved: boolean };

  if (!reviewId || typeof approved !== "boolean") {
    return NextResponse.json({ status: "error", message: "Invalid payload" }, { status: 400 });
  }

  const updated = await prisma.review.update({
    where: { id: reviewId },
    data: { approved },
  });

  return NextResponse.json({
    status: "success",
    result: { id: updated.id, approved: updated.approved }
  });
}
