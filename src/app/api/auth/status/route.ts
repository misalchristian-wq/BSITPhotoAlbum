import { NextResponse } from "next/server";
import { getClassSessionInfo, isAdminAuthenticated } from "@/lib/auth";
import { isCloudinaryConfigured } from "@/lib/cloudinary";

export const dynamic = "force-dynamic";

export async function GET() {
  const [classInfo, adminAuthenticated] = await Promise.all([
    getClassSessionInfo(),
    isAdminAuthenticated(),
  ]);

  return NextResponse.json(
    {
      classAuthenticated: classInfo.authenticated,
      classExpiresAtMs: classInfo.expiresAtMs,
      adminAuthenticated,
      cloudinaryConfigured: isCloudinaryConfigured(),
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}
