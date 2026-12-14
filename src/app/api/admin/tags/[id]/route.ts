import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json({ error: "Admin authentication required." }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const body = (await request.json()) as {
      isCurated?: boolean;
      sortOrder?: number;
    };

    const updated = await prisma.circleTag.update({
      where: { id },
      data: {
        ...(typeof body.isCurated === "boolean" ? { isCurated: body.isCurated } : {}),
        ...(typeof body.sortOrder === "number" ? { sortOrder: body.sortOrder } : {}),
      },
    });

    return NextResponse.json({ tag: updated });
  } catch {
    return NextResponse.json({ error: "Tag not found or update failed." }, { status: 404 });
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
  try {
    await prisma.circleTag.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Tag not found." }, { status: 404 });
  }
}
