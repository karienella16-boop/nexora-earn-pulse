import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, Volume2, VolumeX } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import car1 from "@/assets/car-1.jpg";
import car2 from "@/assets/car-2.jpg";
import car3 from "@/assets/car-3.jpg";

const DURATION = 14000;

function pickFemaleVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis?.getVoices() ?? [];
  const en = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const preferred = ["samantha", "victoria", "karen", "moira", "tessa", "serena", "google uk english female", "google us english", "zira", "aria", "jenny", "female"];
  for (const p of preferred) {
    const v = en.find((x) => x.name.toLowerCase().includes(p));
    if (v) return v;
  }
  return en[0];
}

export function SignupWelcome() {
  const navigate = useNavigate();
  const [name, setName] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [spoken, setSpoken] = useState(0); // word index reached by voice
  const doneRef = useRef(false);

  const message = name
    ? `Welcome to Nexora, ${name}! We're excited to have you with us. Explore our car-brand promotions, participate in available campaigns, and enjoy rewards for eligible activities. Welcome to Nexora, ${name}!`
    : "Welcome to Nexora! We're excited to have you with us. Explore our car-brand promotions, participate in available campaigns, and enjoy rewards for eligible activities.";
  const body = "We're excited to have you with us. Explore our car-brand promotions, participate in available campaigns, and enjoy rewards for eligible activities.";
  const bodyWords = body.split(" ");

  const finish = useMemo(() => async () => {
    if (doneRef.current) return;
    doneRef.current = true;
    window.speechSynthesis?.cancel();
    setLeaving(true);
    setTimeout(() => void navigate({ to: "/dashboard" }), 600);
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
      // Persist server-side so it never shows again on any device.
      void supabase.auth.updateUser({ data: { signup_welcome_shown: true } });
    })();
    return () => { active = false; };
  }, [navigate]);

  // Voice
  useEffect(() => {
    if (name === null || muted || !("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const speak = () => {
      synth.cancel();
      const u = new SpeechSynthesisUtterance(message);
      const v = pickFemaleVoice();
      if (v) u.voice = v;
      u.rate = 0.95; u.pitch = 1.08;
      const offset = message.indexOf(body);
      u.onboundary = (e) => {
        if (e.charIndex < offset) return;
        setSpoken(message.slice(offset, e.charIndex).split(" ").length);
      };
      u.onend = () => setSpoken(bodyWords.length);
      synth.speak(u);
    };
    const t = setTimeout(speak, 900);
    if (!synth.getVoices().length) synth.onvoiceschanged = speak;
    return () => { clearTimeout(t); synth.onvoiceschanged = null; synth.cancel(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, muted]);

  // Fallback word reveal when muted / no voice
  useEffect(() => {
    if (name === null) return;
    const id = setInterval(() => setSpoken((s) => (muted || !("speechSynthesis" in window) ? Math.min(s + 1, bodyWords.length) : s)), 260);
    return () => clearInterval(id);
  }, [name, muted, bodyWords.length]);

  useEffect(() => {
    if (name === null) return;
    const t = setTimeout(() => void finish(), DURATION);
    return () => clearTimeout(t);
  }, [name, finish]);

  const particles = useMemo(() => Array.from({ length: 22 }, (_, i) => ({ left: (i * 37) % 100, delay: (i * 0.6) % 7, size: 2 + (i % 4), dur: 7 + (i % 5) })), []);
  const confetti = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ left: 5 + ((i * 53) % 90), delay: 1.2 + (i % 6) * 0.15, rot: (i * 47) % 360 })), []);

  return (
    <div className={`nxw-root fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-background px-5 ${leaving ? "nxw-leave" : ""}`}>
      <div className="nxw-bg pointer-events-none absolute inset-0" />
      {[car1, car2, car3].map((src, i) => (
        <img key={src} src={src} alt="" aria-hidden className="nxw-car pointer-events-none absolute w-[70vw] max-w-[560px] rounded-3xl object-cover opacity-0" style={{ top: `${12 + i * 28}%`, animationDelay: `${i * 3}s` }} />
      ))}
      {particles.map((p, i) => (
        <span key={i} className="nxw-particle pointer-events-none absolute bottom-0 rounded-full bg-primary" style={{ left: `${p.left}%`, width: p.size, height: p.size, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s` }} />
      ))}
      {confetti.map((c, i) => (
        <span key={`c${i}`} className="nxw-confetti pointer-events-none absolute top-0 h-2.5 w-1 rounded-sm" style={{ left: `${c.left}%`, animationDelay: `${c.delay}s`, transform: `rotate(${c.rot}deg)`, background: i % 3 ? "var(--color-primary)" : "var(--color-info)" }} />
      ))}

      <button type="button" onClick={() => { setMuted((m) => !m); window.speechSynthesis?.cancel(); }} aria-label={muted ? "Unmute voice" : "Mute voice"} className="absolute right-4 top-4 z-10 grid size-10 place-items-center rounded-full border border-border bg-card/70 text-foreground backdrop-blur">
        {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
      </button>

      <div className="relative z-10 w-full max-w-md text-center">
        <div className="nxw-logo mx-auto grid size-20 place-items-center rounded-2xl bg-primary font-heading text-4xl font-bold text-primary-foreground">N</div>
        <h1 className="nxw-up mt-7 font-heading text-3xl font-bold tracking-tight" style={{ animationDelay: ".6s" }}>Welcome to Nexora{name ? "," : "!"}</h1>
        {name && <p className="nxw-name mt-1 font-heading text-4xl font-bold text-primary">{name}!</p>}
        <p className="mt-5 text-base leading-7 text-muted-foreground">
          {bodyWords.map((w, i) => (
            <span key={i} className={`nxw-word ${i < spoken ? "is-on" : ""}`}>{w} </span>
          ))}
        </p>
        <button type="button" onClick={() => void finish()} className="nxw-up mt-8 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-glow" style={{ animationDelay: "1.4s" }}>
          Continue to Dashboard <ArrowRight className="size-4" />
        </button>
      </div>
    </div>
  );
}
