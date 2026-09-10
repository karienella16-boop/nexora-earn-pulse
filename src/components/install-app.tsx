import { useEffect, useState } from "react";
import { Check, Copy, Download, ExternalLink, Share, X } from "lucide-react";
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
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const [inAppBrowser, setInAppBrowser] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;
    if (window.localStorage.getItem(DISMISS_KEY) === "1") return;
    const inIframe = window.self !== window.top;
    if (inIframe) return;

    const userAgent = window.navigator.userAgent;
    const isIos = /iphone|ipad|ipod/i.test(userAgent) || (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
    const embedded = /(Instagram|FBAN|FBAV|FB_IAB|Messenger|Line\/|Telegram|Twitter|Snapchat|TikTok|WhatsApp)/i.test(userAgent);
    setIos(isIos);
    setInAppBrowser(embedded);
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
    if (ios) {
      setInstructionsOpen(true);
      return;
    }
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") setShow(false);
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-4 mt-3 rounded-xl border border-primary/30 bg-primary/10 px-3 py-3 sm:mx-6">
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/20 text-primary"><Download className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Install Nexora App</p>
          <p className="text-xs text-muted-foreground">Add Nexora to your Home Screen. This is not an App Store download.</p>
        </div>
        <Button size="sm" className="h-8 shrink-0" onClick={() => void install()} disabled={!ios && !deferred}>Install</Button>
        <Button variant="ghost" size="icon" aria-label="Dismiss install message" onClick={dismiss} className="size-8 shrink-0"><X className="size-4" /></Button>
      </div>

      {ios && instructionsOpen ? (
        <div className="mt-3 border-t border-primary/20 pt-3">
          <p className="text-sm font-semibold">To install Nexora on your iPhone:</p>
          <ol className="mt-2 space-y-2 text-xs leading-5 text-muted-foreground">
            <li className="flex gap-2"><span className="text-primary">1.</span><span>Open this website directly in <strong className="text-foreground">Safari</strong>{inAppBrowser ? " — you are currently using an in-app browser." : "."}</span></li>
            <li className="flex gap-2"><span className="text-primary">2.</span><span>Tap the <Share className="mx-0.5 inline size-3.5 text-primary" /> Share button.</span></li>
            <li className="flex gap-2"><span className="text-primary">3.</span><span>Tap <strong className="text-foreground">Add to Home Screen</strong>.</span></li>
            <li className="flex gap-2"><span className="text-primary">4.</span><span>Make sure <strong className="text-foreground">Open as Web App</strong> is enabled.</span></li>
            <li className="flex gap-2"><span className="text-primary">5.</span><span>Tap <strong className="text-foreground">Add</strong>.</span></li>
          </ol>
          {inAppBrowser ? (
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void copyLink()}>{copied ? <Check /> : <Copy />}{copied ? "Link copied" : "Copy link for Safari"}</Button>
          ) : (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-primary"><ExternalLink className="size-3.5" />You are ready to install from Safari.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
