import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useLocation } from "@tanstack/react-router";
import { Check, KeyRound, Plus, ReceiptText, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { adminCreatePin, adminListPins, adminReviewPin, adminSavePinPackage, adminSetPinStatus } from "@/lib/pins.functions";
import { getReceiptUrl } from "@/lib/nexora.functions";

const money = (value: number) => `₦${Number(value).toLocaleString("en-NG", { minimumFractionDigits: 2 })}`;
type PinData = Awaited<ReturnType<typeof adminListPins>>;

export function AdminPins() {
  const location = useLocation();
  const selectedPurchase = (location.search as { purchase?: string }).purchase ?? "";
  const list = useServerFn(adminListPins);
  const review = useServerFn(adminReviewPin);
  const savePackage = useServerFn(adminSavePinPackage);
  const create = useServerFn(adminCreatePin);
  const status = useServerFn(adminSetPinStatus);
  const receipt = useServerFn(getReceiptUrl);
  const [data, setData] = useState<PinData | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", price: "", instructions: "", active: true });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("pending");
  const [customCode, setCustomCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<{ row: PinData["purchases"][number]; decision: "approved" | "rejected" } | null>(null);
  const [verified, setVerified] = useState(false);
  const [reason, setReason] = useState("");
  const [viewer, setViewer] = useState<{ url: string; pdf: boolean } | null>(null);
  const load = useCallback(async (fill = false) => {
    try {
      const result = await list(); setData(result); setError("");
      if (fill) setForm({ name: result.package.name, price: String(result.package.price), instructions: result.package.instructions, active: result.package.active });
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to load PINs"); }
  }, [list]);
  useEffect(() => { void load(true); const timer = setInterval(() => void load(), 8000); return () => clearInterval(timer); }, [load]);
  const act = async (work: () => Promise<unknown>, message: string) => {
    if (busy) return; setBusy(true);
    try { await work(); toast.success(message); await load(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Unable to save changes"); }
    finally { setBusy(false); }
  };
  const openReceipt = async (path: string) => {
    try { const result = await receipt({ data: { path } }); setViewer({ url: result.url, pdf: /\.pdf$/i.test(path) }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Unable to open receipt"); }
  };
  const rows = data?.purchases.filter((row) => (selectedPurchase ? row.id === selectedPurchase : filter === "all" || row.status === filter) && `${row.member?.name} ${row.member?.email} ${row.reference}`.toLowerCase().includes(search.toLowerCase())) ?? [];
  return <div className="space-y-6">
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <section className="space-y-4 border-b border-border pb-6">
      <h2 className="font-heading text-xl font-semibold">PIN package</h2>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void act(() => savePackage({ data: { ...form, price: Number(form.price) } }), "PIN package saved"); }}>
        <label className="field-label">Package name<Input aria-label="Package name" className="mt-2" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="field-label">Fixed PIN price (₦)<Input aria-label="Fixed PIN price" className="mt-2" type="number" min="1" step="0.01" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
        <label className="field-label sm:col-span-2">Payment instructions<Textarea aria-label="PIN payment instructions" className="mt-2" required value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />PIN purchases available</label>
        <Button disabled={busy || !data} type="submit" className="sm:justify-self-end"><Check />Save package</Button>
      </form>
    </section>
    <section className="space-y-4">
      <h2 className="font-heading text-xl font-semibold">PIN purchases</h2>
      <div className="flex flex-wrap gap-2">{["pending", "approved", "rejected", "all"].map((item) => <Button key={item} size="sm" className="capitalize" variant={item === filter ? "default" : "outline"} onClick={() => setFilter(item)}>{item}</Button>)}</div>
      <Input aria-label="Search PIN purchases" placeholder="Search user email, name or reference" value={search} onChange={(e) => setSearch(e.target.value)} />
      {rows.map((row) => {
        const pin = data?.pins.find((item) => item.purchase_id === row.id);
        return <article key={row.id} className="surface space-y-3 p-4">
          <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="font-semibold">{row.member?.name || "Member"}</h3><p className="break-all text-sm text-muted-foreground">{row.member?.email}</p><p className="text-sm text-muted-foreground">{row.member?.phone || "No phone number"}</p></div><span className="chip capitalize">{row.status}</span></div>
          <p className="font-heading text-lg font-bold text-primary">{money(row.amount)} · {row.package_name}</p>
          <p className="break-all text-xs text-muted-foreground">{row.reference} · {new Date(row.created_at).toLocaleString()}</p>
          {pin && <p className="break-all font-mono text-sm">PIN: {pin.code} · {pin.status}</p>}
          {row.rejection_reason && <p className="text-sm text-destructive">{row.rejection_reason}</p>}
          <div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => void openReceipt(row.receipt_path)}><ReceiptText />View receipt</Button>{row.status === "pending" && <><Button size="sm" disabled={busy} onClick={() => { setVerified(false); setReason(""); setConfirm({ row, decision: "approved" }); }}><Check />Approve</Button><Button variant="destructive" size="sm" disabled={busy} onClick={() => { setVerified(false); setReason(""); setConfirm({ row, decision: "rejected" }); }}><X />Reject</Button></>}</div>
        </article>;
      })}
      {!rows.length && <p className="py-5 text-sm text-muted-foreground">{data ? "No PIN purchases in this view." : "Loading PIN purchases…"}</p>}
    </section>
    <section className="space-y-4 border-t border-border pt-6">
      <h2 className="font-heading text-xl font-semibold">PIN inventory & usage</h2>
      <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); void act(async () => { await create({ data: { code: customCode } }); setCustomCode(""); }, "Unique PIN created"); }}>
        <Input aria-label="Custom PIN" placeholder="Custom PIN (optional)" value={customCode} onChange={(e) => setCustomCode(e.target.value)} />
        <Button type="submit" disabled={busy}><Plus />Create PIN</Button>
      </form>
      {data?.pins.map((pin) => <article className="flex flex-col justify-between gap-3 border-b border-border py-3 sm:flex-row sm:items-center" key={pin.id}>
        <div className="min-w-0"><p className="break-all font-mono text-sm">{pin.code}</p><p className="mt-1 break-all text-xs text-muted-foreground">{data.purchases.find((row) => row.id === pin.purchase_id)?.member?.email || "Unassigned"}{pin.used_at && ` · Used ${new Date(pin.used_at).toLocaleString()}`}</p></div>
        <label className="flex shrink-0 items-center gap-2 text-xs">Status<select aria-label={`Status for ${pin.code}`} className="h-9 rounded-lg border border-input bg-background px-2 text-foreground" value={pin.status} disabled={busy} onChange={(e) => { const value = e.target.value; if (value !== "available" && value !== "active" && value !== "disabled" && value !== "used") return; void act(() => status({ data: { id: pin.id, status: value } }), "PIN status saved"); }}>{(pin.purchase_id ? ["active", "disabled", "used"] : ["available", "disabled"]).map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
      </article>)}
    </section>
    <Dialog open={Boolean(confirm)} onOpenChange={(open) => { if (!open && !busy) setConfirm(null); }}><DialogContent><DialogHeader><DialogTitle>{confirm?.decision === "approved" ? "Confirm payment & issue PIN" : "Reject PIN payment"}</DialogTitle><DialogDescription>{confirm?.row.member?.name} · {confirm?.row.member?.email} · {confirm?.row.member?.phone || "No phone number"}<br />{money(confirm?.row.amount ?? 0)}</DialogDescription></DialogHeader><label className="flex gap-2 text-sm"><input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} />I verified this member and the payment receipt.</label>{confirm?.decision === "rejected" && <Textarea aria-label="PIN rejection reason" placeholder="Reason shown to the member" value={reason} onChange={(e) => setReason(e.target.value)} />}<div className="flex gap-2"><Button variant="outline" disabled={busy} onClick={() => setConfirm(null)}>Cancel</Button><Button disabled={busy || !verified} onClick={() => { const selected = confirm; if (!selected) return; void act(async () => { await review({ data: { id: selected.row.id, decision: selected.decision, reason } }); setConfirm(null); }, `PIN payment ${selected.decision}`); }}><KeyRound />{busy ? "Saving…" : "Confirm"}</Button></div></DialogContent></Dialog>
    <Dialog open={Boolean(viewer)} onOpenChange={(open) => { if (!open) setViewer(null); }}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>PIN payment receipt</DialogTitle><DialogDescription>Uploaded purchase receipt</DialogDescription></DialogHeader>{viewer?.pdf ? <iframe title="PIN payment receipt" src={viewer.url} className="h-96 w-full" /> : viewer && <img src={viewer.url} alt="PIN payment receipt" className="max-h-96 w-full object-contain" />}</DialogContent></Dialog>
  </div>;
}