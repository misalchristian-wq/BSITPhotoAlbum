import { NextResponse } from "next/server";
import { getClassSessionInfo, isAdminAuthenticated } from "@/lib/auth";
import { isCloudinaryConfigured } from "@/lib/cloudinary";

export async function GET() {
  const [classInfo, adminAuthenticated] = await Promise.all([
    getClassSessionInfo(),
    isAdminAuthenticated(),
  ]);

  return NextResponse.json({
    classAuthenticated: classInfo.authenticated,
    classExpiresAtMs: classInfo.expiresAtMs,
    adminAuthenticated,
    cloudinaryConfigured: isCloudinaryConfigured(),
  });
}
