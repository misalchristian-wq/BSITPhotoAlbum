import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated, isClassAuthenticated } from "@/lib/auth";
import { ensureDefaultCircles } from "@/lib/ensureCircles";
import type { CircleTagDTO } from "@/lib/types";

export async function GET() {
  const [classAuthed, adminAuthed] = await Promise.all([
    isClassAuthenticated(),
    isAdminAuthenticated(),
  ]);
  if (!classAuthed && !adminAuthed) {
    return NextResponse.json(
      { error: "Class passkey required." },
      { status: 401 }
    );
  }

  await ensureDefaultCircles();

  const tags = await prisma.circleTag.findMany({
    include: {
      photos: {
        where: {
          photo: { status: "APPROVED" },
        },
        select: { photoId: true },
      },
    },
    orderBy: [{ isCurated: "desc" }, { sortOrder: "asc" }, { label: "asc" }],
  });

  const result: CircleTagDTO[] = tags
    .map((t) => ({
      id: t.id,
      slug: t.slug,
      label: t.label,
      isCurated: t.isCurated,
      sortOrder: t.sortOrder,
      photoCount: t.photos.length,
    }))
    .sort((a, b) => {
      if (a.isCurated !== b.isCurated) return a.isCurated ? -1 : 1;
      if (a.isCurated && b.isCurated && a.sortOrder !== b.sortOrder) {
        return a.sortOrder - b.sortOrder;
      }
      return b.photoCount - a.photoCount;
    });

  return NextResponse.json({ tags: result });
}
