import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { getReceiptUrl } from "@/lib/nexora.functions";

export function AdminPaymentReceipt({ path, onOpen }: { path: string | null; onOpen: () => void }) {
  const receipt = useServerFn(getReceiptUrl);
  const [url, setUrl] = useState("");
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    setUrl(""); setError(false);
    if (path) {
      void receipt({ data: { path } }).then((result) => {
        if (alive) setUrl(result.url);
      }).catch(() => { if (alive) setError(true); });
    }
    return () => { alive = false; };
  }, [path, receipt, retry]);
  const frame = "h-48 w-full overflow-hidden rounded-lg border border-border/70 bg-card sm:h-56";
  if (!path || error || !url) return <div className={`${frame} grid place-content-center gap-3 text-center text-sm text-muted-foreground`}>
    <p>{!path ? "No receipt" : error ? "Unable to load receipt" : "Loading receipt…"}</p>
    {path && error && <Button variant="outline" onClick={() => setRetry((value) => value + 1)}>Retry receipt</Button>}
  </div>;
  if (/\.pdf$/i.test(path)) return <div className="space-y-2">
    <iframe title="Payment receipt preview" src={url} className={frame} />
    <Button variant="outline" className="w-full" onClick={onOpen}>Open receipt</Button>
  </div>;
  return <Button variant="ghost" aria-label="Open receipt" onClick={onOpen} className={`${frame} block p-0`}>
    <img src={url} alt="Payment receipt uploaded by the member" className="h-full w-full object-contain" onError={() => setError(true)} />
  </Button>;
}