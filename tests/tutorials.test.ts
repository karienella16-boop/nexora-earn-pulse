import { describe, expect, test } from "bun:test";
import { requireTutorialAdminResult, tutorialSchema, validateTutorialFile } from "../src/lib/tutorials.schema";

describe("tutorial uploads", () => {
  test("only authorized administrators can save or delete tutorials", () => {
    expect(() => requireTutorialAdminResult(true, null)).not.toThrow();
    expect(() => requireTutorialAdminResult(false, null)).toThrow("Administrator access required.");
    expect(() => requireTutorialAdminResult(null, null)).toThrow("Administrator access required.");
    expect(() => requireTutorialAdminResult(true, new Error("Role lookup failed"))).toThrow("Administrator access required.");
  });
  test("accepts MP4 videos and rejects other video formats", () => {
    expect(() => validateTutorialFile({ name: "lesson.mp4", type: "video/mp4", size: 1024 }, "video")).not.toThrow();
    expect(() => validateTutorialFile({ name: "lesson.mov", type: "video/quicktime", size: 1024 }, "video")).toThrow("MP4");
  });
  test("accepts thumbnails but never a video as a thumbnail", () => {
    expect(() => validateTutorialFile({ name: "cover.png", type: "image/png", size: 1024 }, "thumbnail")).not.toThrow();
    expect(() => validateTutorialFile({ name: "lesson.mp4", type: "video/mp4", size: 1024 }, "thumbnail")).toThrow();
  });
  test("requires an MP4 storage path when saving tutorial information", () => {
    const id = "bc948ba0-6c3d-4cbd-b70c-ddd5159c67da";
    const record = { id, title: "Wallet", description: "", published: true, sort_order: 0, thumbnail_path: null, video_path: `${id}/video/${id}.mp4` };
    expect(tutorialSchema.safeParse(record).success).toBe(true);
    expect(tutorialSchema.safeParse({ ...record, video_path: `${id}/thumbnail/${id}.png` }).success).toBe(false);
  });
});