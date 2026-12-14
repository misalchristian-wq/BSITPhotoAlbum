import React from "react";
import { isAdminAuthenticated } from "@/lib/auth";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { AdminDashboard } from "@/components/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const adminAuthenticated = await isAdminAuthenticated();
  const cloudinaryConfigured = isCloudinaryConfigured();

  return (
    <AdminDashboard
      initialAdminAuthenticated={adminAuthenticated}
      cloudinaryConfigured={cloudinaryConfigured}
    />
  );
}
