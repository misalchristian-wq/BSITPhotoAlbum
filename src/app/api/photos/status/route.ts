import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { SubmissionStatusDTO, PhotoStatus } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawTokens = searchParams.get("tokens") || "";
  const tokens = rawTokens
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 25);

  if (tokens.length === 0) {
    return NextResponse.json({ submissions: [] });
  }

  const photos = await prisma.photo.findMany({
    where: {
      submissionToken: { in: tokens },
    },
    orderBy: { createdAt: "desc" },
  });

  const submissions: SubmissionStatusDTO[] = photos.map((p) => ({
    id: p.id,
    token: p.submissionToken || "",
    personName: p.personName,
    caption: p.caption,
    imageUrl: p.imageUrl,
    status: p.status as PhotoStatus,
    rejectionReason: p.rejectionReason,
    createdAt: p.createdAt.toISOString(),
    reviewedAt: p.reviewedAt ? p.reviewedAt.toISOString() : null,
  }));

  return NextResponse.json({ submissions });
}
