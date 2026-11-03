import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, Check, CheckCheck, Mic, Search, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  adminDeleteChatMessage, adminFindUserByEmail, adminGenerateVoice, adminGetChat, adminListChats, adminReplyChat,
  VOICES, type ChatMsg, type VoiceKey,
} from "@/lib/chat.functions";

const ONLINE_MS = 75_000;
const isOnline = (t?: string | null) => !!t && Date.now() - new Date(t).getTime() < ONLINE_MS;
const lastSeen = (t?: string | null) => (isOnline(t) ? "Online" : t ? `Last seen ${new Date(t).toLocaleString()}` : "Offline");

type ChatData = { messages: ChatMsg[]; email: string; profile: any; balance: number | null };

function Status({ m }: { m: ChatMsg }) {
  if (m.read_at) return <span className="inline-flex items-center gap-0.5"><CheckCheck className="h-3 w-3" /> Seen</span>;
  if (m.delivered_at) return <span className="inline-flex items-center gap-0.5"><CheckCheck className="h-3 w-3 opacity-60" /> Delivered</span>;
  return <span className="inline-flex items-center gap-0.5"><Check className="h-3 w-3" /> Sent</span>;
}

export function AdminLiveChat() {
  const location = useLocation();
  const [threads, setThreads] = useState<any[]>([]);
  const [active, setActive] = useState(String((location.search as any)?.chat ?? ""));
  const [chat, setChat] = useState<ChatData | null>(null);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [email, setEmail] = useState("");
  const [searching, setSearching] = useState(false);
  const [voice, setVoice] = useState<VoiceKey>("ng_female_pro");
  const [clip, setClip] = useState<{ path: string; url: string; text: string; voice: VoiceKey } | null>(null);
  const [converting, setConverting] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [, tick] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  const loadThreads = useCallback(async () => { try { setThreads(await adminListChats() as any[]); } catch { /* ignore */ } }, []);
  const loadChat = useCallback(async (id: string) => { if (!id) { setChat(null); return; } try { setChat(await adminGetChat({ data: { userId: id } }) as any); } catch { toast.error("Unable to open chat"); } }, []);

  useEffect(() => { void loadThreads(); const t = setInterval(() => { void loadThreads(); if (activeRef.current) void loadChat(activeRef.current); tick((n) => n + 1); }, 30000); return () => clearInterval(t); }, [loadThreads, loadChat]);
  useEffect(() => { setClip(null); setSelected(null); void loadChat(active); }, [active, loadChat]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chat?.messages.length]);

  useEffect(() => {
    const channel = supabase
      .channel(`admin-live-chat-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages" }, (payload) => {
        const row = payload.new as any;
        if (payload.eventType === "INSERT" && row?.sender === "user" && row.user_id !== activeRef.current) toast("New live chat message", { description: String(row.body).slice(0, 90) });
        void loadThreads();
        if (row?.user_id && row.user_id === activeRef.current) void loadChat(activeRef.current);
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [loadThreads, loadChat]);

  const search = async () => {
    if (!email.trim() || searching) return;
    setSearching(true);
    try {
      const r = await adminFindUserByEmail({ data: { email: email.trim() } });
      if (!r.userId) toast.error("No registered user with that email");
      else setActive(r.userId);
    } catch { toast.error("Enter a valid email address"); }
    finally { setSearching(false); }
  };

  const sendText = async () => {
    if (!reply.trim() || sending) return;
    setSending(true);
    try { await adminReplyChat({ data: { userId: active, body: reply.trim() } }); setReply(""); await loadChat(active); await loadThreads(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Unable to send"); }
    finally { setSending(false); }
  };

  const convert = async () => {
    const text = reply.trim();
    if (!text || converting) return;
    setConverting(true);
    try { const r = await adminGenerateVoice({ data: { userId: active, text, voice } }); setClip({ ...r, text, voice }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Unable to convert"); }
    finally { setConverting(false); }
  };

  const sendVoice = async () => {
    if (!clip || sending) return;
    setSending(true);
    try { await adminReplyChat({ data: { userId: active, body: clip.text, audioPath: clip.path, voice: clip.voice } }); setClip(null); setReply(""); toast.success("Voice message sent"); await loadChat(active); await loadThreads(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Unable to send"); }
    finally { setSending(false); }
  };

  const remove = async (id: string) => {
    setSelected(null);
    try { await adminDeleteChatMessage({ data: { id } }); toast.success("Message deleted"); await loadChat(active); await loadThreads(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Unable to delete"); }
  };

  const p = chat?.profile;
  const name = p ? `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() || "Member" : "Member";

  return (
    <div className="mb-5 grid gap-4 md:grid-cols-[300px_1fr]">
      <div className={`rounded-xl border border-border bg-card ${active ? "hidden md:block" : ""}`}>
        <div className="space-y-2 border-b border-border/70 p-4">
          <p className="font-heading font-semibold">Live chat</p>
          <div className="flex gap-2">
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void search(); }} placeholder="Find user by email" />
            <Button size="icon" aria-label="Search user" disabled={searching} onClick={() => void search()}><Search className="h-4 w-4" /></Button>
          </div>
        </div>
        <div className="max-h-[480px] divide-y divide-border/70 overflow-y-auto">
          {threads.map((t) => (
            <button key={t.user_id} type="button" onClick={() => setActive(t.user_id)} className={`block w-full p-4 text-left ${active === t.user_id ? "bg-secondary" : ""}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium"><span className={`h-2 w-2 rounded-full ${isOnline(t.last_seen_at) ? "bg-primary" : "bg-muted-foreground/40"}`} />{t.name}</span>
                {t.unread > 0 && <span className="chip">{t.unread} new</span>}
              </div>
              <p className="truncate text-xs text-muted-foreground">{t.last}</p>
            </button>
          ))}
          {!threads.length && <p className="p-6 text-center text-sm text-muted-foreground">No chats yet. Search a user by email to start one.</p>}
        </div>
      </div>

      <div className={`rounded-xl border border-border bg-card ${active ? "" : "hidden md:block"}`}>
        {!active || !chat ? <p className="p-10 text-center text-sm text-muted-foreground">Select a conversation or search a user by email.</p> : (
          <div className="flex h-[640px] max-h-[85vh] flex-col">
            <div className="flex items-start gap-3 border-b border-border/70 p-4">
              <button type="button" aria-label="Back" className="md:hidden" onClick={() => setActive("")}><ArrowLeft className="h-5 w-5" /></button>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{name}</p>
                <p className="truncate text-xs text-muted-foreground">{chat.email}{p?.phone ? ` · ${p.dial_code ?? ""}${p.phone}` : ""}</p>
                <p className="text-xs text-muted-foreground">
                  <span className={isOnline(p?.last_seen_at) ? "text-primary" : ""}>{lastSeen(p?.last_seen_at)}</span>
                  {p?.account_status ? ` · ${p.account_status}` : ""}{chat.balance != null ? ` · Balance ${Number(chat.balance).toLocaleString()}` : ""}{p?.country ? ` · ${p.country}` : ""}
                </p>
              </div>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-4" onClick={() => setSelected(null)}>
              {!chat.messages.length && <p className="mt-6 text-center text-sm text-muted-foreground">No messages yet. Send the first message below.</p>}
              {chat.messages.map((m) => {
                const mine = m.sender === "admin" && !m.is_auto;
                const open = selected === m.id;
                return (
                  <div key={m.id} className={`flex ${m.sender === "admin" ? "justify-end" : "justify-start"}`}>
                    <div className="max-w-[80%]">
                      <div
                        role={mine ? "button" : undefined}
                        tabIndex={mine ? 0 : undefined}
                        aria-label={mine ? "Show message options" : undefined}
                        aria-expanded={mine ? open : undefined}
                        onClick={mine ? (e) => { e.stopPropagation(); setSelected(open ? null : m.id); } : undefined}
                        onKeyDown={mine ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setSelected(open ? null : m.id); } } : undefined}
                        className={`whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm ${mine ? "cursor-pointer bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"} ${open ? "ring-2 ring-primary/70 ring-offset-2 ring-offset-card" : ""}`}
                      >
                        {m.is_auto && <p className="mb-0.5 text-[10px] font-semibold uppercase opacity-70">Auto intro · Ella</p>}
                        {m.audio_url ? (
                          <div className="space-y-1">
                            <p className="text-[10px] font-semibold uppercase opacity-70">🎤 Voice · {VOICES[m.voice as VoiceKey]?.label ?? "Voice"}</p>
                            <audio controls preload="none" src={m.audio_url} className="h-9 max-w-full" onClick={(e) => e.stopPropagation()} />
                            <p className="text-xs opacity-80">{m.body}</p>
                          </div>
                        ) : m.body}
                        <p className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-70">{new Date(m.created_at).toLocaleString([], { dateStyle: "short", timeStyle: "short" })}{m.sender === "admin" && <> · <Status m={m} /></>}</p>
                      </div>
                      {open && (
                        <div className="mt-1 flex justify-end gap-2">
                          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setSelected(null); }}>Cancel</Button>
                          <Button size="sm" variant="destructive" onClick={(e) => { e.stopPropagation(); void remove(m.id); }}><Trash2 className="mr-1 h-4 w-4" />Delete</Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>
            <div className="space-y-2 border-t border-border/70 p-3">
              {clip && (
                <div className="space-y-2 rounded-lg border border-primary/40 bg-secondary p-2">
                  <p className="text-xs font-semibold">Preview · {VOICES[clip.voice].label}</p>
                  <audio controls autoPlay src={clip.url} className="h-9 w-full" />
                  <div className="flex gap-2">
                    <Button size="sm" disabled={sending} onClick={() => void sendVoice()}><Send className="mr-1 h-4 w-4" />Send Voice Message</Button>
                    <Button size="sm" variant="outline" onClick={() => setClip(null)}>Discard</Button>
                  </div>
                </div>
              )}
              <Textarea value={reply} onChange={(e) => { setReply(e.target.value); if (clip) setClip(null); }} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendText(); } }} placeholder="Type your message…" rows={2} maxLength={1500} />
              <div className="flex flex-wrap items-center gap-2">
                <select aria-label="Voice" value={voice} onChange={(e) => { setVoice(e.target.value as VoiceKey); setClip(null); }} className="h-9 rounded-md border border-input bg-background px-2 text-sm">
                  {(Object.keys(VOICES) as VoiceKey[]).map((k) => <option key={k} value={k}>{VOICES[k].label}</option>)}
                </select>
                <Button size="sm" variant="outline" disabled={converting || !reply.trim()} onClick={() => void convert()}><Mic className="mr-1 h-4 w-4" />{converting ? "Converting…" : "Convert to Voice"}</Button>
                <Button size="sm" className="ml-auto" disabled={sending || !reply.trim()} onClick={() => void sendText()}><Send className="mr-1 h-4 w-4" />Send text</Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
