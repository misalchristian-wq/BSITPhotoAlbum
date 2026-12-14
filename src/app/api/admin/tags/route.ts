import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";
import { normalizeTagInput } from "@/lib/tags";

export async function POST(request: Request) {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      label?: string;
      isCurated?: boolean;
      sortOrder?: number;
    };
    const parsed = normalizeTagInput(body.label || "");
    if (!parsed) {
      return NextResponse.json(
        { error: "Please enter a valid hashtag name (at least 2 letters/numbers)." },
        { status: 400 }
      );
    }

    const tag = await prisma.circleTag.upsert({
      where: { slug: parsed.slug },
      update: {
        label: parsed.label,
        isCurated: body.isCurated ?? true,
        ...(typeof body.sortOrder === "number" ? { sortOrder: body.sortOrder } : {}),
      },
      create: {
        slug: parsed.slug,
        label: parsed.label,
        isCurated: body.isCurated ?? true,
        sortOrder: typeof body.sortOrder === "number" ? body.sortOrder : 20,
      },
    });

    return NextResponse.json({ tag }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to save circle tag." }, { status: 500 });
  }
}
