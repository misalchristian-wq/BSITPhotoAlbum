import { NextResponse } from "next/server";
import { isAdminAuthenticated, isClassAuthenticated } from "@/lib/auth";
import { isCloudinaryConfigured } from "@/lib/cloudinary";

export async function GET() {
  const [classAuthenticated, adminAuthenticated] = await Promise.all([
    isClassAuthenticated(),
    isAdminAuthenticated(),
  ]);

  return NextResponse.json({
    classAuthenticated,
    adminAuthenticated,
    cloudinaryConfigured: isCloudinaryConfigured(),
  });
}
