import { NextResponse } from "next/server";
import {
  CLASS_COOKIE_NAME,
  createSessionToken,
  getAccessConfig,
  safeComparePasscode,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { passcode?: string };
    const passcode = typeof body.passcode === "string" ? body.passcode : "";

    if (!passcode.trim()) {
      return NextResponse.json(
        { error: "Please enter the class passkey." },
        { status: 400 }
      );
    }

    const config = await getAccessConfig();

    // Check if the passkey has expired!
    if (
      config.passcodeExpiresAt &&
      config.passcodeExpiresAt.getTime() <= Date.now()
    ) {
      return NextResponse.json(
        {
          error:
            "This class passkey has expired. Ask your BSIT admin for the latest passkey!",
        },
        { status: 403 }
      );
    }

    if (!safeComparePasscode(passcode, config.activePasscode)) {
      return NextResponse.json(
        {
          error:
            "Incorrect class passkey. Ask your BSIT class admin for the current code!",
        },
        { status: 401 }
      );
    }

    const { token, expiresAtMs, maxAgeSecs } = createSessionToken("class", {
      version: config.sessionVersion,
      durationMins: config.sessionDurationMins,
    });

    const response = NextResponse.json({
      ok: true,
      expiresAtMs,
      sessionDurationMins: config.sessionDurationMins,
    });
    response.cookies.set(CLASS_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: maxAgeSecs,
    });
    return response;
  } catch (err) {
    console.error("Class auth error:", err);
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(CLASS_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
