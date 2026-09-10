import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const DISMISS_KEY = "nexora-install-dismissed";

function isStandalone() {
  if (typeof window === "undefined") return true;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

/** Invites members to install Nexora on their phone home screen. */
export function InstallAppBanner() {
  const [deferred, setDeferred] = useState<InstallPromptEvent | null>(null);
  const [show, setShow] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    if (window.localStorage.getItem(DISMISS_KEY) === "1") return;
    const inIframe = window.self !== window.top;
    if (inIframe) return;

    const isIos = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    setIos(isIos);
    if (isIos) setShow(true);

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as InstallPromptEvent);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (!show) return null;

  const dismiss = () => {
    window.localStorage.setItem(DISMISS_KEY, "1");
    setShow(false);
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setShow(false);
  };

  return (
    <div className="mx-4 mt-3 flex items-center gap-3 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2.5 sm:mx-6">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/20 text-primary">
        <Download className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Get the Nexora app</p>
        <p className="truncate text-xs text-muted-foreground">
          {ios ? (
            <span className="inline-flex items-center gap-1">
              Tap <Share className="size-3" /> Share, then “Add to Home Screen”.
            </span>
          ) : (
            "Install it on your phone for faster access and alerts."
          )}
        </p>
      </div>
      {!ios && deferred ? (
        <Button size="sm" className="h-8 shrink-0" onClick={install}>
          Install
        </Button>
      ) : null}
      <button aria-label="Dismiss" onClick={dismiss} className="shrink-0 text-muted-foreground hover:text-foreground">
        <X className="size-4" />
      </button>
    </div>
  );
}
