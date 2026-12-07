import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LoaderCircle, Play, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function useTutorialMedia(path: string | null) {
  return useQuery({
    queryKey: ["tutorial-media", path],
    enabled: Boolean(path),
    staleTime: 30 * 60 * 1000,
    refetchInterval: 30 * 60 * 1000,
    queryFn: async () => {
      if (!path) return null;
      const { data, error } = await supabase.storage.from("tutorial-media").createSignedUrl(path, 3600);
      if (error) throw new Error("Unable to load this video.");
      return data.signedUrl;
    },
  });
}

export function TutorialPlayer({ videoPath, thumbnailPath, title }: { videoPath: string; thumbnailPath: string | null; title: string }) {
  const video = useTutorialMedia(videoPath);
  const thumbnail = useTutorialMedia(thumbnailPath);
  const ref = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [video.data]);
  return <div className="relative aspect-video overflow-hidden rounded-t-lg bg-secondary">
    {video.data && <video ref={ref} src={video.data} poster={thumbnail.data ?? undefined} aria-label={title} controls={started} playsInline preload="metadata" className="h-full w-full object-contain" onLoadStart={() => setLoading(true)} onLoadedData={() => setLoading(false)} onCanPlay={() => setLoading(false)} onWaiting={() => setLoading(true)} onPlaying={() => setLoading(false)} onError={() => { setFailed(true); setLoading(false); }} />}
    {!started && !failed && !video.isError && <div className="absolute inset-0 flex items-center justify-center">
      {!thumbnail.data && <Video className="pointer-events-none absolute size-24 text-muted-foreground/20" />}
      <Button size="icon" className="size-14 rounded-full shadow-glow" aria-label={`Play ${title}`} disabled={!video.data} onClick={() => { setStarted(true); void ref.current?.play().catch(() => undefined); }}><Play className="size-6 fill-current" /></Button>
    </div>}
    {(video.isPending || loading) && !failed && <span className="pointer-events-none absolute right-3 top-3 rounded-md bg-background/80 p-2 text-primary" role="status" aria-label="Loading video"><LoaderCircle className="size-5 animate-spin motion-reduce:animate-none" /></span>}
    {(failed || video.isError) && <div className="absolute inset-0 grid place-content-center gap-3 bg-secondary p-4 text-center text-sm text-muted-foreground"><p>This video couldn’t load. Please try again.</p><Button variant="outline" onClick={() => { setFailed(false); ref.current?.load(); void video.refetch(); }}>Retry</Button></div>}
  </div>;
}