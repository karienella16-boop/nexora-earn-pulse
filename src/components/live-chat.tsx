import { useCallback, useEffect, useRef, useState } from "react";
import { Check, CheckCheck, MessageCircle, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { chatHeartbeat, getMyChat, markChatRead, sendChatMessage, type ChatMsg } from "@/lib/chat.functions";

export function LiveChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [userId, setUserId] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(open);
  openRef.current = open;

  const load = useCallback(async () => {
    try { setMessages(await getMyChat()); } catch { /* signed out */ }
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
          toast(row.is_auto ? "Ella from Nexora Support" : (row as any).audio_path ? "🎤 New voice message from Nexora Support" : "New message from Nexora Support", { description: row.body.slice(0, 90) });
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

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try { await sendChatMessage({ data: { body } }); setText(""); await load(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Unable to send"); }
    finally { setSending(false); }
  };

  if (!userId) return null;

  return (
    <>
      {!open && (
        <button
          type="button"
          aria-label="Open live chat"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-40 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg transition hover:scale-105"
        >
          <MessageCircle className="h-6 w-6" />
          {unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-[11px] font-bold text-destructive-foreground">{unread}</span>}
        </button>
      )}
      {open && (
        <div className="fixed bottom-4 right-4 z-50 flex h-[min(520px,80vh)] w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
          <div className="flex items-center justify-between border-b border-border bg-primary px-4 py-3 text-primary-foreground">
            <div>
              <p className="font-heading text-sm font-semibold">Nexora Live Chat</p>
              <p className="text-xs opacity-80">Ella and the support team reply here</p>
            </div>
            <button type="button" aria-label="Close live chat" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {!messages.length && <p className="mt-6 text-center text-sm text-muted-foreground">Hi! Send us a message and our support team will reply.</p>}
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${m.sender === "user" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
                  {m.sender === "admin" && <p className="mb-0.5 text-[10px] font-semibold uppercase opacity-70">{m.is_auto ? "Ella · Nexora Support" : "Nexora Support"}</p>}
                  {m.audio_url ? (
                    <div className="space-y-1">
                      <p className="text-[10px] font-semibold uppercase opacity-70">🎤 Voice message</p>
                      <audio controls preload="none" src={m.audio_url} className="h-9 max-w-full" />
                    </div>
                  ) : m.body}
                  <p className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-70">
                    {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    {m.sender === "user" && (m.read_at ? <><CheckCheck className="h-3 w-3" /> Seen</> : m.delivered_at ? <><CheckCheck className="h-3 w-3 opacity-60" /> Delivered</> : <><Check className="h-3 w-3" /> Sent</>)}
                  </p>
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
          <div className="flex items-end gap-2 border-t border-border p-3">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }}
              placeholder="Type your message…"
              rows={1}
              maxLength={2000}
              className="min-h-10 resize-none"
            />
            <Button size="icon" aria-label="Send message" disabled={sending || !text.trim()} onClick={() => void send()}><Send className="h-4 w-4" /></Button>
          </div>
        </div>
      )}
    </>
  );
}
