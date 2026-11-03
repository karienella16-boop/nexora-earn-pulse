import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, Mail, MessagesSquare, Mic, Paperclip, Search, Send, Sparkles, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import {
  adminDeleteChatMessage, adminFindUserByEmail, adminGenerateVoice, adminGetChat, adminListChats, adminReplyChat,
  VOICES, type ChatMsg, type VoiceKey,
} from "@/lib/chat.functions";
import { Attachment, Avatar, DayDivider, PendingFile, Ticks, uploadChatFile, VoiceClip, formatBytes, isOnline, presenceLabel, timeOf, CHAT_FILE_TYPES } from "@/components/chat-bits";

type Thread = { user_id: string; name: string; email: string; last: string; last_at: string; unread: number; last_seen_at: string | null };
type ChatData = { messages: ChatMsg[]; email: string; profile: any; balance: number | null };
type PendingFileT = { path: string; name: string; size: number };

const money = (n: number) => `₦${Number(n).toLocaleString()}`;

export function AdminLiveChat() {
  const location = useLocation();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [active, setActive] = useState(String((location.search as any)?.chat ?? ""));
  const [chat, setChat] = useState<ChatData | null>(null);
  const [reply, setReply] = useState("");
  const [file, setFile] = useState<PendingFileT | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [email, setEmail] = useState("");
  const [searching, setSearching] = useState(false);
  const [voiceMode, setVoiceMode] = useState(false);
  const [voice, setVoice] = useState<VoiceKey>("ng_female_pro");
  const [clip, setClip] = useState<{ path: string; url: string; text: string; voice: VoiceKey } | null>(null);
  const [converting, setConverting] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [, tick] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  const loadThreads = useCallback(async () => { try { setThreads(await adminListChats() as Thread[]); } catch { /* ignore */ } }, []);
  const loadChat = useCallback(async (id: string) => {
    if (!id) { setChat(null); return; }
    try { setChat(await adminGetChat({ data: { userId: id } }) as ChatData); } catch { toast.error("Unable to open chat"); }
  }, []);

  useEffect(() => {
    void loadThreads();
    const t = setInterval(() => { void loadThreads(); if (activeRef.current) void loadChat(activeRef.current); tick((n) => n + 1); }, 30000);
    return () => clearInterval(t);
  }, [loadThreads, loadChat]);

  useEffect(() => { setClip(null); setSelected(null); setFile(null); void loadChat(active); }, [active, loadChat]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chat?.messages.length]);

  // New messages arrive without a refresh.
  useEffect(() => {
    const channel = supabase
      .channel(`admin-live-chat-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_messages" }, (payload) => {
        const row = payload.new as any;
        if (payload.eventType === "INSERT" && row?.sender === "user" && row.user_id !== activeRef.current) {
          toast("New live chat message", { description: String(row.body ?? "").slice(0, 90) });
        }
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

  const pickFile = async (f?: File | null) => {
    if (!f || !active) return;
    setUploading(true);
    try { setFile(await uploadChatFile(active, f, "admin-")); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Upload failed"); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  };

  const sendText = async () => {
    const body = reply.trim();
    if ((!body && !file) || sending) return;
    setSending(true);
    try {
      await adminReplyChat({ data: { userId: active, body, file: file ?? undefined } });
      setReply(""); setFile(null); setVoiceMode(false);
      await loadChat(active); await loadThreads();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Unable to send"); }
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
    try {
      await adminReplyChat({ data: { userId: active, body: clip.text, audioPath: clip.path, voice: clip.voice } });
      setClip(null); setReply(""); setVoiceMode(false);
      toast.success("Voice message sent");
      await loadChat(active); await loadThreads();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Unable to send"); }
    finally { setSending(false); }
  };

  const remove = async (id: string) => {
    setSelected(null);
    try { await adminDeleteChatMessage({ data: { id } }); toast.success("Message deleted"); await loadChat(active); await loadThreads(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Unable to delete"); }
  };

  const p = chat?.profile;
  const name = p ? `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() || "Member" : "Member";
  const totalUnread = threads.reduce((n, t) => n + t.unread, 0);
  const messages = chat?.messages ?? [];

  return (
    <div className="surface mb-5 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 bg-gradient-to-r from-secondary via-card to-card px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl border border-primary/40 bg-primary/10 text-primary"><MessagesSquare className="h-5 w-5" /></span>
          <div>
            <p className="eyebrow">Member support</p>
            <h2 className="font-heading text-lg font-bold leading-tight">Live Chat</h2>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip">{threads.length} conversation{threads.length === 1 ? "" : "s"}</span>
          {totalUnread > 0 && <span className="chip border-primary/50 text-primary">{totalUnread} unread</span>}
        </div>
      </div>

      <div className="grid lg:grid-cols-[330px_1fr]">
        {/* ---------- conversation list ---------- */}
        <aside className={`min-w-0 flex-col border-border/70 lg:flex lg:border-r ${active ? "hidden lg:flex" : "flex"}`}>
          <div className="border-b border-border/70 p-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") void search(); }}
                  placeholder="Search member by email"
                  className="pl-9"
                  aria-label="Search member by email"
                />
              </div>
              <Button size="icon" aria-label="Search member" disabled={searching} onClick={() => void search()}><Search className="h-4 w-4" /></Button>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">Type an email to open or start a conversation with any registered member.</p>
          </div>

          <div className="max-h-[380px] flex-1 overflow-y-auto lg:max-h-[560px]">
            {threads.map((t) => (
              <button
                key={t.user_id}
                type="button"
                onClick={() => setActive(t.user_id)}
                aria-current={active === t.user_id}
                className={`flex w-full items-start gap-3 border-b border-border/50 px-3 py-3 text-left transition hover:bg-secondary/70 ${active === t.user_id ? "bg-secondary" : ""}`}
              >
                <Avatar name={t.name} online={isOnline(t.last_seen_at)} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{t.name}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">{timeOf(t.last_at)}</span>
                  </span>
                  <span className="block truncate text-[11px] text-muted-foreground">{t.email || "—"}</span>
                  <span className="mt-0.5 flex items-center gap-2">
                    <span className="line-clamp-1 flex-1 text-xs text-muted-foreground">{t.last}</span>
                    {t.unread > 0 && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">{t.unread}</span>}
                  </span>
                </span>
              </button>
            ))}
            {!threads.length && <p className="p-6 text-center text-sm text-muted-foreground">No conversations yet. Search a member by email to start one.</p>}
          </div>
        </aside>

        {/* ---------- selected conversation ---------- */}
        <section className={`min-w-0 flex-col ${active ? "flex" : "hidden lg:flex"}`}>
          {!active || !chat ? (
            <div className="grid h-[420px] place-items-center p-10 text-center text-sm text-muted-foreground">
              <span>
                <MessagesSquare className="mx-auto mb-3 h-8 w-8 opacity-40" />
                Select a conversation, or search a member by email to message them.
              </span>
            </div>
          ) : (
            <div className="flex h-[640px] max-h-[85vh] flex-col">
              <div className="flex items-center gap-3 border-b border-border/70 bg-secondary/40 px-4 py-3">
                <button type="button" aria-label="Back to conversations" className="lg:hidden" onClick={() => setActive("")}><ArrowLeft className="h-5 w-5" /></button>
                <Avatar name={name} online={isOnline(p?.last_seen_at)} size="lg" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-heading text-sm font-bold">{name}</p>
                  <p className="truncate text-xs text-muted-foreground">{chat.email}{p?.phone ? ` · ${p.dial_code ?? ""}${p.phone}` : ""}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                    <span className={isOnline(p?.last_seen_at) ? "text-success" : "text-muted-foreground"}>{presenceLabel(p?.last_seen_at)}</span>
                    {p?.account_status && <span className={`chip !py-0.5 !text-[10px] ${p.account_status === "active" ? "" : "border-destructive/50 text-destructive"}`}>{p.account_status}</span>}
                    {chat.balance != null && <span className="chip !py-0.5 !text-[10px]">Balance {money(chat.balance)}</span>}
                    {p?.country && <span className="chip !py-0.5 !text-[10px]">{p.country}</span>}
                  </p>
                </div>
              </div>

              <div className="flex-1 space-y-1 overflow-y-auto bg-background/40 px-4 py-3" onClick={() => setSelected(null)}>
                {!messages.length && <p className="mt-8 text-center text-sm text-muted-foreground">No messages yet. Send the first message below.</p>}
                {messages.map((m, i) => {
                  const mine = m.sender === "admin";
                  const deletable = mine && !m.is_auto;
                  const open = selected === m.id;
                  const prev = messages[i - 1];
                  const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
                  const caption = m.body && m.body !== m.file_name ? m.body : "";
                  return (
                    <div key={m.id}>
                      {newDay && <DayDivider iso={m.created_at} />}
                      <div className={`flex ${mine ? "justify-end" : "justify-start"} py-0.5`}>
                        <div className={`flex max-w-[82%] flex-col ${mine ? "items-end" : "items-start"}`}>
                          <div
                            role={deletable ? "button" : undefined}
                            tabIndex={deletable ? 0 : undefined}
                            aria-label={deletable ? "Show message options" : undefined}
                            aria-expanded={deletable ? open : undefined}
                            onClick={deletable ? (e) => { e.stopPropagation(); setSelected(open ? null : m.id); } : undefined}
                            onKeyDown={deletable ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); setSelected(open ? null : m.id); } } : undefined}
                            className={`nx-chat-in whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm shadow-sm ${mine ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-secondary text-secondary-foreground"} ${deletable ? "cursor-pointer" : ""} ${open ? "ring-2 ring-primary/70 ring-offset-2 ring-offset-card" : ""}`}
                          >
                            {m.is_auto && <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider opacity-70">Ella · Auto intro</p>}
                            {m.audio_url && (
                              <div className="space-y-1">
                                <VoiceClip url={m.audio_url} label={VOICES[m.voice as VoiceKey]?.label} />
                                {caption && <p className="text-xs opacity-80">{caption}</p>}
                              </div>
                            )}
                            {!m.audio_url && m.image_url && (
                              <div className={caption ? "mb-1.5" : ""}><Attachment m={m} mine={mine} /></div>
                            )}
                            {!m.audio_url && !m.image_url && m.body}
                            <p className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-70">
                              {timeOf(m.created_at)}
                              {mine && <> · <Ticks m={m} /></>}
                            </p>
                          </div>
                          {open && (
                            <div className="mt-1 flex justify-end gap-2">
                              <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); setSelected(null); }}>Cancel</Button>
                              <Button size="sm" variant="destructive" onClick={(e) => { e.stopPropagation(); void remove(m.id); }}><Trash2 className="mr-1 h-4 w-4" />Delete</Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>

              {/* ---------- composer ---------- */}
              <div className="border-t border-border/70 bg-card px-3 py-2.5">
                {file && <PendingFile file={file} onRemove={() => setFile(null)} />}
                {clip && (
                  <div className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">Voice preview · {VOICES[clip.voice].label}</span>
                    <audio controls preload="auto" src={clip.url} className="h-8 max-w-[220px]" />
                    <div className="ml-auto flex gap-2">
                      <Button size="sm" variant="outline" onClick={() => setClip(null)}>Discard</Button>
                      <Button size="sm" disabled={sending} onClick={() => void sendVoice()}><Send className="mr-1 h-4 w-4" />Send voice</Button>
                    </div>
                  </div>
                )}
                <div className="flex items-end gap-2">
                  <label className="icon-button cursor-pointer" title="Attach a file">
                    <Paperclip className={`h-4 w-4 ${uploading ? "animate-pulse" : ""}`} />
                    <input ref={fileRef} type="file" accept={CHAT_FILE_TYPES.join(",")} className="sr-only" aria-label="Attach a file" onChange={(e) => void pickFile(e.target.files?.[0])} />
                  </label>
                  <button
                    type="button"
                    aria-label="Voice message tools"
                    aria-pressed={voiceMode}
                    onClick={() => { setVoiceMode((v) => !v); setClip(null); }}
                    className={`icon-button ${voiceMode ? "!border-primary/60 !text-primary" : ""}`}
                  ><Mic className="h-4 w-4" /></button>
                  <Textarea
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendText(); } }}
                    placeholder={voiceMode ? "Type the message to convert into voice…" : "Write a message…"}
                    rows={1}
                    maxLength={2000}
                    className="min-h-10 max-h-32 resize-none"
                  />
                  <Button size="icon" aria-label="Send message" disabled={sending || uploading || (!reply.trim() && !file)} onClick={() => void sendText()}><Send className="h-4 w-4" /></Button>
                </div>

                {voiceMode && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-secondary px-3 py-2">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-primary"><Sparkles className="h-3.5 w-3.5" />Nigerian voice</span>
                    <select
                      value={voice}
                      onChange={(e) => { setVoice(e.target.value as VoiceKey); setClip(null); }}
                      aria-label="Choose voice"
                      className="rounded-lg border border-border bg-card px-2 py-1.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {(Object.keys(VOICES) as VoiceKey[]).map((k) => <option key={k} value={k}>{VOICES[k].label}</option>)}
                    </select>
                    <Button size="sm" variant="outline" disabled={converting || !reply.trim()} onClick={() => void convert()}>{converting ? "Converting…" : "Convert to Voice"}</Button>
                    {clip && <span className="text-[11px] text-muted-foreground">Preview above, then send.</span>}
                    <button type="button" onClick={() => { setVoiceMode(false); setClip(null); }} className="ml-auto rounded-lg p-1 text-muted-foreground transition hover:text-foreground" aria-label="Close voice tools"><X className="h-4 w-4" /></button>
                  </div>
                )}
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {uploading ? `Uploading ${file?.name ?? "file"}…` : `Attachments: images or PDF up to ${formatBytes(4_194_304)}. Enter sends, Shift+Enter adds a line.`}
                </p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
