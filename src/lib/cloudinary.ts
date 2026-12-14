import { v2 as cloudinary } from "cloudinary";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim()
  );
}

function configureCloudinary() {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME?.trim(),
    api_key: process.env.CLOUDINARY_API_KEY?.trim(),
    api_secret: process.env.CLOUDINARY_API_SECRET?.trim(),
    secure: true,
  });
}

export interface UploadResult {
  imageUrl: string;
  cloudinaryId: string | null;
  storageProvider: "cloudinary" | "local";
}

function optimizeCloudinaryDeliveryUrl(secureUrl: string): string {
  // Inject f_auto,q_auto on the delivery URL (not on incoming upload transformation!)
  if (secureUrl.includes("/image/upload/")) {
    return secureUrl.replace("/image/upload/", "/image/upload/f_auto,q_auto/");
  }
  return secureUrl;
}

export async function uploadAlbumImage(
  buffer: Buffer,
  mimeType: string,
  subfolder: "solo" | "groufies"
): Promise<UploadResult> {
  if (isCloudinaryConfigured()) {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME!.trim();
    const apiKey = process.env.CLOUDINARY_API_KEY!.trim();
    const apiSecret = process.env.CLOUDINARY_API_SECRET!.trim();
    const baseFolder = (process.env.CLOUDINARY_FOLDER || "bsit-friends").trim();
    const folder = `${baseFolder}/${subfolder}`;
    const timestamp = Math.floor(Date.now() / 1000);
    const transformation = "c_limit,h_1600,w_1600";

    const signature = cloudinary.utils.api_sign_request(
      { folder, timestamp, transformation },
      apiSecret
    );

    const safeMime = mimeType || "image/jpeg";
    const dataUri = `data:${safeMime};base64,${buffer.toString("base64")}`;

    const form = new FormData();
    form.append("file", dataUri);
    form.append("api_key", apiKey);
    form.append("timestamp", String(timestamp));
    form.append("folder", folder);
    form.append("transformation", transformation);
    form.append("signature", signature);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
      { method: "POST", body: form }
    );

    const payload = (await res.json().catch(() => null)) as {
      secure_url?: string;
      public_id?: string;
      error?: { message?: string };
    } | null;

    if (!res.ok || !payload?.secure_url || !payload?.public_id) {
      const msg =
        payload?.error?.message ||
        res.headers.get("x-cld-error") ||
        `Cloudinary returned HTTP ${res.status}`;
      throw new Error(msg);
    }

    return {
      imageUrl: optimizeCloudinaryDeliveryUrl(payload.secure_url),
      cloudinaryId: payload.public_id,
      storageProvider: "cloudinary",
    };
  }

  // Graceful local fallback when Cloudinary env vars are not set yet
  const extMap: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/avif": ".avif",
  };
  const ext = extMap[mimeType.toLowerCase()] || ".jpg";
  const filename = `${subfolder}-${Date.now()}-${crypto
    .randomBytes(5)
    .toString("hex")}${ext}`;
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadsDir, { recursive: true });
  await fs.writeFile(path.join(uploadsDir, filename), buffer);

  return {
    imageUrl: `/uploads/${filename}`,
    cloudinaryId: null,
    storageProvider: "local",
  };
}

export async function deleteAlbumImage(
  imageUrl: string,
  cloudinaryId: string | null
): Promise<void> {
  if (cloudinaryId && isCloudinaryConfigured()) {
    try {
      configureCloudinary();
      await cloudinary.uploader.destroy(cloudinaryId, { resource_type: "image" });
    } catch (err) {
      console.error("Failed to delete Cloudinary asset:", err);
    }
    return;
  }

  if (imageUrl.startsWith("/uploads/")) {
    const safeName = path.basename(imageUrl);
    const fullPath = path.join(process.cwd(), "public", "uploads", safeName);
    try {
      await fs.unlink(fullPath);
    } catch {
      // Ignore missing local file
    }
  }
}
