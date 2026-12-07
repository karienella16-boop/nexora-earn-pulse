import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireTutorialAdminResult, tutorialSchema } from "./tutorials.schema";

export const listTutorials = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("video_tutorials").select("*").order("sort_order").order("created_at");
    if (error) throw new Error("Unable to load tutorials. Please try again.");
    return data;
  });

export const saveTutorial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => tutorialSchema.parse(input))
  .handler(async ({ context, data }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    requireTutorialAdminResult(allowed, roleError);
    for (const path of [data.video_path, data.thumbnail_path].filter((path): path is string => Boolean(path))) {
      if (!path.startsWith(`${data.id}/`)) throw new Error("This file belongs to a different tutorial.");
      const slash = path.lastIndexOf("/");
      const { data: files, error } = await context.supabase.storage.from("tutorial-media").list(path.slice(0, slash), { search: path.slice(slash + 1) });
      if (error || !files?.some((file) => file.name === path.slice(slash + 1))) throw new Error("Upload the tutorial files before saving.");
    }
    const { data: previous, error: readError } = await context.supabase.from("video_tutorials").select("*").eq("id", data.id).maybeSingle();
    if (readError) throw new Error("Unable to read this tutorial.");
    const result = previous
      ? await context.supabase.from("video_tutorials").update(data).eq("id", data.id).select("id").single()
      : await context.supabase.from("video_tutorials").insert({ ...data, created_by: context.userId }).select("id").single();
    if (result.error) throw new Error("Unable to save this tutorial.");
    const replaced = previous ? [previous.video_path, previous.thumbnail_path].filter((path): path is string => Boolean(path) && path !== data.video_path && path !== data.thumbnail_path) : [];
    if (replaced.length) await context.supabase.storage.from("tutorial-media").remove(replaced);
    return { ok: true };
  });

export const deleteTutorial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    requireTutorialAdminResult(allowed, roleError);
    const { data: row, error } = await context.supabase.from("video_tutorials").select("*").eq("id", data.id).maybeSingle();
    if (error || !row) throw new Error("Tutorial not found.");
    // Delete files first so a storage failure can be retried without orphaning files.
    const paths = [row.video_path, row.thumbnail_path].filter((path): path is string => Boolean(path));
    const removed = await context.supabase.storage.from("tutorial-media").remove(paths);
    if (removed.error) throw new Error("Unable to delete the files. Please try again.");
    const result = await context.supabase.from("video_tutorials").delete().eq("id", data.id);
    if (result.error) throw new Error("Unable to delete this tutorial. Please try again.");
    return { ok: true };
  });