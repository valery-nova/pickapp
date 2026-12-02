/**
 * Shrinks phone photos before upload (the API accepts up to 5 MB) and fixes
 * orientation. Falls back to the original file if the browser cannot decode it.
 */
export async function resizeImage(file: File, maxSide = 1280, quality = 0.85): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= 1_500_000) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (!blob) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
  } catch {
    return file;
  }
}

/**
 * Fits a logo inside a square (no cropping, so wide logos stay whole) and scales it down.
 * PNG/WebP keep their transparency; other formats get a white background.
 */
export async function resizeSquare(file: File, side = 512): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml" || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const size = Math.min(side, Math.max(bitmap.width, bitmap.height));
    const scale = size / Math.max(bitmap.width, bitmap.height);
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const keepAlpha = file.type === "image/png" || file.type === "image/webp";
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!keepAlpha && context) {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, size, size);
    }
    context?.drawImage(bitmap, (size - width) / 2, (size - height) / 2, width, height);
    bitmap.close();
    const type = keepAlpha ? "image/png" : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
    if (!blob) return file;
    return new File([blob], keepAlpha ? "logo.png" : "logo.jpg", { type });
  } catch {
    return file;
  }
}
