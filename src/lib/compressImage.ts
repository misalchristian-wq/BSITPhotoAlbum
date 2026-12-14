"use client";

const MAX_DIMENSION = 1600;
const TARGET_QUALITY = 0.84;
const SKIP_UNDER_BYTES = 450 * 1024; // Leave already-small files untouched

/**
 * Resizes and compresses large phone photos in the browser before upload
 * so they stay far below Vercel's 4.5 MB Serverless payload limit while
 * keeping crisp Polaroid & portrait quality.
 */
export async function compressPhotoForUpload(file: File): Promise<File> {
  // Keep animated GIFs or already-small images untouched
  if (file.type === "image/gif" || file.size <= SKIP_UNDER_BYTES) {
    return file;
  }

  try {
    const imgUrl = URL.createObjectURL(file);
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = imgUrl;
    });
    URL.revokeObjectURL(imgUrl);

    let { width, height } = img;
    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", TARGET_QUALITY)
    );
    if (!blob || blob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, "");
    return new File([blob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}
