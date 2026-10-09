import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { getMyChat, sendChatMessage } from "@/lib/chat.functions";

type Msg = { id: string; sender: "user" | "admin"; body: string; created_at: string };

export function LiveChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try { setMessages(await getMyChat()); } catch { /* signed out */ }
  }, []);

  useEffect(() => {
    if (!open) return;
    void load();
    const t = setInterval(() => void load(), 6000);
    return () => clearInterval(t);
  }, [open, load]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, open]);

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try { await sendChatMessage({ data: { body } }); setText(""); await load(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Unable to send"); }
    finally { setSending(false); }
  };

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
        </button>
      )}
      {open && (
        <div className="fixed bottom-4 right-4 z-50 flex h-[min(520px,80vh)] w-[min(360px,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
          <div className="flex items-center justify-between border-b border-border bg-primary px-4 py-3 text-primary-foreground">
            <div>
              <p className="font-heading text-sm font-semibold">Nexora Live Chat</p>
              <p className="text-xs opacity-80">Our team replies here and by email</p>
            </div>
            <button type="button" aria-label="Close live chat" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            {!messages.length && <p className="mt-6 text-center text-sm text-muted-foreground">Hi! Send us a message and our support team will reply.</p>}
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${m.sender === "user" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"}`}>
                  {m.sender === "admin" && <p className="mb-0.5 text-[10px] font-semibold uppercase opacity-70">Nexora Support</p>}
                  {m.body}
                  <p className="mt-1 text-[10px] opacity-60">{new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p>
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
