import { z } from "zod";

export const TUTORIAL_VIDEO_FILE_LIMIT = 500 * 1024 * 1024;
export const TUTORIAL_THUMBNAIL_FILE_LIMIT = 50 * 1024 * 1024;
export function requireTutorialAdminResult(allowed: boolean | null, error: unknown) {
  if (error || allowed !== true) throw new Error("Administrator access required.");
}
const mediaPath = z.string().regex(/^[0-9a-f-]{36}\/(video|thumbnail)\/[0-9a-f-]{36}\.(mp4|mov|jpg|jpeg|png|webp)$/i);
export const tutorialSchema = z.object({
  id: z.string().uuid(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000),
  video_path: mediaPath.refine((path) => path.includes("/video/") && /\.(mp4|mov)$/i.test(path)),
  thumbnail_path: mediaPath.refine((path) => path.includes("/thumbnail/") && !/\.(mp4|mov)$/i.test(path)).nullable(),
  published: z.boolean(),
  sort_order: z.number().int().min(0).max(100000),
});

export function validateTutorialFile(file: { name: string; type: string; size: number }, kind: "video" | "thumbnail") {
  const limit = kind === "video" ? TUTORIAL_VIDEO_FILE_LIMIT : TUTORIAL_THUMBNAIL_FILE_LIMIT;
  if (!file.size || file.size > limit) {
    throw new Error(kind === "video" ? "Choose a video up to 500 MB." : "Choose a thumbnail up to 50 MB.");
  }
  if (kind === "video") {
    const mp4 = /\.mp4$/i.test(file.name) && (!file.type || file.type === "video/mp4");
    const mov = /\.mov$/i.test(file.name) && (!file.type || ["video/quicktime", "video/mov", "video/x-quicktime", "video/mp4", "application/octet-stream"].includes(file.type));
    if (!mp4 && !mov) throw new Error("Please choose an MP4 or MOV video.");
  }
  if (kind === "thumbnail" && !["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Choose a JPG, PNG, or WebP thumbnail.");
}