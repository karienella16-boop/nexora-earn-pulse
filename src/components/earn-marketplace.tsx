import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowRight, BadgeCheck, Bell, Calculator, Car, Check, CircleCheck, Clock, CreditCard, Crown, GitCompare, PlayCircle, Search, ShieldCheck, Sparkles, Star, Wallet as WalletIcon, X, Zap } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { submitPlanReview } from "@/lib/earn.functions";
import type { Database } from "@/integrations/supabase/types";

type CarPlan = Database["public"]["Tables"]["car_plans"]["Row"];
type Collection = { slug: string; label: string };
type OrderRow = { id: string; status: string; amount: number; reward_amount: number; reference: string; created_at: string; reviewed_at: string | null; rejection_reason: string | null; car_plan_id: string | null; car_plans: { name: string } | null };
type Review = { id: string; rating: number; message: string; display_name: string; avatar_url: string | null; created_at: string; payment_id: string; car_plans: { name: string } | null };

type Props = {
  plans: CarPlan[];
  availableBalance: number;
  firstName: string;
  avatarLetter: string;
  money: (v: number | string | null | undefined) => string;
  imageFor: (p: CarPlan, i: number) => string;
  onOrder: (p: CarPlan) => void;
};

type Sort = "low" | "high" | "newest" | "premium" | "featured";
const dateFmt = (d: string) => new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

export function EarnMarketplace({ plans, availableBalance, firstName, avatarLetter, money, imageFor, onOrder }: Props) {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [stats, setStats] = useState<{ average: number; total: number }>({ average: 0, total: 0 });
  const [signed, setSigned] = useState<Record<string, string>>({});
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("low");
  const [details, setDetails] = useState<CarPlan | null>(null);
  const [compare, setCompare] = useState<string[]>([]);
  const [calcId, setCalcId] = useState("");
  const [reviewFor, setReviewFor] = useState<OrderRow | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    const [c, o, r, s] = await Promise.all([
      supabase.from("plan_collections").select("slug, label").order("sort_order"),
      user ? supabase.from("payments").select("id, status, amount, reward_amount, reference, created_at, reviewed_at, rejection_reason, car_plan_id, car_plans(name)").eq("user_id", user.id).eq("kind", "car_plan").order("created_at", { ascending: false }).limit(100) : Promise.resolve({ data: [] }),
      supabase.from("plan_reviews").select("id, rating, message, display_name, avatar_url, created_at, payment_id, car_plans(name)").eq("hidden", false).order("created_at", { ascending: false }).limit(30),
      supabase.rpc("plan_review_stats"),
    ]);
    setCollections((c.data ?? []) as Collection[]);
    setOrders((o.data ?? []) as unknown as OrderRow[]);
    setReviews((r.data ?? []) as unknown as Review[]);
    const row = (s.data as { average: number; total: number }[] | null)?.[0];
    setStats({ average: Number(row?.average ?? 0), total: Number(row?.total ?? 0) });
    setLoaded(true);
  };
  useEffect(() => { void load(); }, []);

  // Admin-uploaded photos live in private storage; sign them for display.
  useEffect(() => {
    const paths = plans.map((p) => p.image_url).filter((x): x is string => !!x && !x.startsWith("http"));
    if (!paths.length) return;
    void supabase.storage.from("plan-images").createSignedUrls(paths, 3600).then(({ data }) => {
      const map: Record<string, string> = {};
      for (const d of data ?? []) if (d.path && d.signedUrl) map[d.path] = d.signedUrl;
      setSigned(map);
    });
  }, [plans]);

  const indexOf = useMemo(() => new Map(plans.map((p, i) => [p.id, i])), [plans]);
  const img = (p: CarPlan) => (p.image_url ? (p.image_url.startsWith("http") ? p.image_url : signed[p.image_url]) : undefined) ?? imageFor(p, indexOf.get(p.id) ?? 0);
  const isRecent = (p: CarPlan) => p.is_new || Date.now() - new Date(p.created_at).getTime() < 30 * 86400000;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = plans.filter((p) => {
      if (category === "new" && !isRecent(p)) return false;
      if (category === "premium" && !(p.collection === "premium" || p.is_premium)) return false;
      if (!["all", "new", "premium"].includes(category) && p.collection !== category) return false;
      if (q && !`${p.brand ?? ""} ${p.name} ${p.description ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
    if (sort === "premium") list = list.filter((p) => p.is_premium || p.collection === "premium");
    if (sort === "featured") list = list.filter((p) => p.is_featured);
    return [...list].sort((a, b) => sort === "high" ? Number(b.price) - Number(a.price) : sort === "newest" ? +new Date(b.created_at) - +new Date(a.created_at) : Number(a.price) - Number(b.price));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans, category, query, sort]);

  const featured = plans.filter((p) => p.is_featured);
  const recent = [...plans].sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at)).slice(0, 4);
  const approved = orders.filter((o) => o.status === "approved");
  const pending = orders.filter((o) => o.status === "pending");
  const reviewed = new Set(reviews.map((r) => r.payment_id));
  const toReview = approved.filter((o) => !reviewed.has(o.id));
  const calcPlan = plans.find((p) => p.id === calcId) ?? null;
  const comparePlans = compare.map((id) => plans.find((p) => p.id === id)).filter((p): p is CarPlan => !!p);
  const toggleCompare = (id: string) => setCompare((c) => c.includes(id) ? c.filter((x) => x !== id) : c.length >= 3 ? (toast.error("Compare up to 3 plans"), c) : [...c, id]);

  const tabs = [{ slug: "all", label: "All Plans" }, ...collections.map((c) => c.slug === "premium" ? c : c), { slug: "new", label: "Newly Added" }];
  if (!collections.some((c) => c.slug === "premium")) tabs.splice(1, 0, { slug: "premium", label: "Premium Cars" });

  return (
    <div className="space-y-8">
      {/* 1. Header */}
      <section className="earn-hero relative overflow-hidden rounded-3xl border border-primary/25 p-5 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-glow"><Zap className="size-5" /></span><span className="truncate font-heading text-sm font-bold tracking-[.2em]">NEXORA EARN</span></div>
          <div className="flex shrink-0 items-center gap-2">
            <Link to="/notifications" className="icon-button" aria-label="Notifications"><Bell className="size-4" /></Link>
            <Link to="/profile" className="avatar" aria-label="Profile">{avatarLetter}</Link>
          </div>
        </div>
        <p className="mt-6 text-sm text-primary">Welcome back{firstName ? `, ${firstName}` : ""}</p>
        <h1 className="mt-1 font-heading text-2xl font-bold leading-tight sm:text-4xl">Premium automotive<br className="sm:hidden" /> promotion marketplace</h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">Browse published American luxury car plans, read every condition before you pay, and track each order until an administrator reviews it. Promotional rewards are not investment returns and are never guaranteed.</p>
      </section>

      {/* 2. Account summary */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard icon={WalletIcon} label="Available balance" value={money(availableBalance)} />
        <SummaryCard icon={CircleCheck} label="Completed rewards" value={money(approved.reduce((s, o) => s + Number(o.reward_amount), 0))} gold />
        <SummaryCard icon={Car} label="Total orders" value={loaded ? String(orders.length) : "…"} />
        <SummaryCard icon={Clock} label="Pending rewards" value={money(pending.reduce((s, o) => s + Number(o.reward_amount), 0))} />
      </section>

      {/* 3. Rating & trust */}
      <section className="surface grid gap-4 p-5 sm:grid-cols-[auto_1fr] sm:items-center">
        <div className="text-center sm:pr-6 sm:text-left">
          <p className="font-heading text-4xl font-bold">{stats.total ? stats.average.toFixed(1) : "—"}</p>
          <Stars value={stats.average} />
          <p className="mt-1 text-xs text-muted-foreground">{stats.total} verified review{stats.total === 1 ? "" : "s"}</p>
        </div>
        <div className="text-sm leading-6 text-muted-foreground">
          <p className="flex items-center gap-2 font-medium text-foreground"><ShieldCheck className="size-4 text-primary" />Verified transaction reviews only</p>
          <p className="mt-1">Only members whose plan payment was approved can leave a rating, once per order. No reviews are written by Nexora.</p>
          {reviews[0] && <p className="mt-2 italic">“{reviews[0].message || "Rated " + reviews[0].rating + " stars"}” — {reviews[0].display_name}</p>}
        </div>
      </section>

      {/* 12. Search & filters + 4. Categories */}
      <section className="space-y-3">
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <label className="relative block"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label="Search plans" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search brand, model or plan" className="h-11 pl-9" /></label>
          <select aria-label="Sort plans" value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-11 rounded-md border border-input bg-background px-3 text-sm">
            <option value="low">Lowest price</option><option value="high">Highest price</option><option value="newest">Newest plans</option><option value="premium">Premium plans</option><option value="featured">Featured plans</option>
          </select>
        </div>
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {tabs.map((t) => <button key={t.slug} type="button" onClick={() => setCategory(t.slug)} className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition ${category === t.slug ? "border-primary bg-primary text-primary-foreground shadow-glow" : "border-border bg-card text-muted-foreground"}`}>{t.label}</button>)}
        </div>
      </section>

      {/* 5. Featured */}
      {featured.length > 0 && category === "all" && !query && (
        <section><Heading icon={Crown} title="Featured collection" />
          <div className="-mx-1 flex snap-x gap-4 overflow-x-auto px-1 pb-2">
            {featured.map((p) => <div key={p.id} className="w-[85%] shrink-0 snap-start sm:w-[360px]"><PlanCard p={p} img={img(p)} money={money} recent={isRecent(p)} comparing={compare.includes(p.id)} onCompare={() => toggleCompare(p.id)} onDetails={() => setDetails(p)} onOrder={() => onOrder(p)} /></div>)}
          </div>
        </section>
      )}

      <section><Heading icon={Car} title={`${tabs.find((t) => t.slug === category)?.label ?? "Plans"} · ${filtered.length}`} />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((p) => <PlanCard key={p.id} p={p} img={img(p)} money={money} recent={isRecent(p)} comparing={compare.includes(p.id)} onCompare={() => toggleCompare(p.id)} onDetails={() => setDetails(p)} onOrder={() => onOrder(p)} />)}
        </div>
        {!filtered.length && <p className="surface p-8 text-center text-sm text-muted-foreground">No plans match this search or category.</p>}
      </section>

      {/* 8. Compare */}
      {comparePlans.length > 0 && (
        <section className="surface p-5"><Heading icon={GitCompare} title="Compare plans" action={<Button variant="ghost" size="sm" onClick={() => setCompare([])}>Clear</Button>} />
          {comparePlans.length < 2 ? <p className="text-sm text-muted-foreground">Tick “Compare” on one or two more plans.</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead><tr><th className="w-32 p-2" />{comparePlans.map((p) => <th key={p.id} className="p-2 align-bottom"><img src={img(p)} alt={p.name} className="mb-2 aspect-[16/10] w-full rounded-lg object-cover" loading="lazy" /><span className="font-heading">{p.name}</span></th>)}</tr></thead>
                <tbody className="divide-y divide-border/70">
                  {([["Car model", (p: CarPlan) => p.brand ? `${p.brand} · ${p.name}` : p.name], ["Plan price", (p: CarPlan) => money(p.price)], ["Promotional reward", (p: CarPlan) => money(p.reward_amount)], ["Duration", (p: CarPlan) => p.duration || "Until admin review"], ["Eligibility", (p: CarPlan) => p.eligibility], ["Payment conditions", () => "Pay the exact plan price and upload your receipt"], ["Reward processing", (p: CarPlan) => p.terms]] as const).map(([label, fn]) => (
                    <tr key={label}><td className="p-2 text-xs font-medium text-muted-foreground">{label}</td>{comparePlans.map((p) => <td key={p.id} className="p-2 align-top text-xs leading-5">{fn(p)}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* 6. How rewards work */}
      <section className="surface p-5 sm:p-7"><Heading icon={Sparkles} title="How your rewards work" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[[Car, "Select a plan", "Choose an available car promotion plan."], [CreditCard, "Review and pay", "Read the conditions and complete the required payment."], [ShieldCheck, "Payment verification", "An administrator verifies the receipt you submit."], [BadgeCheck, "Reward processing", "If the order meets the published conditions, the stated reward and its status appear here."]].map(([Icon, t, d], i) => {
            const I = Icon as typeof Car;
            return <div key={String(t)} className="rounded-2xl border border-border/70 bg-background/50 p-4"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><I className="size-5" /></span><p className="mt-3 text-xs font-semibold text-gold">STEP {i + 1}</p><p className="font-heading font-semibold">{String(t)}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{String(d)}</p></div>;
          })}
        </div>
        <Button asChild className="mt-5 h-11 w-full sm:w-auto"><Link to="/video-tutorials"><PlayCircle />Watch how it works</Link></Button>
      </section>

      {/* 7. Calculator */}
      <section className="surface p-5"><Heading icon={Calculator} title="Reward calculator" />
        <select aria-label="Select a plan to calculate" value={calcId} onChange={(e) => setCalcId(e.target.value)} className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm">
          <option value="">Select a car promotion plan…</option>
          {[...plans].sort((a, b) => Number(a.price) - Number(b.price)).map((p) => <option key={p.id} value={p.id}>{p.name} — {money(p.price)}</option>)}
        </select>
        {calcPlan && (
          <div className="mt-4 space-y-2 text-sm">
            <Row label="Plan price you pay" value={money(calcPlan.price)} />
            <Row label="Nexora fee on this order" value={money(0)} />
            <Row label="Stated promotional reward" value={money(calcPlan.reward_amount)} strong />
            <Row label="Credited to wallet after approval" value={money(calcPlan.reward_amount)} />
            <p className="rounded-xl bg-muted/40 p-3 text-xs leading-5 text-muted-foreground"><b className="text-foreground">When it becomes eligible:</b> only after an administrator approves your payment. If the payment is rejected, no reward is credited. Your bank or payment provider may charge its own transfer fee. Conditions: {calcPlan.terms}</p>
          </div>
        )}
      </section>

      {/* 9. Recently added */}
      {recent.length > 0 && (
        <section><Heading icon={Sparkles} title="Recently added" />
          <div className="grid gap-3 sm:grid-cols-2">
            {recent.map((p) => (
              <button type="button" key={p.id} onClick={() => setDetails(p)} className="surface grid grid-cols-[96px_minmax(0,1fr)] items-center gap-3 p-3 text-left">
                <img src={img(p)} alt={p.name} className="aspect-[4/3] w-24 rounded-lg object-cover" loading="lazy" />
                <span className="min-w-0"><span className="block truncate font-medium">{p.name}</span><span className="block text-xs text-muted-foreground">{money(p.price)} · reward <span className="text-gold">{money(p.reward_amount)}</span></span><span className="mt-1 block text-[11px] text-muted-foreground">Added {dateFmt(p.created_at)} · View details</span></span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* 11. Order tracking */}
      <section><Heading icon={Clock} title="Order tracking" />
        {orders.length ? <div className="space-y-3">{orders.slice(0, 10).map((o) => <Tracker key={o.id} o={o} money={money} canReview={o.status === "approved" && !reviewed.has(o.id)} onReview={() => setReviewFor(o)} />)}</div>
          : <p className="surface p-6 text-center text-sm text-muted-foreground">{loaded ? "You have no plan orders yet." : "Loading your orders…"}</p>}
      </section>

      {/* 10. Reviews */}
      <section><Heading icon={Star} title="Member reviews" action={toReview[0] ? <Button size="sm" onClick={() => setReviewFor(toReview[0] ?? null)}>Write a review</Button> : undefined} />
        {reviews.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {reviews.map((r) => (
              <article key={r.id} className="surface p-4">
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                  {r.avatar_url ? <img src={r.avatar_url} alt="" className="size-10 rounded-full object-cover" /> : <span className="avatar">{r.display_name.slice(0, 1).toUpperCase()}</span>}
                  <div className="min-w-0"><p className="truncate text-sm font-semibold">{r.display_name}</p><p className="flex items-center gap-1 text-[11px] text-success"><BadgeCheck className="size-3" />Verified purchase{r.car_plans?.name ? ` · ${r.car_plans.name}` : ""}</p></div>
                </div>
                <div className="mt-2"><Stars value={r.rating} /></div>
                {r.message && <p className="mt-2 text-sm leading-6 text-muted-foreground">{r.message}</p>}
                <p className="mt-2 text-[11px] text-muted-foreground">{dateFmt(r.created_at)}</p>
              </article>
            ))}
          </div>
        ) : <p className="surface p-6 text-center text-sm text-muted-foreground">No verified reviews yet. Members can review a plan once its payment is approved.</p>}
      </section>

      <Dialog open={!!details} onOpenChange={(o) => !o && setDetails(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          {details && <>
            <img src={img(details)} alt={details.name} className="aspect-[16/10] w-full rounded-xl object-cover" />
            <DialogHeader><DialogTitle>{details.name}</DialogTitle><DialogDescription>{details.brand ?? "Nexora car plan"}{details.duration ? ` · ${details.duration}` : ""}</DialogDescription></DialogHeader>
            <div className="space-y-2 text-sm">
              <Row label="Plan price" value={money(details.price)} />
              <Row label="Promotional reward" value={money(details.reward_amount)} strong />
              {details.description && <p className="text-muted-foreground">{details.description}</p>}
              <p className="rounded-xl bg-muted/40 p-3 text-xs leading-5 text-muted-foreground"><b className="text-foreground">Conditions:</b> {details.terms}</p>
              <p className="text-xs text-muted-foreground">Eligibility: {details.eligibility}</p>
            </div>
            <Button className="h-11 w-full" onClick={() => { const p = details; setDetails(null); onOrder(p); }}>Order now <ArrowRight /></Button>
          </>}
        </DialogContent>
      </Dialog>

      <ReviewDialog order={reviewFor} onClose={() => setReviewFor(null)} onDone={() => { setReviewFor(null); void load(); }} />
    </div>
  );
}

function Heading({ icon: Icon, title, action }: { icon: typeof Car; title: string; action?: React.ReactNode }) {
  return <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><h2 className="flex min-w-0 items-center gap-2 font-heading text-lg font-semibold"><Icon className="size-5 shrink-0 text-primary" /><span className="truncate">{title}</span></h2>{action}</div>;
}
function SummaryCard({ icon: Icon, label, value, gold }: { icon: typeof Car; label: string; value: string; gold?: boolean }) {
  return <div className="surface p-4"><span className={`grid size-9 place-items-center rounded-xl ${gold ? "bg-gold/15 text-gold" : "bg-primary/10 text-primary"}`}><Icon className="size-4" /></span><p className="mt-3 text-xs text-muted-foreground">{label}</p><p className="mt-1 truncate font-heading text-lg font-bold">{value}</p></div>;
}
function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return <div className="flex justify-between gap-3"><span className="text-muted-foreground">{label}</span><span className={`font-semibold ${strong ? "text-gold" : ""}`}>{value}</span></div>;
}
function Stars({ value, onPick }: { value: number; onPick?: (n: number) => void }) {
  return <div className="flex gap-0.5" aria-label={`${value} out of 5 stars`}>{[1, 2, 3, 4, 5].map((n) => {
    const s = <Star className={`size-4 ${n <= Math.round(value) ? "fill-gold text-gold" : "text-muted-foreground/40"}`} />;
    return onPick ? <button key={n} type="button" aria-label={`${n} stars`} onClick={() => onPick(n)} className="p-1">{s}</button> : <span key={n}>{s}</span>;
  })}</div>;
}

function PlanCard({ p, img, money, recent, comparing, onCompare, onDetails, onOrder }: { p: CarPlan; img: string; money: Props["money"]; recent: boolean; comparing: boolean; onCompare: () => void; onDetails: () => void; onOrder: () => void }) {
  return (
    <article className="surface flex h-full flex-col overflow-hidden">
      <div className="relative">
        <img src={img} alt={p.name} className="aspect-[16/10] w-full object-cover" loading="lazy" width={1024} height={640} />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {p.is_new && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">NEW</span>}
          {p.is_premium && <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-gold-foreground">PREMIUM</span>}
          {p.is_featured && <span className="rounded-full bg-background/85 px-2 py-0.5 text-[10px] font-bold text-gold backdrop-blur">FEATURED</span>}
          {!p.is_new && recent && null}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-primary">{p.brand || (p.category === "promotion" ? "Promotion Rewards" : "Car plan")}</p>
        <h3 className="mt-0.5 font-heading text-lg font-semibold leading-snug">{p.name}</h3>
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-muted/30 p-3">
          <div><p className="text-[11px] text-muted-foreground">Plan price</p><p className="font-semibold">{money(p.price)}</p></div>
          <div><p className="text-[11px] text-muted-foreground">Promotional reward</p><p className="font-semibold text-gold">{money(p.reward_amount)}</p></div>
        </div>
        <p className="mt-3 line-clamp-2 text-xs leading-5 text-muted-foreground">{p.terms}</p>
        <p className="mt-1 line-clamp-1 text-[11px] text-muted-foreground">Eligibility: {p.eligibility}</p>
        <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={comparing} onChange={onCompare} className="size-4 accent-primary" />Compare</label>
        <div className="mt-auto grid grid-cols-2 gap-2 pt-3">
          <Button variant="outline" className="h-11" onClick={onDetails}>View details</Button>
          <Button className="h-11" onClick={onOrder}>Order now</Button>
        </div>
      </div>
    </article>
  );
}

function Tracker({ o, money, canReview, onReview }: { o: OrderRow; money: Props["money"]; canReview: boolean; onReview: () => void }) {
  const rejected = o.status === "rejected";
  const ok = o.status === "approved";
  const steps = [
    { label: "Order submitted", done: true },
    { label: "Payment verification", done: true },
    { label: rejected ? "Payment rejected" : "Payment approved", done: ok || rejected, bad: rejected },
    { label: "Order processing", done: ok },
    { label: "Reward approved", done: ok },
    { label: "Reward credited", done: ok && Number(o.reward_amount) > 0 },
  ];
  return (
    <div className="surface p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <div className="min-w-0"><p className="truncate font-medium">{o.car_plans?.name ?? "Car plan order"}</p><p className="text-xs text-muted-foreground">{money(o.amount)} · {o.reference} · {dateFmt(o.created_at)}</p></div>
        <span className={`chip capitalize ${ok ? "text-success" : rejected ? "text-destructive" : "text-warning"}`}>{o.status}</span>
      </div>
      <ol className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
        {steps.map((s) => <li key={s.label} className="flex flex-col items-center text-center"><span className={`grid size-7 place-items-center rounded-full border ${s.bad ? "border-destructive bg-destructive/15 text-destructive" : s.done ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground"}`}>{s.bad ? <X className="size-3.5" /> : s.done ? <Check className="size-3.5" /> : <Clock className="size-3.5" />}</span><span className="mt-1 text-[10px] leading-tight text-muted-foreground">{s.label}</span></li>)}
      </ol>
      {rejected && o.rejection_reason && <p className="mt-3 text-xs text-destructive">{o.rejection_reason}</p>}
      {canReview && <Button size="sm" variant="outline" className="mt-3" onClick={onReview}><Star />Rate this order</Button>}
    </div>
  );
}

function ReviewDialog({ order, onClose, onDone }: { order: OrderRow | null; onClose: () => void; onDone: () => void }) {
  const [rating, setRating] = useState(5);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = useServerFn(submitPlanReview);
  const send = async () => {
    if (!order) return;
    setBusy(true);
    try { await submit({ data: { paymentId: order.id, rating, message } }); toast.success("Thank you — your review is published"); setMessage(""); onDone(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Unable to save review"); }
    setBusy(false);
  };
  return (
    <Dialog open={!!order} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Rate your order</DialogTitle><DialogDescription>{order?.car_plans?.name ?? "Car plan"} · verified purchase</DialogDescription></DialogHeader>
        <Stars value={rating} onPick={setRating} />
        <Textarea aria-label="Your review" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={600} rows={4} placeholder="Share your experience (optional)" />
        <Button className="h-11" disabled={busy} onClick={() => void send()}>{busy ? "Submitting…" : "Submit review"}</Button>
      </DialogContent>
    </Dialog>
  );
}
