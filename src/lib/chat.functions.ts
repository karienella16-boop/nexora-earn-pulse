import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyClient = any;

async function assertAdmin(context: { supabase: AnyClient; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" as const });
  if (error || !data) throw new Error("Administrator access required");
}

async function admin(): Promise<AnyClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as AnyClient;
}

export type ChatMsg = { id: string; sender: "user" | "admin"; body: string; created_at: string; read_at: string | null; delivered_at: string | null; is_auto: boolean; voice: string | null; audio_url: string | null; image_url: string | null; file_name: string | null; file_size: number | null };

const MSG_COLS = "id, sender, body, created_at, read_at, delivered_at, is_auto, voice, audio_path, image_path, file_name, file_size";

async function signAll(db: AnyClient, bucket: string, paths: string[], urls: Map<string, string>) {
  if (!paths.length) return;
  const { data } = await db.storage.from(bucket).createSignedUrls(paths, 3600);
  for (const d of (data ?? []) as any[]) if (d.path && d.signedUrl) urls.set(d.path, d.signedUrl);
}

/** Attach playable / viewable URLs to voice clips and uploaded files. */
async function withMedia(db: AnyClient, rows: any[]): Promise<ChatMsg[]> {
  const urls = new Map<string, string>();
  await signAll(db, "chat-voice", rows.filter((r) => r.audio_path).map((r) => r.audio_path as string), urls);
  await signAll(db, "chat-files", rows.filter((r) => r.image_path).map((r) => r.image_path as string), urls);
  return rows.map(({ audio_path, image_path, ...r }) => ({
    ...r,
    audio_url: audio_path ? urls.get(audio_path) ?? null : null,
    image_url: image_path ? urls.get(image_path) ?? null : null,
  })) as ChatMsg[];
}
const withAudio = withMedia;

export const VOICES = {
  ng_male_calm: { label: "Nigerian male · Calm", name: "Charon", who: "a Nigerian man", style: "calm, steady and reassuring" },
  ng_male_friendly: { label: "Nigerian male · Friendly", name: "Puck", who: "a Nigerian man", style: "warm, friendly and welcoming" },
  ng_male_pro: { label: "Nigerian male · Professional", name: "Orus", who: "a Nigerian man", style: "confident, clear and professional, like a bank customer-care officer" },
  ng_female_calm: { label: "Nigerian female · Calm", name: "Achernar", who: "a Nigerian woman", style: "calm, soft and reassuring" },
  ng_female_friendly: { label: "Nigerian female · Friendly", name: "Kore", who: "a Nigerian woman", style: "warm, friendly and welcoming" },
  ng_female_pro: { label: "Nigerian female · Professional", name: "Erinome", who: "a Nigerian woman", style: "confident, clear and professional, like a bank customer-care officer" },
} as const;
export type VoiceKey = keyof typeof VOICES;
const voiceEnum = z.enum(["ng_male_calm", "ng_male_friendly", "ng_male_pro", "ng_female_calm", "ng_female_friendly", "ng_female_pro"]);

function voicePrompt(voice: VoiceKey, text: string) {
  const v = VOICES[voice];
  return `Speak as ${v.who} from Lagos speaking fluent, standard Nigerian English with a natural, genuine Nigerian accent and intonation. Tone: ${v.style}. Sound like a real person, not a machine: natural human pauses, relaxed breathing rhythm, smooth sentence flow and expressive (not flat) delivery. Do not use Pidgin, slang or an exaggerated accent. Read only the following message aloud, word for word:\n\n${text}`;
}

const INTRO = "Hello! 👋 My name is Ella, and I’m a customer support representative at Nexora Earn. May I know the purpose of your message so I can assist you? I’m here to help you with any questions or concerns you may have. 😊";

/* ---------- Member live chat ---------- */

export const markChatRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    await db.from("chat_messages").update({ read_at: new Date().toISOString() }).eq("user_id", context.userId).eq("sender", "admin").is("read_at", null);
    return { ok: true };
  });

export const getMyChat = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const now = new Date().toISOString();
    await db.from("profiles").update({ last_seen_at: now }).eq("id", context.userId);
    await db.from("chat_messages").update({ delivered_at: now }).eq("user_id", context.userId).eq("sender", "admin").is("delivered_at", null);
    const { data } = await db.from("chat_messages").select(MSG_COLS).eq("user_id", context.userId).order("created_at", { ascending: true }).limit(200);
    return withAudio(db, data ?? []);
  });

/** An uploaded file the sender already placed in the private chat-files bucket. */
const attachmentSchema = z.object({
  path: z.string().min(4).max(300),
  name: z.string().trim().min(1).max(160),
  size: z.number().int().positive().max(4_194_304),
});

export const sendChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => {
    // Members may only send text: photos, documents and voice notes come from the support team.
    if ((data as { file?: unknown })?.file !== undefined) throw new Error("Only our support team can send photos, documents and voice messages.");
    return z.object({ body: z.string().trim().max(2000).default("") }).parse(data);
  })
  .handler(async ({ data, context }) => {
    const db = await admin();
    const { data: me } = await db.from("profiles").select("account_status").eq("id", context.userId).maybeSingle();
    if (me && me.account_status !== "active") throw new Error("Your account is not active. Please contact support.");
    const body = data.body;
    if (!body) throw new Error("Type a message first.");
    // Basic flood protection: max 10 messages per minute.
    const since = new Date(Date.now() - 60_000).toISOString();
    const { count } = await db.from("chat_messages").select("id", { count: "exact", head: true }).eq("user_id", context.userId).eq("sender", "user").gte("created_at", since);
    if ((count ?? 0) >= 10) throw new Error("You are sending messages too fast. Please wait a moment.");

    const { data: row, error } = await db.from("chat_messages").insert({
      user_id: context.userId, sender: "user", body,
    }).select("id").single();
    if (error) throw new Error("Unable to send your message");

    // Ella's introduction: sent once per conversation (unique index guarantees no duplicates).
    const { count: introCount } = await db.from("chat_messages").select("id", { count: "exact", head: true }).eq("user_id", context.userId).eq("is_auto", true);
    if (!introCount) {
      await db.from("chat_messages").insert({ user_id: context.userId, sender: "admin", body: INTRO, is_auto: true, created_at: new Date(Date.now() + 1000).toISOString() });
    }

    const { notifyAdminByEmail } = await import("./email-notify.server");
    await notifyAdminByEmail({
      toggleKey: "admin_email_live_chat",
      notificationType: "live_chat_message",
      relatedType: "account",
      relatedId: row.id,
      userId: context.userId,
      subject: "💬 Nexora — New Live Chat Message",
      heading: "New live chat message",
      intro: `Message: "${data.body.slice(0, 500)}"`,
      status: "Awaiting reply",
      reviewPath: `/admin/support?chat=${context.userId}`,
      reviewLabel: "Reply in the Admin Panel",
    });
    return { ok: true };
  });

/* ---------- Admin live chat ---------- */

export const adminListChats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data } = await db.from("chat_messages").select("user_id, sender, body, created_at, read_at, audio_path, image_path").order("created_at", { ascending: false }).limit(1000);
    const threads = new Map<string, { user_id: string; last: string; last_at: string; unread: number }>();
    for (const m of (data ?? []) as any[]) {
      const preview = m.audio_path ? `🎤 ${m.body}` : m.image_path ? `📎 ${m.file_name ?? m.body}` : m.body;
      const t = threads.get(m.user_id) ?? { user_id: m.user_id, last: preview, last_at: m.created_at, unread: 0 };
      if (m.sender === "user" && !m.read_at) t.unread += 1;
      threads.set(m.user_id, t);
    }
    const ids = [...threads.keys()];
    const { data: profiles } = ids.length ? await db.from("profiles").select("id, first_name, last_name, last_seen_at").in("id", ids) : { data: [] };
    const { data: emails } = ids.length ? await db.rpc("admin_chat_user_emails", { _ids: ids }) : { data: [] };
    return [...threads.values()]
      .sort((a, b) => new Date(b.last_at).getTime() - new Date(a.last_at).getTime())
      .map((t) => {
        const p = (profiles ?? []).find((x: any) => x.id === t.user_id);
        const email = (emails ?? []).find((x: any) => x.id === t.user_id)?.email ?? "";
        return { ...t, email, last_seen_at: (p as any)?.last_seen_at ?? null, name: p ? `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() || "Member" : "Member" };
      });
  });

export const adminGetChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ userId: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const now = new Date().toISOString();
    await db.from("chat_messages").update({ read_at: now, delivered_at: now }).eq("user_id", data.userId).eq("sender", "user").is("read_at", null);
    const { data: rows } = await db.from("chat_messages").select(MSG_COLS).eq("user_id", data.userId).order("created_at", { ascending: true }).limit(300);
    const { data: u } = await db.auth.admin.getUserById(data.userId);
    const { data: p } = await db.from("profiles").select("first_name, last_name, phone, dial_code, country, account_status, created_at, last_seen_at").eq("id", data.userId).maybeSingle();
    const { data: w } = await db.from("wallets").select("available_balance").eq("user_id", data.userId).maybeSingle();
    return { messages: await withAudio(db, rows ?? []), email: u?.user?.email ?? "", profile: p ?? null, balance: (w as any)?.available_balance ?? null };
  });

export const adminReplyChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ userId: z.string().uuid(), body: z.string().trim().max(2000).default(""), audioPath: z.string().max(300).optional(), voice: voiceEnum.optional(), file: attachmentSchema.optional() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    let audioPath: string | null = null;
    if (data.audioPath) {
      // Only voice files this admin generated for this exact member may be attached.
      if (!data.audioPath.startsWith(`${data.userId}/${context.userId}-`) || !data.voice) throw new Error("Invalid voice message");
      audioPath = data.audioPath;
    }
    // Only files this admin uploaded into this member's conversation folder may be attached.
    if (data.file && !data.file.path.startsWith(`${data.userId}/admin-`)) throw new Error("Invalid attachment");
    const body = data.body || data.file?.name || "Attachment";
    const { data: row, error } = await db.from("chat_messages").insert({ user_id: data.userId, sender: "admin", body, admin_id: context.userId, audio_path: audioPath, voice: audioPath ? data.voice : null, image_path: data.file?.path ?? null, file_name: data.file?.name ?? null, file_size: data.file?.size ?? null }).select("id").single();
    if (error) throw new Error("Unable to send reply");
    await db.from("notifications").insert({ user_id: data.userId, title: "Support replied", message: body.slice(0, 200), type: "info" });
    const { data: profile } = await db.from("profiles").select("first_name").eq("id", data.userId).maybeSingle();
    const { notifyMemberByEmail } = await import("./email-notify.server");
    await notifyMemberByEmail({
      userId: data.userId,
      templateName: "chat-reply",
      notificationType: "live_chat_reply",
      relatedType: "account",
      relatedId: row.id,
      templateData: { name: profile?.first_name ?? "", message: body },
    });
    return { ok: true };
  });

export const adminDeleteChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data: row } = await db.from("chat_messages").select("id, user_id, audio_path, image_path, sender, is_auto").eq("id", data.id).maybeSingle();
    if (!row) throw new Error("Message not found");
    if (row.sender !== "admin" || row.is_auto) throw new Error("Only messages you sent can be deleted");
    const { error } = await db.from("chat_messages").delete().eq("id", data.id);
    if (error) throw new Error("Unable to delete message");
    if (row.audio_path) await db.storage.from("chat-voice").remove([row.audio_path]);
    if (row.image_path) await db.storage.from("chat-files").remove([row.image_path]);
    await db.from("audit_logs").insert({ admin_id: context.userId, action: "chat_message_deleted", target: row.user_id, previous_value: { message_id: row.id }, new_value: null });
    return { ok: true };
  });

export const chatHeartbeat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    await db.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", context.userId);
    return { ok: true };
  });

export const adminFindUserByEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ email: z.string().trim().email().max(255) }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data: rows } = await db.rpc("admin_find_user_by_email", { _email: data.email });
    const u = (rows ?? [])[0];
    return u ? { userId: u.id as string } : { userId: null };
  });

/** Admin-only: turn text into a voice clip, stored privately for preview before sending. */
export const adminGenerateVoice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ userId: z.string().uuid(), text: z.string().trim().min(1).max(1500), voice: voiceEnum }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { generateSpeech, GatewayError } = await import("@lovable.dev/ai-gateway");
    let blob: Blob;
    try {
      const res = await generateSpeech({
        model: "google/gemini-3.1-flash-tts-preview",
        contents: [{ role: "user", parts: [{ text: voicePrompt(data.voice, data.text) }] }],
        generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: VOICES[data.voice].name } } } },
      });
      blob = await res.blob();
    } catch (e) {
      console.error("TTS failed", e);
      if (e instanceof GatewayError && e.httpStatus === 402) throw new Error("Voice credits exhausted. Please top up and try again.");
      if (e instanceof GatewayError && e.httpStatus === 429) throw new Error("Too many voice requests. Please wait a moment.");
      throw new Error("Unable to generate voice right now");
    }
    const db = await admin();
    const path = `${data.userId}/${context.userId}-${Date.now()}.wav`;
    const { error } = await db.storage.from("chat-voice").upload(path, new Uint8Array(await blob.arrayBuffer()), { contentType: "audio/wav" });
    if (error) throw new Error("Unable to save voice clip");
    const { data: signed } = await db.storage.from("chat-voice").createSignedUrl(path, 3600);
    return { path, url: signed?.signedUrl ?? "" };
  });

/* ---------- Admin car plan pricing ---------- */

export const adminListCarPlans = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data } = await db.from("car_plans").select("id, name, price, reward_amount, active, sort_order").eq("category", "car").order("sort_order");
    return (data ?? []) as { id: string; name: string; price: number; reward_amount: number; active: boolean }[];
  });

export const adminUpdateCarPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid(), price: z.number().positive().max(100_000_000), rewardAmount: z.number().min(0).max(100_000_000) }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data: prev } = await db.from("car_plans").select("price, reward_amount, name").eq("id", data.id).maybeSingle();
    if (!prev) throw new Error("Plan not found");
    const { error } = await db.from("car_plans").update({ price: data.price, reward_amount: data.rewardAmount }).eq("id", data.id);
    if (error) throw new Error("Unable to update plan");
    await db.from("audit_logs").insert({ admin_id: context.userId, action: "car_plan_updated", target: prev.name, previous_value: { price: prev.price, reward_amount: prev.reward_amount }, new_value: { price: data.price, reward_amount: data.rewardAmount } });
    return { ok: true };
  });

const promoInput = z.object({
  name: z.string().trim().min(2).max(120),
  price: z.number().positive().max(100_000_000),
  rewardAmount: z.number().min(0).max(100_000_000),
  description: z.string().trim().max(1000).default(""),
  terms: z.string().trim().min(5).max(3000),
  eligibility: z.string().trim().max(500).default("Registered members with an active account"),
  active: z.boolean(),
});

export const adminListPromotions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data } = await db.from("car_plans").select("id, name, price, reward_amount, description, terms, eligibility, active, sort_order").eq("category", "promotion").order("sort_order");
    return (data ?? []) as { id: string; name: string; price: number; reward_amount: number; description: string | null; terms: string; eligibility: string; active: boolean; sort_order: number }[];
  });

export const adminSavePromotion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => promoInput.extend({ id: z.string().uuid().optional() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const row = { name: data.name, price: data.price, reward_amount: data.rewardAmount, description: data.description, terms: data.terms, eligibility: data.eligibility || "Registered members with an active account", active: data.active };
    if (data.id) {
      const { data: prev } = await db.from("car_plans").select("*").eq("id", data.id).eq("category", "promotion").maybeSingle();
      if (!prev) throw new Error("Promotion not found");
      const { error } = await db.from("car_plans").update(row).eq("id", data.id);
      if (error) throw new Error("Unable to update promotion");
      await db.from("audit_logs").insert({ admin_id: context.userId, action: "promotion_updated", target: data.name, previous_value: prev, new_value: row });
    } else {
      const { data: last } = await db.from("car_plans").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
      const { error } = await db.from("car_plans").insert({ ...row, category: "promotion", image_key: "promo", sort_order: Number(last?.sort_order ?? 100) + 1 });
      if (error) throw new Error("Unable to create promotion");
      await db.from("audit_logs").insert({ admin_id: context.userId, action: "promotion_created", target: data.name, new_value: row });
    }
    return { ok: true };
  });

export const adminDeletePromotion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const db = await admin();
    const { data: prev } = await db.from("car_plans").select("id, name").eq("id", data.id).eq("category", "promotion").maybeSingle();
    if (!prev) throw new Error("Promotion not found");
    const { count } = await db.from("payments").select("id", { count: "exact", head: true }).eq("car_plan_id", data.id);
    if ((count ?? 0) > 0) {
      await db.from("car_plans").update({ active: false }).eq("id", data.id);
      await db.from("audit_logs").insert({ admin_id: context.userId, action: "promotion_deactivated", target: prev.name, reason: "Has payment history; deactivated instead of deleted" });
      return { deleted: false };
    }
    const { error } = await db.from("car_plans").delete().eq("id", data.id);
    if (error) throw new Error("Unable to delete promotion");
    await db.from("audit_logs").insert({ admin_id: context.userId, action: "promotion_deleted", target: prev.name });
    return { deleted: true };
  });
