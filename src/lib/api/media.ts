import { api } from "./client";
import type { Media, Page } from "./types";
export const media = {
  list: (page = 1) =>
    api<Page<Media>>(`/admin/media?page=${page}&page_size=20`),
  upload: (file: File, alt: string) => {
    const body = new FormData();
    body.append("file", file);
    body.append("alt_text", alt);
    return api<Media>("/admin/media", { method: "POST", body });
  },
  update: (id: string, alt_text: string) =>
    api<Media>(`/admin/media/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ alt_text }),
    }),
  remove: (id: string) =>
    api<{ message: string }>(`/admin/media/${id}`, { method: "DELETE" }),
};
export async function validateImage(file: File) {
  if (!["image/png", "image/jpeg"].includes(file.type))
    throw new Error("Choose a JPEG or PNG image.");
  if (file.size > 5242880) throw new Error("Images must be 5 MiB or smaller.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This image could not be decoded.");
  });
  const valid =
    bitmap.width <= 8192 &&
    bitmap.height <= 8192 &&
    bitmap.width * bitmap.height <= 16000000;
  bitmap.close();
  if (!valid)
    throw new Error(
      "Maximum dimensions: 8192 × 8192, with no more than 16 million pixels.",
    );
}
