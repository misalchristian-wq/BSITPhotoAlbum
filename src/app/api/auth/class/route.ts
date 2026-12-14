import { NextResponse } from "next/server";
import {
  CLASS_COOKIE_NAME,
  createSessionToken,
  getClassPasscode,
  safeComparePasscode,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { passcode?: string };
    const passcode = typeof body.passcode === "string" ? body.passcode : "";

    if (!passcode || !safeComparePasscode(passcode, getClassPasscode())) {
      return NextResponse.json(
        { error: "Incorrect class passcode. Ask your BSIT class admin for the invite code!" },
        { status: 401 }
      );
    }

    const token = createSessionToken("class");
    const response = NextResponse.json({ ok: true });
    response.cookies.set(CLASS_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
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
