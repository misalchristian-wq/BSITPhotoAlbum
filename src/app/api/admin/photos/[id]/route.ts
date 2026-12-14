import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";
import { deleteAlbumImage } from "@/lib/cloudinary";
import { parseTagsList } from "@/lib/tags";
import { toPhotoDTO } from "@/lib/mappers";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.photo.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Photo not found." }, { status: 404 });
  }

  try {
    const body = (await request.json()) as {
      action?: "approve" | "reject" | "update";
      rejectionReason?: string;
      deleteMediaOnReject?: boolean;
      personName?: string;
      caption?: string;
      tags?: string[];
    };

    if (body.action === "approve") {
      const updatedName =
        typeof body.personName === "string" && body.personName.trim()
          ? body.personName.trim().slice(0, 60)
          : undefined;
      const updated = await prisma.photo.update({
        where: { id },
        data: {
          status: "APPROVED",
          rejectionReason: null,
          reviewedAt: new Date(),
          ...(updatedName ? { personName: updatedName } : {}),
        },
        include: { tags: { include: { tag: true } } },
      });
      return NextResponse.json({ photo: toPhotoDTO(updated) });
    }

    if (body.action === "reject") {
      const reason =
        (body.rejectionReason || "").trim() ||
        "More than 1 person detected — please upload this photo to Groufies instead!";

      if (body.deleteMediaOnReject && existing.cloudinaryId) {
        await deleteAlbumImage(existing.imageUrl, existing.cloudinaryId);
      }

      const updated = await prisma.photo.update({
        where: { id },
        data: {
          status: "REJECTED",
          rejectionReason: reason,
          reviewedAt: new Date(),
        },
        include: { tags: { include: { tag: true } } },
      });
      return NextResponse.json({ photo: toPhotoDTO(updated) });
    }

    // Generic metadata / tag update
    const dataToUpdate: Record<string, unknown> = {};
    if (typeof body.personName === "string" && body.personName.trim()) {
      dataToUpdate.personName = body.personName.trim().slice(0, 60);
    }
    if (typeof body.caption === "string" && body.caption.trim()) {
      dataToUpdate.caption = body.caption.trim().slice(0, 180);
    }

    if (Array.isArray(body.tags)) {
      const parsed = parseTagsList(body.tags);
      const tagIds: string[] = [];
      for (const t of parsed) {
        const record = await prisma.circleTag.upsert({
          where: { slug: t.slug },
          update: {},
          create: { slug: t.slug, label: t.label, isCurated: false, sortOrder: 100 },
        });
        tagIds.push(record.id);
      }
      await prisma.photoTag.deleteMany({ where: { photoId: id } });
      if (tagIds.length > 0) {
        await prisma.photoTag.createMany({
          data: tagIds.map((tagId) => ({ photoId: id, tagId })),
        });
      }
    }

    const updated = await prisma.photo.update({
      where: { id },
      data: dataToUpdate,
      include: { tags: { include: { tag: true } } },
    });
    return NextResponse.json({ photo: toPhotoDTO(updated) });
  } catch (err) {
    console.error("Admin photo patch error:", err);
    return NextResponse.json({ error: "Failed to update photo." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await prisma.photo.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Photo not found." }, { status: 404 });
  }

  await deleteAlbumImage(existing.imageUrl, existing.cloudinaryId);
  await prisma.photo.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}
