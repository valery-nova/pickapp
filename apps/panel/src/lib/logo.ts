import { friendlyError } from "@/lib/errors";
import { resizeSquare } from "@/lib/image";

/** Uploads a logo image and returns its public URL. */
export async function uploadLogo(file: File): Promise<string> {
  const form = new FormData();
  form.set("file", await resizeSquare(file));
  const response = await fetch("/api/upload", { method: "POST", body: form });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(friendlyError(data.error, "No se pudo subir el logo."));
  return data.url as string;
}

/** Saves the logo on the business. An empty string removes it. */
export async function saveLogo(url: string): Promise<void> {
  const response = await fetch("/api/businesses/me", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ logo_url: url }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(friendlyError(data.error, "No se pudo guardar el logo."));
}
