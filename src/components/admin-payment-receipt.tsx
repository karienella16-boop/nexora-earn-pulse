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
  const frame = "h-40 w-full shrink-0 overflow-hidden rounded-xl border border-border/70 bg-card sm:h-28 sm:w-28";
  if (!path) return <div className="grid h-28 w-full shrink-0 place-items-center rounded-xl border border-dashed border-border text-xs text-muted-foreground sm:w-28">No receipt</div>;
  if (error || !url) return <div className={`${frame} grid place-content-center gap-2 text-center text-xs text-muted-foreground`}>
    <p>{error ? "Unable to load receipt" : "Loading…"}</p>
    {error && <Button variant="outline" size="sm" onClick={() => setRetry((value) => value + 1)}>Retry</Button>}
  </div>;
  if (/\.pdf$/i.test(path)) return <button type="button" onClick={onOpen} className={`${frame} grid place-items-center text-xs text-primary`} aria-label="Open receipt">Open PDF receipt</button>;
  return (
    <button type="button" onClick={onOpen} className={frame} aria-label="Open receipt">
      <img src={url} alt="Payment receipt" className="h-full w-full object-cover" onError={() => setError(true)} />
    </button>
  );
}
