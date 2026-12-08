import { useCallback, useEffect, useState } from "react";
import type { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";
import { Eye, EyeOff, Plus, Trash2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { adminDeleteCollection, adminListEarnPlans, adminListReviews, adminSaveCollection, adminSaveEarnPlan, adminSetReviewHidden } from "@/lib/earn.functions";

type Plan = Database["public"]["Tables"]["car_plans"]["Row"];
type Form = { id?: string; name: string; brand: string; category: "car" | "promotion"; collection: string; duration: string; price: string; reward: string; description: string; terms: string; eligibility: string; imageUrl: string; isFeatured: boolean; isNew: boolean; isPremium: boolean; active: boolean };
const blank: Form = { name: "", brand: "", category: "car", collection: "", duration: "", price: "", reward: "", description: "", terms: "", eligibility: "", imageUrl: "", isFeatured: false, isNew: true, isPremium: false, active: true };
const naira = (n: number) => `₦${Number(n).toLocaleString("en-NG", { minimumFractionDigits: 2 })}`;

export function AdminEarnManager() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [stats, setStats] = useState<Record<string, { orders: number; approved: number; pending: number; rewards: number }>>({});
  const [cols, setCols] = useState<{ id: string; slug: string; label: string }[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [newCol, setNewCol] = useState("");
  const load = useCallback(async () => {
    try { const r = await adminListEarnPlans(); setPlans(r.plans); setStats(r.stats); setCols(r.collections); } catch { toast.error("Unable to load Earn plans"); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const edit = (p: Plan) => setForm({ id: p.id, name: p.name, brand: p.brand ?? "", category: p.category === "promotion" ? "promotion" : "car", collection: p.collection ?? "", duration: p.duration ?? "", price: String(p.price), reward: String(p.reward_amount), description: p.description ?? "", terms: p.terms, eligibility: p.eligibility ?? "", imageUrl: p.image_url ?? "", isFeatured: !!p.is_featured, isNew: !!p.is_new, isPremium: !!p.is_premium, active: !!p.active });

  const upload = async (file: File) => {
    if (!form) return;
    if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) { toast.error("Choose an image under 10 MB"); return; }
    setBusy(true);
    const path = `${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "")}`;
    const { error } = await supabase.storage.from("plan-images").upload(path, file, { contentType: file.type });
    setBusy(false);
    if (error) { toast.error(`Upload failed: ${error.message}`); return; }
    setForm({ ...form, imageUrl: path });
    toast.success("Photo uploaded — save the plan to apply it");
  };

  const save = async () => {
    if (!form) return;
    const price = Number(form.price), reward = Number(form.reward);
    if (!form.name.trim() || !(price > 0) || !(reward >= 0) || form.terms.trim().length < 5) { toast.error("Name, price, reward and conditions are required"); return; }
    if (!window.confirm(`${form.id ? "Update" : "Create"} ${form.name}? Price ${naira(price)}, reward ${naira(reward)}`)) return;
    setBusy(true);
    try {
      const { price: _p, reward: _r, ...rest } = form;
      await adminSaveEarnPlan({ data: { ...rest, price, rewardAmount: reward } });
      toast.success("Plan saved"); setForm(null); await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Save failed"); }
    setBusy(false);
  };

  const addCol = async () => { try { await adminSaveCollection({ data: { label: newCol } }); setNewCol(""); await load(); } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } };
  const delCol = async (id: string, label: string) => { if (!window.confirm(`Remove category “${label}”? Plans in it stay published.`)) return; try { await adminDeleteCollection({ data: { id } }); await load(); } catch { toast.error("Failed"); } };

  return (
    <div className="space-y-5">
      <div className="surface">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border/70 p-4">
          <div className="min-w-0"><p className="font-heading font-semibold">Earn marketplace plans</p><p className="text-xs text-muted-foreground">Photos, labels, categories and usage per plan</p></div>
          <Button size="sm" onClick={() => setForm({ ...blank })}><Plus />New plan</Button>
        </div>
        {form && (
          <div className="grid gap-3 border-b border-border/70 p-4 sm:grid-cols-2">
            <L t="Plan name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></L>
            <L t="Car brand"><Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} placeholder="Cadillac" /></L>
            <L t="Type"><select className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as Form["category"] })}><option value="car">Car plan</option><option value="promotion">Promotion Rewards</option></select></L>
            <L t="Category"><select className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={form.collection} onChange={(e) => setForm({ ...form, collection: e.target.value })}><option value="">None</option>{cols.map((c) => <option key={c.id} value={c.slug}>{c.label}</option>)}</select></L>
            <L t="Plan price (₦)"><Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></L>
            <L t="Promotional reward (₦)"><Input type="number" value={form.reward} onChange={(e) => setForm({ ...form, reward: e.target.value })} /></L>
            <L t="Promotion duration"><Input value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="e.g. Reviewed within 24 hours" /></L>
            <L t="Eligibility"><Input value={form.eligibility} onChange={(e) => setForm({ ...form, eligibility: e.target.value })} /></L>
            <L t="Description" wide><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></L>
            <L t="Reward terms & conditions" wide><Textarea rows={3} value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} /></L>
            <div className="flex flex-wrap items-center gap-4 text-sm sm:col-span-2">
              {(["isFeatured", "isNew", "isPremium", "active"] as const).map((k) => <label key={k} className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-primary" checked={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} />{({ isFeatured: "Featured", isNew: "New", isPremium: "Premium", active: "Visible to members" })[k]}</label>)}
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-primary sm:col-span-2"><Upload className="size-4" />{form.imageUrl ? "Change car photo (uploaded)" : "Upload car photo"}<input type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} /></label>
            <div className="flex gap-2 sm:col-span-2"><Button disabled={busy} onClick={() => void save()}>{busy ? "Working…" : "Save plan"}</Button><Button variant="ghost" onClick={() => setForm(null)}>Cancel</Button></div>
          </div>
        )}
        <div className="divide-y divide-border/70">
          {plans.map((p) => {
            const s = stats[p.id];
            return (
              <div key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">{p.name} {!p.active && <span className="text-xs text-muted-foreground">(hidden)</span>}</p>
                  <p className="text-xs text-muted-foreground">{naira(p.price)} → {naira(p.reward_amount)} · {p.category === "promotion" ? "Promotion" : "Car"}{p.collection ? ` · ${p.collection}` : ""}{p.is_featured ? " · Featured" : ""}{p.is_new ? " · New" : ""}{p.is_premium ? " · Premium" : ""}</p>
                  <p className="text-[11px] text-muted-foreground">Orders {s?.orders ?? 0} · approved {s?.approved ?? 0} · pending {s?.pending ?? 0} · rewards credited {naira(s?.rewards ?? 0)}</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => { edit(p); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</Button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="surface p-4">
        <p className="font-heading font-semibold">Plan categories</p>
        <div className="mt-3 flex flex-wrap gap-2">{cols.map((c) => <span key={c.id} className="inline-flex items-center gap-1 rounded-full border border-border px-3 py-1 text-xs">{c.label}<button type="button" aria-label={`Remove ${c.label}`} onClick={() => void delCol(c.id, c.label)}><Trash2 className="size-3 text-destructive" /></button></span>)}</div>
        <div className="mt-3 flex gap-2"><Input value={newCol} onChange={(e) => setNewCol(e.target.value)} placeholder="New category name" className="h-9" /><Button size="sm" disabled={newCol.trim().length < 2} onClick={() => void addCol()}>Add</Button></div>
      </div>

      <AdminReviews />
    </div>
  );
}

function L({ t, wide, children }: { t: string; wide?: boolean; children: React.ReactNode }) {
  return <label className={`text-xs text-muted-foreground ${wide ? "sm:col-span-2" : ""}`}>{t}<div className="mt-1">{children}</div></label>;
}

function AdminReviews() {
  const [rows, setRows] = useState<Awaited<ReturnType<typeof adminListReviews>>>([]);
  const load = useCallback(async () => { try { setRows(await adminListReviews()); } catch { toast.error("Unable to load reviews"); } }, []);
  useEffect(() => { void load(); }, [load]);
  const toggle = async (id: string, hidden: boolean) => { try { await adminSetReviewHidden({ data: { id, hidden } }); await load(); } catch { toast.error("Failed"); } };
  return (
    <div className="surface">
      <p className="border-b border-border/70 p-4 font-heading font-semibold">Member reviews <span className="text-xs font-normal text-muted-foreground">— hiding removes the text; the star rating still counts</span></p>
      {rows.length ? <div className="divide-y divide-border/70">{rows.map((r) => (
        <div key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 p-4">
          <div className="min-w-0"><p className="text-sm font-medium">{r.display_name} · {"★".repeat(r.rating)} <span className="text-xs text-muted-foreground">{r.car_plans?.name ?? ""} · {new Date(r.created_at).toLocaleDateString()}</span></p><p className={`mt-1 text-sm ${r.hidden ? "text-muted-foreground line-through" : "text-muted-foreground"}`}>{r.message || "(no text)"}</p></div>
          <Button size="sm" variant="outline" onClick={() => void toggle(r.id, !r.hidden)}>{r.hidden ? <><Eye />Show</> : <><EyeOff />Hide</>}</Button>
        </div>
      ))}</div> : <p className="p-8 text-center text-sm text-muted-foreground">No reviews yet.</p>}
    </div>
  );
}
