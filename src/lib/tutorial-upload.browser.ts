import { Upload } from "tus-js-client";
import { supabase } from "@/integrations/supabase/client";

const CHUNK = 6 * 1024 * 1024; // Storage resumable uploads require 6 MB chunks.

function describe(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  const status = /response code: (\d+)/i.exec(raw)?.[1];
  const body = /response text: ([^,]+)/i.exec(raw)?.[1]?.trim();
  if (status === "413") return "Upload rejected: the file is larger than the storage limit allows.";
  if (status === "401" || status === "403") return "Upload rejected: your admin session expired or lacks permission. Sign in again and retry.";
  if (status === "415") return "Upload rejected: this file type is not allowed.";
  if (status) return `Upload failed (server error ${status}${body ? `: ${body}` : ""}).`;
  if (typeof navigator !== "undefined" && !navigator.onLine) return "Upload paused: your device went offline. Reconnect and press Save again to resume.";
  return `Upload failed: ${raw}`;
}

// Resumable (TUS) upload so large videos survive slow or flaky connections.
export async function uploadTutorialFile(path: string, file: File, contentType: string, onProgress: (pct: number) => void): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Your session expired. Sign in again and retry.");
  const base = import.meta.env["VITE_SUPABASE_URL"] as string;
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string;
  await new Promise<void>((resolve, reject) => {
    const upload = new Upload(file, {
      endpoint: `${base}/storage/v1/upload/resumable`,
      retryDelays: [0, 2000, 5000, 10000, 20000, 30000],
      headers: { authorization: `Bearer ${token}`, apikey: key, "x-upsert": "true" },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      chunkSize: CHUNK,
      metadata: { bucketName: "tutorial-media", objectName: path, contentType, cacheControl: "3600" },
      onProgress: (sent, total) => onProgress(total ? Math.floor((sent / total) * 100) : 0),
      onError: (error) => reject(new Error(describe(error))),
      onSuccess: () => resolve(),
    });
    void upload.findPreviousUploads().then((previous) => {
      if (previous[0]) upload.resumeFromPreviousUpload(previous[0]);
      upload.start();
    });
  });
}
