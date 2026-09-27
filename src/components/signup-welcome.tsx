import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const DURATION = 12000;

export function SignupWelcome() {
  const navigate = useNavigate();
  const [name, setName] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [spoken, setSpoken] = useState(0); // word index revealed, book-style
  const doneRef = useRef(false);

  const body = "We're excited to have you with us. Explore our car-brand promotions, participate in available campaigns, and enjoy rewards for eligible activities.";
  const bodyWords = useMemo(() => body.split(" "), [body]);

  const finish = useMemo(() => async () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setLeaving(true);
    setTimeout(() => void navigate({ to: "/dashboard" }), 500);
  }, [navigate]);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) { await navigate({ to: "/login" }); return; }
      if (data.user.user_metadata?.["signup_welcome_shown"]) { await navigate({ to: "/dashboard" }); return; }
      const { data: profile } = await supabase.from("profiles").select("first_name").eq("id", data.user.id).maybeSingle();
      const n = (profile?.first_name || String(data.user.user_metadata?.["first_name"] ?? "")).trim();
      if (active) setName(n);
      // Persist server-side so it never shows again on any device, and flag the
      // dashboard to speak the welcome voice once.
      void supabase.auth.updateUser({ data: { signup_welcome_shown: true, signup_voice_pending: true } });
    })();
    return () => { active = false; };
  }, [navigate]);

  // Book-style word reveal
  useEffect(() => {
    if (name === null) return;
    const id = setInterval(() => setSpoken((s) => Math.min(s + 1, bodyWords.length)), 240);
    return () => clearInterval(id);
  }, [name, bodyWords.length]);

  useEffect(() => {
    if (name === null) return;
    const t = setTimeout(() => void finish(), DURATION);
    return () => clearTimeout(t);
  }, [name, finish]);

  return (
    <div className="fixed inset-x-0 top-0 z-[100] px-3 pt-3 sm:px-6">
      <div className={`nxw-banner relative mx-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-border/70 bg-card/95 shadow-glow backdrop-blur-xl transition-all duration-500 ${leaving ? "-translate-y-6 opacity-0" : "translate-y-0 opacity-100"}`}>
        <div className="nxw-bg pointer-events-none absolute inset-0 opacity-60" />
        <button type="button" onClick={() => void finish()} aria-label="Close welcome" className="absolute right-2.5 top-2.5 z-10 grid size-7 place-items-center rounded-full border border-border bg-background/70 text-muted-foreground">
          <X className="size-3.5" />
        </button>
        <div className="relative z-10 flex items-start gap-3 p-4 pr-10">
          <div className="nxw-logo grid size-10 shrink-0 place-items-center rounded-xl bg-primary font-heading text-lg font-bold text-primary-foreground">N</div>
          <div className="min-w-0">
            <h1 className="nxw-up font-heading text-base font-bold tracking-tight" style={{ animationDelay: ".3s" }}>
              Welcome to Nexora{name ? ", " : "!"}{name && <span className="text-primary">{name}!</span>}
            </h1>
            <p className="mt-1.5 text-[13px] leading-5 text-muted-foreground">
              {bodyWords.map((w, i) => (
                <span key={i} className={`nxw-word ${i < spoken ? "is-on" : ""}`}>{w} </span>
              ))}
            </p>
            <button type="button" onClick={() => void finish()} className="nxw-up mt-2.5 inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground" style={{ animationDelay: ".8s" }}>
              Continue to Dashboard <ArrowRight className="size-3.5" />
            </button>
          </div>
        </div>
        <div className="relative h-0.5 w-full bg-border/60">
          <div className="h-full origin-left bg-primary" style={{ animation: `nxw-progress ${DURATION}ms linear forwards` }} />
        </div>
      </div>
    </div>
  );
}
