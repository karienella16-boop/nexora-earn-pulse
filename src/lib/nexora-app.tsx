import { PinPaymentDetails } from "@/components/pin-payment-details";
import { PinPaymentSuccess } from "@/components/pin-payment-success";
import { confirmedPurchasePin, currentPinPurchase } from "@/lib/pin-confirmation";
import { promotionLayout } from "@/lib/promotion-layout";
import pinIllustration from "@/assets/nexora-pin-illustration.png.asset.json";
import { SecurityWarningDialog, playSecurityWarning } from "@/components/security-warning";
import { LiveChat } from "@/components/live-chat";
import { VideoTutorials } from "@/components/video-tutorials";
import { AccountBlocked } from "@/components/account-blocked";
import { getBlockedAccountStatus } from "@/lib/nexora.functions";
import { SignupWelcome } from "@/components/signup-welcome";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { WithdrawalHistory } from "@/components/withdrawal-receipt";
import { EarnMarketplace } from "@/components/earn-marketplace";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { pinHistoryOptions } from "@/lib/pins.queries";
import { submitPinPurchase } from "@/lib/pins.functions";
import { getReceiptUrl } from "@/lib/nexora.functions";
import { KeyRound } from "lucide-react";
import { codeOrderEligibility } from "@/lib/pins.schema";
import { Activity, ArrowDownLeft, ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck, Bell, Car, Check, Copy, ChevronRight, CircleCheck, CircleHelp, Clock3, Eye, EyeOff, Gift, Headphones, History, Home, Landmark, LockKeyhole, LogOut, Mail, Menu, MessageCircle, Plus, ReceiptText, ScanLine, ShieldCheck, ShoppingCart, TrendingUp, Trophy, UserRound, Users, Video, WalletCards, X, Zap } from "lucide-react";
import { InstallAppBanner } from "@/components/install-app";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { acknowledgeBalanceIncrease, acknowledgePaymentApproval, getUnseenBalanceIncrease, getWithdrawalEligibility, requestWithdrawal, submitPayment } from "@/lib/nexora.functions";
import walletImage from "@/assets/nexora-wallet.png";
import car1 from "@/assets/car-1.jpg";
import car2 from "@/assets/car-2.jpg";
import car3 from "@/assets/car-3.jpg";
import car4 from "@/assets/car-4.jpg";
import car5 from "@/assets/car-5.jpg";
import car6 from "@/assets/car-6.jpg";
import promo1 from "@/assets/promo-1.jpg";
import promo2 from "@/assets/promo-2.jpg";
import promo3 from "@/assets/promo-3.jpg";
import promo4 from "@/assets/promo-4.jpg";
import type { Database } from "@/integrations/supabase/types";
import { COUNTRY_LIST, countryByName, currencyInfo, formatMoney } from "@/lib/currency";
import { getExchangeRates } from "@/lib/nexora.functions";
import { announceRegistration } from "@/lib/push.functions";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type Wallet = Database["public"]["Tables"]["wallets"]["Row"];
type Transaction = Database["public"]["Tables"]["transactions"]["Row"];
type PaymentMethod = Database["public"]["Tables"]["payment_methods"]["Row"];
type CarPlan = Database["public"]["Tables"]["car_plans"]["Row"];
type Payment = Database["public"]["Tables"]["payments"]["Row"];
type PinPurchase = Database["public"]["Tables"]["pin_purchases"]["Row"];
type PurchasedPin = Database["public"]["Tables"]["purchase_pins"]["Row"];

export const WITHDRAWAL_THRESHOLD = 5000;
export const FIXED_DEPOSIT_AMOUNT = 6200;
const carImages: Record<string, string> = { "car-1": car1, "car-2": car2, "car-3": car3, "car-4": car4, "car-5": car5, "car-6": car6, "promo-1": promo1, "promo-2": promo2, "promo-3": promo3, "promo-4": promo4 };
const promoImagePool = [promo1, promo2, promo3, promo4, car1, car2, car3, car4, car5, car6];
/** A plan's own image, or a distinct car photo for promotions without one. */
function planImage(plan: { image_key: string }, index = 0): string {
  return carImages[plan.image_key] ?? promoImagePool[index % promoImagePool.length] ?? car1;
}
/** Cheapest first; ties keep the admin's sort order. */
function byPrice<T extends { price: number; sort_order?: number }>(list: T[]) {
  return [...list].sort((a, b) => Number(a.price) - Number(b.price) || Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0));
}

// Display currency comes from the member's saved profile currency (set from their signup phone country code).
// Stored values are always NGN; they are converted with live rates for display only.
const display = { currency: "NGN", rate: 1 };
export function setDisplayCurrency(currency: string | null | undefined, rates: Record<string, number>) {
  const code = String(currency ?? "NGN").trim().toUpperCase() || "NGN";
  const rate = Number(rates[code]);
  display.currency = Number.isFinite(rate) && rate > 0 ? code : "NGN";
  display.rate = display.currency === "NGN" ? 1 : rate;
}
export const displayCurrency = () => display.currency;
const currencySymbol = () => currencyInfo(display.currency).symbol;
const money = (value: number | string | null | undefined) => formatMoney(Number(value ?? 0) * display.rate, display.currency);
// Convert an amount typed in the member's currency back to the stored base currency (NGN).
const toBaseAmount = (value: number | string | null | undefined) => Number(value ?? 0) / (display.rate || 1);

type BankOption = { name: string; code: string };
const ADMIN_EMAIL = "arowojolu17@gmail.com";
const autoReference = (prefix: string) => `${prefix}-${Date.now().toString(36).toUpperCase()}`;

const HideBackContext = createContext<(value: boolean) => void>(() => {});
function useHideBack(hidden: boolean) {
  const set = useContext(HideBackContext);
  useEffect(() => { set(hidden); return () => set(false); }, [hidden, set]);
}
function BackButton() {
  const router = useRouter();
  const navigate = useNavigate();
  const goBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) router.history.back();
    else void navigate({ to: "/dashboard" });
  };
  return <button type="button" onClick={goBack} className="mb-3 inline-flex items-center gap-1.5 rounded-lg border border-border/70 px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:text-foreground"><ArrowLeft className="size-4" />Back</button>;
}

const navItems = [
  { label: "Home", path: "/dashboard", icon: Home },
  { label: "Wallet", path: "/wallet", icon: WalletCards },
  { label: "Earn", path: "/earn", icon: Zap },
  { label: "Activity", path: "/transactions", icon: History },
  { label: "Profile", path: "/profile", icon: UserRound },
];

const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
function underThousand(n: number): string {
  if (n < 20) return ones[n]!;
  if (n < 100) return [tens[Math.floor(n / 10)]!, ones[n % 10]!].filter(Boolean).join(" ");
  return [`${ones[Math.floor(n / 100)]!} Hundred`, underThousand(n % 100)].filter(Boolean).join(" ");
}
function amountInWords(value: number | string | null | undefined): string {
  if (displayCurrency() !== "NGN") return "";
  const n = Math.floor(Math.abs(Number(value ?? 0)));
  if (n === 0) return "Zero Naira";
  const parts: string[] = [];
  const units: [number, string][] = [[1_000_000_000, "Billion"], [1_000_000, "Million"], [1_000, "Thousand"]];
  let rest = n;
  for (const [unit, label] of units) {
    if (rest >= unit) { parts.push(`${underThousand(Math.floor(rest / unit))} ${label}`); rest %= unit; }
  }
  if (rest > 0) parts.push(underThousand(rest));
  return `${parts.join(" ")} Naira`;
}

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-glow"><Zap className="size-5 fill-current" /></span>
      {!compact && <span className="font-heading text-lg font-bold tracking-tight">nexora<span className="text-primary"> earnings</span></span>}
    </Link>
  );
}

function DashboardBrand() {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="Nexora Earn home">
      <span className="grid h-9 w-7 place-items-center font-heading text-3xl font-black italic text-primary">N</span>
      <span className="font-heading text-sm font-extrabold leading-none tracking-tight">NEXORA<span className="mt-1 block text-primary">EARN</span></span>
    </Link>
  );
}

function Field({ label, name, placeholder, type = "text", required = true }: { label: string; name: string; placeholder: string; type?: string; required?: boolean }) {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";
  return (
    <div>
      <label className="field-label" htmlFor={name}>{label}</label>
      <div className="relative">
        <Input id={name} name={name} type={isPassword && show ? "text" : type} placeholder={placeholder} className={isPassword ? "h-10 pr-10" : "h-10"} required={required} />
        {isPassword && (
          <button type="button" onClick={() => setShow((value) => !value)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition hover:text-foreground">
            {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
    </div>
  );
}

const LIVE_NAMES = ["Tunde", "Chiamaka", "Ifeanyi", "Aisha", "Gift", "Emeka", "Blessing", "Musa", "Ngozi", "Segun", "Halima", "Kelvin", "Adaeze", "Yusuf", "Bola", "Chinedu", "Fatima", "Uche", "Damilola", "Peace", "Samuel", "Zainab", "Oluwaseun", "Nkechi"];
const LIVE_CARS = ["Cadillac Escalade", "Lincoln Navigator", "Cadillac CT5", "Chevrolet Tahoe", "Tesla Model S", "Lincoln Nautilus", "Cadillac XT6", "GMC Yukon", "Ford Expedition", "Nexora Cruise 60", "Nexora Cruise 80"];
const LIVE_AMOUNTS = [20000, 25000, 35000, 45000, 50000, 65000, 80000, 95000, 110000, 125000, 150000, 200000];

const LIVE_SURNAMES = ["A.", "B.", "C.", "D.", "E.", "F.", "G.", "H.", "K.", "M.", "O.", "S."];

function randomLiveEvent(recent: string[]) {
  const pool = LIVE_NAMES.filter((name) => !recent.includes(name));
  const list = pool.length ? pool : LIVE_NAMES;
  const name = `${list[Math.floor(Math.random() * list.length)]!} ${LIVE_SURNAMES[Math.floor(Math.random() * LIVE_SURNAMES.length)]!}`;
  const base = name.split(" ")[0]!;
  if (Math.random() < 0.5) {
    const amount = LIVE_AMOUNTS[Math.floor(Math.random() * LIVE_AMOUNTS.length)]!;
    return { id: Math.random(), base, text: `${name} withdrew ${money(amount)}`, kind: "withdraw" as const };
  }
  const car = LIVE_CARS[Math.floor(Math.random() * LIVE_CARS.length)]!;
  return { id: Math.random(), base, text: `${name} ordered ${car}`, kind: "order" as const };
}

// Floating live activity popup shown on every signed-in page.
function LiveFeed() {
  const [event, setEvent] = useState<ReturnType<typeof randomLiveEvent> | null>(null);
  const recent = useRef<string[]>([]);

  useEffect(() => {
    let hideTimer: ReturnType<typeof setTimeout>;
    const show = () => {
      const next = randomLiveEvent(recent.current);
      recent.current = [...recent.current, next.base].slice(-8);
      setEvent(next);
      hideTimer = setTimeout(() => setEvent(null), 6000);
    };
    const first = setTimeout(show, 2500);
    const timer = setInterval(show, 10000);
    return () => { clearTimeout(first); clearTimeout(hideTimer); clearInterval(timer); };
  }, []);

  if (!event) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex justify-center px-3 lg:left-56">
      <div key={event.id} className="flex max-w-md items-center gap-2.5 overflow-hidden rounded-full border border-primary/40 bg-secondary/95 px-3 py-2 shadow-glow backdrop-blur animate-in fade-in slide-in-from-top-4 duration-500">
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
          <span className="size-1.5 animate-pulse rounded-full bg-primary" /> Live
        </span>
        <span className="min-w-0 flex-1 truncate text-xs text-foreground/90">
          {event.kind === "withdraw" ? "💸 " : "🚗 "}{event.text}
        </span>
      </div>
    </div>
  );
}


const COUNTRIES = [...COUNTRY_LIST]
  .sort((a, b) => (a.name === "Nigeria" ? -1 : b.name === "Nigeria" ? 1 : a.name.localeCompare(b.name)))
  .map((item) => ({ name: item.name, code: item.dial, currency: item.currency }));

const PayContext = createContext<{ country: string; trc20: string }>({ country: "Nigeria", trc20: "" });
function usePayMode() {
  const { country, trc20 } = useContext(PayContext);
  const isNigeria = !country || country.trim().toLowerCase() === "nigeria";
  return { crypto: !isNigeria, address: trc20 };
}

function CryptoDetails({ address }: { address: string }) {
  return (
    <div className="rounded-xl border border-border/70 bg-muted/40 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">USDT (TRC20) payment</p>
      <div className="mt-3 divide-y divide-border/70">
        <div className="pb-3"><DetailRow label="Network" value="TRON (TRC20)" /></div>
        <div className="pt-3"><DetailRow label="Wallet address" value={address || "Not configured yet"} /></div>
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">Send only USDT on the TRC20 network to this address, then upload your payment receipt or transaction screenshot.</p>
    </div>
  );
}


/** Sign-up password rule shown before contacting the server. */
export function passwordProblem(password: string): string | null {
  if (password.length < 8) return "Your password must be at least 8 characters.";
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) return "Use a stronger password: mix uppercase letters, lowercase letters and numbers.";
  return null;
}

function authErrorMessage(error: { message: string; code?: string | undefined; status?: number | undefined }) {
  const code = error.code ?? "";
  const msg = error.message.toLowerCase();
  if (code === "weak_password" || msg.includes("weak") || msg.includes("pwned") || msg.includes("password should")) return "This password is too weak or has appeared in a data leak. Choose a longer, unique password with letters, numbers and symbols.";
  if (code === "user_already_exists" || msg.includes("already registered")) return "An account with this email already exists. Please sign in instead.";
  if (code === "invalid_credentials" || msg.includes("invalid login")) return "Incorrect email or password.";
  if (code === "over_request_rate_limit" || error.status === 429) return "Too many attempts. Please wait a minute and try again.";
  return error.message || "Something went wrong. Please try again.";
}

function AuthPage({ mode }: { mode: "login" | "register" }) {
  const isLogin = mode === "login";
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [country, setCountry] = useState("Nigeria");
  const [dialCode, setDialCode] = useState("+234");
  const [checking, setChecking] = useState(true);
  const [blocked, setBlocked] = useState<"suspended" | "banned" | null>(null);
  useEffect(() => {
    let active = true;
    const started = Date.now();
    void (async () => {
      // getSession can hang (storage lock); never trap the user on the splash.
      const session = await Promise.race([
        supabase.auth.getSession().then((r) => r.data.session).catch(() => null),
        new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 2500)),
      ]);
      if (!active) return;
      if (session) { await navigate({ to: "/dashboard", replace: true }); return; }
      const wait = Math.max(0, 2000 - (Date.now() - started));
      window.setTimeout(() => { if (active) setChecking(false); }, wait);
    })();
    return () => { active = false; };
  }, [navigate]);

  if (checking) return (
    <div className="grid min-h-screen place-items-center bg-background px-6">
      <div className="text-center">
        <span className="mx-auto grid size-14 animate-pulse place-items-center rounded-2xl bg-primary text-primary-foreground shadow-glow"><Zap className="size-7 fill-current" /></span>
        <h1 className="mt-5 font-heading text-xl font-bold">Nexora Earnings</h1>
        <p className="mt-2 text-sm text-muted-foreground">Checking your session…</p>
      </div>
    </div>
  );


  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const fail = (message: string) => { setFormError(message); toast.error(message); };
    setFormError("");
    if (!email.includes("@")) { fail("Enter a valid email address."); return; }
    if (!isLogin) {
      const weak = passwordProblem(password);
      if (weak) { fail(weak); return; }
    } else if (password.length < 8) { fail("Your password must be at least 8 characters."); return; }
    if (!isLogin && password !== String(form.get("confirmPassword") ?? "")) { fail("Both passwords must match."); return; }
    setBusy(true);
    try {
      const request = isLogin
        ? supabase.auth.signInWithPassword({ email, password })
        : supabase.auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo: `${window.location.origin}/dashboard`,
              data: {
                first_name: String(form.get("firstName") ?? ""),
                phone: `${String(form.get("countryCode") ?? "")} ${String(form.get("phone") ?? "")}`.trim(),
                country: String(form.get("country") ?? ""),
                dial_code: String(form.get("countryCode") ?? ""),
                currency: countryByName(String(form.get("country") ?? ""))?.currency ?? "NGN",
              },
            },
          });
      const result = await Promise.race([
        request,
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("timeout")), 25000)),
      ]);
      if (result.error) { fail(authErrorMessage(result.error)); return; }
      if (isLogin) {
        // Server-side status check on every login attempt.
        const blockedStatus = await getBlockedAccountStatus({ data: { email } }).then((r) => r.status).catch(() => null);
        if (blockedStatus) { await supabase.auth.signOut(); setBlocked(blockedStatus); return; }
        await navigate({ to: "/dashboard" });
        return;
      }
      toast.success("Account created. Welcome to Nexora Earnings.");
      // Server re-verifies the account is new before alerting admin devices.
      void announceRegistration().catch(() => undefined);
      await navigate({ to: "/welcome" });
    } catch (error) {
      fail(error instanceof Error && error.message === "timeout" ? "The request took too long. Check your connection and try again." : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  if (blocked) return <AccountBlocked status={blocked} onBack={() => setBlocked(null)} />;
  return (
    <div className="min-h-screen bg-background px-5 py-8 sm:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl flex-col justify-between">
        <Logo />
        <main className="grid flex-1 items-center gap-12 py-10 lg:grid-cols-[1fr_0.85fr]">
          <div className="hidden lg:block">
            <p className="eyebrow">NEXORA EARNINGS</p>
            <h1 className="mt-5 max-w-xl font-heading text-6xl font-bold leading-[0.98]">Your money.<br /><span className="text-primary">Your momentum.</span></h1>
            <p className="mt-6 max-w-md text-lg leading-8 text-muted-foreground">A focused wallet for promotional rewards, transparent payments, and withdrawals you can track at every step.</p>
            <img src={walletImage} alt="Blue-lit digital wallet" className="mt-8 h-56 w-56 object-contain" width={1024} height={1024} />
          </div>
          <div className="mx-auto w-full max-w-md">
            <p className="eyebrow">SECURE ACCESS</p>
            <h2 className="mt-3 font-heading text-3xl font-bold">{isLogin ? "Welcome back" : "Create your account"}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{isLogin ? "Sign in to keep your wallet moving." : "Create your account and go straight to your dashboard."}</p>
            <form onSubmit={submit} className="mt-7 space-y-4">
              {!isLogin && <Field label="First name" name="firstName" placeholder="Amina" />}
              {!isLogin && (
                <div>
                  <label className="field-label" htmlFor="country">Country</label>
                  <select
                    id="country"
                    name="country"
                    required
                    value={country}
                    onChange={(event) => {
                      setCountry(event.target.value);
                      const match = COUNTRIES.find((item) => item.name === event.target.value);
                      if (match) setDialCode(match.code);
                    }}
                    className="h-11 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                  >
                    {COUNTRIES.map((item) => <option key={item.name} value={item.name}>{item.name} ({item.code})</option>)}
                  </select>
                  <p className="mt-1.5 text-xs text-muted-foreground">Your country sets your account currency and it stays the same afterwards. Nigerian members pay by bank transfer; members outside Nigeria pay with USDT (TRC20).</p>
                </div>
              )}
              {!isLogin && (
                <div>
                  <label className="field-label" htmlFor="phone">Phone number</label>
                  <div className="flex items-center gap-2">
                    <span className="grid h-10 min-w-[4rem] place-items-center rounded-md border border-input px-3 text-sm text-muted-foreground">{dialCode}</span>
                    <Input id="phone" name="phone" placeholder="800 000 0000" className="h-10 flex-1" required />
                  </div>
                  <input type="hidden" name="countryCode" value={dialCode} />
                </div>
              )}
              <Field label="Email address" name="email" placeholder="you@example.com" type="email" />
              <Field label="Password" name="password" placeholder="Minimum 8 characters" type="password" />
              {!isLogin && <Field label="Confirm password" name="confirmPassword" placeholder="Repeat your password" type="password" />}


              {!isLogin && (
                <label className="flex items-start gap-3 text-sm text-muted-foreground">
                  <input type="checkbox" required className="mt-1 size-4 rounded border-border" />
                  <span>I agree to the <Link className="text-primary hover:underline" to="/terms">Terms & Conditions</Link> and <Link className="text-primary hover:underline" to="/privacy">Privacy Policy</Link>.</span>
                </label>
              )}
              {formError && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>}
              <Button type="submit" disabled={busy} size="lg" className="h-12 w-full shadow-glow">{busy ? "Please wait…" : isLogin ? "Sign in" : "Create account"}<ArrowRight /></Button>
            </form>
            <p className="mt-6 text-center text-sm text-muted-foreground">{isLogin ? "New to Nexora?" : "Already have an account?"} <Link className="font-semibold text-primary hover:underline" to={isLogin ? "/register" : "/login"}>{isLogin ? "Create account" : "Sign in"}</Link></p>
          </div>
        </main>
        <p className="text-center text-xs text-muted-foreground">Protected account access · Nexora Earnings</p>
      </div>
    </div>
  );
}

function HomePage() {
  const navigate = useNavigate();
  useEffect(() => {
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) await navigate({ to: "/dashboard" });
    })();
  }, [navigate]);
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60">
        <div className="shell flex h-20 items-center justify-between">
          <Logo />
          <nav className="hidden items-center gap-7 text-sm text-muted-foreground md:flex"><a href="#how">How it works</a><a href="#features">Features</a><Link to="/login">Sign in</Link></nav>
          <Button asChild className="shadow-glow"><Link to="/register">Get started</Link></Button>
        </div>
      </header>
      
      <main>

        <section className="shell grid min-h-[calc(100vh-5rem)] items-center gap-10 py-16 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <p className="eyebrow">THE REWARDS WALLET FOR YOUR NEXT MOVE</p>
            <h1 className="mt-5 max-w-3xl font-heading text-5xl font-bold leading-[1.02] sm:text-7xl">Manage your money.<br /><span className="text-primary">Earn eligible rewards.</span></h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-muted-foreground">Manage your wallet, car order plans, payments and withdrawals from one simple dashboard.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 shadow-glow"><Link to="/register">Get started <ArrowRight /></Link></Button>
              <Button asChild size="lg" variant="outline" className="h-10"><Link to="/login">Sign in</Link></Button>
            </div>
            <div className="mt-10 flex flex-wrap gap-6 text-sm text-muted-foreground">
              <span className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" />Secure by design</span>
              <span className="flex items-center gap-2"><BadgeCheck className="size-4 text-success" />Transparent activity</span>
            </div>
          </div>
          <div className="relative flex min-h-[28rem] items-center justify-center overflow-hidden rounded-[2rem] border border-border bg-card shadow-card">
            <div className="absolute inset-0 bg-hero-grid" />
            <img src={walletImage} alt="Premium blue digital wallet illustration" className="relative z-10 w-[88%] max-w-[32rem] object-contain drop-shadow-2xl" width={1024} height={1024} />
          </div>
        </section>
        <section id="how" className="shell grid gap-5 py-20 sm:grid-cols-3">
          <Feature icon={ScanLine} title="Track clearly" text="See balances, rewards, payments and withdrawals in one calm view." />
          <Feature icon={Car} title="Order car plans" text="Published plan prices and promotional rewards, with no promise of guaranteed profit." />
          <Feature icon={LockKeyhole} title="Move securely" text="Every sensitive action is reviewed before it reaches your wallet." />
        </section>
      </main>
      <footer className="border-t border-border/60 py-8">
        <div className="shell flex flex-col justify-between gap-4 text-sm text-muted-foreground sm:flex-row">
          <span>© 2026 Nexora Earnings</span>
          <div className="flex gap-5"><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link><Link to="/support">Support</Link></div>
        </div>
      </footer>
    </div>
  );
}
function Feature({ icon: Icon, title, text }: { icon: typeof Zap; title: string; text: string }) {
  return <div className="surface p-6"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span><h3 className="mt-5 font-heading text-lg font-semibold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p></div>;
}

function AppShell({ page }: { page: string }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [plans, setPlans] = useState<CarPlan[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [pinPurchases, setPinPurchases] = useState<PinPurchase[]>([]);
  const [purchasedPins, setPurchasedPins] = useState<PurchasedPin[]>([]);
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [hideBack, setHideBack] = useState(false);
  const [orderPaymentView, setOrderPaymentView] = useState(false);
  const paymentDetailsView = page === "buy-pin" || (page === "earn" && orderPaymentView);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user ?? (await supabase.auth.getUser()).data.user;
      if (!user) { if (active) setLoading(false); return; }
      const [profileResult, walletResult, transactionsResult, methodsResult, plansResult, paymentsResult, settingsResult, pinPurchaseResult, purchasedPinResult, pinPackageResult] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
        supabase.from("wallets").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("transactions").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20),
        supabase.from("payment_methods").select("*").eq("active", true),
        supabase.from("car_plans").select("*").eq("active", true).order("sort_order", { ascending: true }),
        supabase.from("payments").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("settings").select("key, value"),
        supabase.from("pin_purchases").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("purchase_pins").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("pin_packages").select("price").eq("id", 1).maybeSingle(),
      ]);
      if (!active) return;
      setProfile(profileResult.data);
      setWallet(walletResult.data);
      setTransactions(transactionsResult.data ?? []);
      setMethods(methodsResult.data ?? []);
      setPlans(plansResult.data ?? []);
      setPayments(paymentsResult.data ?? []);
      setPinPurchases(pinPurchaseResult.data ?? []);
      setPurchasedPins(purchasedPinResult.data ?? []);
      const map: Record<string, unknown> = {};
      for (const row of settingsResult.data ?? []) map[row.key] = row.value;
      map["pin_price"] = pinPackageResult.data?.price ?? FIXED_DEPOSIT_AMOUNT;
      const profileCurrency = (profileResult.data as { currency?: string | null } | null)?.currency ?? countryByName(profileResult.data?.country)?.currency ?? "NGN";
      let rates: Record<string, number> = { NGN: 1 };
      if (profileCurrency !== "NGN") {
        try { rates = (await getExchangeRates()).rates as Record<string, number>; } catch { rates = { NGN: 1 }; }
      }
      setDisplayCurrency(profileCurrency, rates);
      setSettings(map);
      setEmail(user.email ?? "");
      setLoading(false);
    })();
    return () => { active = false; };
  }, [location.pathname]);

  // Keep database-backed financial data fresh across tabs/devices without remounting forms.
  useEffect(() => {
    const userId = profile?.id;
    if (!userId) return;
    let active = true;
    let refreshing = false;
    const refresh = async () => {
      if (refreshing || document.visibilityState === "hidden") return;
      refreshing = true;
      try {
        const [w, t, p, purchases, pins] = await Promise.all([
          supabase.from("wallets").select("*").eq("user_id", userId).maybeSingle(),
          supabase.from("transactions").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(100),
          supabase.from("payments").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
          supabase.from("pin_purchases").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
          supabase.from("purchase_pins").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
        ]);
        if (!active) return;
        if (!w.error && w.data) setWallet(w.data);
        if (!t.error && t.data) setTransactions(t.data);
        if (!p.error && p.data) setPayments(p.data);
        if (!purchases.error && purchases.data) setPinPurchases(purchases.data);
        if (!pins.error && pins.data) setPurchasedPins(pins.data);
      } finally { refreshing = false; }
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 5000);
    const onFocus = () => void refresh();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", onFocus); document.removeEventListener("visibilitychange", onFocus); };
  }, [profile?.id]);

  const signOut = async () => { await supabase.auth.signOut(); await navigate({ to: "/" }); };

  // Re-check account status regularly so a suspension/ban takes effect immediately.
  const [blockedStatus, setBlockedStatus] = useState<"suspended" | "banned" | null>(null);
  useEffect(() => {
    const status = profile?.account_status;
    if (status === "suspended" || status === "banned") setBlockedStatus(status);
  }, [profile?.account_status]);
  useEffect(() => {
    if (!profile?.id) return;
    const check = async () => {
      const { data } = await supabase.from("profiles").select("account_status").eq("id", profile.id).maybeSingle();
      const status = data?.account_status;
      if (status === "suspended" || status === "banned") { setBlockedStatus(status); await supabase.auth.signOut(); }
    };
    const t = setInterval(() => void check(), 15000);
    const onFocus = () => void check();
    window.addEventListener("focus", onFocus);
    return () => { clearInterval(t); window.removeEventListener("focus", onFocus); };
  }, [profile?.id]);

  if (loading) return <div className="grid min-h-screen place-items-center bg-background"><div className="text-center"><span className="mx-auto grid size-12 animate-pulse place-items-center rounded-2xl bg-primary text-primary-foreground"><Zap className="size-6" /></span><p className="mt-4 text-sm text-muted-foreground">Loading your wallet…</p></div></div>;
  if (blockedStatus) return <AccountBlocked status={blockedStatus} supportEmail={String(settings["support_email"] ?? "").replace(/^"|"$/g, "") || undefined} />;
  if (profile && (profile.account_status === "suspended" || profile.account_status === "banned")) return <AccountBlocked status={profile.account_status} />;
  if (!profile || !wallet) return (
    <div className="grid min-h-screen place-items-center bg-background px-5">
      <div className="surface max-w-md p-8 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/10 text-primary"><LockKeyhole className="size-6" /></span>
        <h1 className="mt-5 font-heading text-2xl font-bold">Sign in to Nexora</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Your wallet and financial activity are private. Sign in to continue.</p>
        <Button asChild className="mt-6 h-12 w-full"><Link to="/login">Go to sign in <ArrowRight /></Link></Button>
      </div>
    </div>
  );

  return (
    <HideBackContext.Provider value={setHideBack}>
    <PayContext.Provider value={{ country: profile.country ?? "Nigeria", trc20: String(settings["usdt_trc20_address"] ?? "") }}>
    <div className={`min-h-screen bg-background ${page === "dashboard" ? "home-dashboard" : paymentDetailsView ? `buy-pin-page${page === "earn" ? " order-payment-page" : ""}` : ""}`}>
      {!paymentDetailsView && <LiveFeed />}
      {!paymentDetailsView && <InstallAppBanner />}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-56 border-r border-border/70 bg-secondary/90 px-4 py-5 lg:block">
        <Logo />
        <p className="nav-label mt-8">Workspace</p>
        <div className="mt-3 space-y-1">{navItems.map(({ label, path, icon: Icon }) => <Link key={path} to={path} className={`side-link ${location.pathname === path ? "side-link-active" : ""}`}><Icon className="size-[18px]" />{label}</Link>)}</div>
        <p className="nav-label mt-6">Account</p>
        <div className="mt-3 space-y-1">
          <Link to="/portal" className={`side-link ${location.pathname === "/portal" ? "side-link-active" : ""}`}><ReceiptText className="size-[18px]" />Member portal</Link>
          <Link to="/notifications" className="side-link"><Bell className="size-[18px]" />Notifications</Link>
          <Link to="/security" className="side-link"><ShieldCheck className="size-[18px]" />Security</Link>
          <Link to="/support" className="side-link"><CircleHelp className="size-[18px]" />Support</Link>
        </div>
        <Button variant="ghost" className="absolute bottom-5 left-4 justify-start" onClick={signOut}><LogOut />Sign out</Button>
      </aside>
      <div className="lg:pl-56">
        {paymentDetailsView ? <header className="pin-header sticky top-0 z-20"><div className="pin-header-brand"><Button asChild variant="ghost" size="icon" className="pin-header-back"><Link to="/dashboard" aria-label="Back to dashboard"><ArrowLeft /></Link></Button><DashboardBrand /></div><Link to="/profile" className="avatar" aria-label="Your profile">{(profile.first_name || email || "A").slice(0, 1).toUpperCase()}</Link></header> : <header className="sticky top-0 z-20 border-b border-border/70 bg-background/85 backdrop-blur-xl">
          <div className={`flex items-center justify-between px-4 sm:h-14 sm:px-6 ${page === "dashboard" ? "h-12" : "h-14"}`}>
            <div className="flex items-center gap-3">
              <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMenuOpen(!menuOpen)} aria-label="Open menu"><Menu /></Button>
              <div className="lg:hidden">{page === "dashboard" ? <DashboardBrand /> : <Logo compact />}</div>
              <p className="hidden text-sm font-medium text-muted-foreground lg:block">{titleFor(page)}</p>
            </div>
            <div className="flex items-center gap-2 sm:gap-3">
              {page === "dashboard" && <Button asChild size="sm" className="hidden px-2.5 text-[10px] sm:inline-flex sm:px-4 sm:text-xs"><Link to="/video-tutorials" aria-label="Video tutorials"><Video /><span>VIDEO TUTORIAL</span></Link></Button>}
              <Link to="/support" className="icon-button hidden sm:inline-flex" aria-label="Support"><CircleHelp className="size-4" /></Link>
              <Link to="/notifications" className="icon-button" aria-label="Notifications"><Bell className="size-4" /></Link>
              <Link to="/profile" className="avatar">{(profile.first_name || email || "A").slice(0, 1).toUpperCase()}</Link>
            </div>
          </div>
        </header>}
        {menuOpen && (
          <div className="fixed inset-0 z-40 bg-background/95 p-6 lg:hidden">
            <div className="flex items-center justify-between"><Logo /><Button variant="ghost" size="icon" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X /></Button></div>
            <div className="mt-10 space-y-2">{navItems.map(({ label, path, icon: Icon }) => <Link onClick={() => setMenuOpen(false)} key={path} to={path} className="side-link text-base"><Icon />{label}</Link>)}<Link onClick={() => setMenuOpen(false)} to="/video-tutorials" className="side-link text-base"><Video />Video tutorials</Link></div>
          </div>
        )}
        <BalanceIncreasePopup />
        <main className={page === "dashboard" ? "dashboard-main py-3 pb-24 sm:py-7 lg:pb-8" : paymentDetailsView ? "pin-main" : "shell py-5 pb-24 sm:py-7 lg:pb-8"}>
          {page !== "dashboard" && !paymentDetailsView && !hideBack && <BackButton />}
          {page === "dashboard" && <Dashboard profile={profile} wallet={wallet} transactions={transactions} payments={payments} plans={plans} />}
          {page === "wallet" && <WalletPage wallet={wallet} transactions={transactions} />}
          {page === "video-tutorials" && <VideoTutorials firstName={profile.first_name} lastName={profile.last_name} email={email} />}
          {page === "earn" && <OrderCarPage plans={plans} methods={methods} wallet={wallet} firstName={profile.first_name} onPaymentView={setOrderPaymentView} />}
          {page === "withdraw" && <WithdrawPage wallet={wallet} codePrice={Number(settings["pin_price"] ?? FIXED_DEPOSIT_AMOUNT)} minWithdrawal={Number(settings["minimum_withdrawal"] ?? 20000)} payments={payments} pinPurchases={pinPurchases} methods={methods} feeAmount={Number(settings["withdrawal_fee_amount"] ?? 25000)} />}
          {page === "transactions" && <TransactionsPage transactions={transactions} payments={payments} />}
          {page === "portal" && <MemberPortal payments={payments} pinPurchases={pinPurchases} purchasedPins={purchasedPins} />}
          {page === "notifications" && <NotificationsPage />}
          {page === "profile" && <ProfilePage profile={profile} email={email} />}
          {page === "security" && <SecurityPage />}
          {page === "support" && <SupportPage settings={settings} />}
          {page === "buy-pin" && <BuyPinPage methods={methods} />}
          {page === "nexora-code" && <WithdrawalCodePage methods={methods} price={Number(settings["pin_price"] ?? FIXED_DEPOSIT_AMOUNT)} payments={payments} pinPurchases={pinPurchases} purchasedPins={purchasedPins} />}
          {["terms", "privacy"].includes(page) && <LegalPage page={page} />}
        </main>
        <BottomNav active={location.pathname} />
      </div>
    </div>
    </PayContext.Provider>
    </HideBackContext.Provider>
  );
}

function titleFor(page: string) {
  return ({ dashboard: "Overview", wallet: "Wallet", earn: "Order car", "buy-pin": "Buy PIN", withdraw: "Withdraw funds", transactions: "Activity", notifications: "Notifications", portal: "Member portal", profile: "Profile", security: "Security", support: "Support", "nexora-code": "Nexora code", terms: "Terms & Conditions", privacy: "Privacy Policy" } as Record<string, string>)[page] ?? "Nexora Earnings";
}

function PageHeader({ eyebrow, title, text, action }: { eyebrow?: string; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-1.5 font-heading text-xl font-bold tracking-tight sm:text-2xl">{title}</h1>
        {text && <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{text}</p>}
      </div>
      {action}
    </div>
  );
}

function StatusChip({ status }: { status: string }) {
  const tone = status === "approved" || status === "completed" ? "text-success" : status === "rejected" ? "text-destructive" : "text-warning";
  return <span className={`chip capitalize ${tone}`}>{status.replaceAll("_", " ")}</span>;
}

/** Auto-rotating live showcase displayed on the member dashboard. */
function LiveShowcase() {
  const slides = [car1, car2, car3, car4, car5, car6];
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % slides.length), 4000);
    return () => window.clearInterval(timer);
  }, [slides.length]);
  return (
    <section className="surface relative overflow-hidden p-0">
      <div className="relative h-44 w-full sm:h-56">
        {slides.map((src, slideIndex) => (
          <img
            key={src}
            src={src}
            alt="Nexora branded vehicle"
            className={`absolute inset-0 size-full object-cover transition-opacity duration-1000 ${slideIndex === index ? "opacity-100" : "opacity-0"}`}
            loading="lazy"
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/20 px-2.5 py-1 text-[11px] font-semibold text-primary">
            <span className="size-1.5 animate-pulse rounded-full bg-primary" /> LIVE
          </span>
          <h2 className="mt-2 font-heading text-lg font-bold">Nexora car branding in action</h2>
          <p className="text-xs text-muted-foreground">Live images from active branding campaigns.</p>
        </div>
        <div className="absolute right-4 top-4 flex gap-1.5">
          {slides.map((src, slideIndex) => (
            <span key={src} className={`size-1.5 rounded-full ${slideIndex === index ? "bg-primary" : "bg-white/40"}`} />
          ))}
        </div>
      </div>
    </section>
  );
}

function BalanceIncreasePopup() {
  const [item, setItem] = useState<{ id: string; amount: number } | null>(null);
  useEffect(() => {
    let alive = true;
    getUnseenBalanceIncrease().then((row) => { if (alive) setItem(row); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);
  if (!item) return null;
  const close = () => {
    const id = item.id;
    setItem(null);
    void acknowledgeBalanceIncrease({ data: { id } }).catch(() => undefined);
  };
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/60 p-6 backdrop-blur-sm nx-pop-fade" role="dialog" aria-modal="true" aria-label="Balance increased">
      <div className="surface nx-pop-in relative w-full max-w-sm overflow-hidden rounded-2xl border-primary/40 p-7 text-center shadow-glow">
        <div className="pointer-events-none absolute inset-x-0 top-2 flex justify-around text-2xl" aria-hidden>
          {["🎊", "✨", "🎉", "✨", "🎊"].map((e, i) => <span key={i} className="animate-bounce" style={{ animationDelay: `${i * 120}ms` }}>{e}</span>)}
        </div>
        <span className="mx-auto mt-6 block text-5xl">🎉</span>
        <h2 className="mt-3 font-heading text-2xl font-bold">Congratulations!</h2>
        <p className="mt-2 text-sm text-muted-foreground">Your balance has been updated successfully.</p>
        <p className="mt-4 text-xs text-muted-foreground">A balance increase of</p>
        <p className="font-heading text-3xl font-bold text-primary">₦{item.amount.toLocaleString("en-NG", { maximumFractionDigits: 2 })}</p>
        <p className="text-xs text-muted-foreground">has been added to your account.</p>
        <p className="mt-4 text-sm leading-6 text-muted-foreground">Thank you for your continued participation.</p>
        <Button className="mt-5 w-full" onClick={close}>Awesome</Button>
      </div>
    </div>
  );
}



function Dashboard({ profile, wallet, transactions, payments, plans }: { profile: Profile; wallet: Wallet; transactions: Transaction[]; payments: Payment[]; plans: CarPlan[] }) {
  const [hidden, setHidden] = useState(false);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const latestPayment = payments[0];
  const latestWithdrawal = withdrawals[0];
  const latestTransaction = transactions[0];
  const promotions = byPrice(plans.filter((plan) => plan.category === "promotion"));
  const featuredPlan = plans.find((plan) => plan.is_featured && carImages[plan.image_key]) ?? plans.find((plan) => plan.image_key === "car-4") ?? plans.find((plan) => plan.category !== "promotion" && carImages[plan.image_key]) ?? promotions.find((plan) => plan.is_featured) ?? promotions[0] ?? plans[0];
  const pendingRewards = payments
    .filter((payment) => payment.kind === "car_plan" && ["pending", "under_review"].includes(payment.status))
    .reduce((total, payment) => total + Number(payment.reward_amount ?? 0), 0);
  const totalWithdrawals = withdrawals
    .filter((withdrawal) => ["approved", "completed", "paid"].includes(withdrawal.status))
    .reduce((total, withdrawal) => total + Number(withdrawal.amount), 0);

  useEffect(() => {
    let active = true;
    const loadWithdrawals = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from("withdrawals")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (active) setWithdrawals(data ?? []);
    };
    void loadWithdrawals();
    const timer = window.setInterval(() => void loadWithdrawals(), 8000);
    const refreshOnFocus = () => void loadWithdrawals();
    window.addEventListener("focus", refreshOnFocus);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshOnFocus);
    };
  }, []);

  // Celebration shows once per approval; the database records that it was seen.
  const unseenApproval = payments.find((item) => item.status === "approved" && !item.approval_seen_at) ?? null;
  const [celebrate, setCelebrate] = useState(false);
  useEffect(() => {
    if (!unseenApproval) return;
    setCelebrate(true);
    void acknowledgePaymentApproval({ data: { paymentId: unseenApproval.id } }).catch(() => undefined);
    const timer = window.setTimeout(() => setCelebrate(false), 2000);
    return () => window.clearTimeout(timer);
  }, [unseenApproval?.id]);

  return (
    <div className="dashboard-content space-y-2 sm:space-y-5">
      {celebrate && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-background/70 p-6 backdrop-blur-sm nx-pop-fade" role="status" aria-live="polite">
          <div className="surface nx-pop-in w-full max-w-xs rounded-2xl border-primary/40 p-7 text-center shadow-glow">
            <span className="mx-auto block text-4xl">🎉</span>
            <h2 className="mt-3 font-heading text-2xl font-bold">Congratulations!</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Your payment has been approved successfully.</p>
          </div>
        </div>
      )}

      <section className="dashboard-welcome" aria-label={`Welcome back, ${profile.first_name || "Nexora member"}`}>
        <img src={promo2} alt="Black Lincoln Continental" className="dashboard-welcome-car" width={1024} height={640} />
        <div className="dashboard-welcome-shade" />
        <div className="relative z-10 max-w-[65%] sm:max-w-[55%]">
          <h1 className="font-heading text-lg font-bold tracking-tight sm:text-4xl">Welcome Back! <span aria-hidden>👋</span></h1>
          <p className="mt-1 text-[10px] leading-4 text-muted-foreground sm:mt-2 sm:text-lg sm:leading-8">Your <span className="font-semibold text-primary">NEXORA</span> experience starts here.</p>
        </div>
      </section>

      <section className="dashboard-wallet-card" aria-label="Wallet balance">
        <div className="dashboard-balance-row flex items-center gap-2.5 px-1 sm:gap-6">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary sm:size-16 sm:rounded-2xl"><WalletCards className="size-5 sm:size-9" /></span>
          <span className="h-9 w-px shrink-0 bg-border/80 sm:h-20" />
          <div className="min-w-0 flex-1">
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:justify-between">
              <p className="text-[10px] font-medium text-muted-foreground sm:text-base">Available Balance</p>
              <button type="button" className="grid size-6 shrink-0 place-items-center rounded-full text-foreground transition hover:bg-primary/10 sm:size-8" aria-label={hidden ? "Show balance" : "Hide balance"} onClick={() => setHidden(!hidden)}>
                {hidden ? <Eye className="size-4 sm:size-5" /> : <EyeOff className="size-4 sm:size-5" />}
              </button>
            </div>
            <p className="truncate font-heading text-2xl font-bold tracking-tight text-foreground sm:mt-1 sm:text-5xl">{hidden ? `${currencySymbol()}••••••` : money(wallet.available_balance)}</p>
          </div>
        </div>

        <div className="mt-1.5 grid grid-cols-2 gap-2 sm:mt-5 sm:gap-3">
          <Link to="/buy-pin" className="dashboard-wallet-button dashboard-add-funds"><KeyRound />Buy PIN</Link>
          <Link to="/withdraw" className="dashboard-wallet-button dashboard-withdraw"><Landmark />Withdraw</Link>
        </div>

        <div className="mt-1.5 grid grid-cols-3 border-t border-border/70 pt-1 sm:mt-5 sm:pt-4">
          <DashboardWalletStat icon={Trophy} label="Total Rewards Received" value={money(wallet.promotional_balance)} tone="gold" />
          <DashboardWalletStat icon={Clock3} label="Pending Rewards" value={money(pendingRewards)} />
          <DashboardWalletStat icon={WalletCards} label="Total Withdrawals" value={money(totalWithdrawals)} />
        </div>
        <p className="sr-only">Pending rewards are not included in your available balance until approved and credited.</p>
      </section>

      <section className="dashboard-shortcuts grid grid-cols-4 gap-1.5 sm:gap-3" aria-label="Quick actions">
        <DashboardQuickAction to="/earn" icon={ShoppingCart} label="Place an Order" />
        <DashboardQuickAction to="/wallet" icon={WalletCards} label="My Wallet" />
        <DashboardQuickAction to="/transactions" icon={History} label="Transaction History" />
        <DashboardQuickAction to="/support" icon={Headphones} label="Help & Support" />
      </section>

      {featuredPlan && (
        <section className="dashboard-featured">
          <img src={planImage(featuredPlan, Math.max(0, promotions.findIndex((plan) => plan.id === featuredPlan.id)))} alt={featuredPlan.name} className="dashboard-featured-car" width={1024} height={640} loading="lazy" />
          <div className="dashboard-featured-shade" />
          <div className="relative z-10 flex max-w-[72%] flex-col items-start sm:max-w-[58%]">
            <span className="inline-flex items-center gap-1 rounded-full border border-gold/50 px-1.5 py-0.5 text-[7px] font-semibold text-gold sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-xs"><Gift className="size-2.5 sm:size-3.5" />Featured Car Promotion</span>
            <h2 className="mt-1.5 truncate font-heading text-sm font-bold leading-tight sm:mt-3 sm:text-3xl">{featuredPlan.name}</h2>
            <p className="mt-1 text-[8px] font-semibold text-gold sm:mt-2 sm:text-base">Order {money(featuredPlan.price)} · Reward {money(featuredPlan.reward_amount)}</p>
            <p className="sr-only">{featuredPlan.terms}</p>
            <Link to="/earn" hash={featuredPlan.category === "promotion" ? `promo-${featuredPlan.id}` : ""} className="mt-1.5 inline-flex h-5 items-center gap-1 rounded-lg bg-primary px-3 text-[8px] font-semibold text-primary-foreground shadow-glow sm:mt-4 sm:h-9 sm:px-4 sm:text-sm">View Details <ArrowRight className="size-2.5 sm:size-4" /></Link>
          </div>
        </section>
      )}


      {(latestPayment || latestWithdrawal) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {latestPayment && (
            <section className="surface flex items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="eyebrow">LATEST PAYMENT</p>
                <h3 className="mt-2 text-sm font-semibold">{latestPayment.status === "approved" ? "Payment approved" : latestPayment.status === "rejected" ? "Payment rejected" : "Payment verification pending"}</h3>
                <p className="mt-1 truncate text-xs text-muted-foreground">{money(latestPayment.amount)}{latestPayment.rejection_reason ? ` · ${latestPayment.rejection_reason}` : ""}</p>
              </div>
              <StatusChip status={latestPayment.status} />
            </section>
          )}
          {latestWithdrawal && (
            <section className="surface flex items-center justify-between gap-3 p-4" aria-live="polite">
              <div className="min-w-0">
                <p className="eyebrow">LATEST WITHDRAWAL</p>
                <h3 className="mt-2 text-sm font-semibold">{["approved", "completed", "paid"].includes(latestWithdrawal.status) ? "Withdrawal successful" : latestWithdrawal.status === "rejected" ? "Withdrawal rejected" : "Withdrawal pending"}</h3>
                <p className="mt-1 truncate text-xs text-muted-foreground">{money(latestWithdrawal.amount)} · {latestWithdrawal.reference}</p>
              </div>
              <span className={`chip capitalize ${["approved", "completed", "paid"].includes(latestWithdrawal.status) ? "text-success" : latestWithdrawal.status === "rejected" ? "text-destructive" : "text-warning"}`}>
                {["approved", "completed", "paid"].includes(latestWithdrawal.status) ? "Successful" : latestWithdrawal.status.replaceAll("_", " ")}
              </span>
            </section>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-card/50 px-4 py-2">
        <NexoraWarnAction />
        <Link to="/terms" className="text-xs text-muted-foreground hover:text-foreground">Wallet & reward terms <ArrowRight className="ml-1 inline size-3" /></Link>
      </div>

      <section className="dashboard-recent surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-border/70 px-3 py-1.5 sm:px-4 sm:py-3">
          <h2 className="flex items-center gap-1.5 font-heading text-xs font-semibold sm:gap-2 sm:text-base"><History className="size-3.5 text-primary sm:size-5" />Recent Activity</h2>
          <Link to="/transactions" className="flex items-center gap-1 text-[8px] font-medium text-primary sm:text-xs">View All <ChevronRight className="size-3 sm:size-4" /></Link>
        </div>
        {latestTransaction ? <DashboardActivity item={latestTransaction} /> : <EmptyState icon={ReceiptText} title="No transactions yet" text="Your genuine wallet activity will appear here." />}
      </section>
    </div>
  );
}

function DashboardWalletStat({ icon: Icon, label, value, tone = "blue" }: { icon: typeof Trophy; label: string; value: string; tone?: "blue" | "gold" }) {
  return (
    <div className="dashboard-wallet-stat min-w-0 border-r border-border/70 px-1 text-center last:border-r-0 sm:px-4">
      <Icon className={`mx-auto size-3 sm:size-5 ${tone === "gold" ? "text-gold" : "text-primary"}`} />
      <p className="mt-0.5 min-h-4 text-[8px] leading-2 text-muted-foreground sm:mt-2 sm:min-h-8 sm:text-xs sm:leading-4">{label}</p>
      <p className="mt-0.5 truncate font-heading text-[10px] font-bold leading-3 sm:mt-1 sm:text-lg sm:leading-7" title={value}>{value}</p>
    </div>
  );
}

function DashboardQuickAction({ to, icon: Icon, label }: { to: string; icon: typeof Plus; label: string }) {
  return (
    <Link to={to} className="dashboard-quick-action group">
      <Icon className="size-5 text-primary sm:size-7" />
      <span className="min-h-4 text-center text-[9px] font-medium leading-[10px] text-foreground sm:min-h-8 sm:text-sm sm:leading-4">{label}</span>
      <ChevronRight className="absolute bottom-1.5 right-1 size-2.5 text-primary opacity-70 transition group-hover:translate-x-0.5 sm:bottom-3 sm:right-2 sm:size-3.5" />
    </Link>
  );
}

function DashboardActivity({ item }: { item: Transaction }) {
  const successful = ["approved", "completed", "paid", "success", "successful"].includes(item.status);
  const debit = ["withdrawal", "withdrawal_fee"].includes(item.type);
  const timestamp = new Intl.DateTimeFormat("en-NG", {
    timeZone: "Africa/Lagos",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(item.created_at));
  return (
    <div className="dashboard-activity-row flex items-center gap-2 px-3 py-1 sm:gap-3 sm:px-4 sm:py-4" title={`${timestamp} · Africa/Lagos`}>
      <span className={`grid size-5 shrink-0 place-items-center rounded-full sm:size-10 ${successful ? "bg-success/10 text-success" : item.status === "rejected" ? "bg-destructive/10 text-destructive" : "bg-warning/10 text-warning"}`}>
        {successful ? <Check className="size-3 sm:size-5" /> : <Clock3 className="size-3 sm:size-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[9px] font-medium sm:text-sm">{item.description}</p>
        <p className="text-[6px] capitalize text-muted-foreground sm:mt-1 sm:text-xs">{item.status.replaceAll("_", " ")}</p>
      </div>
      <p className={`shrink-0 text-[9px] font-bold sm:text-sm ${successful ? "text-success" : "text-foreground"}`}>{debit ? "−" : "+"}{money(item.amount)}</p>
      <p className="w-20 shrink-0 text-right text-[6px] leading-2 text-muted-foreground sm:w-auto sm:text-xs sm:leading-4">{timestamp}</p>
    </div>
  );
}

function NexoraWarnAction() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  return (
    <>
      <button type="button" onClick={() => { playSecurityWarning(); setOpen(true); }} className="group flex flex-col items-center gap-2">
        <span className="grid size-11 place-items-center rounded-xl border border-primary bg-primary text-primary-foreground shadow-glow transition group-hover:border-primary/60"><ShieldCheck className="size-5" /></span>
        <span className="text-center text-xs text-muted-foreground group-hover:text-foreground">Nexora</span>
      </button>
      <SecurityWarningDialog open={open} onCancel={() => setOpen(false)} onContinue={() => { setOpen(false); void navigate({ to: "/nexora-code" }); }} />
    </>
  );
}
function QuickAction({ to, icon: Icon, label, active = false }: { to: string; icon: typeof Plus; label: string; active?: boolean }) {
  return (
    <Link to={to} className="group flex flex-col items-center gap-2">
      <span className={`grid size-11 place-items-center rounded-xl border transition group-hover:border-primary/60 ${active ? "border-primary bg-primary text-primary-foreground shadow-glow" : "border-border bg-background/60 text-foreground"}`}><Icon className="size-5" /></span>
      <span className="text-center text-xs text-muted-foreground group-hover:text-foreground">{label}</span>
    </Link>
  );
}
function BalanceStat({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-semibold">{value}</p></div>;
}
function Metric({ icon: Icon, label, value }: { icon: typeof Trophy; label: string; value: string }) {
  return <div className="metric-card"><span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary"><Icon /></span><p className="mt-3 text-xs text-muted-foreground">{label}</p><p className="mt-1 whitespace-nowrap font-heading text-lg font-bold">{value}</p></div>;
}
function TransactionRow({ item }: { item: Transaction }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-success/10 text-success"><ArrowDownLeft /></span>
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{item.description}</p><p className="mt-1 text-xs capitalize text-muted-foreground">{item.type.replaceAll("_", " ")}</p></div>
      <div className="text-right"><p className="text-sm font-semibold text-success">+{money(item.amount)}</p><p className="mt-1 text-xs capitalize text-muted-foreground">{item.status}</p></div>
    </div>
  );
}
function SectionHeading({ title, action }: { title: string; action?: React.ReactNode }) {
  return <div className="mb-3 flex items-center justify-between"><h2 className="font-heading text-base font-semibold">{title}</h2>{action}</div>;
}

function WalletPage({ wallet, transactions }: { wallet: Wallet; transactions: Transaction[] }) {
  const eligible = Number(wallet.available_balance);
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="YOUR MONEY" title="Wallet" text="Keep your balance and eligible amount in clear view." action={<Button asChild><Link to="/buy-pin"><KeyRound />Buy PIN</Link></Button>} />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="balance-card">
          <p className="text-sm text-muted-foreground">Available balance</p>
          <p className="mt-3 font-heading text-4xl font-bold">{money(wallet.available_balance)}</p>
          <p className="mt-2 text-xs text-muted-foreground">Includes promotional credits</p>
          <div className="mt-8 grid grid-cols-2 gap-3"><BalanceStat label="Pending balance" value={money(wallet.pending_balance)} /><BalanceStat label="Withdrawable" value={money(eligible)} /></div>
        </div>
        <div className="surface p-6">
          <p className="eyebrow">WALLET NOTE</p>
          <h2 className="mt-2 font-heading text-xl font-semibold">Promotional credit</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">Your welcome bonus and plan rewards are promotional credit. They are shown separately from cash you have added and are not guaranteed income.</p>
          <Progress value={Math.min((eligible / WITHDRAWAL_THRESHOLD) * 100, 100)} className="mt-6" />
          <div className="mt-2 flex justify-between text-xs text-muted-foreground"><span>{money(eligible)} eligible</span><span>{money(WITHDRAWAL_THRESHOLD)} minimum</span></div>
        </div>
      </div>
      <section>
        <SectionHeading title="Wallet history" />
        <div className="surface divide-y divide-border/70">{transactions.length ? transactions.map((item) => <TransactionRow key={item.id} item={item} />) : <EmptyState icon={ReceiptText} title="No transactions yet" text="Your wallet history will appear here." />}</div>
      </section>
    </div>
  );
}

function PlanCryptoNote({ price }: { price: number }) {
  const pay = usePayMode();
  if (!pay.crypto) return null;
  return <p className="mt-2 text-xs leading-5 text-muted-foreground">Send exactly {money(price)} worth of USDT on the TRON (TRC20) network to the wallet address above, then upload your transaction receipt.</p>;
}

function MethodDetails({ method }: { method: PaymentMethod }) {
  const pay = usePayMode();
  if (pay.crypto) return <CryptoDetails address={pay.address} />;
  return (
    <div className="rounded-xl border border-border/70 bg-muted/40 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Account details to pay to</p>
      <div className="mt-3 divide-y divide-border/70">
        <div className="pb-3"><DetailRow label="Account number" value={method.account_number || "—"} /></div>
        <div className="py-3"><DetailRow label="Bank name" value={method.bank_name || method.name} /></div>
        <div className="pt-3"><DetailRow label="Account name" value={method.account_name || "—"} /></div>
      </div>
      {method.instructions && <p className="mt-3 text-xs leading-5 text-muted-foreground">{method.instructions}</p>}
    </div>
  );
}

function ReceiptPicker({ receipt, onChange }: { receipt: File | null; onChange: (file: File | null) => void }) {
  return (
    <label className="mt-3 flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 text-center">
      <input type="file" accept="image/jpeg,image/png,application/pdf" className="sr-only" onChange={(event) => onChange(event.target.files?.[0] ?? null)} />
      <ReceiptText className="text-primary" />
      <span className="mt-2 text-sm font-medium">{receipt ? receipt.name : "Choose a receipt"}</span>
      <span className="mt-1 text-xs text-muted-foreground">JPG, PNG or PDF · max 10 MB</span>
    </label>
  );
}

async function uploadReceipt(receipt: File) {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again");
  const path = `${user.id}/${crypto.randomUUID()}-${receipt.name.replace(/[^a-zA-Z0-9._-]/g, "")}`;
  const upload = await supabase.storage.from("deposit-receipts").upload(path, receipt, { contentType: receipt.type, upsert: false });
  if (upload.error) throw new Error("Receipt upload failed");
  return path;
}

function PromotionCards({ promos, onOrder }: { promos: CarPlan[]; onOrder: (p: CarPlan) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {byPrice(promos).map((p, i) => (
        <article key={p.id} className="surface flex flex-col overflow-hidden">
          <div className="relative">
            <img src={planImage(p, i)} alt={p.name} className="aspect-[16/10] w-full object-cover" loading="lazy" width={1024} height={640} />
            <span className="absolute left-3 top-3 rounded-full bg-background/80 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-primary backdrop-blur">PROMOTION REWARDS</span>
          </div>
          <div className="flex flex-1 flex-col p-5">
            <h3 className="font-heading text-lg font-semibold">{p.name}</h3>
            {p.description && <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <BalanceStat label="Promotion amount" value={money(p.price)} />
              <BalanceStat label="Reward" value={money(p.reward_amount)} />
            </div>
            <details className="mt-3 rounded-xl bg-muted/30 p-3 text-xs leading-5 text-muted-foreground">
              <summary className="cursor-pointer font-medium text-foreground">Terms & conditions</summary>
              <p className="mt-2">{p.terms}</p>
              <p className="mt-1">Eligibility: {p.eligibility}</p>
            </details>
            <div className="mt-auto pt-4"><Button className="h-11 w-full" onClick={() => onOrder(p)}>Order now <ArrowRight /></Button></div>
          </div>
        </article>
      ))}
    </div>
  );
}

function OrderCarPage({ plans, methods, wallet, firstName, onPaymentView }: { plans: CarPlan[]; methods: PaymentMethod[]; wallet: Wallet; firstName: string; onPaymentView: (value: boolean) => void }) {
  const [selected, setSelected] = useState<CarPlan | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [method, setMethod] = useState<PaymentMethod | null>(methods[0] ?? null);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const pay = usePayMode();
  useEffect(() => {
    onPaymentView(Boolean(selected && confirmed && !done));
    return () => onPaymentView(false);
  }, [selected, confirmed, done, onPaymentView]);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const orderAttempt = useRef<{ receipt: File | null; path: string }>({ receipt: null, path: "" });
  const [liveStatus, setLiveStatus] = useState<{ status: string; amount: number; rejection_reason: string | null } | null>(null);
  const promos = plans.filter((p) => p.category === "promotion");
  const cars = byPrice(plans.filter((p) => p.category !== "promotion"));
  useEffect(() => {
    const m = window.location.hash.match(/^#promo-(.+)$/);
    const hit = m ? promos.find((p) => p.id === m[1]) : undefined;
    if (hit) setSelected(hit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans]);

  useEffect(() => {
    if (!done || !submittedRef) return;
    let stop = false;
    const check = async () => {
      const { data } = await supabase.from("payments").select("status, amount, rejection_reason").eq("reference", submittedRef).limit(1).maybeSingle();
      if (!stop && data) setLiveStatus(data as { status: string; amount: number; rejection_reason: string | null });
    };
    void check();
    const timer = window.setInterval(() => void check(), 5000);
    return () => { stop = true; window.clearInterval(timer); };
  }, [done, submittedRef]);

  useHideBack(done && (liveStatus?.status ?? "pending") === "pending");

  const submit = async () => {
    if (busy) return;
    if (!selected || !method || !receipt) { toast.error("Upload your payment receipt"); return; }
    setBusy(true);
    try {
      if (orderAttempt.current.receipt !== receipt || !orderAttempt.current.path) {
        orderAttempt.current.path = await uploadReceipt(receipt);
        orderAttempt.current.receipt = receipt;
      }
      const path = orderAttempt.current.path;
      const autoRef = autoReference("CAR");
      await submitPayment({ data: { kind: "car_plan", carPlanId: selected.id, paymentMethodId: method.id, amount: Number(selected.price), reference: autoRef, receiptPath: path } });
      setSubmittedRef(autoRef);
      setDone(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment could not be submitted");
    }
    setBusy(false);
  };

  if (done) {
    const status = liveStatus?.status ?? "pending";
    if (status === "approved") return (
      <div className="mx-auto max-w-lg">
        <div className="surface p-8 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-success/10 text-success"><CircleCheck /></span>
          <h1 className="mt-5 font-heading text-2xl font-bold">Payment approved</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">Your payment{liveStatus ? ` of ${money(liveStatus.amount)}` : ""} was approved by an administrator. Your promotional reward has been applied to your wallet.</p>
          <Button asChild className="mt-6 h-12 w-full"><Link to="/dashboard">Go to dashboard <ArrowRight /></Link></Button>
        </div>
      </div>
    );
    if (status === "rejected") return (
      <div className="mx-auto max-w-lg">
        <div className="surface p-8 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-destructive/10 text-destructive"><X /></span>
          <h1 className="mt-5 font-heading text-2xl font-bold">Payment rejected</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">{liveStatus?.rejection_reason || "An administrator could not confirm this payment."}</p>
          <Button className="mt-6 h-12 w-full" onClick={() => { setDone(false); setLiveStatus(null); setSubmittedRef(null); setReceipt(null); }}>Try again <ArrowRight /></Button>
        </div>
      </div>
    );
    return (
      <div className="mx-auto max-w-lg">
        <div className="surface p-8 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-warning/10 text-warning"><ReceiptText /></span>
          <h1 className="mt-5 font-heading text-2xl font-bold">Payment under review</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">We received your receipt. This page updates by itself the moment an administrator approves or rejects the payment. No reward is added until then.</p>
          <p className="mt-4 text-xs text-muted-foreground">Please stay on this page until a decision is made.</p>
        </div>
      </div>
    );
  }

  if (selected && !confirmed) return (
    <div className="mx-auto max-w-lg space-y-5">
      <PageHeader eyebrow="CONFIRM YOUR ORDER" title="Confirm this Earn plan" text="Review the plan before you pay. This is a separate transaction from your Nexora Code payment." />
      <div className="surface overflow-hidden">
        <img src={planImage(selected, byPrice(promos).findIndex((p) => p.id === selected.id))} alt={selected.name} className="h-44 w-full object-cover" loading="lazy" width={1024} height={640} />
        <div className="space-y-3 p-6 text-sm">
          <div className="flex justify-between"><span className="text-muted-foreground">Plan</span><span className="font-semibold">{selected.name}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Amount to pay</span><span className="font-semibold">{money(selected.price)}</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Promotional reward</span><span className="font-semibold text-primary">{money(selected.reward_amount)}</span></div>
          <p className="rounded-xl bg-muted/40 p-4 leading-6 text-muted-foreground">{selected.terms}</p>
          <p className="text-xs text-muted-foreground">Eligibility: {selected.eligibility}</p>
          <p className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-xs leading-5 text-muted-foreground">
            This Earn plan order is recorded separately from your Nexora Code payment. Nothing is deducted from your wallet or withdrawal balance — you pay this amount directly and an administrator reviews it.
          </p>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button variant="outline" onClick={() => { setSelected(null); setConfirmed(false); }}>Choose another plan</Button>
        <Button onClick={() => setConfirmed(true)}>Confirm and continue <ArrowRight /></Button>
      </div>
    </div>
  );

  if (selected) return (
    <div className="space-y-5">
      <PinPaymentDetails amount={money(selected.price)} illustration={pinIllustration.url} methods={methods} method={method}
        onMethod={(id) => setMethod(methods.find((item) => item.id === id) ?? null)} receipt={receipt} onReceipt={setReceipt}
        onSubmit={() => void submit()} busy={busy} active={selected.active} instructions=""
        cryptoAddress={pay.crypto ? pay.address : null} order={{ name: promotionLayout(plans).label(selected), terms: selected.terms }} />
      <Button variant="ghost" onClick={() => { setSelected(null); setConfirmed(false); }}><ArrowLeft />Change plan</Button>
    </div>
  );

  return (
    <div className="space-y-5">
      <EarnMarketplace plans={plans} availableBalance={Number(wallet.available_balance)} firstName={firstName} avatarLetter={(firstName || "N").slice(0, 1).toUpperCase()} money={money} imageFor={planImage} onOrder={(p) => { setSelected(p); setConfirmed(false); window.scrollTo({ top: 0 }); }} />
      <p className="rounded-xl border border-border/70 bg-muted/30 p-4 text-xs leading-5 text-muted-foreground">
        Earn plan orders are a separate payment from your Nexora Code payment, and both are recorded separately. Ordering a plan never deducts from your existing wallet or withdrawal balance, and it is not required to release money you have already earned.
      </p>
    </div>
  );
}

function BuyPinPage({ methods }: { methods: PaymentMethod[] }) {
  const { data } = useSuspenseQuery(pinHistoryOptions);
  const location = useLocation();
  const navigate = useNavigate();
  const selectedPurchaseId = (location.search as { purchase?: string }).purchase;
  const [retryRejected, setRetryRejected] = useState(false);
  const selectedPurchase = currentPinPurchase(data.purchases, selectedPurchaseId, retryRejected);
  const confirmedPin = confirmedPurchasePin(selectedPurchase, data.pins);
  const queryClient = useQueryClient();
  const purchase = useServerFn(submitPinPurchase);
  const signReceipt = useServerFn(getReceiptUrl);
  const [step, setStep] = useState<"pay" | "done">("pay");
  const pay = usePayMode();
  const [method, setMethod] = useState<PaymentMethod | null>(methods[0] ?? null);
  const attempt = useRef<{ id: string; receipt: File | null; path: string }>({ id: "", receipt: null, path: "" });
  const [viewer, setViewer] = useState<{ url: string; pdf: boolean } | null>(null);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy || selectedPurchase?.status === "pending" || selectedPurchase?.status === "approved") return;
    if (!method || !receipt) { toast.error("Upload your payment receipt"); return; }
    if (receipt.size > 10 * 1024 * 1024 || !["image/jpeg", "image/png", "application/pdf"].includes(receipt.type)) { toast.error("Choose a JPG, PNG or PDF receipt up to 10 MB"); return; }
    setBusy(true);
    try {
      if (!attempt.current.id) attempt.current.id = crypto.randomUUID();
      if (attempt.current.receipt !== receipt || !attempt.current.path) {
        attempt.current.path = await uploadReceipt(receipt);
        attempt.current.receipt = receipt;
      }
      await purchase({ data: { id: attempt.current.id, paymentMethodId: method.id, expectedPrice: data.package.price, receiptPath: attempt.current.path } });
      await queryClient.invalidateQueries({ queryKey: pinHistoryOptions.queryKey });
      setStep("done");
      await navigate({ to: "/buy-pin", search: { purchase: attempt.current.id } });
      toast.success("PIN purchase saved. Your payment is pending administrator confirmation.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment could not be submitted");
    }
    setBusy(false);
  };

  const openReceipt = async (path: string) => {
    try { const result = await signReceipt({ data: { path } }); setViewer({ url: result.url, pdf: /\.pdf$/i.test(path) }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Unable to open receipt"); }
  };

  const history = <section className="space-y-3 border-t border-border pt-5">
    <h2 className="font-heading text-lg font-semibold">PIN history</h2>
    {data.purchases.length ? data.purchases.map((item) => {
      const pin = data.pins.find((entry) => entry.purchase_id === item.id);
      return <article key={item.id} className="surface space-y-2 p-4">
        <div className="flex justify-between gap-3"><p className="font-semibold">{item.package_name}</p><span className="chip capitalize">{item.status}</span></div>
        <p className="text-sm">{money(item.amount)} · {new Date(item.created_at).toLocaleString()}</p>
        <p className="break-all text-xs text-muted-foreground">{item.reference}</p>
        {pin && item.status === "approved" && <div className="rounded-lg border border-border bg-muted/40 p-3"><p className="break-all font-mono text-sm">{pin.code}</p><div className="mt-2 flex flex-wrap items-center justify-between gap-2"><span className="text-xs capitalize text-muted-foreground">{pin.status}</span><Button variant="outline" size="sm" onClick={async () => { try { await navigator.clipboard.writeText(pin.code); toast.success("PIN copied"); } catch { toast.error("Unable to copy. Select your PIN to copy it."); } }}><Copy />Copy PIN</Button>{pin.status === "active" && <Button asChild size="sm"><Link to="/nexora-code"><KeyRound />Use Nexora Code</Link></Button>}</div></div>}
        {item.status === "pending" && <p className="text-xs text-muted-foreground">Your PIN will be issued after payment confirmation.</p>}
        {item.rejection_reason && <p className="text-xs text-destructive">{item.rejection_reason}</p>}
        <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => void openReceipt(item.receipt_path)}><ReceiptText />View receipt</Button>{confirmedPurchasePin(item, data.pins) && <Button size="sm" onClick={() => void navigate({ to: "/buy-pin", search: { purchase: item.id } })}><CircleCheck />View confirmation</Button>}</div>
      </article>;
    }) : <p className="py-3 text-sm text-muted-foreground">No PIN purchases yet.</p>}
  </section>;

  return <div className="space-y-5">
    {selectedPurchase && confirmedPin && selectedPurchase.reviewed_at ? <PinPaymentSuccess key={selectedPurchase.id} code={confirmedPin.code} status={confirmedPin.status} amount={money(selectedPurchase.amount)} confirmedAt={selectedPurchase.reviewed_at} onReceipt={() => void openReceipt(selectedPurchase.receipt_path)} onBack={() => { void navigate({ to: "/dashboard" }); }} /> : selectedPurchase?.status === "rejected" ? <div className="surface p-8 text-center"><X className="mx-auto size-12 text-destructive" /><h1 className="mt-4 font-heading text-2xl font-bold">Payment rejected</h1><p className="mt-3 text-sm text-muted-foreground">{selectedPurchase.rejection_reason || "An administrator could not confirm this payment. No active PIN has been issued."}</p><Button className="mt-5" onClick={() => { setStep("pay"); setRetryRejected(true); attempt.current = { id: "", receipt: null, path: "" }; setReceipt(null); void navigate({ to: "/buy-pin", search: {} }); }}>Start new payment</Button></div> : step === "done" || selectedPurchase ? <div className="mx-auto max-w-lg">
      <div className="surface p-8 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-warning/10 text-warning"><ReceiptText /></span>
        <h1 className="mt-5 font-heading text-2xl font-bold">Payment verification pending</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">Your payment is currently under review. Please wait for admin confirmation.</p>
        {selectedPurchase && <div className="mt-4 space-y-2 text-sm"><p>{money(selectedPurchase.amount)}</p><p className="break-all">{selectedPurchase.reference}</p><p>{new Date(selectedPurchase.created_at).toLocaleString()}</p><Button size="sm" variant="outline" onClick={() => void openReceipt(selectedPurchase.receipt_path)}><ReceiptText />View receipt</Button></div>}
        <Button asChild className="mt-6 h-12 w-full"><Link to="/dashboard">Back to dashboard <ArrowRight /></Link></Button>
      </div>
    </div> : <>
      <PinPaymentDetails amount={money(data.package.price)} illustration={pinIllustration.url} methods={methods} method={method}
        onMethod={(id) => setMethod(methods.find((item) => item.id === id) ?? null)} receipt={receipt} onReceipt={setReceipt}
        onSubmit={() => void submit()} busy={busy} active={data.package.active} instructions={data.package.instructions}
        cryptoAddress={pay.crypto ? pay.address : null} />
    </>}
    {!confirmedPin && history}
    <Dialog open={Boolean(viewer)} onOpenChange={(open) => { if (!open) setViewer(null); }}><DialogContent className="max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>PIN purchase receipt</DialogTitle><DialogDescription>Your uploaded payment receipt</DialogDescription></DialogHeader>{viewer?.pdf ? <iframe title="PIN purchase receipt" src={viewer.url} className="h-96 w-full" /> : viewer && <img src={viewer.url} alt="PIN purchase receipt" className="max-h-96 w-full object-contain" />}</DialogContent></Dialog>
  </div>;
}

const NIGERIAN_BANKS = ["Access Bank", "Citibank Nigeria", "Ecobank Nigeria", "Fidelity Bank", "First Bank of Nigeria", "First City Monument Bank (FCMB)", "Globus Bank", "Guaranty Trust Bank (GTBank)", "Heritage Bank", "Jaiz Bank", "Keystone Bank", "Kuda Bank", "Moniepoint MFB", "OPay", "PalmPay", "Parallex Bank", "Polaris Bank", "Providus Bank", "Stanbic IBTC Bank", "Standard Chartered Bank", "Sterling Bank", "SunTrust Bank", "Titan Trust Bank", "Union Bank of Nigeria", "United Bank for Africa (UBA)", "Unity Bank", "VFD Microfinance Bank", "Wema Bank", "Zenith Bank"];

type Eligibility = { codePaymentApproved: boolean; orderPaymentApproved: boolean; orderPaymentPending: boolean; withdrawalEnabled: boolean };

function WithdrawPage({ wallet, codePrice, minWithdrawal, payments, pinPurchases, methods, feeAmount }: { wallet: Wallet; codePrice: number; minWithdrawal: number; payments: Payment[]; pinPurchases: PinPurchase[]; methods: PaymentMethod[]; feeAmount: number }) {
  const [available, setAvailable] = useState<number | null>(Number.isFinite(Number(wallet.available_balance)) ? Number(wallet.available_balance) : null);
  const [form, setForm] = useState({ accountNumber: "", accountName: "", bankName: "", amount: "", nexoraCode: "" });
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Initial eligibility comes from the payment records the app already loaded from the database
  // before this page rendered, so the correct screen appears instantly. The server re-checks below
  // and enforces it again on every withdrawal request.
  const [eligibility, setEligibility] = useState<Eligibility>(() => {
    return codeOrderEligibility(payments, pinPurchases);
  });
  const [busy, setBusy] = useState(false);
  const [latest, setLatest] = useState<Withdrawal | null>(null);
  const [checked, setChecked] = useState(false);
  const [fullAmount, setFullAmount] = useState<string | null>(null);

  const fetchAvailable = async (userId: string) => {
    const { data } = await supabase.from("wallets").select("available_balance").eq("user_id", userId).maybeSingle();
    const value = Number(data?.available_balance);
    const next = Number.isFinite(value) ? value : null;
    setAvailable(next);
    return next;
  };

  const load = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setChecked(true); return; }
    const [{ data }] = await Promise.all([
      supabase.from("withdrawals").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
      fetchAvailable(user.id),
    ]);
    setLatest(data ?? null);
    try { setEligibility(await getWithdrawalEligibility() as Eligibility); } catch { /* keep the database-loaded value */ }
    setChecked(true);
  };

  useEffect(() => {
    void load();
    const timer = setInterval(() => { void load(); }, 8000);
    return () => clearInterval(timer);
  }, []);

  const status = latest?.status ?? "";
  const locked = checked && (status === "pending" || status === "under_review");
  const approved = checked && (status === "approved" || status === "completed" || status === "paid");
  const rejected = checked && status === "rejected";
  useHideBack(locked);

  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: event.target.value });

  const submit = async () => {
    if (busy) return;
    const entered = Number(form.amount);
    if (!Number.isFinite(entered) || entered <= 0) { toast.error("Enter a valid withdrawal amount"); return; }
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const fresh = user ? await fetchAvailable(user.id) : null;
      if (fresh === null) { toast.error("Unable to check your available balance. Please try again."); setBusy(false); return; }
      const amount = fullAmount !== null && form.amount === fullAmount ? fresh : Math.round(toBaseAmount(entered) * 100) / 100;
      if (amount < minWithdrawal) { toast.error(`Minimum withdrawal amount is ${money(minWithdrawal)}.`); setBusy(false); return; }
      if (amount > fresh) { toast.error("Amount is higher than your available balance."); setBusy(false); return; }
      await requestWithdrawal({ data: { amount, bankName: form.bankName.trim(), accountName: form.accountName.trim(), accountNumber: form.accountNumber.trim(), nexoraCode: form.nexoraCode.trim() } });
      toast.success("Withdrawal request submitted successfully. Your request is now under review.");
      setForm({ accountNumber: "", accountName: "", bankName: "", amount: "", nexoraCode: "" });
      setConfirmOpen(false);
      setFullAmount(null);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Withdrawal could not be submitted");
    }
    setBusy(false);
  };

  const eligible = available ?? 0;
  const enteredBase = Math.round(toBaseAmount(Number(form.amount) || 0) * 100) / 100;
  const validEntry = enteredBase > 0 && enteredBase >= minWithdrawal && enteredBase <= eligible;
  const canSubmit = !busy && form.bankName.length > 0 && /^\d{10}$/.test(form.accountNumber) && form.accountName.trim().length >= 2 && validEntry && form.nexoraCode.trim().length > 0;

  // 1. No approved Nexora code: block the whole page.
  if (!eligibility.codePaymentApproved && !locked && !approved) {
    return (
      <div className="mx-auto grid min-h-[70vh] max-w-md place-items-center py-6 text-center">
        <div>
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary/10"><LockKeyhole className="size-8 text-primary" /></span>
          <h1 className="mt-5 font-heading text-xl font-bold leading-8">Buy your Nexora code before you can be able to access the withdrawal page</h1>
          <Button asChild size="lg" className="mt-6 w-full"><Link to="/nexora-code">Buy Nexora Code <ArrowRight /></Link></Button>
        </div>
      </div>
    );
  }

  // 2. Code approved, order not approved yet.
  if (!eligibility.withdrawalEnabled && !locked && !approved) {
    return (
      <div className="mx-auto grid min-h-[70vh] max-w-md place-items-center py-6 text-center">
        <div>
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary/10"><ShieldCheck className="size-8 text-primary" /></span>
          <h1 className="mt-5 font-heading text-xl font-bold">Withdrawal is not available yet.</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">Please go to your Dashboard and place an order so you can start earning and withdraw your balance.</p>
          <Button asChild size="lg" className="mt-6 w-full"><Link to="/dashboard">Go to Dashboard <ArrowRight /></Link></Button>
        </div>
      </div>
    );
  }

  if (locked && latest) {
    return <WithdrawalFeeStep withdrawal={latest} methods={methods} feeAmount={feeAmount} onRefresh={() => void load()} />;
  }

  if (approved) {
    return (
      <div className="mx-auto grid min-h-[70vh] max-w-md place-items-center py-6 text-center">
        <div>
          <span className="mx-auto grid size-20 place-items-center rounded-full bg-success/10 shadow-[0_0_60px_oklch(0.72_0.2_145/30%)]">
            <CircleCheck className="size-10 text-success" strokeWidth={2.2} />
          </span>
          <h1 className="mt-5 font-heading text-xl font-bold">Withdrawal successful</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {money(latest?.amount)} has been approved for payout to {latest?.account_name} · {latest?.bank_name} ({latest?.account_number_last4}).
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button asChild size="sm"><Link to="/dashboard">Back to dashboard</Link></Button>
            <Button asChild size="sm" variant="secondary"><Link to="/transactions">View activity</Link></Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <PageHeader eyebrow="MOVE MONEY OUT" title="Withdraw funds" text="Enter your payout details and your Nexora code. Every request is checked before payout." />
      {rejected && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-4">
          <p className="text-sm font-semibold text-destructive">Last withdrawal rejected</p>
          <p className="mt-1 text-xs text-muted-foreground">{latest?.admin_note || "Please check your details and try again."}</p>
        </div>
      )}
      <form onSubmit={(event) => { event.preventDefault(); if (canSubmit) setConfirmOpen(true); }} className="surface space-y-3.5 p-5">
        <h2 className="font-heading text-base font-semibold">Withdrawal details</h2>
        <div>
          <label className="field-label" htmlFor="wd-bank">Select bank</label>
          <select id="wd-bank" className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} required>
            <option value="">Select your bank</option>
            {NIGERIAN_BANKS.map((bank) => <option key={bank} value={bank}>{bank}</option>)}
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="wd-account-number">Account number</label>
          <Input id="wd-account-number" className="h-10" inputMode="numeric" maxLength={10} value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value.replace(/\D/g, "").slice(0, 10) })} placeholder="10 digit account number" required />
        </div>
        <div>
          <label className="field-label" htmlFor="wd-account-name">Account name</label>
          <Input id="wd-account-name" className="h-10" value={form.accountName} onChange={set("accountName")} placeholder="Name on the bank account" required />
        </div>
        <div>
          <div className="flex items-center justify-between"><label className="field-label" htmlFor="wd-amount">Amount</label><button type="button" className="text-xs font-semibold text-primary" onClick={() => { const value = String(Math.floor(eligible * display.rate)); setFullAmount(value); setForm({ ...form, amount: value }); }}>Withdraw all</button></div>
          <Input id="wd-amount" className="h-10" inputMode="numeric" value={form.amount} onChange={(e) => { setFullAmount(null); setForm({ ...form, amount: e.target.value.replace(/\D/g, "") }); }} placeholder={`Minimum ${money(minWithdrawal)}`} required />
          <div className="mt-2 space-y-1 rounded-lg bg-secondary/50 p-3 text-xs text-muted-foreground">
            <div className="flex justify-between"><span>Available balance</span><span className="font-semibold text-foreground">{available === null ? "—" : money(eligible)}</span></div>
            <div className="flex justify-between"><span>Withdrawal amount</span><span className="font-semibold text-foreground">{enteredBase > 0 ? money(enteredBase) : "—"}</span></div>
            <div className="flex justify-between"><span>Remaining balance</span><span className="font-semibold text-foreground">{validEntry ? money(eligible - enteredBase) : "—"}</span></div>
            <div className="flex justify-between"><span>Minimum withdrawal</span><span>{money(minWithdrawal)}</span></div>
            <div className="flex justify-between"><span>Withdrawal approval fee</span><span className="font-semibold text-foreground">{money(feeAmount)}</span></div>
            <p className="pt-1 text-[11px] leading-4">The approval fee is paid separately by bank transfer after you submit, and is not deducted from your withdrawal amount.</p>
          </div>
        </div>
        <div>
          <label className="field-label" htmlFor="wd-code">Nexora code</label>
          <Input id="wd-code" className="h-10" value={form.nexoraCode} onChange={set("nexoraCode")} placeholder="Enter your Nexora code" required />
          <p className="mt-1.5 text-xs text-muted-foreground">Don’t have one? <Link to="/nexora-code" className="text-primary">Buy your Nexora code</Link> for {money(codePrice)}.</p>
        </div>
        <Button type="submit" disabled={!canSubmit} className="h-10 w-full">{busy ? "Submitting…" : "Withdraw"}<ShieldCheck /></Button>
      </form>

      <Dialog open={confirmOpen} onOpenChange={(open) => { if (!busy) setConfirmOpen(open); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="font-heading text-lg">Confirm Withdrawal</DialogTitle>
            <DialogDescription>Please confirm that these details are correct.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1 rounded-xl border border-border/70 bg-secondary/50 p-4 text-xs text-muted-foreground">
            <div className="flex justify-between gap-3"><span>Bank</span><span className="font-semibold text-foreground">{form.bankName}</span></div>
            <div className="flex justify-between gap-3"><span>Account Name</span><span className="font-semibold text-foreground">{form.accountName}</span></div>
            <div className="flex justify-between gap-3"><span>Account Number</span><span className="font-semibold text-foreground">••••••{form.accountNumber.slice(-4)}</span></div>
            <div className="flex justify-between gap-3"><span>Amount</span><span className="font-semibold text-foreground">{money(enteredBase)}</span></div>
            <div className="flex justify-between gap-3"><span>Withdrawal approval fee</span><span className="font-semibold text-foreground">{money(feeAmount)}</span></div>
            <div className="flex justify-between gap-3"><span>You receive</span><span className="font-semibold text-foreground">{money(enteredBase)}</span></div>
          </div>
          <div className="mt-2 flex gap-2">
            <Button variant="outline" className="flex-1" disabled={busy} onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button className="flex-1" disabled={busy} onClick={() => void submit()}>{busy ? "Submitting…" : "Confirm Withdrawal"}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}


function TransactionsPage({ transactions, payments }: { transactions: Transaction[]; payments: Payment[] }) {
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="MONEY MOVEMENT" title="Activity" text="A clear ledger of promotional credits, rewards, payments and withdrawals." />
      {payments.length > 0 && (
        <section>
          <SectionHeading title="Payments" />
          <div className="surface divide-y divide-border/70">
            {payments.map((payment) => (
              <div key={payment.id} className="flex items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{payment.kind === "car_plan" ? "Car plan payment" : payment.kind === "withdrawal_fee" ? "Withdrawal approval fee" : "Nexora Code payment"}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{money(payment.amount)}{payment.status === "rejected" && payment.rejection_reason ? ` · Payment rejected: ${payment.rejection_reason}` : ""}</p>
                </div>
                <StatusChip status={payment.status} />
              </div>
            ))}
          </div>
        </section>
      )}
      <WithdrawalHistory money={(n) => money(n)} />
      <section>
        <SectionHeading title="Wallet ledger" />
        <div className="surface divide-y divide-border/70">{transactions.length ? transactions.map((item) => <TransactionRow key={item.id} item={item} />) : <EmptyState icon={ReceiptText} title="No activity yet" text="Your first confirmed wallet activity will appear here." />}</div>
      </section>
    </div>
  );
}

function NotificationsPage() {
  const [items, setItems] = useState<Database["public"]["Tables"]["notifications"]["Row"][]>([]);
  useEffect(() => { void (async () => { const { data } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(50); setItems(data ?? []); })(); }, []);
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="STAY INFORMED" title="Notifications" text="Important updates about your wallet and account." />
      <div className="surface divide-y divide-border/70">
        {items.length ? items.map((item) => (
          <div key={item.id} className="px-5 py-4">
            <p className="text-sm font-semibold">{item.title}</p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{item.message}</p>
            <p className="mt-2 text-xs text-muted-foreground">{new Date(item.created_at).toLocaleString()}</p>
          </div>
        )) : <EmptyState icon={Bell} title="You’re all caught up" text="New wallet updates will appear here." />}
      </div>
    </div>
  );
}

function ProfilePage({ profile, email }: { profile: Profile; email: string }) {
  const [name, setName] = useState(profile.first_name);
  const [country, setCountry] = useState(profile.country ?? "");
  const profileCurrency = (profile as { currency?: string | null }).currency ?? "NGN";
  const save = async () => {
    const { error } = await supabase.from("profiles").update({ first_name: name.trim(), country: country.trim() }).eq("id", profile.id);
    if (error) toast.error(error.message); else toast.success("Profile updated");
  };
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="YOUR ACCOUNT" title="Profile" text="Keep your account information current." />
      <div className="surface max-w-2xl p-6">
        <div className="flex items-center gap-4 border-b border-border/70 pb-6">
          <span className="avatar size-14 text-lg">{(profile.first_name || email || "A").slice(0, 1).toUpperCase()}</span>
          <div><p className="font-heading text-xl font-semibold">{profile.first_name || "Nexora member"}</p><p className="text-sm text-muted-foreground">{email}</p><p className="text-xs capitalize text-muted-foreground">Account status: {profile.account_status}</p></div>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div><label className="field-label">First name</label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div><label className="field-label">Country</label><Input value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Nigeria" /></div>
          <div><label className="field-label">Account currency</label><Input value={`${currencyInfo(profileCurrency).currency} (${currencyInfo(profileCurrency).symbol})`} readOnly /><p className="mt-1.5 text-xs text-muted-foreground">Set from the phone country code you signed up with{profile.dial_code ? ` (${profile.dial_code})` : ""}. It cannot be changed here.</p></div>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button onClick={save}>Save changes <Check /></Button>
          {email.trim().toLowerCase() === ADMIN_EMAIL && <Button asChild variant="outline"><Link to="/admin/login"><ShieldCheck />Admin dashboard</Link></Button>}
          <Button variant="outline" onClick={async () => { await supabase.auth.signOut(); window.location.href = "/login"; }}><LogOut />Log out</Button>
        </div>

      </div>
    </div>
  );
}

function SecurityPage() {
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="PROTECT YOUR ACCOUNT" title="Security" text="Manage the checks that protect your Nexora account." />
      <div className="grid gap-4 md:grid-cols-2">
        <SecurityCard icon={LockKeyhole} title="Password" text="Your password is stored securely by the account service and never in plain text." action="Change password" />
        <SecurityCard icon={ShieldCheck} title="Withdrawal codes" text="No paid code is required to release your money." action="View codes" />
        <SecurityCard icon={BadgeCheck} title="Account review" text="Payments and withdrawals are reviewed by our team before any balance changes." action="Learn more" />
      </div>
    </div>
  );
}
function SecurityCard({ icon: Icon, title, text, action }: { icon: typeof LockKeyhole; title: string; text: string; action: string }) {
  return <div className="surface p-6"><span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary"><Icon /></span><h2 className="mt-5 font-heading text-lg font-semibold">{title}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p><Button variant="outline" className="mt-5">{action}</Button></div>;
}

const NEXORA_CODE_ACCOUNT = { number: "8981352927", bank: "PALMPAY", name: "KIKELOMO OLUWASANMI" };

function WithdrawalFeeStep({ withdrawal, methods, feeAmount, onRefresh }: { withdrawal: Withdrawal; methods: PaymentMethod[]; feeAmount: number; onRefresh: () => void }) {
  const method = methods[0] ?? null;
  const account = { number: method?.account_number || NEXORA_CODE_ACCOUNT.number, bank: method?.bank_name || NEXORA_CODE_ACCOUNT.bank, name: method?.account_name || NEXORA_CODE_ACCOUNT.name };
  const [showFee, setShowFee] = useState(false);
  const [fee, setFee] = useState<Payment | null>(null);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  const loadFee = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { data } = await supabase.from("payments").select("*").eq("user_id", user.id).eq("kind", "withdrawal_fee").gte("created_at", withdrawal.created_at).order("created_at", { ascending: false }).limit(1).maybeSingle();
    setFee((data ?? null) as Payment | null);
  };
  useEffect(() => {
    void loadFee();
    const delay = window.setTimeout(() => setShowFee(true), 3000);
    const timer = window.setInterval(() => void loadFee(), 8000);
    return () => { window.clearTimeout(delay); window.clearInterval(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withdrawal.id]);

  const copy = async (value: string) => { try { await navigator.clipboard.writeText(value); toast.success("Copied"); } catch { toast.error("Could not copy"); } };
  const submit = async () => {
    if (!method) { toast.error("No payment account is available right now"); return; }
    if (!receipt) { toast.error("Upload your payment receipt"); return; }
    setBusy(true);
    try {
      const path = await uploadReceipt(receipt);
      await submitPayment({ data: { kind: "withdrawal_fee", paymentMethodId: method.id, amount: feeAmount, reference: autoReference("WAF"), receiptPath: path } });
      toast.success("Receipt uploaded. Waiting for approval.");
      setReceipt(null);
      await loadFee();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not upload receipt"); }
    setBusy(false);
  };

  const wrap = (children: React.ReactNode) => <div className="mx-auto grid min-h-[70vh] max-w-md place-items-center py-6 text-center"><div className="w-full">{children}</div></div>;

  if (!showFee) return wrap(<>
    <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary/10 shadow-glow"><span className="size-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" /></span>
    <h1 className="mt-5 font-heading text-xl font-bold">Withdrawal under review</h1>
    <p className="mt-2 text-sm leading-6 text-muted-foreground">Your request of <span className="font-semibold text-foreground">{money(withdrawal.amount)}</span> to {withdrawal.bank_name} · {withdrawal.account_number_last4} is being reviewed.</p>
  </>);

  if (fee?.status === "approved") return wrap(<>
    <span className="mx-auto grid size-20 place-items-center rounded-full bg-success/10"><CircleCheck className="size-10 text-success" /></span>
    <h1 className="mt-5 font-heading text-xl font-bold">Payment approved</h1>
    <p className="mt-2 text-sm text-muted-foreground">Your withdrawal approval payment was confirmed. Finalising your withdrawal…</p>
    <Button size="sm" className="mt-5" onClick={onRefresh}>Continue</Button>
  </>);

  if (fee?.status === "pending") return wrap(<>
    <span className="mx-auto grid size-16 place-items-center rounded-full bg-primary/10 shadow-glow"><span className="size-8 animate-spin rounded-full border-2 border-primary/30 border-t-primary" /></span>
    <h1 className="mt-5 font-heading text-xl font-bold">Receipt received</h1>
    <p className="mt-2 text-sm leading-6 text-muted-foreground">We are checking your {money(fee.amount)} approval payment. This page updates automatically once it is approved.</p>
  </>);

  return wrap(<div className="surface space-y-4 p-6 text-left">
    <div className="text-center">
      <h1 className="font-heading text-xl font-bold">Pay for your withdrawal approval</h1>
      <p className="mt-2 text-3xl font-bold text-primary">{money(feeAmount)}</p>
      {fee?.status === "rejected" && <p className="mt-2 text-xs text-destructive">Your last receipt was rejected{fee.rejection_reason ? `: ${fee.rejection_reason}` : ""}. Please upload a new one.</p>}
    </div>
    <div className="space-y-2 rounded-xl border border-border/70 bg-secondary/50 p-4 text-sm">
      <div className="flex justify-between gap-3"><span className="text-muted-foreground">Bank</span><span className="font-semibold">{account.bank}</span></div>
      <div className="flex items-center justify-between gap-3"><span className="text-muted-foreground">Account number</span><button type="button" className="font-semibold text-primary" onClick={() => void copy(account.number)}>{account.number}</button></div>
      <div className="flex justify-between gap-3"><span className="text-muted-foreground">Account name</span><span className="font-semibold">{account.name}</span></div>
    </div>
    <div><p className="field-label">Payment receipt</p><ReceiptPicker receipt={receipt} onChange={setReceipt} /></div>
    <Button onClick={() => void submit()} disabled={busy} className="h-10 w-full">{busy ? "Uploading…" : "Upload receipt"} <ArrowRight /></Button>
  </div>);
}

function WithdrawalCodePage({ methods, price, payments, pinPurchases, purchasedPins }: { methods: PaymentMethod[]; price: number; payments: Payment[]; pinPurchases: PinPurchase[]; purchasedPins: PurchasedPin[] }) {
  const purchasePin = useServerFn(submitPinPurchase);
  const pinAttempt = useRef<{ id: string; receipt: File | null; path: string }>({ id: "", receipt: null, path: "" });
  const pay = usePayMode();
  const method = methods[0] ?? null;
  const account = {
    number: method?.account_number || NEXORA_CODE_ACCOUNT.number,
    bank: method?.bank_name || NEXORA_CODE_ACCOUNT.bank,
    name: method?.account_name || NEXORA_CODE_ACCOUNT.name,
  };
  const [receipt, setReceipt] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [livePayments, setLivePayments] = useState<Pick<Payment, "id" | "kind" | "status" | "amount" | "rejection_reason" | "created_at">[]>([...payments, ...pinPurchases.map((p) => ({ ...p, kind: "deposit" }))].sort((a, b) => b.created_at.localeCompare(a.created_at)));
  const [myCodes, setMyCodes] = useState<{ code: string; status: string; active: boolean }[]>(purchasedPins.map((pin) => ({ code: pin.code, status: pin.status, active: pin.status === "active" })));

  const refresh = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const [paymentResult, codeResult, pinResult, pinPaymentResult] = await Promise.all([
      supabase.from("payments").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30),
      supabase.from("withdrawal_codes").select("code, status, active").eq("assigned_user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("purchase_pins").select("code, status").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("pin_purchases").select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
    ]);
    setLivePayments([...(paymentResult.data ?? []), ...(pinPaymentResult.data ?? []).map((p) => ({ ...p, kind: "deposit" }))].sort((a, b) => b.created_at.localeCompare(a.created_at)));
    setMyCodes([...(pinResult.data ?? []).map((pin) => ({ ...pin, active: pin.status === "active" })), ...(codeResult.data ?? [])]);
  };

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 20000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const copy = async (value: string) => { try { await navigator.clipboard.writeText(value); toast.success("Copied"); } catch { toast.error("Could not copy"); } };
  const submit = async () => {
    if (busy) return;
    if (!method) { toast.error("No payment account is available right now"); return; }
    if (!receipt) { toast.error("Upload your payment receipt"); return; }
    if (receipt.size > 10 * 1024 * 1024 || !["image/jpeg", "image/png", "application/pdf"].includes(receipt.type)) { toast.error("Choose a JPG, PNG or PDF receipt up to 10 MB"); return; }
    setBusy(true);
    try {
      if (!pinAttempt.current.id) pinAttempt.current.id = crypto.randomUUID();
      if (pinAttempt.current.receipt !== receipt || !pinAttempt.current.path) {
        pinAttempt.current.path = await uploadReceipt(receipt);
        pinAttempt.current.receipt = receipt;
      }
      await purchasePin({ data: { id: pinAttempt.current.id, receiptPath: pinAttempt.current.path, paymentMethodId: method.id, expectedPrice: price } });
      setReceipt(null);
      pinAttempt.current = { id: "", receipt: null, path: "" };
      await refresh();
      toast.success("Receipt uploaded. Your payment is under review.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment could not be submitted");
    }
    setBusy(false);
  };
  const codePayments = livePayments.filter((item) => item.kind === "deposit");
  const latest = codePayments[0] ?? null;
  const activeCode = myCodes.find((item) => item.active && item.status !== "used" && item.status !== "disabled") ?? null;
  const inactiveCode = myCodes[0] ?? null;
  const navigate = useNavigate();
  const [approvalPopup, setApprovalPopup] = useState(false);

  useEffect(() => {
    if (!latest || latest.status !== "approved") return;
    const key = `nxc-approved-${latest.id}`;
    if (typeof window !== "undefined" && window.localStorage.getItem(key)) return;
    const timer = window.setTimeout(() => {
      window.localStorage.setItem(key, "1");
      setApprovalPopup(true);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [latest?.id, latest?.status]);

  return (
    <div className="space-y-5">
      <Dialog open={approvalPopup} onOpenChange={setApprovalPopup}>
        <DialogContent className="max-w-sm text-center">
          <DialogHeader className="items-center">
            <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-success/10 text-success"><CircleCheck /></span>
            <DialogTitle className="mt-3 font-heading text-xl">Payment Approved ✅</DialogTitle>
            <DialogDescription className="leading-6">
              Your Nexora Code payment has been approved. Before using your Nexora Code, you can explore our available Earn plans. Earn plans are a separate order and payment — nothing is taken from your existing balance.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 grid gap-2">
            <Button onClick={() => { setApprovalPopup(false); void navigate({ to: "/earn" }); }}>Explore Earn Plans</Button>
            <Button variant="outline" onClick={() => { setApprovalPopup(false); void navigate({ to: "/nexora-code" }); }}>Use Nexora Code</Button>
          </div>
        </DialogContent>
      </Dialog>
      <PageHeader eyebrow="WITHDRAWAL SECURITY" title="Buy your Nexora code" text="A Nexora code is required as a verification step when you request a withdrawal." />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="surface p-6">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Nexora code price</p>
          <p className="mt-1 font-heading text-3xl font-bold">{money(price)}</p>
          {pay.crypto && <p className="mt-1 text-xs text-muted-foreground">Send exactly {money(price)} worth of USDT on the TRON (TRC20) network at today's exchange rate.</p>}
          <p className="mt-3 text-sm leading-6 text-muted-foreground">Step 1 — transfer the exact amount to the account below. Step 2 — upload your payment receipt. Your code is issued after an administrator confirms the payment. Paying for a code never guarantees withdrawal approval.</p>
          {pay.crypto ? (
            <div className="mt-6"><CryptoDetails address={pay.address} /></div>
          ) : (
          <div className="mt-6 rounded-xl border border-border/70 bg-muted/40 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Account details to pay to</p>
            <div className="mt-4 divide-y divide-border/70">
              <div className="pb-3"><DetailRow label="Account number" value={account.number} onCopy={() => copy(account.number)} /></div>
              <div className="py-3"><DetailRow label="Bank name" value={account.bank} onCopy={() => copy(account.bank)} /></div>
              <div className="pt-3"><DetailRow label="Account name" value={account.name} onCopy={() => copy(account.name)} /></div>
            </div>
          </div>
          )}
        </div>
        <div className="surface space-y-5 p-6">
          {latest?.status === "pending" ? (
            <div className="py-6 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-warning/10 text-warning"><ReceiptText /></span>
              <h2 className="mt-5 font-heading text-2xl font-bold">Payment under review</h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">We received your receipt for {money(latest.amount)}. Your Nexora code appears here as soon as an administrator confirms the payment.</p>
              <Button variant="outline" className="mt-6" onClick={() => void refresh()}>Refresh status</Button>
            </div>
          ) : latest?.status === "approved" ? (
            <div className="py-6 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-success/10 text-success"><CircleCheck /></span>
              <h2 className="mt-5 font-heading text-2xl font-bold">Payment confirmed</h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">Your payment for {money(latest.amount)} was confirmed.{activeCode ? " Use the Nexora code below when you request a withdrawal." : " Your code status is shown below."}</p>
              {activeCode ? (
                <div className="mt-6 rounded-xl border border-primary/40 bg-primary/10 p-5">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">Your Nexora code</p>
                  <p className={activeCode.code.startsWith("NX-") ? "mt-2 break-all font-mono text-base font-bold" : "mt-2 font-heading text-2xl font-bold tracking-[0.2em]"}>{activeCode.code}</p>
                  <button type="button" onClick={() => void copy(activeCode.code)} className="mt-2 text-xs font-medium text-primary">Copy code</button>
                </div>
              ) : (
                <p className="mt-6 text-sm text-muted-foreground">{inactiveCode?.status === "used" ? "Your PIN has already been used." : inactiveCode?.status === "disabled" || inactiveCode?.active === false ? "Your code is inactive. Contact support for assistance." : "Your code is being issued. Tap refresh in a moment."}</p>
              )}
              <div className="mt-6 flex justify-center gap-2">
                {activeCode && <Button asChild><Link to="/withdraw">Go to withdrawal</Link></Button>}
                <Button variant="outline" onClick={() => void refresh()}>Refresh</Button>
              </div>
            </div>
          ) : latest?.status === "rejected" ? (
            <div className="py-6 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-destructive/10 text-destructive"><X /></span>
              <h2 className="mt-5 font-heading text-2xl font-bold">Payment rejected</h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{latest.rejection_reason || "An administrator could not confirm this payment."} You can upload a new receipt below.</p>
              <div className="mt-7 space-y-5 text-left">
                <div><p className="field-label">Payment receipt</p><ReceiptPicker receipt={receipt} onChange={setReceipt} /></div>
                <Button onClick={submit} disabled={busy} size="lg" className="h-10 w-full">{busy ? "Submitting…" : "Upload new receipt"} <ArrowRight /></Button>
              </div>
            </div>
          ) : (
            <>
              <h2 className="font-heading text-lg font-semibold">Upload payment receipt</h2>
              <div><p className="field-label">Payment receipt</p><ReceiptPicker receipt={receipt} onChange={setReceipt} /></div>
              <Button onClick={submit} disabled={busy} size="lg" className="h-10 w-full">{busy ? "Submitting…" : "Upload receipt"} <ArrowRight /></Button>
              <p className="text-xs leading-5 text-muted-foreground">Uploading a receipt does not credit your wallet or release a code automatically.</p>
            </>
          )}
        </div>
      </div>
      {codePayments.length > 0 && (
        <section>
          <SectionHeading title="Your receipts" />
          <div className="surface divide-y divide-border/70">
            {codePayments.map((item) => (
              <div key={item.id} className="flex items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">Nexora code payment</p><p className="mt-1 text-xs text-muted-foreground">{money(item.amount)}{item.rejection_reason ? ` · ${item.rejection_reason}` : ""}</p></div>
                <StatusChip status={item.status} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
async function copyValue(value: string) {
  try { await navigator.clipboard.writeText(value); toast.success("Copied"); } catch { toast.error("Could not copy"); }
}

function DetailRow({ label, value, onCopy }: { label: string; value: string; onCopy?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[0.68rem] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-1 break-words font-heading text-base font-bold">{value}</p>
      </div>
      <button
        type="button"
        onClick={onCopy ?? (() => void copyValue(value))}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/20"
      >
        <Copy className="size-3.5" /> Copy
      </button>
    </div>
  );
}

function SupportPage({ settings }: { settings: Record<string, unknown> }) {
  const text = (key: string, fallback: string) => { const value = settings[key]; return typeof value === "string" && value ? value : fallback; };
  const [sent, setSent] = useState(false);
  const send = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { toast.error("Please sign in again"); return; }
    const subject = String(form.get("subject") ?? "").trim();
    const message = String(form.get("message") ?? "").trim();
    if (subject.length < 3 || message.length < 10) { toast.error("Add a subject and a little more detail"); return; }
    const { error } = await supabase.from("support_tickets").insert({ user_id: user.id, subject, message });
    if (error) toast.error(error.message); else setSent(true);
  };
  const supportLinks = [
    { key: "support_whatsapp", label: "WhatsApp support", icon: MessageCircle, color: "text-success", fallback: "" },
    { key: "support_telegram", label: "Telegram support", icon: MessageCircle, color: "text-info", fallback: "" },
    { key: "support_email", label: "Email support", icon: Mail, color: "text-primary", fallback: "support@nexoraearnings.com" },
    { key: "support_channel", label: "Channel", icon: Users, color: "text-warning", fallback: "" },
  ];
  const openLink = (href: string) => { if (href) window.open(href, "_blank", "noopener,noreferrer"); };
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="WE’RE HERE TO HELP" title="Support" text={text("support_message", "Our team will follow up in your account.")} />
      <div className="grid gap-3 sm:grid-cols-2">
        {supportLinks.map(({ key, label, icon: Icon, color, fallback }) => {
          const href = text(key, fallback);
          if (!href && key !== "support_email") return null;
          const isEmail = key === "support_email";
          const destination = isEmail ? `mailto:${href}` : href;
          return (
            <a key={key} href={destination} onClick={(event) => { if (!destination) event.preventDefault(); }} target={isEmail ? undefined : "_blank"} rel={isEmail ? undefined : "noopener noreferrer"} className="surface flex items-center gap-3 p-4 transition hover:border-primary/50">
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl bg-secondary ${color}`}><Icon className="size-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{label}</span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">{href || fallback}</span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </a>
          );
        })}
      </div>
      {sent ? (
        <div className="surface max-w-2xl p-8 text-center"><Check className="mx-auto size-10 text-success" /><h2 className="mt-5 font-heading text-2xl font-bold">Ticket received</h2></div>
      ) : (
        <form onSubmit={send} className="surface max-w-2xl space-y-5 p-6">
          <div><label className="field-label">Subject</label><Input name="subject" placeholder="What can we help with?" /></div>
          <div><label className="field-label">Message</label><Textarea name="message" placeholder="Share the details…" className="min-h-32" /></div>
          <Button type="submit">Send support request</Button>
        </form>
      )}
    </div>
  );
}

function LegalPage({ page }: { page: string }) {
  const terms = page === "terms";
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <PageHeader eyebrow="NEXORA EARNINGS" title={terms ? "Terms & Conditions" : "Privacy Policy"} text={terms ? "The important conditions for using the wallet and rewards experience." : "How account, wallet, and support information is handled."} />
      <article className="surface space-y-7 p-6 text-sm leading-7 text-muted-foreground sm:p-9">
        <div>
          <h2 className="font-heading text-lg font-semibold text-foreground">{terms ? "Welcome bonus and promotional rewards" : "Account information"}</h2>
          <p className="mt-2">{terms ? `The ${money(30000)} welcome bonus and all plan rewards are promotional credit, not cash and not guaranteed income. Promotional credit becomes withdrawable only when your eligible balance reaches ${money(WITHDRAWAL_THRESHOLD)} and your account passes review.` : "We use the information needed to create and secure your account, provide wallet activity, process support, and meet operational requirements."}</p>
        </div>
        <div>
          <h2 className="font-heading text-lg font-semibold text-foreground">{terms ? "Payments and withdrawals" : "Wallet activity"}</h2>
          <p className="mt-2">{terms ? "Payments stay pending until an administrator reviews the receipt. Rewards are applied only after approval, according to the published plan terms. Withdrawal requests are checked against account status, eligible balance, the minimum balance, destination and verification." : "Financial records remain a traceable ledger for promotional rewards, payments, withdrawals, and adjustments."}</p>
        </div>
      </article>
    </div>
  );
}

function EmptyState({ icon: Icon, title, text }: { icon: typeof Bell; title: string; text: string }) {
  return <div className="px-6 py-14 text-center"><Icon className="mx-auto size-7 text-muted-foreground" /><h3 className="mt-4 font-heading font-semibold">{title}</h3><p className="mt-2 text-sm text-muted-foreground">{text}</p></div>;
}

function BottomNav({ active }: { active: string }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-secondary/95 px-3 py-2 backdrop-blur-xl lg:hidden">
      <div className="mx-auto flex max-w-lg items-end justify-around">
        {navItems.map(({ label, path, icon: Icon }) => (
          <Link key={path} to={path} className={`bottom-link ${active === path ? "bottom-link-active" : ""} ${label === "Order car" ? "bottom-link-earn" : ""}`}>
            <span className="bottom-icon"><Icon /></span><span>{label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

function WelcomePage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  useEffect(() => {
    let active = true;
    void (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) { await navigate({ to: "/login" }); return; }
      const { data: profile } = await supabase.from("profiles").select("first_name").eq("id", data.user.id).maybeSingle();
      if (active) setName(profile?.first_name ?? "");
    })();
    return () => { active = false; };
  }, [navigate]);
  useEffect(() => {
    const timer = setTimeout(() => { void navigate({ to: "/dashboard" }); }, 3200);
    return () => clearTimeout(timer);
  }, [navigate]);
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-5 py-10">
      <div className="pointer-events-none absolute left-1/2 top-1/3 size-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/20 blur-[110px]" />
      <div className="relative w-full max-w-sm text-center">
        <div className="mx-auto grid size-20 animate-pulse place-items-center rounded-full bg-primary/10 shadow-[0_0_70px_oklch(0.58_0.24_259/45%)]">
          <span className="grid size-16 place-items-center rounded-full bg-[oklch(0.16_0.05_258)]">
            <CircleCheck className="size-9 text-primary" strokeWidth={2.4} />
          </span>
        </div>
        <h1 className="mt-6 font-heading text-2xl font-bold tracking-tight">Welcome to Nexora ✨</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {name ? `${name}, your` : "Your"} account is created successfully.
        </p>
        <p className="mt-4 text-xs text-muted-foreground">Taking you to your dashboard…</p>
        <div className="mx-auto mt-3 h-1 w-40 overflow-hidden rounded-full bg-secondary">
          <div className="h-full w-full origin-left animate-[welcome-bar_3.2s_linear_forwards] bg-[linear-gradient(90deg,oklch(0.55_0.24_262),oklch(0.72_0.16_255))]" />
        </div>
        <button
          type="button"
          onClick={() => void navigate({ to: "/dashboard" })}
          className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[linear-gradient(100deg,oklch(0.55_0.24_262),oklch(0.68_0.16_255))] px-5 text-sm font-semibold text-primary-foreground shadow-glow transition hover:brightness-110"
        >
          Continue to Dashboard <ArrowRight className="size-4" />
        </button>
      </div>
    </div>
  );
}


export function NexoraApp({ page }: { page: string }) {
  if (page === "home") return <HomePage />;
  if (page === "login") return <AuthPage mode="login" />;
  if (page === "register") return <AuthPage mode="register" />;
  if (page === "welcome") return <SignupWelcome />;
  return <><AppShell page={page} /><LiveChat /></>;
}

type Withdrawal = Database["public"]["Tables"]["withdrawals"]["Row"];
type WithdrawalCode = Database["public"]["Tables"]["withdrawal_codes"]["Row"];

function PortalStat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="surface p-5">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-2 font-heading text-2xl font-bold">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function MemberPortal({ payments, pinPurchases, purchasedPins }: { payments: Payment[]; pinPurchases: PinPurchase[]; purchasedPins: PurchasedPin[] }) {
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [codes, setCodes] = useState<Pick<WithdrawalCode, "id" | "code" | "label" | "price" | "active" | "status">[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { if (active) setLoading(false); return; }
      const [withdrawalResult, codeResult] = await Promise.all([
        supabase.from("withdrawals").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
        supabase.from("withdrawal_codes").select("*").eq("assigned_user_id", user.id).order("created_at", { ascending: false }),
      ]);
      if (!active) return;
      setWithdrawals(withdrawalResult.data ?? []);
      setCodes([...(codeResult.data ?? []), ...purchasedPins.map((pin) => ({ id: pin.id, code: pin.code, label: "Nexora PIN", price: pinPurchases.find((p) => p.id === pin.purchase_id)?.amount ?? 0, active: pin.status === "active", status: pin.status }))]);
      setLoading(false);
    })();
    return () => { active = false; };
  }, []);

  const pendingPayments = [...payments.filter((item) => item.status === "pending"), ...pinPurchases.filter((item) => item.status === "pending")];
  const pendingWithdrawals = withdrawals.filter((item) => item.status === "pending" || item.status === "under_review");
  const availableCodes = codes.filter((item) => item.active && item.status !== "used");

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="MEMBER PORTAL" title="Your requests at a glance" text="Track your pending payments, withdrawal requests and Nexora codes instantly — no approval needed to view them." />
      <section className="grid gap-4 sm:grid-cols-3">
        <PortalStat label="Pending payments" value={String(pendingPayments.length)} hint="Awaiting review" />
        <PortalStat label="Pending withdrawals" value={String(pendingWithdrawals.length)} hint="Pending or under review" />
        <PortalStat label="Nexora code balance" value={String(availableCodes.length)} hint={availableCodes.length ? "Ready to use at withdrawal" : "Buy a code to withdraw"} />
      </section>

      <section>
        <SectionHeading title="Pending payments" action={<Link to="/nexora-code" className="text-sm text-primary">Buy a code</Link>} />
        <div className="surface divide-y divide-border/70">
          {pendingPayments.length ? pendingPayments.map((payment) => (
            <div key={payment.id} className="flex items-center gap-3 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{"kind" in payment && payment.kind === "car_plan" ? "Car plan payment" : "Nexora code payment"}</p>
                <p className="mt-1 text-xs text-muted-foreground">{money(payment.amount)} · {new Date(payment.created_at).toLocaleString()}</p>
              </div>
              <StatusChip status={payment.status} />
            </div>
          )) : <EmptyState icon={ReceiptText} title="No pending payments" text="Payments you submit will appear here while they await review." />}
        </div>
      </section>

      <section>
        <SectionHeading title="Withdrawal requests" action={<Link to="/withdraw" className="text-sm text-primary">New withdrawal</Link>} />
        <div className="surface divide-y divide-border/70">
          {loading ? <div className="px-5 py-6 text-sm text-muted-foreground">Loading your requests…</div> : withdrawals.length ? withdrawals.map((item) => (
            <div key={item.id} className="flex items-center gap-3 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{money(item.amount)} · {item.bank_name} ••{item.account_number_last4}</p>
                <p className="mt-1 text-xs text-muted-foreground">{new Date(item.created_at).toLocaleString()}{item.admin_note ? ` · ${item.admin_note}` : ""}</p>
              </div>
              <StatusChip status={item.status} />
            </div>
          )) : <EmptyState icon={ArrowUpRight} title="No withdrawal requests" text="Requests you submit will show their live status here." />}
        </div>
      </section>

      <section>
        <SectionHeading title="Nexora codes" />
        <div className="surface divide-y divide-border/70">
          {loading ? <div className="px-5 py-6 text-sm text-muted-foreground">Loading your codes…</div> : codes.length ? codes.map((item) => (
            <div key={item.id} className="flex items-center gap-3 px-5 py-4">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{item.label} · {item.code}</p>
                <p className="mt-1 text-xs text-muted-foreground">{item.active ? "Active" : "Deactivated"} · {money(item.price)}</p>
              </div>
              <StatusChip status={item.status} />
            </div>
          )) : <EmptyState icon={ScanLine} title="No Nexora code yet" text="Buy a Nexora code to complete withdrawal verification." />}
        </div>
      </section>
    </div>
  );
}
