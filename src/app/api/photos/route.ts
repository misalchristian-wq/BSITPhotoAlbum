import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated, isClassAuthenticated } from "@/lib/auth";
import { uploadAlbumImage } from "@/lib/cloudinary";
import {
  parseTagsList,
  pickRandomRotation,
  pickRandomTapeStyle,
} from "@/lib/tags";
import { toPhotoDTO } from "@/lib/mappers";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

export async function GET(request: Request) {
  const [classAuthed, adminAuthed] = await Promise.all([
    isClassAuthenticated(),
    isAdminAuthenticated(),
  ]);
  if (!classAuthed && !adminAuthed) {
    return NextResponse.json(
      { error: "Class passkey required to view BSIT Friends albums." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const typeParam = searchParams.get("type")?.toUpperCase();
  const tagParam = searchParams.get("tag")?.trim().toLowerCase().replace(/^#+/, "");
  const query = searchParams.get("q")?.trim();

  const where: Record<string, unknown> = {
    status: "APPROVED",
  };

  if (typeParam === "SOLO" || typeParam === "GROUFIE") {
    where.type = typeParam;
  }

  if (tagParam && tagParam !== "all") {
    where.tags = {
      some: {
        tag: { slug: tagParam },
      },
    };
  }

  if (query) {
    where.OR = [
      { personName: { contains: query, mode: "insensitive" } },
      { caption: { contains: query, mode: "insensitive" } },
      {
        tags: {
          some: {
            tag: {
              slug: {
                contains: query.toLowerCase().replace(/^#+/, ""),
                mode: "insensitive",
              },
            },
          },
        },
      },
    ];
  }

  const photos = await prisma.photo.findMany({
    where,
    include: {
      tags: {
        include: { tag: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    photos: photos.map(toPhotoDTO),
  });
}

export async function POST(request: Request) {
  const authed = await isClassAuthenticated();
  if (!authed) {
    return NextResponse.json(
      { error: "Please enter the BSIT class passcode before uploading." },
      { status: 401 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const rawType = String(formData.get("type") || "GROUFIE").toUpperCase();
    const personName = String(formData.get("personName") || "").trim();
    const caption = String(formData.get("caption") || "").trim();
    const takenAt = String(formData.get("takenAt") || "").trim();
    const rawTags = formData.getAll("tags").map((v) => String(v));

    if (rawType !== "SOLO" && rawType !== "GROUFIE") {
      return NextResponse.json({ error: "Invalid photo type." }, { status: 400 });
    }

    if (!personName || personName.length > 60) {
      return NextResponse.json(
        { error: "Please enter a name or group title (max 60 characters)." },
        { status: 400 }
      );
    }

    if (!caption || caption.length > 180) {
      return NextResponse.json(
        { error: "Please add a short caption (max 180 characters)." },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please choose an image to upload." },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
      return NextResponse.json(
        { error: "Supported image formats: JPG, PNG, WebP, GIF, or AVIF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Image must be 10 MB or smaller." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploadResult = await uploadAlbumImage(
      buffer,
      file.type,
      rawType === "SOLO" ? "solo" : "groufies"
    );

    const parsedTags = parseTagsList(rawTags);
    const tagIds: string[] = [];

    for (const tag of parsedTags) {
      const existing = await prisma.circleTag.findUnique({
        where: { slug: tag.slug },
      });
      if (existing) {
        tagIds.push(existing.id);
      } else {
        const created = await prisma.circleTag.create({
          data: {
            slug: tag.slug,
            label: tag.label,
            isCurated: false,
            sortOrder: 100,
          },
        });
        tagIds.push(created.id);
      }
    }

    // Solo photos ALWAYS require human verification to confirm 1 person only.
    // Groufies automatically publish immediately as Polaroids!
    const isSolo = rawType === "SOLO";
    const status = isSolo ? "PENDING" : "APPROVED";
    const submissionToken = isSolo
      ? crypto.randomBytes(10).toString("hex")
      : null;

    const created = await prisma.photo.create({
      data: {
        type: rawType,
        status,
        imageUrl: uploadResult.imageUrl,
        cloudinaryId: uploadResult.cloudinaryId,
        personName,
        caption,
        takenAt: takenAt || new Date().toLocaleDateString("en-US", { month: "short", year: "numeric" }),
        rotation: pickRandomRotation(),
        tapeStyle: pickRandomTapeStyle(),
        submissionToken,
        reviewedAt: isSolo ? null : new Date(),
        tags: {
          create: tagIds.map((tagId) => ({ tagId })),
        },
      },
      include: {
        tags: {
          include: { tag: true },
        },
      },
    });

    return NextResponse.json(
      {
        photo: toPhotoDTO(created),
        submissionToken,
        storageProvider: uploadResult.storageProvider,
        message: isSolo
          ? "Submitted for human verification! Once an admin confirms it's a 1-person solo shot, it'll appear in the Solo Section."
          : "Your Polaroid groufie is live in the BSIT Friends album!",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Photo upload failed:", err);
    const detail =
      err instanceof Error
        ? err.message
        : typeof err === "object" && err !== null && "message" in err
        ? String((err as { message: unknown }).message)
        : "";
    return NextResponse.json(
      {
        error: detail
          ? `Upload failed: ${detail}`
          : "Something went wrong uploading your photo. Please try again.",
      },
      { status: 500 }
    );
  }
}
