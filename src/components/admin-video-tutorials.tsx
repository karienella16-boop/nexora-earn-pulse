import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Eye, EyeOff, LoaderCircle, Pencil, Plus, Save, Trash2, Upload, Video } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { deleteTutorial, saveTutorial } from "@/lib/tutorials.functions";
import { tutorialsQuery } from "@/lib/tutorials.queries";
import { validateTutorialFile } from "@/lib/tutorials.schema";
import { TutorialPlayer } from "./tutorial-player";

const MOV_CONVERT_LIMIT = 150 * 1024 * 1024;

type Tutorial = Database["public"]["Tables"]["video_tutorials"]["Row"];
type Draft = Pick<Tutorial, "id" | "title" | "description" | "published" | "sort_order" | "video_path" | "thumbnail_path">;

export function AdminVideoTutorials() {
  const tutorials = useQuery(tutorialsQuery());
  const cache = useQueryClient();
  const save = useServerFn(saveTutorial);
  const remove = useServerFn(deleteTutorial);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [deleting, setDeleting] = useState<Tutorial | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const lock = useRef(false);
  const pendingPaths = useRef<string[]>([]);
  const uploadIds = useRef<Record<string, string>>({});

  const refresh = async () => { await cache.invalidateQueries({ queryKey: ["video-tutorials"] }); };
  const edit = (row?: Tutorial) => {
    setVideoFile(null); setThumbnailFile(null); pendingPaths.current = [];
    setDraft(row ?? { id: crypto.randomUUID(), title: "", description: "", published: true, sort_order: (tutorials.data?.reduce((max, t) => Math.max(max, t.sort_order), -1) ?? -1) + 1, video_path: "", thumbnail_path: null });
  };
  const close = async () => {
    if (busy) return;
    if (pendingPaths.current.length) await supabase.storage.from("tutorial-media").remove(pendingPaths.current);
    pendingPaths.current = []; setDraft(null);
  };
  const upload = async (id: string, file: File, kind: "video" | "thumbnail") => {
    validateTutorialFile(file, kind);
    const isMov = kind === "video" && /\.mov$/i.test(file.name);
    const ext = kind === "video" ? (isMov ? "mov" : "mp4") : file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    // Stable per-file path so a retried save resumes/overwrites instead of creating duplicates.
    const key = `${kind}:${file.name}:${file.size}:${file.lastModified}`;
    uploadIds.current[key] ??= crypto.randomUUID();
    const path = `${id}/${kind}/${uploadIds.current[key]}.${ext}`;
    const label = kind === "video" ? "Uploading video" : "Uploading thumbnail";
    setStatus(`${label}… 0%`);
    const { uploadTutorialFile } = await import("@/lib/tutorial-upload.browser");
    await uploadTutorialFile(path, file, kind === "video" ? (isMov ? "video/quicktime" : "video/mp4") : file.type, (pct) => setStatus(pct >= 100 ? "Finishing upload…" : `${label}… ${pct}%`));
    if (!pendingPaths.current.includes(path)) pendingPaths.current.push(path);
    return path;
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft || lock.current) return;
    if (!draft.video_path && !videoFile) { toast.error("Choose an MP4 or MOV video first."); return; }
    lock.current = true; setBusy(true);
    const next = { ...draft };
    try {
      if (videoFile) validateTutorialFile(videoFile, "video");
      if (thumbnailFile) validateTutorialFile(thumbnailFile, "thumbnail");
      if (videoFile) {
        let prepared = videoFile;
        // Converting very large MOVs in the browser exhausts phone memory and crashes the tab; upload those as-is.
        if (/\.mov$/i.test(videoFile.name) && videoFile.size <= MOV_CONVERT_LIMIT) {
          setStatus("Preparing iPhone video…");
          const { prepareTutorialVideo } = await import("@/lib/tutorial-video.browser");
          prepared = await prepareTutorialVideo(videoFile, setStatus);
        }
        next.video_path = await upload(draft.id, prepared, "video"); setVideoFile(null);
      }
      if (thumbnailFile) { next.thumbnail_path = await upload(draft.id, thumbnailFile, "thumbnail"); setThumbnailFile(null); }
      setDraft(next); setStatus("Saving tutorial…");
      await save({ data: next });
      pendingPaths.current = []; uploadIds.current = {}; setDraft(null); await refresh(); toast.success("Video uploaded and tutorial saved successfully.");
    } catch (error) { setDraft(next); toast.error(error instanceof Error ? error.message : "Unable to save this tutorial."); }
    finally { lock.current = false; setBusy(false); setStatus(""); }
  };
  const toggle = async (row: Tutorial) => {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try { await save({ data: { ...row, published: !row.published } }); await refresh(); toast.success(row.published ? "Tutorial hidden." : "Tutorial published."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Unable to update this tutorial."); }
    finally { lock.current = false; setBusy(false); }
  };
  const confirmDelete = async () => {
    if (!deleting || lock.current) return;
    lock.current = true; setBusy(true);
    try { await remove({ data: { id: deleting.id } }); setDeleting(null); await refresh(); toast.success("Tutorial deleted."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Unable to delete this tutorial."); }
    finally { lock.current = false; setBusy(false); }
  };
  return <section className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4"><h2 className="font-heading text-xl font-semibold">Video Tutorial Management</h2><Button onClick={() => edit()} disabled={busy}><Plus />Add tutorial</Button></div>
    {tutorials.isPending && <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status"><LoaderCircle className="size-4 animate-spin" />Loading tutorials…</p>}
    {tutorials.isError && <div role="alert"><p className="text-sm text-destructive">Unable to load tutorials.</p><Button variant="outline" className="mt-3" onClick={() => void tutorials.refetch()}>Retry</Button></div>}
    {tutorials.data?.length === 0 && <div className="border-y border-border py-14 text-center"><Video className="mx-auto size-10 text-primary" /><p className="mt-4 text-sm text-muted-foreground">No tutorials uploaded yet.</p></div>}
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{tutorials.data?.map((row) => <article key={row.id} className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
      <TutorialPlayer videoPath={row.video_path} thumbnailPath={row.thumbnail_path} title={row.title} />
      <div className="space-y-3 p-4"><div className="flex flex-wrap items-center justify-between gap-2 text-xs"><span className={row.published ? "text-success" : "text-muted-foreground"}>{row.published ? "Published" : "Hidden"}</span><span className="text-muted-foreground">Display order: {row.sort_order}</span></div><h3 className="break-words font-heading font-semibold">{row.title}</h3><p className="line-clamp-3 break-words text-sm text-muted-foreground">{row.description}</p><div className="flex items-center gap-2"><Button variant="outline" size="sm" disabled={busy} onClick={() => edit(row)}><Pencil />Edit</Button><Button variant="ghost" size="icon" title={row.published ? "Hide tutorial" : "Publish tutorial"} aria-label={`${row.published ? "Hide" : "Publish"} ${row.title}`} disabled={busy} onClick={() => void toggle(row)}>{row.published ? <EyeOff /> : <Eye />}</Button><Button variant="ghost" size="icon" className="ml-auto text-destructive" title="Delete tutorial" aria-label={`Delete ${row.title}`} disabled={busy} onClick={() => setDeleting(row)}><Trash2 /></Button></div></div>
    </article>)}</div>
    <Dialog open={Boolean(draft)} onOpenChange={(open) => { if (!open) void close(); }}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl" onInteractOutside={(event) => { if (busy) event.preventDefault(); }} onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }}>
      <DialogHeader><DialogTitle>{tutorials.data?.some((row) => row.id === draft?.id) ? "Edit tutorial" : "Add tutorial"}</DialogTitle><DialogDescription>MP4 or iPhone MOV video up to 500 MB, with an optional JPG, PNG, or WebP thumbnail up to 50 MB. MOV videos are converted to MP4 before uploading; keep this window open until saving finishes.</DialogDescription></DialogHeader>
      {draft && <form onSubmit={submit} className="space-y-4"><fieldset disabled={busy} className="space-y-4">
        <div><label htmlFor="tutorial-title" className="field-label">Title</label><Input id="tutorial-title" value={draft.title} maxLength={160} required onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></div>
        <div><label htmlFor="tutorial-description" className="field-label">Description</label><Textarea id="tutorial-description" value={draft.description} maxLength={2000} rows={3} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></div>
        <div><label htmlFor="tutorial-video" className="field-label">{draft.video_path ? "Replace video (optional)" : "MP4 or MOV video"}</label><Input id="tutorial-video" type="file" accept="video/mp4,video/quicktime,.mp4,.mov" onChange={(event) => setVideoFile(event.target.files?.[0] ?? null)} /></div>
        <div><label htmlFor="tutorial-thumbnail" className="field-label">{draft.thumbnail_path ? "Replace thumbnail (optional)" : "Thumbnail (optional)"}</label><Input id="tutorial-thumbnail" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setThumbnailFile(event.target.files?.[0] ?? null)} />{draft.thumbnail_path && <Button variant="ghost" size="sm" type="button" onClick={() => setDraft({ ...draft, thumbnail_path: null })}>Remove thumbnail</Button>}</div>
        <div><label htmlFor="tutorial-order" className="field-label">Display order</label><Input id="tutorial-order" type="number" min={0} max={100000} step={1} value={draft.sort_order} required onChange={(event) => setDraft({ ...draft, sort_order: Number(event.target.value) })} /></div>
        <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={draft.published} onChange={(event) => setDraft({ ...draft, published: event.target.checked })} className="size-4 accent-primary" />Published — visible to members</label>
      </fieldset><div className="flex flex-wrap justify-end gap-2"><Button variant="outline" type="button" disabled={busy} onClick={() => void close()}>Cancel</Button><Button type="submit" disabled={busy}>{busy ? <LoaderCircle className="animate-spin" /> : draft.video_path ? <Save /> : <Upload />}{busy ? status : "Save tutorial"}</Button></div></form>}
    </DialogContent></Dialog>
    <Dialog open={Boolean(deleting)} onOpenChange={(open) => { if (!open && !busy) setDeleting(null); }}><DialogContent><DialogHeader><DialogTitle>Delete tutorial?</DialogTitle><DialogDescription>“{deleting?.title}” and its uploaded files will be permanently removed.</DialogDescription></DialogHeader><div className="flex justify-end gap-2"><Button variant="outline" disabled={busy} onClick={() => setDeleting(null)}>Cancel</Button><Button variant="destructive" disabled={busy} onClick={() => void confirmDelete()}><Trash2 />{busy ? "Deleting…" : "Delete tutorial"}</Button></div></DialogContent></Dialog>
  </section>;
}