import { FFmpeg } from "@ffmpeg/ffmpeg";
import workerURL from "@ffmpeg/ffmpeg/worker?worker&url";
import coreURL from "@ffmpeg/core?url";
import wasmURL from "@ffmpeg/core/wasm?url";
import { validateTutorialFile } from "./tutorials.schema";

// Loaded only from the upload action, never during SSR or normal playback.
export async function prepareTutorialVideo(file: File, onStatus: (status: string) => void): Promise<File> {
  validateTutorialFile(file, "video");
  if (!/\.mov$/i.test(file.name)) return file;
  const ffmpeg = new FFmpeg();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      (async () => {
        onStatus("Preparing iPhone video…");
        await ffmpeg.load({ classWorkerURL: workerURL, coreURL, wasmURL });
        await ffmpeg.writeFile("input.mov", new Uint8Array(await file.arrayBuffer()));
        ffmpeg.on("progress", ({ progress }) => {
          onStatus(`Converting iPhone video… ${Math.min(99, Math.max(0, Math.round(progress * 100)))}%`);
        });
        const code = await ffmpeg.exec([
          "-i", "input.mov", "-map", "0:v:0", "-map", "0:a:0?",
          "-vf", "scale=w='min(1920,iw)':h='min(1920,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
          "-c:v", "libx264", "-preset", "ultrafast", "-crf", "24", "-pix_fmt", "yuv420p",
          "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", "output.mp4",
        ], 600_000);
        if (code !== 0) throw new Error("Video conversion failed.");
        const output = await ffmpeg.readFile("output.mp4");
        if (typeof output === "string") throw new Error("Video conversion failed.");
        const converted = new File([new Uint8Array(output)], file.name.replace(/\.mov$/i, ".mp4"), { type: "video/mp4" });
        validateTutorialFile(converted, "video");
        return converted;
      })(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("Conversion timed out. Try a shorter video or export it as MP4.")), 660_000);
      }),
    ]);
  } catch (error) {
    if (error instanceof Error && /500 MB|timed out/.test(error.message)) throw error;
    throw new Error("This iPhone video couldn’t be converted. Try a shorter MOV video, or export it as H.264 MP4 and try again.");
  } finally {
    if (timer) clearTimeout(timer);
    ffmpeg.terminate();
  }
}