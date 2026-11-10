import { useEffect } from "react";
import { AlertTriangle, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const AUDIO_SRC = "/audio/security-warning.mp3";
let shared: HTMLAudioElement | null = null;
/** Call directly inside the click handler so iPhone/Android allow playback. */
export function playSecurityWarning() {
  if (typeof window === "undefined") return;
  if (!shared) shared = new Audio(AUDIO_SRC);
  shared.pause();
  shared.currentTime = 0;
  void shared.play().catch(() => undefined);
}
function stopSecurityWarning() {
  if (shared) { shared.pause(); shared.currentTime = 0; }
}

/** Receipt-fraud warning shown before entering the Nexora Code payment page. Speaks automatically. */
export function SecurityWarningDialog({ open, onCancel, onContinue }: { open: boolean; onCancel: () => void; onContinue: () => void }) {
  const stop = stopSecurityWarning;
  const play = playSecurityWarning;

  useEffect(() => {
    if (!open) stop();
    return stop;
  }, [open, stop]);

  return (
    <Dialog open={open} onOpenChange={() => undefined}>
      <DialogContent
        className="max-w-sm border-warning/40 [&>button]:hidden"
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <button type="button" onClick={play} aria-label="Replay warning" className="absolute right-4 top-4 grid size-8 place-items-center rounded-lg border border-border text-muted-foreground hover:text-primary">
          <Volume2 className="size-4" />
        </button>
        <DialogHeader className="items-center text-center">
          <span className="mb-2 grid size-14 place-items-center rounded-full bg-warning/15 text-warning"><AlertTriangle className="size-7" /></span>
          <DialogTitle className="font-heading text-lg tracking-wide">⚠️ SECURITY WARNING</DialogTitle>
          <DialogDescription className="space-y-2 text-sm leading-6">
            <span className="block">Uploading a fake, altered, or invalid payment receipt may result in <strong className="text-foreground">immediate account suspension</strong>.</span>
            <span className="block">Please ensure your payment receipt is genuine before proceeding.</span>
          </DialogDescription>
        </DialogHeader>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <Button variant="outline" onClick={() => { stop(); onCancel(); }}>CANCEL</Button>
          <Button onClick={() => { stop(); onContinue(); }}>CONTINUE</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
