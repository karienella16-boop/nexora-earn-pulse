import { Check, CheckCheck, Download, FileText, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { ChatMsg } from "@/lib/chat.functions";

/* ---------- formatting helpers ---------- */

const IMAGE_EXT = /\.(png|jpe?g|gif|webp)$/i;
const ONLINE_MS = 75_000;

export const initialsOf = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "N";

export const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export const isOnline = (t?: string | null) => !!t && Date.now() - new Date(t).getTime() < ONLINE_MS;

export const presenceLabel = (t?: string | null) =>
  isOnline(t) ? "Online now" : t ? `Last seen ${new Date(t).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : "Offline";

export const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (same(d, today)) return "Today";
  if (same(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
};

export const formatBytes = (n?: number | null) => {
  if (!n && n !== 0) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1_048_576) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1_048_576).toFixed(1)} MB`;
};

/* ---------- upload ---------- */

export const CHAT_FILE_TYPES = ["image/*", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".heic", ".heif", ".pdf"];
export const CHAT_FILE_LIMIT = 4_194_304;

/** Re-encode any photo (incl. iPhone HEIC / large camera shots) to a compact JPEG. */
async function shrinkImage(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error("This photo format can't be read. Try a JPG or PNG."));
      i.src = url;
    });
    const max = 1600;
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const q of [0.85, 0.7, 0.55]) {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
      if (blob && blob.size <= CHAT_FILE_LIMIT) {
        const base = file.name.replace(/\.[^.]+$/, "") || "photo";
        return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
      }
    }
    throw new Error("That photo is too large to send.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Upload into the private chat-files bucket. `folder` is the conversation owner's id. */
export async function uploadChatFile(folder: string, input: File, prefix = ""): Promise<{ path: string; name: string; size: number }> {
  let file = input;
  const rawExt = (file.name.split(".").pop() ?? "").toLowerCase();
  const isImage = file.type.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "gif", "heic", "heif"].includes(rawExt);
  if (isImage && !(rawExt === "gif" && file.size <= CHAT_FILE_LIMIT)) file = await shrinkImage(file);
  else if (!isImage && rawExt !== "pdf") throw new Error("Only images and PDF files can be sent.");
  if (file.size > CHAT_FILE_LIMIT) throw new Error(`That file is too large (max ${formatBytes(CHAT_FILE_LIMIT)}).`);
  const ext = `.${(file.name.split(".").pop() ?? "").toLowerCase()}`;
  const path = `${folder}/${prefix}${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
  const { error } = await supabase.storage.from("chat-files").upload(path, file, { contentType: file.type || "application/octet-stream" });
  if (error) throw new Error(`Upload failed: ${error.message}`);
  return { path, name: file.name, size: file.size };
}

/* ---------- pieces ---------- */

export function Avatar({ name, online, size = "md" }: { name: string; online?: boolean; size?: "sm" | "md" | "lg" }) {
  const box = size === "lg" ? "h-11 w-11 text-sm" : size === "sm" ? "h-8 w-8 text-[10px]" : "h-10 w-10 text-xs";
  return (
    <span className="relative inline-grid shrink-0 place-items-center">
      <span className={`grid ${box} place-items-center rounded-full border border-primary/40 bg-gradient-to-br from-primary to-primary/60 font-heading font-bold text-primary-foreground`}>
        {initialsOf(name)}
      </span>
      {online !== undefined && (
        <span
          aria-label={online ? "Online" : "Offline"}
          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card ${online ? "bg-success" : "bg-muted-foreground/50"}`}
        />
      )}
    </span>
  );
}

export function Ticks({ m }: { m: ChatMsg }) {
  if (m.read_at) return <span className="inline-flex items-center gap-0.5" title="Seen"><CheckCheck className="h-3 w-3" /> Seen</span>;
  if (m.delivered_at) return <span className="inline-flex items-center gap-0.5" title="Delivered"><CheckCheck className="h-3 w-3 opacity-60" /> Delivered</span>;
  return <span className="inline-flex items-center gap-0.5" title="Sent"><Check className="h-3 w-3" /> Sent</span>;
}

export function DayDivider({ iso }: { iso: string }) {
  return (
    <div className="my-3 flex items-center gap-3">
      <span className="h-px flex-1 bg-border/70" />
      <span className="rounded-full border border-border/70 bg-secondary px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{dayLabel(iso)}</span>
      <span className="h-px flex-1 bg-border/70" />
    </div>
  );
}

export function VoiceClip({ url, label }: { url: string; label?: string }) {
  return (
    <div className="space-y-1">
      <p className="text-[10px] font-semibold uppercase tracking-wider opacity-70">🎤 Voice message{label ? ` · ${label}` : ""}</p>
      <audio controls preload="none" src={url} className="h-9 w-full max-w-[240px]" />
    </div>
  );
}

/** Image thumbnail or downloadable file chip, depending on the attachment type. */
export function Attachment({ m, mine }: { m: ChatMsg; mine?: boolean }) {
  if (!m.image_url) return null;
  if (IMAGE_EXT.test(m.file_name ?? m.image_url)) {
    return (
      <a href={m.image_url} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-border/60">
        <img src={m.image_url} alt={m.file_name ?? "Attachment"} loading="lazy" className="max-h-64 w-full min-w-[180px] object-cover" />
      </a>
    );
  }
  return (
    <a
      href={m.image_url}
      target="_blank"
      rel="noreferrer"
      className={`flex items-center gap-2 rounded-xl border px-3 py-2 transition ${mine ? "border-primary-foreground/25 bg-primary-foreground/10 hover:bg-primary-foreground/20" : "border-border bg-secondary hover:bg-accent"}`}
    >
      <FileText className="h-5 w-5 shrink-0 opacity-80" />
      <span className="min-w-0">
        <span className="block max-w-[180px] truncate text-xs font-semibold">{m.file_name ?? "File"}</span>
        <span className="block text-[10px] opacity-70">{formatBytes(m.file_size)} · Open</span>
      </span>
      <Download className="ml-auto h-4 w-4 shrink-0 opacity-70" />
    </a>
  );
}

/** The pending attachment shown above the composer before it is sent. */
export function PendingFile({ file, onRemove }: { file: { path: string; name: string; size: number }; onRemove: () => void }) {
  return (
    <div className="mb-2 inline-flex max-w-full items-center gap-2 rounded-xl border border-border bg-secondary px-3 py-1.5">
      <FileText className="h-4 w-4 shrink-0 text-primary" />
      <span className="min-w-0 truncate text-xs font-medium">{file.name}</span>
      <span className="shrink-0 text-[10px] text-muted-foreground">{formatBytes(file.size)}</span>
      <button type="button" aria-label="Remove attachment" onClick={onRemove} className="shrink-0 rounded-full p-0.5 text-muted-foreground transition hover:text-foreground"><X className="h-3.5 w-3.5" /></button>
    </div>
  );
}
