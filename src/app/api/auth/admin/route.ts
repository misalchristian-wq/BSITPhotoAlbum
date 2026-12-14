import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createSessionToken,
  getAdminPasscode,
  getAdminSessionDurationMins,
  safeComparePasscode,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { passcode?: string };
    const passcode = typeof body.passcode === "string" ? body.passcode : "";

    if (!passcode || !safeComparePasscode(passcode, getAdminPasscode())) {
      return NextResponse.json(
        { error: "Invalid admin passcode." },
        { status: 401 }
      );
    }

    const { token, expiresAtMs, maxAgeSecs } = createSessionToken("admin", {
      version: 1,
      durationMins: getAdminSessionDurationMins(),
    });

    const response = NextResponse.json({ ok: true, expiresAtMs });
    response.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: maxAgeSecs,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
