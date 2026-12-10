import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, BadgeCheck, Ban, Bell, CircleCheck, CircleDollarSign, CircleX, FileClock, KeyRound, LayoutDashboard, LogOut, Minus, Plus, Settings, ShieldCheck, Ticket, UserCheck, UserMinus, UserX, Users, WalletCards, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  adminAdjustBalance,
  adminDeleteCode,
  adminGetSettings,
  adminListAudit,
  adminListCodes,
  adminListPayments,
  adminListSupport,
  adminListUsers,
  adminListWithdrawals,
  adminListEmailLogs,
  adminOverview,
  adminReviewPayment,
  adminReviewWithdrawal,
  adminReversePayment,
  adminReverseWithdrawal,
  adminSaveCode,
  adminSavePaymentMethod,
  adminSaveSettings,
  adminSetUserStatus,
  adminUserDetail,
  getReceiptUrl,
} from "@/lib/nexora.functions";
import {
  getNotificationPrefs,
  getPushPublicKey,
  listPushDevices,
  removePushDevice,
  saveNotificationPrefs,
  savePushSubscription,
  sendTestPush,
} from "@/lib/push.functions";
import { adminListCarPlans, adminUpdateCarPlan, adminListPromotions, adminSavePromotion, adminDeletePromotion } from "@/lib/chat.functions";
import { AdminEarnManager } from "@/components/admin-earn";
import { AdminLiveChat } from "@/components/admin-live-chat";
import { AdminVideoTutorials } from "@/components/admin-video-tutorials";
import { AdminPins } from "@/components/admin-pins";
import { AdminPaymentReceipt } from "@/components/admin-payment-receipt";
import { Video } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isHomeScreenApp, isIos, permissionState, registerAdminPush } from "@/lib/push-client";

const adminNav = [
  ["Overview", "/admin/dashboard", LayoutDashboard],
  ["Users", "/admin/users", Users],
  ["Payments", "/admin/payments", CircleDollarSign],
  ["Withdrawals", "/admin/withdrawals", WalletCards],
  ["Nexora code", "/admin/nexora-code", KeyRound],
  ["PINs", "/admin/pins", KeyRound],
  ["Support", "/admin/support", Ticket],
  ["Video Tutorials", "/admin/video-tutorials", Video],
  ["Audit", "/admin/audit-logs", FileClock],
  ["Notifications", "/admin/notifications", Bell],
  ["Settings", "/admin/settings", Settings],
] as const;

const money = (value: number | string | null | undefined) => `₦${Number(value ?? 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.user) {
      toast.error("Sign in failed. Check your administrator credentials.");
      setBusy(false);
      return;
    }
    const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id).eq("role", "admin").maybeSingle();
    if (!role) {
      await supabase.auth.signOut();
      toast.error("This account is not authorised for the admin dashboard.");
      setBusy(false);
      return;
    }
    // Return to the exact admin page (e.g. a payment opened from an email) that required sign-in.
    const next = String((new URLSearchParams(window.location.search)).get("next") ?? "");
    if (next.startsWith("/admin/") && !next.startsWith("/admin/login")) window.location.assign(next);
    else await navigate({ to: "/admin/dashboard" });
    setBusy(false);
  };
  return (
    <div className="grid min-h-screen place-items-center bg-background px-5">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-10 inline-flex"><span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground"><Zap className="size-5 fill-current" /></span></Link>
        <form onSubmit={submit} className="surface p-7">
          <p className="eyebrow">NEXORA CONTROL CENTER</p>
          <h1 className="mt-3 font-heading text-3xl font-bold">Admin sign in</h1>
          <p className="mt-2 text-sm text-muted-foreground">Administrator credentials are managed by the secure account service.</p>
          <div className="mt-7 space-y-4">
            <div><label className="field-label" htmlFor="admin-email">Email address</label><Input id="admin-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@nexora.example" required /></div>
            <div><label className="field-label" htmlFor="admin-password">Password</label><Input id="admin-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /></div>
            <Button disabled={busy} type="submit" className="h-12 w-full">{busy ? "Signing in…" : "Open admin workspace"}<ArrowRight /></Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function AdminPage({ section }: { section: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [access, setAccess] = useState<"checking" | "allowed" | "denied">("checking");
  useEffect(() => {
    void (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setAccess("denied"); return; }
      const { data: role } = await supabase.from("user_roles").select("role").eq("user_id", user.id).eq("role", "admin").maybeSingle();
      setAccess(role ? "allowed" : "denied");
    })();
  }, []);
  // Signed out (e.g. opening an email link in Gmail): go to sign-in and come back to this exact payment afterwards.
  useEffect(() => {
    if (access !== "denied" || typeof window === "undefined") return;
    const next = `${window.location.pathname}${window.location.search}`;
    window.location.replace(`/admin/login?next=${encodeURIComponent(next)}`);
  }, [access]);

  if (access === "checking") return <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">Checking admin access…</div>;
  if (access === "denied") return (
    <div className="grid min-h-screen place-items-center bg-background px-5">
      <div className="surface max-w-md p-8 text-center">
        <ShieldCheck className="mx-auto size-10 text-warning" />
        <h1 className="mt-5 font-heading text-2xl font-bold">Admin access required</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Sign in with an approved administrator account to continue.</p>
        <Button onClick={() => window.location.assign(`/admin/login?next=${encodeURIComponent(`${window.location.pathname}${window.location.search}`)}`)} className="mt-6">Return to admin sign in <ArrowRight /></Button>
      </div>
    </div>
  );

  const label = adminNav.find(([, path]) => path === location.pathname)?.[0] ?? section.replaceAll("-", " ");
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/70 bg-[linear-gradient(135deg,oklch(0.13_0.05_258),oklch(0.095_0.025_253))]">
        <div className="shell py-6">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-glow"><Zap className="size-5 fill-current" /></span>
              <div className="min-w-0">
                <p className="truncate font-heading text-xl font-bold sm:text-2xl">Nexora Earnings</p>
                <p className="truncate text-sm text-muted-foreground">Welcome back, Admin</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Bell className="size-4 text-muted-foreground" />
              <Button variant="ghost" size="sm" onClick={async () => { await supabase.auth.signOut(); await navigate({ to: "/admin/login", replace: true }); }}><LogOut />Sign out</Button>
            </div>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">Manage users, payments and platform settings.</p>
          <nav className="scroll-row mt-5">
            {adminNav.map(([item, path, Icon]) => (
              <Link key={path} to={path} className={`flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2 text-sm transition ${location.pathname === path ? "border-primary/60 bg-primary/15 text-foreground shadow-glow" : "border-border/70 bg-card text-muted-foreground"}`}>
                <Icon className="size-[16px]" />{item}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main>
        <div className={`shell ${section === "payments" ? "space-y-4 py-4" : "space-y-6 py-7"}`}>
          {section !== "dashboard" && (
            <button type="button" onClick={() => { if (typeof window !== "undefined" && window.history.length > 1) window.history.back(); else void navigate({ to: "/admin/dashboard" }); }} className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"><ArrowLeft className="size-4" />Back</button>
          )}
          <div><p className="eyebrow">SECURE OPERATIONS</p><h1 className="mt-2 font-heading text-2xl font-bold capitalize sm:text-3xl">{label}</h1></div>
          {section === "dashboard" && <AdminDashboard />}
          {section === "users" && <AdminUsers />}
          {section === "payments" && <AdminPayments />}
          {section === "withdrawals" && <AdminWithdrawals />}
          {(section === "withdrawal-codes" || section === "nexora-code") && <AdminCodes />}
          {section === "pins" && <AdminPins />}
          {section === "support" && <><AdminLiveChat /><AdminSupport /></>}
          {section === "settings" && <><AdminEarnManager /><AdminPromotions /><AdminCarPlans /><AdminSettings /></>}
          {section === "audit-logs" && <AdminAudit />}
          {section === "notifications" && <AdminNotifications />}
          {section === "video-tutorials" && <AdminVideoTutorials />}
        </div>
      </main>
    </div>
  );
}

function Panel({ children }: { children: React.ReactNode }) {
  return <div className="surface overflow-x-auto">{children}</div>;
}
function Th({ children }: { children: React.ReactNode }) { return <th className="whitespace-nowrap px-5 py-4 text-left">{children}</th>; }
function Td({ children }: { children: React.ReactNode }) { return <td className="whitespace-nowrap px-5 py-4">{children}</td>; }
function Empty({ text }: { text: string }) { return <p className="p-10 text-center text-sm text-muted-foreground">{text}</p>; }

function AdminDashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState<Record<string, number> | null>(null);
  const [pendingOpen, setPendingOpen] = useState(false);
  useEffect(() => { const load = () => { void adminOverview().then((data) => setStats(data as Record<string, number>)).catch(() => toast.error("Unable to load statistics")); }; load(); const timer = setInterval(load, 5000); window.addEventListener("focus", load); return () => { clearInterval(timer); window.removeEventListener("focus", load); }; }, []);
  const cards: [string, string, typeof Users, string, Record<string, string>, boolean?][] = [
    ["Total users", "totalUsers", Users, "/admin/users", { status: "all" }],
    ["Active users", "activeUsers", UserCheck, "/admin/users", { status: "active" }],
    ["Suspended users", "suspendedUsers", UserMinus, "/admin/users", { status: "suspended" }],
    ["Banned users", "bannedUsers", UserX, "/admin/users", { status: "banned" }],
    ["Pending payments", "pendingPayments", FileClock, "/admin/payments", { status: "pending" }],
    ["Approved payments", "approvedPayments", CircleCheck, "/admin/payments", { status: "approved" }],
    ["Rejected payments", "rejectedPayments", CircleX, "/admin/payments", { status: "rejected" }],
    ["Pending withdrawals", "pendingWithdrawals", WalletCards, "/admin/withdrawals", { status: "pending" }],
    ["Approved withdrawals", "approvedWithdrawals", BadgeCheck, "/admin/withdrawals", { status: "approved" }],
    ["Rejected withdrawals", "rejectedWithdrawals", Ban, "/admin/withdrawals", { status: "rejected" }],
    ["Total wallet balance", "totalWalletBalance", CircleDollarSign, "/admin/users", { status: "all" }, true],
    ["Total admins", "totalAdmins", ShieldCheck, "/admin/users", { status: "all" }],
  ];
  return (
    <><div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
      {cards.map(([label, key, Icon, path, search, isMoney]) => (
        <button
          type="button"
          key={key}
          onClick={() => key === "pendingPayments" ? setPendingOpen(true) : void navigate({ to: path, search } as any)}
          className="rounded-2xl border border-primary/25 bg-[linear-gradient(150deg,oklch(0.155_0.045_257),oklch(0.105_0.025_253))] p-4 text-left shadow-glow transition hover:border-primary/60 hover:brightness-110 active:scale-[0.98]"
        >
          <div className="flex items-center gap-2">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary"><Icon className="size-4" /></span>
            <p className="min-w-0 truncate text-xs text-muted-foreground">{label}</p>
          </div>
          <p className="mt-3 font-heading text-xl font-bold sm:text-2xl">{stats ? (isMoney ? money(stats[key] ?? 0) : stats[key] ?? 0) : "—"}</p>
          <p className="mt-1 flex items-center gap-1 text-[11px] text-primary">View <ArrowRight className="size-3" /></p>
        </button>
      ))}
    </div>
    <Dialog open={pendingOpen} onOpenChange={setPendingOpen}><DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl"><DialogHeader><DialogTitle>Pending Payments</DialogTitle><DialogDescription>Review member payments and uploaded receipts.</DialogDescription></DialogHeader><AdminPins purchasesOnly /><Button asChild variant="outline"><Link to="/admin/payments" search={{ status: "pending" }}>View all payments <ArrowRight /></Link></Button></DialogContent></Dialog></>
  );
}


function AdminUsers() {
  const location = useLocation();
  const initialStatus = String((location.search as any)?.status ?? "all");
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [detail, setDetail] = useState<any | null>(null);
  const [adjustDirection, setAdjustDirection] = useState<"increase" | "reduce">("increase");
  const openAdjust = async (userId: string, direction: "increase" | "reduce") => {
    setAdjustDirection(direction);
    try { setDetail(await adminUserDetail({ data: { userId } })); } catch { toast.error("Unable to load member"); }
  };
  const load = useCallback(async (term: string) => {
    try { setRows(await adminListUsers({ data: { search: term } }) as any[]); } catch { toast.error("Unable to load members"); }
  }, []);
  useEffect(() => { void load(search); const timer = setInterval(() => void load(search), 5000); const onFocus = () => void load(search); window.addEventListener("focus", onFocus); return () => { clearInterval(timer); window.removeEventListener("focus", onFocus); }; }, [load, search]);
  const setStatus = async (userId: string, status: "active" | "suspended" | "banned") => {
    try { await adminSetUserStatus({ data: { userId, status } }); toast.success("Member updated"); await load(search); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Update failed"); }
  };
  const visible = statusFilter === "all" ? rows : rows.filter((row) => row.account_status === statusFilter);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">{["all", "active", "suspended", "banned"].map((item) => <Button key={item} size="sm" variant={statusFilter === item ? "default" : "outline"} onClick={() => setStatusFilter(item)} className="capitalize">{item}</Button>)}</div>
      <div className="flex gap-3"><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, phone or country" className="h-11 sm:max-w-sm" /><Button onClick={() => void load(search)}>Search</Button></div>

      <Panel>
        <table className="w-full min-w-[900px] text-sm">
          <thead className="border-b border-border/70 text-xs uppercase tracking-wider text-muted-foreground"><tr><Th>Member</Th><Th>Phone</Th><Th>Country</Th><Th>Currency</Th><Th>Balance</Th><Th>Status</Th><Th>Actions</Th></tr></thead>
          <tbody className="divide-y divide-border/70">
            {visible.map((row) => (
              <tr key={row.id}>
                <Td>{row.first_name || "—"}</Td>
                <Td>{row.phone || "—"}</Td>
                <Td>{row.country || "—"}{row.dial_code ? ` (${row.dial_code})` : ""}</Td>
                <Td><span className="chip">{row.currency || "NGN"}</span></Td>
                <Td>
                  <div className="flex items-center gap-1.5">
                    <span>{money(row.available_balance)}</span>
                    <Button size="sm" variant="outline" className="size-6 p-0" title="Increase balance" onClick={() => void openAdjust(row.id, "increase")}><Plus className="size-3" /></Button>
                    <Button size="sm" variant="outline" className="size-6 p-0" title="Decrease balance" onClick={() => void openAdjust(row.id, "reduce")}><Minus className="size-3" /></Button>
                  </div>
                </Td>
                <Td><span className="chip capitalize">{row.account_status}</span></Td>
                <Td>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={async () => setDetail(await adminUserDetail({ data: { userId: row.id } }))}>View</Button>
                    <Button size="sm" variant="outline" onClick={() => void setStatus(row.id, row.account_status === "suspended" ? "active" : "suspended")}>{row.account_status === "suspended" ? "Unsuspend" : "Suspend"}</Button>
                    <Button size="sm" variant="outline" onClick={() => void setStatus(row.id, row.account_status === "banned" ? "active" : "banned")}>{row.account_status === "banned" ? "Unban" : "Ban"}</Button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && <Empty text="No members match this view." />}
      </Panel>
      {detail && (
        <div className="surface space-y-4 p-6">
          <div className="flex items-center justify-between"><h2 className="font-heading text-xl font-semibold">{detail.profile?.first_name || "Member"}</h2><Button variant="ghost" onClick={() => setDetail(null)}>Close</Button></div>
          <p className="text-sm text-muted-foreground">Available {money(detail.wallet?.available_balance)} · Withdrawable {money(detail.wallet?.withdrawable_balance)} · Status {detail.profile?.account_status}</p>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className={`chip ${detail.eligibility?.codePaymentApproved ? "text-success" : detail.eligibility?.codePaymentPending ? "text-warning" : "text-muted-foreground"}`}>Code payment: {detail.eligibility?.codePaymentApproved ? "Approved" : detail.eligibility?.codePaymentPending ? "Pending" : "Not paid"}</span>
            <span className={`chip ${detail.eligibility?.orderPaymentApproved ? "text-success" : detail.eligibility?.orderPaymentPending ? "text-warning" : "text-muted-foreground"}`}>Order payment: {detail.eligibility?.orderPaymentApproved ? "Approved" : detail.eligibility?.orderPaymentPending ? "Pending" : "Not ordered"}</span>
            <span className={`chip ${detail.eligibility?.withdrawalEnabled ? "text-success" : "text-warning"}`}>Withdrawals: {detail.eligibility?.withdrawalEnabled ? "Enabled" : "Locked"}</span>
            <span className="chip capitalize">Last withdrawal: {detail.latestWithdrawal?.status?.replaceAll("_", " ") ?? "None"}</span>
          </div>
          <AdjustBalanceCard
            key={`${detail.profile?.id}-${adjustDirection}`}
            userId={detail.profile?.id}
            memberName={detail.profile?.first_name || "Member"}
            currentBalance={Number(detail.wallet?.available_balance ?? 0)}
            initialDirection={adjustDirection}
            onDone={async () => {
              setDetail(await adminUserDetail({ data: { userId: detail.profile?.id } }));
              await load(search);
            }}
          />
          <div className="divide-y divide-border/70">
            {(detail.transactions ?? []).map((item: any) => (
              <div key={item.id} className="flex justify-between py-3 text-sm"><span>{item.description}</span><span className="font-medium">{money(item.amount)}</span></div>
            ))}
            {!detail.transactions?.length && <p className="py-4 text-sm text-muted-foreground">No transactions yet.</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function AdjustBalanceCard({ userId, memberName, currentBalance, initialDirection = "increase", onDone }: { userId: string; memberName: string; currentBalance: number; initialDirection?: "increase" | "reduce"; onDone: () => Promise<void> }) {
  const [amount, setAmount] = useState("");
  const [direction, setDirection] = useState<"increase" | "reduce">(initialDirection);
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const parsed = Number(amount);
  const valid = Number.isFinite(parsed) && parsed > 0 && reason.trim().length >= 3;
  const signed = direction === "increase" ? parsed : -parsed;
  const resulting = Math.round((currentBalance + signed) * 100) / 100;

  const apply = async () => {
    setBusy(true);
    try {
      await adminAdjustBalance({ data: { userId, amount: signed, reason: reason.trim() } });
      toast.success(`Balance ${direction === "increase" ? "increased" : "reduced"} by ${money(parsed)}`);
      setAmount(""); setReason(""); setConfirming(false);
      await onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Adjustment failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-border/70 bg-secondary/40 p-4 space-y-3">
      <h3 className="font-heading text-sm font-semibold">Adjust Balance</h3>
      {!confirming ? (
        <>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={direction === "increase" ? "default" : "outline"} onClick={() => setDirection("increase")}>Increase</Button>
            <Button size="sm" variant={direction === "reduce" ? "default" : "outline"} onClick={() => setDirection("reduce")}>Reduce</Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input type="number" min="1" value={amount} onChange={(e) => { setAmount(e.target.value); }} placeholder="Amount (₦)" className="h-11" />
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason / note (required)" className="h-11" />
          </div>
          {direction === "reduce" && valid && resulting < 0 && <p className="text-xs text-destructive">This reduction is larger than the member's balance.</p>}
          <Button size="sm" disabled={!valid || (direction === "reduce" && resulting < 0)} onClick={() => setConfirming(true)}>Review adjustment</Button>
        </>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1 rounded-lg border border-border/70 p-3 text-xs text-muted-foreground">
            <div className="flex justify-between"><span>Member</span><span className="font-semibold text-foreground">{memberName}</span></div>
            <div className="flex justify-between"><span>Current balance</span><span className="font-semibold text-foreground">{money(currentBalance)}</span></div>
            <div className="flex justify-between"><span>{direction === "increase" ? "Increase by" : "Reduce by"}</span><span className="font-semibold text-foreground">{money(parsed)}</span></div>
            <div className="flex justify-between"><span>New balance</span><span className="font-semibold text-foreground">{money(resulting)}</span></div>
            <div className="flex justify-between"><span>Reason</span><span className="font-semibold text-foreground">{reason.trim()}</span></div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" className="flex-1" disabled={busy} onClick={() => setConfirming(false)}>Cancel</Button>
            <Button size="sm" className="flex-1" disabled={busy} onClick={() => void apply()}>{busy ? "Applying…" : "Confirm adjustment"}</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminPayments() {
  const location = useLocation();
  const [rows, setRows] = useState<any[]>([]);
  // A deep-linked payment must stay visible even after it was reviewed, so show every status for it.
  const [filter, setFilter] = useState((location.search as any)?.payment ? "all" : String((location.search as any)?.status ?? "pending"));
  const [reason, setReason] = useState<Record<string, string>>({});
  const [viewer, setViewer] = useState<{ row: any; url: string } | null>(null);
  const [reviewingId, setReviewingId] = useState("");
  const load = useCallback(async (status: string) => {
    try { setRows(await adminListPayments({ data: { status } }) as any[]); } catch { toast.error("Unable to load payments"); }
  }, []);
  useEffect(() => { void load(filter); const timer = setInterval(() => void load(filter), 8000); return () => clearInterval(timer); }, [filter, load]);
  const [confirm, setConfirm] = useState<{ row: any; decision: "approved" | "rejected" } | null>(null);
  const [verified, setVerified] = useState(false);
  const doReview = async (row: any, decision: "approved" | "rejected") => {
    const id = row.id;
    if (reviewingId) return;
    setReviewingId(id);
    try {
      if (decision === "rejected" && row.status === "approved") {
        await adminReversePayment({ data: { paymentId: id, reason: reason[id] } });
      } else {
        await adminReviewPayment({ data: { paymentId: id, decision, reason: reason[id] } });
      }
      toast.success(`Payment ${decision}`);
      setViewer(null);
      await load(filter);
    }
    catch (error) { toast.error(error instanceof Error ? error.message : "Review failed"); }
    finally { setReviewingId(""); }
  };
  const review = (id: string, decision: "approved" | "rejected") => {
    const row = rows.find((r) => r.id === id) ?? viewer?.row;
    if (row) { setVerified(false); setConfirm({ row, decision }); }
  };
  const openReceipt = useCallback(async (row: any) => {
    try { const { url } = await getReceiptUrl({ data: { path: row.receipt_path } }); setViewer({ row, url }); }
    catch { toast.error("Unable to open the receipt"); }
  }, []);
  // Deep link from a push notification: open that exact payment for review.
  const deepLinkId = String((location.search as any)?.payment ?? "");
  const [opened, setOpened] = useState("");
  useEffect(() => {
    if (!deepLinkId || opened === deepLinkId) return;
    const target = rows.find((row) => row.id === deepLinkId);
    if (!target) return;
    setOpened(deepLinkId);
    if (target.receipt_path) void openReceipt(target);
  }, [deepLinkId, rows, opened, openReceipt]);
  return (
    <div className="space-y-3">
      <AdminPins purchasesOnly />
      <h2 className="border-t border-border pt-4 font-heading text-lg font-semibold">Order & other payments</h2>
      <div className="flex flex-wrap gap-2">{["pending", "approved", "rejected", "all"].map((item) => <Button key={item} size="sm" variant={filter === item ? "default" : "outline"} onClick={() => setFilter(item)} className="capitalize">{item}</Button>)}</div>
      <div className="grid gap-3">
            {rows.map((row) => (
              <div key={row.id} className="surface flex flex-col gap-3 p-3">
                <AdminPaymentReceipt path={row.receipt_path} onOpen={() => void openReceipt(row)} />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words font-heading text-base font-semibold">{row.member?.full_name || row.member?.first_name || "Unnamed member"}</p>
                      <p className="text-xs text-muted-foreground">{row.kind === "withdrawal_fee" ? "Withdrawal approval fee" : (row.plan_name ?? (row.kind === "deposit" ? "Nexora Code payment" : "Car plan"))}</p>
                    </div>
                    <span className="chip capitalize">{row.status}</span>
                  </div>
                  <dl className="grid gap-x-3 gap-y-1 text-xs leading-5 sm:grid-cols-2">
                    <div className="flex gap-2"><dt className="text-muted-foreground">Phone:</dt><dd className="break-all font-medium">{row.member?.phone || "—"}</dd></div>
                    <div className="flex gap-2"><dt className="text-muted-foreground">Email:</dt><dd className="break-all font-medium">{row.member?.email || "—"}</dd></div>
                    <div className="flex gap-2"><dt className="text-muted-foreground">Amount:</dt><dd className="font-semibold text-primary">{money(row.amount)}</dd></div>
                    <div className="flex gap-2"><dt className="text-muted-foreground">Reference:</dt><dd className="break-all font-medium">{row.reference}</dd></div>
                    <div className="flex gap-2"><dt className="text-muted-foreground">Submitted:</dt><dd>{new Date(row.created_at).toLocaleString()}</dd></div>
                    {Number(row.reward_amount) > 0 && <div className="flex gap-2"><dt className="text-muted-foreground">Reward:</dt><dd>{money(row.reward_amount)}</dd></div>}
                  </dl>
                  {row.status !== "rejected" && (
                    <div className="flex flex-col gap-2 pt-1">
                      <Input value={reason[row.id] ?? ""} onChange={(event) => setReason({ ...reason, [row.id]: event.target.value })} placeholder="Rejection reason (shown to member)" className="h-10" />
                      <div className="flex gap-2">
                        {row.status === "pending" && <Button className="h-11 flex-1" disabled={reviewingId === row.id} onClick={() => void review(row.id, "approved")}><CircleCheck /> {reviewingId === row.id ? "Saving…" : "Approve"}</Button>}
                        <Button variant="destructive" className="h-11 flex-1" disabled={reviewingId === row.id} onClick={() => void review(row.id, "rejected")}><CircleX /> Reject</Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
      </div>
      {!rows.length && <Panel><Empty text="No payments in this view." /></Panel>}
      {viewer && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/85 p-4 backdrop-blur" onClick={() => setViewer(null)}>
          <div className="surface max-h-[90vh] w-full max-w-xl overflow-y-auto p-5" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="truncate font-heading text-lg font-semibold">{viewer.row.member?.first_name || "Member"} · {money(viewer.row.amount)}</h2>
                <p className="truncate text-xs text-muted-foreground">{viewer.row.reference} · <span className="capitalize">{viewer.row.status}</span></p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setViewer(null)}>Close</Button>
            </div>
            <img src={viewer.url} alt="Payment receipt uploaded by the member" className="mt-4 w-full rounded-2xl border border-border/70 bg-card object-contain" />
            <a href={viewer.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs text-primary underline">Open the file in a new tab</a>
            {viewer.row.status !== "rejected" && (
              <div className="mt-4 space-y-3">
                <Input value={reason[viewer.row.id] ?? ""} onChange={(event) => setReason({ ...reason, [viewer.row.id]: event.target.value })} placeholder="Rejection reason (shown to the member)" className="h-11" />
                <div className="flex gap-2">
                  {viewer.row.status === "pending" && <Button className="flex-1" disabled={reviewingId === viewer.row.id} onClick={() => void review(viewer.row.id, "approved")}>{reviewingId === viewer.row.id ? "Saving…" : "Approve payment"}</Button>}
                  <Button className="flex-1" variant="outline" disabled={reviewingId === viewer.row.id} onClick={() => void review(viewer.row.id, "rejected")}>Reject payment</Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {confirm && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-background/85 p-4 backdrop-blur" onClick={() => setConfirm(null)}>
          <div className="surface w-full max-w-md space-y-4 p-5" onClick={(e) => e.stopPropagation()}>
            <h2 className="font-heading text-lg font-semibold">{confirm.decision === "approved" ? "Approve this payment?" : "Reject this payment?"}</h2>
            {confirm.decision === "rejected" && confirm.row.status === "approved" && <p className="text-sm text-muted-foreground">This payment is currently approved. Rejecting it will reverse the approval and update the user’s payment status.</p>}
            <div className="rounded-xl border border-border/70 bg-secondary/50 p-3 text-sm">
              <p className="font-semibold">{confirm.row.member?.full_name || "Unnamed member"}</p>
              <p><span className="text-muted-foreground">Phone:</span> {confirm.row.member?.phone || "—"}</p>
              <p className="break-all"><span className="text-muted-foreground">Email:</span> {confirm.row.member?.email || "—"}</p>
              <p><span className="text-muted-foreground">Amount:</span> {money(confirm.row.amount)} · {confirm.row.reference}</p>
            </div>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={verified} onChange={(e) => setVerified(e.target.checked)} /><span>I have verified this member’s phone number and email address.</span></label>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setConfirm(null)}>Cancel</Button>
              <Button className="flex-1" disabled={!verified} onClick={() => { const c = confirm; setConfirm(null); void doReview(c.row, c.decision); }}>{confirm.decision === "rejected" ? "Confirm Reject" : "Confirm Approve"}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminWithdrawals() {
  const location = useLocation();
  const [rows, setRows] = useState<any[]>([]);
  const [filter, setFilter] = useState(String((location.search as any)?.status ?? "all"));
  const [note, setNote] = useState<Record<string, string>>({});
  const load = useCallback(async () => { try { setRows(await adminListWithdrawals() as any[]); } catch { toast.error("Unable to load withdrawals"); } }, []);
  useEffect(() => { void load(); }, [load]);
  const [busyId, setBusyId] = useState("");
  const [confirm, setConfirm] = useState<{ row: any; status: "approved" | "rejected" | "under_review" } | null>(null);
  const [paidExternally, setPaidExternally] = useState(false);
  const review = async (id: string, status: "approved" | "rejected" | "under_review") => {
    if (busyId) return;
    setBusyId(id);
    try { await adminReviewWithdrawal({ data: { withdrawalId: id, status, note: note[id] } }); toast.success("Withdrawal updated"); await load(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Update failed"); }
    finally { setBusyId(""); }
  };
  const reverse = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    try {
      const result = await adminReverseWithdrawal({ data: { withdrawalId: id, reason: note[id], paidExternally } });
      toast.success(result?.refunded ? "Withdrawal rejected and amount returned to member" : "Withdrawal marked rejected — use Adjust Balance if needed");
      await load();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Reversal failed"); }
    finally { setBusyId(""); }
  };
  const isSuccessful = (s: string) => s === "approved" || s === "completed";
  const runConfirm = async () => {
    if (!confirm) return;
    const { row, status } = confirm;
    setConfirm(null);
    if (status === "rejected" && isSuccessful(row.status)) await reverse(row.id);
    else await review(row.id, status);
  };

  const visible = filter === "all" ? rows : rows.filter((row) => row.status === filter);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">{["all", "pending", "under_review", "approved", "rejected"].map((item) => <Button key={item} size="sm" variant={filter === item ? "default" : "outline"} onClick={() => setFilter(item)} className="capitalize">{item === "approved" ? "successful" : item.replaceAll("_", " ")}</Button>)}</div>
      <Panel>
        <table className="w-full min-w-[980px] text-sm">
          <thead className="border-b border-border/70 text-xs uppercase tracking-wider text-muted-foreground"><tr><Th>Member</Th><Th>Reference</Th><Th>Amount</Th><Th>Verified account</Th><Th>Date</Th><Th>Status</Th><Th>Review</Th></tr></thead>
          <tbody className="divide-y divide-border/70">
            {visible.map((row) => (
              <tr key={row.id}>
                <Td><div className="font-medium">{row.member_name}</div><div className="text-xs text-muted-foreground">{row.member_email}</div></Td>
                <Td>{row.reference}</Td>
                <Td>{money(row.amount)} <span className="text-xs text-muted-foreground">{row.currency}</span></Td>
                <Td>
                  <div className="font-medium">{row.account_name || "—"}</div>
                  <div className="text-xs text-muted-foreground">{row.bank_name} · ••••••{row.account_number_last4}{row.account_verified ? " · verified" : ""}</div>
                </Td>
                <Td><span className="text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString()}</span></Td>
                <Td><span className="chip capitalize">{isSuccessful(row.status) ? "Successful" : String(row.status).replaceAll("_", " ")}</span></Td>
                <Td>
                  {row.status !== "rejected" && (
                    <div className="flex items-center gap-2">
                      <Input value={note[row.id] ?? ""} onChange={(event) => setNote({ ...note, [row.id]: event.target.value })} placeholder="Note or reason" className="h-9 w-44" />
                      {!isSuccessful(row.status) && <Button size="sm" disabled={busyId === row.id} onClick={() => setConfirm({ row, status: "approved" })}>{busyId === row.id ? "Saving…" : "Approve"}</Button>}
                      {row.status === "pending" && <Button size="sm" variant="outline" disabled={busyId === row.id} onClick={() => setConfirm({ row, status: "under_review" })}>Under review</Button>}
                      <Button size="sm" variant="outline" disabled={busyId === row.id} onClick={() => { setPaidExternally(false); setConfirm({ row, status: "rejected" }); }}>Reject</Button>
                    </div>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && <Empty text="No withdrawal requests in this view." />}
      </Panel>
      {confirm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/85 p-4 backdrop-blur" onClick={() => setConfirm(null)}>
          <div className="surface w-full max-w-md space-y-4 p-5" onClick={(e) => e.stopPropagation()}>
            {confirm.status === "rejected" && isSuccessful(confirm.row.status) ? (
              <>
                <h2 className="font-heading text-lg font-semibold">Reject this withdrawal?</h2>
                <p className="text-sm text-muted-foreground">This withdrawal is currently marked as successful. Rejecting it will reverse the withdrawal status and update the user’s balance accordingly.</p>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1" checked={paidExternally} onChange={(e) => setPaidExternally(e.target.checked)} />
                  <span>The money was already paid to the member’s bank account. Do not return it to their website balance (handle with Adjust Balance instead).</span>
                </label>
              </>
            ) : (
              <>
                <h2 className="font-heading text-lg font-semibold">{confirm.status === "approved" ? "Approve this withdrawal?" : confirm.status === "rejected" ? "Reject this withdrawal?" : "Mark as under review?"}</h2>
                <p className="text-sm text-muted-foreground">{money(confirm.row.amount)} · {confirm.row.reference} · {confirm.row.member_name}</p>
              </>
            )}
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setConfirm(null)}>Cancel</Button>
              <Button className="flex-1" onClick={() => void runConfirm()}>{confirm.status === "rejected" ? "Confirm Reject" : "Confirm"}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


const emptyCode = { id: "", code: "", label: "Nexora code", price: "0", active: true, description: "", expiresAt: "", maximumUses: "" };

function AdminCodes() {
  const [rows, setRows] = useState<any[]>([]);
  const [form, setForm] = useState({ ...emptyCode });
  const load = useCallback(async () => { try { setRows(await adminListCodes() as any[]); } catch { toast.error("Unable to load codes"); } }, []);
  useEffect(() => { void load(); }, [load]);
  const payload = (source: typeof form) => ({
    code: source.code,
    label: source.label,
    price: Number(source.price),
    active: source.active,
    status: "available" as const,
    description: source.description,
    expiresAt: source.expiresAt || null,
    maximumUses: source.maximumUses ? Number(source.maximumUses) : null,
  });
  const save = async () => {
    try {
      await adminSaveCode({ data: { ...(form.id ? { id: form.id } : {}), ...payload(form) } });
      toast.success("Code saved");
      setForm({ ...emptyCode });
      await load();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Save failed"); }
  };
  const editRow = (row: any) => ({ id: row.id, code: row.code, label: row.label, price: String(row.price), active: row.active, description: row.description ?? "", expiresAt: row.expires_at ? String(row.expires_at).slice(0, 10) : "", maximumUses: row.maximum_uses ? String(row.maximum_uses) : "" });
  return (
    <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
      <div className="surface space-y-4 p-6">
        <h2 className="font-heading text-xl font-semibold">{form.id ? "Edit Nexora code" : "Add Nexora code"}</h2>
        <div><label className="field-label">Code name</label><Input value={form.label} onChange={(event) => setForm({ ...form, label: event.target.value })} placeholder="Nexora code" /></div>
        <div><label className="field-label">Code</label><Input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} placeholder="NEXORA50" /></div>
        <div><label className="field-label">Price shown to members</label><Input value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value.replace(/\D/g, "") })} /></div>
        <div><label className="field-label">Description (what the member receives)</label><Textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="field-label">Expiry date</label><Input type="date" value={form.expiresAt} onChange={(event) => setForm({ ...form, expiresAt: event.target.value })} /></div>
          <div><label className="field-label">Maximum uses</label><Input value={form.maximumUses} onChange={(event) => setForm({ ...form, maximumUses: event.target.value.replace(/\D/g, "") })} placeholder="Unlimited" /></div>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })} />Active</label>
        <p className="text-xs leading-5 text-muted-foreground">Code prices and what the member receives are always shown before purchase. A paid code is never a hidden requirement to release money.</p>
        <div className="flex gap-2"><Button onClick={save}>Save code</Button>{form.id && <Button variant="outline" onClick={() => setForm({ ...emptyCode })}>New code</Button>}</div>
      </div>
      <Panel>
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-border/70 text-xs uppercase tracking-wider text-muted-foreground"><tr><Th>Code name</Th><Th>Code</Th><Th>Price</Th><Th>Status</Th><Th>Expiry</Th><Th>Max uses</Th><Th>{""}</Th></tr></thead>
          <tbody className="divide-y divide-border/70">
            {rows.map((row) => (
              <tr key={row.id}>
                <Td>{row.label}</Td>
                <Td>{row.code}</Td>
                <Td>{money(row.price)}</Td>
                <Td><span className="chip capitalize">{row.active ? row.status : "inactive"}</span></Td>
                <Td>{row.expires_at ? new Date(row.expires_at).toLocaleDateString() : "—"}</Td>
                <Td>{row.maximum_uses ?? "—"}</Td>
                <Td>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setForm(editRow(row))}>Edit</Button>
                    <Button size="sm" variant="outline" onClick={async () => { await adminSaveCode({ data: { ...payload(editRow(row)), id: row.id, active: !row.active, status: row.status } }); await load(); }}>{row.active ? "Deactivate" : "Activate"}</Button>
                    <Button size="sm" variant="outline" onClick={async () => { await adminDeleteCode({ data: { id: row.id } }); await load(); }}>Delete</Button>
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <Empty text="No Nexora codes created yet." />}
      </Panel>
    </div>
  );
}

function AdminSupport() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { void adminListSupport().then((data) => setRows(data as any[])).catch(() => toast.error("Unable to load tickets")); }, []);
  return (
    <Panel>
      <div className="divide-y divide-border/70">
        {rows.map((row) => (
          <div key={row.id} className="p-5"><p className="font-medium">{row.subject}</p><p className="mt-1 text-sm text-muted-foreground">{row.message}</p><p className="mt-2 text-xs capitalize text-muted-foreground">{row.status} · {new Date(row.created_at).toLocaleString()}</p></div>
        ))}
      </div>
      {!rows.length && <Empty text="No support tickets yet." />}
    </Panel>
  );
}

function AdminSettings() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [methods, setMethods] = useState<any[]>([]);
  const [method, setMethod] = useState({ id: "", name: "Bank Transfer", bankName: "", accountName: "", accountNumber: "", instructions: "", active: true });
  const load = useCallback(async () => {
    try {
      const data = await adminGetSettings();
      setSettings(data.settings as Record<string, string>);
      setMethods(data.methods as any[]);
      const first = (data.methods as any[])[0];
      if (first) setMethod({ id: first.id, name: first.name, bankName: first.bank_name ?? "", accountName: first.account_name ?? "", accountNumber: first.account_number ?? "", instructions: first.instructions ?? "", active: first.active });
    } catch { toast.error("Unable to load settings"); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const [saving, setSaving] = useState("");
  const value = (key: string, fallback = "") => settings[key] ?? fallback;
  const saveSettings = async (scope: string, entries: Record<string, string | number>) => {
    setSaving(scope);
    try { await adminSaveSettings({ data: { entries } }); toast.success("Saved"); await load(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Save failed"); }
    finally { setSaving(""); }
  };
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="surface space-y-4 p-6">
        <h2 className="font-heading text-xl font-semibold">Withdrawal & deposit</h2>
        <div><label className="field-label">Minimum withdrawal balance</label><Input value={value("withdrawal_threshold", "5000")} onChange={(event) => setSettings({ ...settings, withdrawal_threshold: event.target.value.replace(/\D/g, "") })} /></div>
        <div><label className="field-label">Minimum withdrawal amount</label><Input value={value("minimum_withdrawal", "20000")} onChange={(event) => setSettings({ ...settings, minimum_withdrawal: event.target.value.replace(/\D/g, "") })} /></div>
        <div><label className="field-label">Nexora code price (shown to members)</label><Input value={value("deposit_fixed_amount", "6200")} onChange={(event) => setSettings({ ...settings, deposit_fixed_amount: event.target.value.replace(/\D/g, "") })} /></div>
        <div><label className="field-label">Withdrawal approval fee</label><Input value={value("withdrawal_fee_amount", "25000")} onChange={(event) => setSettings({ ...settings, withdrawal_fee_amount: event.target.value.replace(/\D/g, "") })} /><p className="mt-1.5 text-xs text-muted-foreground">Shown to members on the pending withdrawal page. The account number they pay to is the payment account below.</p></div>
        <div><label className="field-label">USDT TRC20 wallet address (non-Nigeria members)</label><Input value={value("usdt_trc20_address")} onChange={(event) => setSettings({ ...settings, usdt_trc20_address: event.target.value })} placeholder="T..." /></div>
        <p className="text-xs text-muted-foreground">Each member sees prices in the currency saved on their account (from their signup phone country code). Conversion uses live daily exchange rates, refreshed automatically.</p>
        <Button disabled={saving === "limits"} onClick={() => void saveSettings("limits", { withdrawal_threshold: Number(value("withdrawal_threshold", "5000")), minimum_withdrawal: Number(value("minimum_withdrawal", "20000")), deposit_fixed_amount: Number(value("deposit_fixed_amount", "6200")), withdrawal_fee_amount: Number(value("withdrawal_fee_amount", "25000")), usdt_trc20_address: value("usdt_trc20_address") })}>{saving === "limits" ? "Saving…" : "Save settings"}</Button>
      </div>
      <div className="surface space-y-4 p-6">
        <h2 className="font-heading text-xl font-semibold">Support details</h2>
        <div><label className="field-label">Support email</label><Input value={value("support_email")} onChange={(event) => setSettings({ ...settings, support_email: event.target.value })} /></div>
        <div><label className="field-label">WhatsApp link</label><Input value={value("support_whatsapp")} onChange={(event) => setSettings({ ...settings, support_whatsapp: event.target.value })} /></div>
        <div><label className="field-label">Telegram link</label><Input value={value("support_telegram")} onChange={(event) => setSettings({ ...settings, support_telegram: event.target.value })} /></div>
        <div><label className="field-label">Channel link</label><Input value={value("support_channel")} onChange={(event) => setSettings({ ...settings, support_channel: event.target.value })} /></div>
        <div><label className="field-label">Phone</label><Input value={value("support_phone")} onChange={(event) => setSettings({ ...settings, support_phone: event.target.value })} /></div>
        <div><label className="field-label">Support message</label><Textarea value={value("support_message")} onChange={(event) => setSettings({ ...settings, support_message: event.target.value })} /></div>
        <Button disabled={saving === "support"} onClick={() => void saveSettings("support", { support_email: value("support_email"), support_whatsapp: value("support_whatsapp"), support_telegram: value("support_telegram"), support_channel: value("support_channel"), support_phone: value("support_phone"), support_message: value("support_message") })}>{saving === "support" ? "Saving…" : "Save support details"}</Button>
      </div>
      <div className="surface space-y-4 p-6 lg:col-span-2">
        <h2 className="font-heading text-xl font-semibold">Payment account</h2>
        <p className="text-sm text-muted-foreground">These details are shown to members on the Buy PIN and car plan payment screens.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="field-label">Method name</label><Input value={method.name} onChange={(event) => setMethod({ ...method, name: event.target.value })} /></div>
          <div><label className="field-label">Bank name</label><Input value={method.bankName} onChange={(event) => setMethod({ ...method, bankName: event.target.value })} /></div>
          <div><label className="field-label">Account name</label><Input value={method.accountName} onChange={(event) => setMethod({ ...method, accountName: event.target.value })} /></div>
          <div><label className="field-label">Account number</label><Input value={method.accountNumber} onChange={(event) => setMethod({ ...method, accountNumber: event.target.value })} /></div>
        </div>
        <div><label className="field-label">Instructions</label><Textarea value={method.instructions} onChange={(event) => setMethod({ ...method, instructions: event.target.value })} /></div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={method.active} onChange={(event) => setMethod({ ...method, active: event.target.checked })} />Active</label>
        <div className="flex flex-wrap gap-2">
          <Button onClick={async () => { try { await adminSavePaymentMethod({ data: { ...(method.id ? { id: method.id } : {}), name: method.name, bankName: method.bankName, accountName: method.accountName, accountNumber: method.accountNumber, instructions: method.instructions, active: method.active } }); toast.success("Payment account saved"); await load(); } catch (error) { toast.error(error instanceof Error ? error.message : "Save failed"); } }}>Save payment account</Button>
          <Button variant="outline" onClick={() => setMethod({ id: "", name: "Bank Transfer", bankName: "", accountName: "", accountNumber: "", instructions: "", active: true })}>New account</Button>
        </div>
        <div className="divide-y divide-border/70 pt-2">
          {methods.map((item) => (
            <button type="button" key={item.id} className="flex w-full justify-between py-3 text-left text-sm" onClick={() => setMethod({ id: item.id, name: item.name, bankName: item.bank_name ?? "", accountName: item.account_name ?? "", accountNumber: item.account_number ?? "", instructions: item.instructions ?? "", active: item.active })}>
              <span>{item.name} · {item.bank_name}</span><span className="chip">{item.active ? "Active" : "Inactive"}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function AdminAudit() {
  const [rows, setRows] = useState<any[]>([]);
  useEffect(() => { void adminListAudit().then((data) => setRows(data as any[])).catch(() => toast.error("Unable to load audit logs")); }, []);
  return (
    <Panel>
      <table className="w-full min-w-[820px] text-sm">
        <thead className="border-b border-border/70 text-xs uppercase tracking-wider text-muted-foreground"><tr><Th>Action</Th><Th>Target</Th><Th>Reason</Th><Th>Date</Th></tr></thead>
        <tbody className="divide-y divide-border/70">
          {rows.map((row) => (
            <tr key={row.id}><Td>{String(row.action).replaceAll("_", " ")}</Td><Td>{row.target ?? "—"}</Td><Td>{row.reason ?? "—"}</Td><Td>{new Date(row.created_at).toLocaleString()}</Td></tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <Empty text="No admin actions recorded yet." />}
    </Panel>
  );
}

const prefLabels: Array<[keyof NotificationPrefs, string, string]> = [
  ["new_payment", "New payment or deposit", "A member submits a payment receipt for review."],
  ["new_withdrawal", "New withdrawal request", "A member requests a payout with a valid Nexora code."],
  ["new_registration", "New user registration", "Someone creates a Nexora Earnings account."],
  ["system_alert", "Important system alerts", "Platform issues and security notices."],
];

type NotificationPrefs = { new_payment: boolean; new_withdrawal: boolean; new_registration: boolean; system_alert: boolean };

function AdminNotifications() {
  const [devices, setDevices] = useState<any[]>([]);
  const [emailLogs, setEmailLogs] = useState<any[]>([]);
  const [prefs, setPrefs] = useState<NotificationPrefs>({ new_payment: true, new_withdrawal: true, new_registration: true, system_alert: true });
  const [busy, setBusy] = useState(false);
  const [installed, setInstalled] = useState(true);
  const [ios, setIos] = useState(false);
  const [permission, setPermission] = useState<string>("default");

  const refresh = useCallback(async () => {
    try {
      const [deviceRows, saved] = await Promise.all([listPushDevices(), getNotificationPrefs()]);
      setDevices(deviceRows as any[]);
      setPrefs(saved as NotificationPrefs);
      try { setEmailLogs(await adminListEmailLogs() as any[]); } catch { /* log view is optional */ }
    } catch { toast.error("Unable to load your notification settings"); }
  }, []);

  useEffect(() => {
    setInstalled(isHomeScreenApp());
    setIos(isIos());
    setPermission(permissionState());
    void refresh();
  }, [refresh]);

  const enable = async () => {
    setBusy(true);
    try {
      const { publicKey } = await getPushPublicKey();
      const registration = await registerAdminPush(publicKey);
      await savePushSubscription({ data: registration });
      setPermission(permissionState());
      await refresh();
      await sendTestPush();
      toast.success("Push notifications are enabled. A test notification is on its way.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to enable notifications");
    }
    setBusy(false);
  };

  const test = async () => {
    try {
      const result = await sendTestPush();
      if (result.sent > 0) toast.success(`Test notification sent to ${result.sent} device(s).`);
      else toast.error(result.retired > 0 ? "An expired device was removed. Enable notifications again on that device." : "No notification was delivered. Check the registered device and permission.");
    }
    catch (error) { toast.error(error instanceof Error ? error.message : "Unable to send the test notification"); }
  };

  const toggle = async (key: keyof NotificationPrefs) => {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    try { await saveNotificationPrefs({ data: next }); toast.success("Notification settings saved"); }
    catch { setPrefs(prefs); toast.error("Unable to save your notification settings"); }
  };

  const remove = async (id: string) => {
    try { await removePushDevice({ data: { id } }); await refresh(); toast.success("Device removed"); }
    catch { toast.error("Unable to remove this device"); }
  };

  return (
    <div className="space-y-5">
      <div className="surface space-y-4 p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary"><Bell className="size-5" /></span>
          <div className="min-w-0">
            <h2 className="font-heading text-lg font-semibold">Phone push notifications</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Get alerted on your phone lock screen when a member submits a payment, requests a withdrawal or joins — even when the site is closed.</p>
          </div>
        </div>
        {ios && !installed && (
          <p className="rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs leading-5 text-foreground">
            Open Nexora directly in Safari, tap Share → <strong>Add to Home Screen</strong>, enable <strong>Open as Web App</strong>, tap Add, then open Nexora from its Home Screen icon and return here.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={busy || (ios && !installed)} onClick={() => void enable()}>{busy ? "Enabling…" : "Enable Push Notifications"}</Button>
          <Button size="sm" variant="outline" onClick={() => void test()}>Send test notification</Button>
        </div>
        <p className="text-xs text-muted-foreground">Permission on this device: <span className="capitalize">{permission}</span></p>
      </div>

      <div className="surface p-5">
        <h3 className="font-heading text-base font-semibold">What you get notified about</h3>
        <div className="mt-3 space-y-2">
          {prefLabels.map(([key, title, description]) => (
            <button key={key} type="button" onClick={() => void toggle(key)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-border/70 bg-card px-4 py-3 text-left transition hover:border-primary/50">
              <span className="min-w-0">
                <span className="block text-sm font-medium">{title}</span>
                <span className="block text-xs text-muted-foreground">{description}</span>
              </span>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${prefs[key] ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"}`}>{prefs[key] ? "On" : "Off"}</span>
            </button>
          ))}
        </div>
      </div>

      <Panel>
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-border/70 text-xs uppercase tracking-wider text-muted-foreground"><tr><Th>Device</Th><Th>Status</Th><Th>Registered</Th><Th>Last used</Th><Th>Remove</Th></tr></thead>
          <tbody className="divide-y divide-border/70">
            {devices.map((device) => (
              <tr key={device.id}>
                <Td>{device.device_name ?? "Admin device"}</Td>
                <Td><span className="chip">{device.active ? "Active" : "Expired"}</span></Td>
                <Td>{new Date(device.created_at).toLocaleString()}</Td>
                <Td>{device.last_used_at ? new Date(device.last_used_at).toLocaleString() : "—"}</Td>
                <Td><Button size="sm" variant="outline" onClick={() => void remove(device.id)}>Remove</Button></Td>
              </tr>
            ))}
          </tbody>
        </table>
        {!devices.length && <Empty text="No device is registered for notifications yet." />}
      </Panel>

      <div className="surface p-5">
        <h3 className="font-heading text-base font-semibold">Member email notifications</h3>
        <p className="mt-1 text-xs text-muted-foreground">Every status email sent to a member's registered email address.</p>
      </div>
      <Panel>
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-border/70 text-xs uppercase tracking-wider text-muted-foreground"><tr><Th>Email</Th><Th>Type</Th><Th>Related</Th><Th>Status</Th><Th>Sent</Th><Th>Details</Th></tr></thead>
          <tbody className="divide-y divide-border/70">
            {emailLogs.map((log: any) => (
              <tr key={log.id}>
                <Td>{log.email}</Td>
                <Td><span className="capitalize">{String(log.notification_type).replace(/_/g, " ")}</span></Td>
                <Td><span className="text-xs text-muted-foreground">{log.related_type}: {String(log.related_id ?? "").slice(0, 8)}</span></Td>
                <Td><span className="chip capitalize">{log.status}</span></Td>
                <Td>{new Date(log.created_at).toLocaleString()}</Td>
                <Td><span className="text-xs text-muted-foreground">{log.error_message ?? "—"}</span></Td>
              </tr>
            ))}
          </tbody>
        </table>
        {!emailLogs.length && <Empty text="No email notifications have been sent yet." />}
      </Panel>
    </div>
  );
}


type PromoForm = { id?: string; name: string; price: string; reward: string; description: string; terms: string; eligibility: string; active: boolean };
const emptyPromo: PromoForm = { name: "", price: "", reward: "", description: "", terms: "Reward is applied only after an administrator approves your payment receipt. One order per payment. Fake or altered receipts lead to suspension.", eligibility: "Registered members with an active account", active: true };

function AdminPromotions() {
  const [rows, setRows] = useState<any[]>([]);
  const [form, setForm] = useState<PromoForm | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setRows(await adminListPromotions() as any[]); } catch { toast.error("Unable to load promotions"); } }, []);
  useEffect(() => { void load(); }, [load]);
  const save = async () => {
    if (!form) return;
    const price = Number(form.price), reward = Number(form.reward);
    if (form.name.trim().length < 2 || !(price > 0) || !(reward >= 0) || form.terms.trim().length < 5) { toast.error("Enter a name, valid amounts and terms"); return; }
    setBusy(true);
    try { await adminSavePromotion({ data: { id: form.id, name: form.name, price, rewardAmount: reward, description: form.description, terms: form.terms, eligibility: form.eligibility, active: form.active } }); toast.success(form.id ? "Promotion updated" : "Promotion created"); setForm(null); await load(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Save failed"); }
    finally { setBusy(false); }
  };
  const toggle = async (r: any) => {
    try { await adminSavePromotion({ data: { id: r.id, name: r.name, price: Number(r.price), rewardAmount: Number(r.reward_amount), description: r.description ?? "", terms: r.terms, eligibility: r.eligibility, active: !r.active } }); toast.success(r.active ? "Hidden from members" : "Visible to members"); await load(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Update failed"); }
  };
  const remove = async (r: any) => {
    if (!window.confirm(`Delete "${r.name}"? If members have already ordered it, it will be deactivated instead.`)) return;
    try { const res = await adminDeletePromotion({ data: { id: r.id } }); toast.success(res.deleted ? "Promotion deleted" : "Promotion has orders — deactivated instead"); await load(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Delete failed"); }
  };
  return (
    <Panel>
      <div className="flex items-center justify-between gap-3 border-b border-border/70 p-4">
        <div><p className="font-heading font-semibold">Promotion Orders</p><p className="text-xs text-muted-foreground">Category: Promotion Rewards</p></div>
        <Button size="sm" onClick={() => setForm({ ...emptyPromo })}><Plus />New promotion</Button>
      </div>
      {form && (
        <div className="grid gap-3 border-b border-border/70 bg-muted/20 p-4 sm:grid-cols-2">
          <label className="text-xs text-muted-foreground sm:col-span-2">Name<Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="₦150,000 Promotion" className="h-9" /></label>
          <label className="text-xs text-muted-foreground">Promotion amount (₦)<Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="h-9" /></label>
          <label className="text-xs text-muted-foreground">Reward amount (₦)<Input type="number" value={form.reward} onChange={(e) => setForm({ ...form, reward: e.target.value })} className="h-9" /></label>
          <label className="text-xs text-muted-foreground sm:col-span-2">Promotion details<Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} /></label>
          <label className="text-xs text-muted-foreground sm:col-span-2">Terms & conditions<Textarea value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} rows={3} /></label>
          <label className="text-xs text-muted-foreground sm:col-span-2">Eligibility<Input value={form.eligibility} onChange={(e) => setForm({ ...form, eligibility: e.target.value })} className="h-9" /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />Visible to members</label>
          <div className="flex justify-end gap-2"><Button size="sm" variant="outline" onClick={() => setForm(null)}>Cancel</Button><Button size="sm" disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save"}</Button></div>
        </div>
      )}
      <div className="divide-y divide-border/70">
        {rows.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-40 flex-1">
              <p className="font-medium">{r.name} <span className={`ml-1 rounded-full px-2 py-0.5 text-[10px] ${r.active ? "bg-success/10 text-success" : "bg-muted text-muted-foreground"}`}>{r.active ? "Visible" : "Hidden"}</span></p>
              <p className="text-xs text-muted-foreground">Amount {money(r.price)} · Reward {money(r.reward_amount)}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setForm({ id: r.id, name: r.name, price: String(r.price), reward: String(r.reward_amount), description: r.description ?? "", terms: r.terms, eligibility: r.eligibility, active: r.active })}>Edit</Button>
            <Button size="sm" variant="outline" onClick={() => void toggle(r)}>{r.active ? "Deactivate" : "Activate"}</Button>
            <Button size="sm" variant="destructive" onClick={() => void remove(r)}>Delete</Button>
          </div>
        ))}
        {!rows.length && <p className="p-4 text-sm text-muted-foreground">No promotion orders yet.</p>}
      </div>
    </Panel>
  );
}

function AdminCarPlans() {
  const [plans, setPlans] = useState<any[]>([]);
  const [edits, setEdits] = useState<Record<string, { price: string; reward: string }>>({});
  const [saving, setSaving] = useState("");
  const load = useCallback(async () => { try { setPlans(await adminListCarPlans() as any[]); } catch { toast.error("Unable to load car plans"); } }, []);
  useEffect(() => { void load(); }, [load]);
  const save = async (p: any) => {
    const e = edits[p.id] ?? { price: String(p.price), reward: String(p.reward_amount) };
    const price = Number(e.price), reward = Number(e.reward);
    if (!(price > 0) || !(reward >= 0)) { toast.error("Enter valid amounts"); return; }
    if (!window.confirm(`Update ${p.name}? Price ${money(price)}, promotional reward ${money(reward)}`)) return;
    setSaving(p.id);
    try { await adminUpdateCarPlan({ data: { id: p.id, price, rewardAmount: reward } }); toast.success("Car plan updated"); await load(); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Update failed"); }
    finally { setSaving(""); }
  };
  return (
    <Panel>
      <p className="border-b border-border/70 p-4 font-heading font-semibold">Order car plans — price & promotional reward</p>
      <div className="divide-y divide-border/70">
        {plans.map((p) => {
          const e = edits[p.id] ?? { price: String(p.price), reward: String(p.reward_amount) };
          return (
            <div key={p.id} className="flex flex-wrap items-end gap-3 p-4">
              <p className="min-w-40 flex-1 font-medium">{p.name}</p>
              <label className="text-xs text-muted-foreground">Car price (₦)<Input type="number" value={e.price} onChange={(ev) => setEdits({ ...edits, [p.id]: { ...e, price: ev.target.value } })} className="h-9 w-36" /></label>
              <label className="text-xs text-muted-foreground">Promotional reward (₦)<Input type="number" value={e.reward} onChange={(ev) => setEdits({ ...edits, [p.id]: { ...e, reward: ev.target.value } })} className="h-9 w-36" /></label>
              <Button size="sm" disabled={saving === p.id} onClick={() => void save(p)}>{saving === p.id ? "Saving…" : "Save"}</Button>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
