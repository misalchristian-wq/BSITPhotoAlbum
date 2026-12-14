import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";
import { toPhotoDTO } from "@/lib/mappers";

export async function GET() {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  const allPhotos = await prisma.photo.findMany({
    include: {
      tags: { include: { tag: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const pending = allPhotos.filter((p) => p.status === "PENDING").map(toPhotoDTO);
  const approved = allPhotos.filter((p) => p.status === "APPROVED").map(toPhotoDTO);
  const rejected = allPhotos.filter((p) => p.status === "REJECTED").map(toPhotoDTO);

  return NextResponse.json({
    pending,
    approved,
    rejected,
    stats: {
      pendingSoloCount: pending.length,
      approvedSoloCount: approved.filter((p) => p.type === "SOLO").length,
      approvedGroufieCount: approved.filter((p) => p.type === "GROUFIE").length,
      rejectedCount: rejected.length,
    },
  });
}
