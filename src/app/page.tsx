import React from "react";
import { prisma } from "@/lib/prisma";
import { isClassAuthenticated } from "@/lib/auth";
import { ensureDefaultCircles } from "@/lib/ensureCircles";
import { toPhotoDTO } from "@/lib/mappers";
import type { CircleTagDTO } from "@/lib/types";
import { AlbumShell } from "@/components/AlbumShell";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const classAuthenticated = await isClassAuthenticated();

  // Do NOT send any private class photos or tags to the client before passkey unlock!
  if (!classAuthenticated) {
    return (
      <AlbumShell
        initialPhotos={[]}
        initialTags={[]}
        initialClassAuthenticated={false}
      />
    );
  }

  await ensureDefaultCircles();

  const [photosRaw, tagsRaw] = await Promise.all([
    prisma.photo.findMany({
      where: { status: "APPROVED" },
      include: {
        tags: { include: { tag: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.circleTag.findMany({
      include: {
        photos: {
          where: { photo: { status: "APPROVED" } },
          select: { photoId: true },
        },
      },
      orderBy: [{ isCurated: "desc" }, { sortOrder: "asc" }, { label: "asc" }],
    }),
  ]);

  const initialPhotos = photosRaw.map(toPhotoDTO);
  const initialTags: CircleTagDTO[] = tagsRaw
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

  return (
    <AlbumShell
      initialPhotos={initialPhotos}
      initialTags={initialTags}
      initialClassAuthenticated={classAuthenticated}
    />
  );
}
