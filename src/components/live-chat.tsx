import { useCallback, useEffect, useRef, useState } from "react";
import { Headset, MessageCircle, Paperclip, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { chatHeartbeat, getMyChat, markChatRead, sendChatMessage, type ChatMsg } from "@/lib/chat.functions";
import { Attachment, Avatar, DayDivider, PendingFile, Ticks, uploadChatFile, VoiceClip, CHAT_FILE_TYPES, formatBytes, isOnline } from "@/components/chat-bits";

type PendingFileT = { path: string; name: string; size: number };

export function LiveChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [text, setText] = useState("");
  const [file, setFile] = useState<PendingFileT | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [userId, setUserId] = useState("");
  const [seenAt, setSeenAt] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const openRef = useRef(open);
  openRef.current = open;

  const load = useCallback(async () => {
    try {
      const rows = await getMyChat() as ChatMsg[];
      setMessages(rows);
      const last = rows.filter((m) => m.sender === "admin").at(-1);
      setSeenAt(last?.read_at ?? null);
    } catch { /* signed out */ }
  }, []);

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => { if (data.user) { setUserId(data.user.id); void load(); } });
  }, [load]);

  // Realtime: new messages and read-status updates arrive instantly.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`chat-${userId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages", filter: `user_id=eq.${userId}` }, (payload) => {
        const row = payload.new as ChatMsg;
        if (payload.eventType === "INSERT" && row.sender === "admin" && !openRef.current) {
          toast(row.is_auto ? "Ella from Nexora Support" : row.audio_url ? "🎤 New voice message from Nexora Support" : "New message from Nexora Support", { description: String(row.body ?? "").slice(0, 90) });
        }
        void load();
      })
      .subscribe();
    void chatHeartbeat().catch(() => {});
    const poll = setInterval(() => { void load(); }, 30000);
    return () => { clearInterval(poll); void supabase.removeChannel(channel); };
  }, [userId, load]);

  const unread = messages.filter((m) => m.sender === "admin" && !m.read_at).length;

  useEffect(() => {
    if (open && unread > 0) void markChatRead().then(load).catch(() => {});
  }, [open, unread, load]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, open]);

  const pickFile = async (f?: File | null) => {
    if (!f || !userId) return;
    setUploading(true);
    try { setFile(await uploadChatFile(userId, f)); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed"); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  };

  const send = async () => {
    const body = text.trim();
    if ((!body && !file) || sending) return;
    setSending(true);
    try {
      await sendChatMessage({ data: { body, file: file ?? undefined } });
      setText(""); setFile(null);
      await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Unable to send"); }
    finally { setSending(false); }
  };

  if (!userId) return null;
  const online = isOnline(seenAt);

  return (
    <>
      {!open && (
        <button
          type="button"
          aria-label="Open live chat"
          onClick={() => setOpen(true)}
          className="nx-chat-pulse fixed bottom-5 right-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:scale-105"
        >
          <MessageCircle className="h-6 w-6" />
          {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-[11px] font-bold text-destructive-foreground">{unread}</span>}
        </button>
      )}
      {open && (
        <div className="fixed inset-x-3 bottom-3 z-50 flex h-[min(600px,88vh)] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-[min(390px,calc(100vw-2rem))]">
          <div className="flex items-center gap-3 border-b border-border bg-gradient-to-r from-primary to-primary/70 px-4 py-3 text-primary-foreground">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-primary-foreground/30 bg-primary-foreground/15"><Headset className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="font-heading text-sm font-bold leading-tight">Nexora Live Chat</p>
              <p className="flex items-center gap-1.5 text-[11px] opacity-90">
                <span className={`h-1.5 w-1.5 rounded-full ${online ? "bg-success" : "bg-primary-foreground/50"}`} />
                {online ? "Support is online" : "Ella and the support team reply here"}
              </p>
            </div>
            <button type="button" aria-label="Close live chat" onClick={() => setOpen(false)} className="rounded-lg p-1 transition hover:bg-primary-foreground/15"><X className="h-5 w-5" /></button>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto bg-background/50 px-3 py-3">
            {!messages.length && (
              <div className="mt-10 text-center">
                <Avatar name="Ella" size="lg" />
                <p className="mt-3 text-sm font-semibold">Ella from Nexora Support</p>
                <p className="mx-auto mt-1 max-w-[240px] text-xs text-muted-foreground">Send us a message and our support team will reply right here.</p>
              </div>
            )}
            {messages.map((m, i) => {
              const mine = m.sender === "user";
              const prev = messages[i - 1];
              const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
              const caption = m.body && m.body !== m.file_name ? m.body : "";
              return (
                <div key={m.id}>
                  {newDay && <DayDivider iso={m.created_at} />}
                  <div className={`flex ${mine ? "justify-end" : "justify-start"} py-0.5`}>
                    <div className={`flex max-w-[82%] flex-col ${mine ? "items-end" : "items-start"}`}>
                      <div className={`nx-chat-in whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm shadow-sm ${mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-secondary text-secondary-foreground"}`}>
                        {m.sender === "admin" && <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider opacity-70">{m.is_auto ? "Ella · Nexora Support" : "Nexora Support"}</p>}
                        {m.audio_url && (
                          <div className="space-y-1">
                            <VoiceClip url={m.audio_url} />
                            {caption && <p className="text-xs opacity-80">{caption}</p>}
                          </div>
                        )}
                        {!m.audio_url && m.image_url && <div className={caption ? "mb-1.5" : ""}><Attachment m={m} mine={mine} /></div>}
                        {!m.audio_url && !m.image_url && m.body}
                        <p className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-70">
                          {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          {mine && <><Ticks m={m} /></>}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={endRef} />
          </div>

          <div className="border-t border-border bg-card px-3 py-2.5">
            {file && <PendingFile file={file} onRemove={() => setFile(null)} />}
            <div className="flex items-end gap-2">
              <label className="icon-button cursor-pointer" title="Attach a file">
                <Paperclip className={`h-4 w-4 ${uploading ? "animate-pulse" : ""}`} />
                <input ref={fileRef} type="file" accept={CHAT_FILE_TYPES.join(",")} className="sr-only" aria-label="Attach a file" onChange={(e) => void pickFile(e.target.files?.[0])} />
              </label>
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
                placeholder="Type your message…"
                rows={1}
                maxLength={2000}
                className="min-h-10 max-h-28 resize-none"
              />
              <Button size="icon" aria-label="Send message" disabled={sending || uploading || (!text.trim() && !file)} onClick={() => void send()}><Send className="h-4 w-4" /></Button>
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {uploading ? "Uploading your file…" : `You can attach an image or PDF up to ${formatBytes(4_194_304)}.`}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
