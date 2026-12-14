import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  generateReadablePasscode,
  getAccessConfig,
  isAdminAuthenticated,
} from "@/lib/auth";

export async function GET() {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json(
      { error: "Admin authentication required." },
      { status: 401 }
    );
  }

  const config = await getAccessConfig();
  const isExpired = Boolean(
    config.passcodeExpiresAt &&
      config.passcodeExpiresAt.getTime() <= Date.now()
  );

  return NextResponse.json({
    access: {
      activePasscode: config.activePasscode,
      passcodeExpiresAt: config.passcodeExpiresAt
        ? config.passcodeExpiresAt.toISOString()
        : null,
      isExpired,
      sessionVersion: config.sessionVersion,
      sessionDurationMins: config.sessionDurationMins,
      updatedAt: config.updatedAt.toISOString(),
    },
  });
}

export async function PATCH(request: Request) {
  const authed = await isAdminAuthenticated();
  if (!authed) {
    return NextResponse.json(
      { error: "Admin authentication required." },
      { status: 401 }
    );
  }

  try {
    const body = (await request.json()) as {
      activePasscode?: string;
      generateRandom?: boolean;
      passcodeExpiresInHours?: number | null; // null = never, 0 = expire now, >0 = hours from now
      sessionDurationMins?: number;
      revokeAllSessions?: boolean;
    };

    const current = await getAccessConfig();
    const updateData: {
      activePasscode?: string;
      passcodeExpiresAt?: Date | null;
      sessionDurationMins?: number;
      sessionVersion?: number;
    } = {};

    if (body.generateRandom) {
      updateData.activePasscode = generateReadablePasscode();
    } else if (typeof body.activePasscode === "string") {
      const cleaned = body.activePasscode.trim();
      if (cleaned.length < 4 || cleaned.length > 40) {
        return NextResponse.json(
          { error: "Passkey must be between 4 and 40 characters." },
          { status: 400 }
        );
      }
      updateData.activePasscode = cleaned;
    }

    if (body.passcodeExpiresInHours === null) {
      updateData.passcodeExpiresAt = null;
    } else if (typeof body.passcodeExpiresInHours === "number") {
      if (body.passcodeExpiresInHours <= 0) {
        updateData.passcodeExpiresAt = new Date(Date.now() - 1000);
      } else {
        const clampedHours = Math.min(body.passcodeExpiresInHours, 24 * 90);
        updateData.passcodeExpiresAt = new Date(
          Date.now() + clampedHours * 60 * 60 * 1000
        );
      }
    }

    if (typeof body.sessionDurationMins === "number") {
      const clampedMins = Math.max(
        10,
        Math.min(Math.round(body.sessionDurationMins), 60 * 24 * 7)
      );
      updateData.sessionDurationMins = clampedMins;
    }

    if (body.revokeAllSessions) {
      updateData.sessionVersion = current.sessionVersion + 1;
    }

    const updated = await prisma.accessConfig.update({
      where: { id: "default" },
      data: updateData,
    });

    const isExpired = Boolean(
      updated.passcodeExpiresAt &&
        updated.passcodeExpiresAt.getTime() <= Date.now()
    );

    return NextResponse.json({
      access: {
        activePasscode: updated.activePasscode,
        passcodeExpiresAt: updated.passcodeExpiresAt
          ? updated.passcodeExpiresAt.toISOString()
          : null,
        isExpired,
        sessionVersion: updated.sessionVersion,
        sessionDurationMins: updated.sessionDurationMins,
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  } catch (err) {
    console.error("Failed to update access config:", err);
    return NextResponse.json(
      { error: "Failed to update passkey & session settings." },
      { status: 500 }
    );
  }
}
