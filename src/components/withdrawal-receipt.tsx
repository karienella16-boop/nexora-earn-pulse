import { useEffect, useState } from "react";
import { CircleCheck, Clock, Download, ReceiptText, Share2, X, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

type Withdrawal = Database["public"]["Tables"]["withdrawals"]["Row"];
const SUCCESS = ["approved", "completed", "paid"];
export const isWithdrawalSuccessful = (s: string) => SUCCESS.includes(s);
const statusLabel = (s: string) => (isWithdrawalSuccessful(s) ? "Successful" : s === "rejected" || s === "failed" ? "Rejected" : "Pending");

export function WithdrawalHistory({ money }: { money: (n: number) => string }) {
  const [items, setItems] = useState<Withdrawal[]>([]);
  const [open, setOpen] = useState<Withdrawal | null>(null);
  useEffect(() => {
    void (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data } = await supabase.from("withdrawals").select("*").eq("user_id", u.user.id).order("created_at", { ascending: false }).limit(100);
      setItems(data ?? []);
    })();
  }, []);
  return (
    <section>
      <h2 className="mb-3 font-heading text-base font-semibold">Withdrawal history</h2>
      <div className="surface divide-y divide-border/70">
        {items.length ? items.map((w) => {
          const label = statusLabel(w.status);
          return (
            <div key={w.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{money(Number(w.amount))}</p>
                <p className="mt-1 truncate text-xs text-muted-foreground">{w.bank_name} · {w.reference} · {new Date(w.created_at).toLocaleDateString()}</p>
              </div>
              <span className={`chip ${label === "Successful" ? "text-success" : label === "Rejected" ? "text-destructive" : "text-warning"}`}>{label}</span>
              {label === "Successful" && <Button size="sm" variant="outline" onClick={() => setOpen(w)}><ReceiptText className="size-4" />View Receipt</Button>}
            </div>
          );
        }) : <p className="px-5 py-6 text-sm text-muted-foreground">No withdrawals yet.</p>}
      </div>
      <Dialog open={!!open} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent className="max-h-[92vh] max-w-sm overflow-y-auto p-4 [&>button]:hidden">
          <DialogTitle className="sr-only">Withdrawal receipt</DialogTitle>
          {open && <Receipt w={open} money={money} onClose={() => setOpen(null)} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function rows(w: Withdrawal, money: (n: number) => string) {
  const d = new Date(w.updated_at || w.created_at);
  return {
    date: d.toLocaleDateString("en-NG", { day: "2-digit", month: "short", year: "numeric" }),
    time: d.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" }),
    amount: money(Number(w.amount)),
    acct: `******${w.account_number_last4}`,
  };
}

function Receipt({ w, money, onClose }: { w: Withdrawal; money: (n: number) => string; onClose: () => void }) {
  const r = rows(w, money);
  const ok = isWithdrawalSuccessful(w.status);
  const file = `nexora-receipt-${w.reference}.png`;
  const download = async () => { const b = await drawReceipt(w, r); const u = URL.createObjectURL(b); const a = document.createElement("a"); a.href = u; a.download = file; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000); };
  const share = async () => {
    const b = await drawReceipt(w, r);
    const f = new File([b], file, { type: "image/png" });
    if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f], title: "Nexora Earn withdrawal receipt" }); return; } catch (e) { if ((e as DOMException).name === "AbortError") return; } }
    await download();
  };
  return (
    <div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="bg-primary px-5 py-5 text-center text-primary-foreground">
          <p className="font-heading text-2xl font-bold tracking-[0.2em]">NEXORA EARN</p>
          <p className="mt-1 text-xs font-semibold tracking-[0.25em] opacity-90">WITHDRAWAL RECEIPT</p>
        </div>
        <div className="px-5 py-5 text-center">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${ok ? "bg-success/15 text-success" : w.status === "rejected" ? "bg-destructive/15 text-destructive" : "bg-warning/15 text-warning"}`}>
            {ok ? <CircleCheck className="size-4" /> : w.status === "rejected" ? <XCircle className="size-4" /> : <Clock className="size-4" />}{statusLabel(w.status)}
          </span>
          <p className="mt-3 text-xs text-muted-foreground">Amount Withdrawn</p>
          <p className="font-heading text-3xl font-bold">{r.amount}</p>
        </div>
        <dl className="space-y-3 border-t border-dashed border-border px-5 py-4 text-sm">
          {[["Reference", w.reference], ["Date", r.date], ["Time", r.time], ["Bank Name", w.bank_name], ["Account Name", w.account_name], ["Account Number", r.acct]].map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4"><dt className="text-muted-foreground">{k}</dt><dd className="break-all text-right font-medium">{v}</dd></div>
          ))}
        </dl>
        <p className="border-t border-border px-5 py-3 text-center text-[10px] tracking-[0.2em] text-muted-foreground">NEXORA EARN · Secure digital receipt</p>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Button variant="outline" onClick={onClose}><X className="size-4" />Close</Button>
        <Button variant="outline" onClick={() => void share()}><Share2 className="size-4" />Share</Button>
        <Button onClick={() => void download()}><Download className="size-4" />Download</Button>
      </div>
    </div>
  );
}

async function drawReceipt(w: Withdrawal, r: ReturnType<typeof rows>): Promise<Blob> {
  const W = 720, H = 1040, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const css = getComputedStyle(document.documentElement);
  const v = (n: string, f: string) => css.getPropertyValue(n).trim() || f;
  // Canvas understands oklch in modern browsers; fallbacks keep older ones readable.
  g.fillStyle = v("--card", "#111827"); g.fillRect(0, 0, W, H);
  g.fillStyle = v("--primary", "#2563eb"); g.fillRect(0, 0, W, 170);
  g.textAlign = "center"; g.fillStyle = v("--primary-foreground", "#fff");
  g.font = "bold 48px sans-serif"; g.fillText("NEXORA EARN", W / 2, 90);
  g.font = "600 22px sans-serif"; g.fillText("WITHDRAWAL RECEIPT", W / 2, 135);
  const ok = isWithdrawalSuccessful(w.status);
  g.fillStyle = ok ? v("--success", "#22c55e") : v("--warning", "#f59e0b");
  g.beginPath(); g.roundRect(W / 2 - 110, 210, 220, 50, 25); g.fill();
  g.fillStyle = "#0b1220"; g.font = "bold 24px sans-serif"; g.fillText(`✓ ${statusLabel(w.status)}`.replace("✓ ", ok ? "✓ " : ""), W / 2, 244);
  g.fillStyle = v("--muted-foreground", "#94a3b8"); g.font = "22px sans-serif"; g.fillText("Amount Withdrawn", W / 2, 320);
  g.fillStyle = v("--foreground", "#f8fafc"); g.font = "bold 60px sans-serif"; g.fillText(r.amount, W / 2, 390);
  const list: [string, string][] = [["Reference", w.reference], ["Date", r.date], ["Time", r.time], ["Bank Name", w.bank_name], ["Account Name", w.account_name], ["Account Number", r.acct]];
  let y = 480;
  g.strokeStyle = v("--border", "#334155"); g.setLineDash([8, 8]); g.beginPath(); g.moveTo(40, 430); g.lineTo(W - 40, 430); g.stroke(); g.setLineDash([]);
  for (const [k, val] of list) {
    g.textAlign = "left"; g.fillStyle = v("--muted-foreground", "#94a3b8"); g.font = "24px sans-serif"; g.fillText(k, 50, y);
    g.textAlign = "right"; g.fillStyle = v("--foreground", "#f8fafc"); g.font = "bold 24px sans-serif"; g.fillText(val.length > 30 ? val.slice(0, 29) + "…" : val, W - 50, y);
    y += 70;
  }
  g.textAlign = "center"; g.fillStyle = v("--muted-foreground", "#94a3b8"); g.font = "18px sans-serif"; g.fillText("NEXORA EARN · Secure digital receipt", W / 2, H - 40);
  return new Promise((res) => c.toBlob((b) => res(b!), "image/png"));
}
