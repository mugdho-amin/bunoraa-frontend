"use client";

import Link from "next/link";
import * as React from "react";
import Image from "next/image";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle, Paperclip, SendHorizontal, X } from "lucide-react";
import { useAuthContext } from "@/components/providers/AuthProvider";
import { getAccessToken } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { buildWsUrl } from "@/lib/ws";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { useOverlay } from "@/components/ui/useOverlay";

type ChatUser = {
  id: string;
  email?: string;
  full_name?: string;
  avatar_url?: string | null;
};

type ChatAgent = {
  id: string;
  display_name?: string;
  avatar_url?: string | null;
  role?: string;
};

type ChatAttachment = {
  id: string;
  file?: string | null;
  file_name?: string;
  file_type?: string;
  file_size?: number;
  download_url?: string | null;
};

type ChatMessage = {
  id: string;
  content: string;
  is_from_customer: boolean;
  is_from_bot?: boolean;
  sender?: ChatUser | null;
  sender_display_name?: string;
  sender_avatar_url?: string | null;
  sender_role?: string;
  attachments?: ChatAttachment[];
  created_at: string;
};

type ChatConversation = {
  id: string;
  agent?: ChatAgent | null;
  messages?: ChatMessage[];
};

type PublicChatChannel = {
  channel: "whatsapp" | "messenger";
  display_name: string;
};

type ActiveConversationPayload =
  | ChatConversation
  | {
      conversation?: null;
      detail?: string;
    };

function normalizeActiveConversation(payload: ActiveConversationPayload | null | undefined) {
  if (!payload) return null;
  if ("id" in payload && payload.id) return payload as ChatConversation;
  return null;
}

function buildChatWsUrl(conversationId: string, token?: string | null) {
  return buildWsUrl(`/ws/chat/${conversationId}/`, token);
}

function initials(name?: string) {
  if (!name) return "?";
  const chunks = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);
  if (!chunks.length) return "?";
  return chunks.map((part) => part[0]?.toUpperCase() || "").join("");
}

function formatFileSize(size?: number) {
  if (!size || size <= 0) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function ChatWidget() {
  const queryClient = useQueryClient();
  const { hasToken } = useAuthContext();
  const wsEnabled = (process.env.NEXT_PUBLIC_WS_ENABLED || "").toLowerCase() === "true";
  const [open, setOpen] = React.useState(false);
  const [input, setInput] = React.useState("");
  const [pendingFiles, setPendingFiles] = React.useState<File[]>([]);
  const [wsState, setWsState] = React.useState<"idle" | "connecting" | "open" | "error">("idle");
  const autoGreetingSentRef = React.useRef(false);
  const composerRef = React.useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const panelRef = React.useRef<HTMLDivElement | null>(null);
  const [sendFailed, setSendFailed] = React.useState(false);
  const closeChat = React.useCallback(() => setOpen(false), []);
  useOverlay({ isOpen: open, onClose: closeChat, panelRef });

  const resizeComposer = React.useCallback(() => {
    const textarea = composerRef.current;
    if (!textarea) return;

    textarea.style.height = "auto";
    const computedStyles = window.getComputedStyle(textarea);
    const lineHeight = Number.parseFloat(computedStyles.lineHeight) || 20;
    const minHeight = 44;
    const maxHeight = Math.round(lineHeight * 5 + 20);
    const nextHeight = Math.max(minHeight, Math.min(textarea.scrollHeight, maxHeight));

    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxHeight ? "auto" : "hidden";
  }, []);

  const activeConversation = useQuery({
    queryKey: ["chat", "active"],
    queryFn: async () => {
      const response = await apiFetch<ActiveConversationPayload>("/chat/conversations/active/");
      return normalizeActiveConversation(response.data);
    },
    enabled: open && hasToken,
    retry: false,
  });

  const channels = useQuery({
    queryKey: ["chat", "channels", "public"],
    queryFn: async () => (await apiFetch<PublicChatChannel[]>("/chat/channels/public/", { allowGuest: true })).data || [],
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const conversationId = activeConversation.data?.id;

  const conversationDetail = useQuery({
    queryKey: ["chat", "conversation", conversationId],
    queryFn: async () => {
      const response = await apiFetch<ChatConversation>(`/chat/conversations/${conversationId}/`);
      return response.data;
    },
    enabled: open && hasToken && Boolean(conversationId),
  });

  const createConversation = useMutation({
    mutationFn: async (initialMessage: string) => {
      const response = await apiFetch<ChatConversation>("/chat/conversations/", {
        method: "POST",
        body: {
          category: "general",
          subject: "Support",
          initial_message: initialMessage,
          source: "website",
        },
      });
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat", "active"] });
    },
    onError: () => {
      autoGreetingSentRef.current = false;
    },
  });

  const sendMessage = useMutation({
    mutationFn: async (payload: { conversation: string; content: string; files?: File[] }) => {
      const files = payload.files || [];
      if (files.length > 0) {
        const formData = new FormData();
        formData.append("conversation", payload.conversation);
        formData.append("content", payload.content);
        formData.append("message_type", files.some((file) => file.type.startsWith("image/")) ? "image" : "file");
        files.forEach((file) => formData.append("attachments", file, file.name));
        return apiFetch("/chat/messages/", {
          method: "POST",
          body: formData,
        });
      }
      return apiFetch("/chat/messages/", {
        method: "POST",
        body: { conversation: payload.conversation, content: payload.content, message_type: "text" },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat", "conversation", conversationId] });
      queryClient.invalidateQueries({ queryKey: ["chat", "active"] });
    },
  });

  React.useEffect(() => {
    if (!open) {
      autoGreetingSentRef.current = false;
      return;
    }
    if (!hasToken) return;
    if (activeConversation.isLoading) return;
    if (conversationId) return;
    if (createConversation.isPending) return;
    if (autoGreetingSentRef.current) return;

    autoGreetingSentRef.current = true;
    createConversation.mutate("");
  }, [
    activeConversation.isLoading,
    conversationId,
    createConversation,
    hasToken,
    open,
  ]);

  React.useEffect(() => {
    if (!wsEnabled || !open || !conversationId || !hasToken) {
      setWsState("idle");
      return;
    }

    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let closedByEffect = false;
    let attempt = 0;

    const connect = () => {
      const token = getAccessToken();
      const url = buildChatWsUrl(conversationId, token);
      if (!url) {
        setWsState("error");
        return;
      }
      setWsState("connecting");
      socket = new WebSocket(url);

      socket.onopen = () => {
        attempt = 0;
        setWsState("open");
        if (pingTimer) clearInterval(pingTimer);
        pingTimer = setInterval(() => {
          if (socket && socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: "ping" }));
          }
        }, 25000);
      };

      socket.onmessage = () => {
        queryClient.invalidateQueries({ queryKey: ["chat", "conversation", conversationId] });
        queryClient.invalidateQueries({ queryKey: ["chat", "active"] });
      };

      socket.onerror = () => {
        setWsState("error");
      };

      socket.onclose = () => {
        if (closedByEffect) return;
        if (pingTimer) clearInterval(pingTimer);
        attempt += 1;
        const delay = Math.min(15000, 1000 * 2 ** Math.min(attempt, 5));
        reconnectTimer = setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      closedByEffect = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingTimer) clearInterval(pingTimer);
      if (socket) socket.close();
    };
  }, [conversationId, hasToken, open, queryClient, wsEnabled]);

  React.useEffect(() => {
    resizeComposer();
  }, [input, resizeComposer]);

  const messages = conversationDetail.data?.messages || activeConversation.data?.messages || [];
  const assignedAgent = conversationDetail.data?.agent || activeConversation.data?.agent;
  const receiverName = assignedAgent?.display_name || "Support team";
  const isSubmitting = sendMessage.isPending || createConversation.isPending;
  const externalChannels = channels.data || [];

  const handlePickFiles = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files || []);
    if (!selectedFiles.length) return;
    setPendingFiles((previous) => [...previous, ...selectedFiles].slice(0, 5));
    event.target.value = "";
  };

  const removePendingFile = (index: number) => {
    setPendingFiles((previous) => previous.filter((_, fileIndex) => fileIndex !== index));
  };

  const handleSend = async () => {
    const text = input.trim();
    const files = pendingFiles;
    if ((!text && files.length === 0) || !hasToken) return;

    const draftedText = input;
    const draftedFiles = pendingFiles;
    setInput("");
    setPendingFiles([]);
    setSendFailed(false);

    try {
      let targetConversationId = conversationId;
      const startedWithoutConversation = !targetConversationId;

      if (!targetConversationId) {
        autoGreetingSentRef.current = true;
        const createdConversation = await createConversation.mutateAsync(text);
        targetConversationId = createdConversation.id;

        if (files.length === 0) return;
      }

      if (!targetConversationId) return;

      const fallbackAttachmentLabel =
        files.length === 1
          ? `[Attachment: ${files[0].name}]`
          : `[Attachments: ${files.length} files]`;
      const contentForSend =
        files.length > 0
          ? text && !startedWithoutConversation
            ? text
            : fallbackAttachmentLabel
          : text;

      await sendMessage.mutateAsync({
        conversation: targetConversationId,
        content: contentForSend,
        files,
      });
    } catch {
      setInput(draftedText);
      setPendingFiles(draftedFiles);
      setSendFailed(true);
    }
  };

  return (
    <>
      {!open ? (
        <div className="chat-widget-mobile-closed-offset fixed bottom-6 right-3 z-40 sm:right-6">
          <button
            type="button"
            className="pressable flex h-12 w-12 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-lg lg:w-auto lg:gap-2 lg:px-5"
            onClick={() => setOpen(true)}
            aria-label="Open support chat"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            <span className="hidden lg:inline">Chat</span>
          </button>
        </div>
      ) : null}

      {open ? (
        <>
          <div className="fixed inset-0 z-[90]">
            <div className="overlay-backdrop" onClick={closeChat} aria-hidden="true" />
            <div
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-label="Support chat"
              tabIndex={-1}
              className={cn(
                "absolute inset-x-0 bottom-0 flex max-h-[88dvh] animate-sheet-in flex-col overflow-hidden rounded-t-3xl border-t border-border bg-background p-4 pb-[max(1rem,var(--safe-bottom))] text-foreground shadow-premium outline-none sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-96 sm:animate-scale-in sm:rounded-3xl sm:border",
                hasToken && "h-[43rem]"
              )}
            >
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="relative h-7 w-7 overflow-hidden rounded-full bg-muted">
                  {assignedAgent?.avatar_url ? (
                    <Image
                      src={assignedAgent.avatar_url}
                      alt={receiverName}
                      fill
                      sizes="28px"
                      unoptimized
                      loading="lazy"
                      decoding="async"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[11px] font-semibold text-muted-foreground">
                      {initials(receiverName)}
                    </div>
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold leading-tight">{receiverName}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {wsState === "open"
                      ? "Connected"
                      : wsState === "connecting"
                        ? "Connecting..."
                        : "Support chat"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                onClick={closeChat}
                aria-label="Close chat"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {externalChannels.length > 0 ? (
              <div className="mb-3 rounded-xl border border-border bg-background/60 p-2.5">
                <p className="mb-2 text-[11px] font-medium text-muted-foreground">Also available live on</p>
                <div className="flex flex-wrap gap-2">
                  {externalChannels.map((channel) => (
                    <span
                      key={channel.channel}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground"
                      title={`Messages received through ${channel.display_name || channel.channel} appear in the same support inbox.`}
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-primary" />
                      {channel.display_name || (channel.channel === "whatsapp" ? "WhatsApp" : "Messenger")}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {!hasToken ? (
              <div className="flex flex-col items-center px-2 pb-2 pt-4 text-center">
                <p className="text-lg font-semibold tracking-tight">Chat with us</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Sign in so we can see your orders and reply to you.
                </p>
                <div className="mt-6 flex w-full flex-col gap-2">
                  <Button asChild className="h-12 w-full rounded-full">
                    <Link href="/account/login/" onClick={closeChat}>Sign in</Link>
                  </Button>
                  <Button asChild variant="secondary" className="h-12 w-full rounded-full">
                    <Link href="/contact/" onClick={closeChat}>Contact us without an account</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div
                  className="scrollbar-thin min-h-0 flex-1 space-y-3 overflow-y-auto -mr-2 pr-3 text-sm"
                  style={{ scrollbarGutter: "stable" }}
                >
                  {messages.length === 0 ? (
                    <p className="text-muted-foreground">Start a conversation.</p>
                  ) : (
                    messages.map((msg) => {
                      const isMine = msg.is_from_customer;
                      const avatarUrl = msg.sender_avatar_url || msg.sender?.avatar_url || assignedAgent?.avatar_url || null;
                      return (
                        <div
                          key={msg.id}
                          className={cn("flex gap-2", isMine ? "justify-end" : "justify-start")}
                        >
                          {!isMine ? (
                            <div className="relative h-7 w-7 shrink-0 overflow-hidden rounded-full bg-muted">
                              {avatarUrl ? (
                                <Image
                                  src={avatarUrl}
                                  alt={receiverName}
                                  fill
                                  sizes="28px"
                                  unoptimized
                                  loading="lazy"
                                  decoding="async"
                                  className="object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold text-muted-foreground">
                                  {initials(receiverName)}
                                </div>
                              )}
                            </div>
                          ) : null}
                          <div
                            className={cn(
                              "max-w-[78%] rounded-2xl px-3 py-2",
                              isMine ? "bg-primary text-primary-foreground" : "bg-muted"
                            )}
                          >
                            <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                            {msg.attachments?.length ? (
                              <div className="mt-2 space-y-1.5">
                                {msg.attachments.map((attachment) => {
                                  const fileUrl = attachment.download_url || attachment.file;
                                  if (!fileUrl) return null;
                                  return (
                                    <a
                                      key={attachment.id}
                                      href={fileUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={cn(
                                        "flex items-center justify-between gap-2 rounded-md border px-2 py-1 text-[11px]",
                                        isMine
                                          ? "border-primary-foreground/25 bg-primary-foreground/10 text-primary-foreground"
                                          : "border-border bg-background/70 text-foreground hover:bg-background"
                                      )}
                                    >
                                      <span className="flex min-w-0 items-center gap-1.5">
                                        <Paperclip className="h-3 w-3 shrink-0" />
                                        <span className="truncate">{attachment.file_name || "Attachment"}</span>
                                      </span>
                                      <span className={cn("shrink-0", isMine ? "text-primary-foreground/80" : "text-muted-foreground")}>
                                        {formatFileSize(attachment.file_size)}
                                      </span>
                                    </a>
                                  );
                                })}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <div className="mt-3 space-y-2">
                  {sendFailed ? (
                    <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                      Your message wasn&apos;t sent. It&apos;s still here, so you can try again.
                    </p>
                  ) : null}
                  {pendingFiles.length > 0 ? (
                    <div className="scrollbar-thin max-h-20 space-y-1 overflow-y-auto pr-1">
                      {pendingFiles.map((file, index) => (
                        <div
                          key={`${file.name}-${file.size}-${index}`}
                          className="flex items-center justify-between rounded-md border border-border bg-background/70 px-2 py-1 text-xs"
                        >
                          <span className="truncate text-foreground/80">
                            {file.name} {formatFileSize(file.size) ? `(${formatFileSize(file.size)})` : ""}
                          </span>
                          <button
                            type="button"
                            className="ml-2 flex h-5 w-5 min-h-5 min-w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                            onClick={() => removePendingFile(index)}
                            aria-label={`Remove ${file.name}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={handlePickFiles}
                    disabled={isSubmitting}
                  />
                  <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-60"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isSubmitting}
                    aria-label="Add files"
                  >
                    <Paperclip className="h-4 w-4" />
                  </button>
                  <textarea
                    ref={composerRef}
                    rows={1}
                    className="scrollbar-thin h-11 min-h-11 min-w-0 flex-1 resize-none rounded-2xl border border-border bg-background px-3.5 py-2.5 text-base leading-6 sm:text-sm"
                    aria-label="Message"
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder="Type a message"
                    disabled={isSubmitting}
                  />
                  <button
                    type="button"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground disabled:opacity-60"
                    onClick={handleSend}
                    disabled={isSubmitting}
                    aria-label="Send message"
                  >
                    <SendHorizontal className="h-4 w-4" />
                  </button>
                </div>
                </div>
              </>
            )}
            </div>
          </div>
        </>
      ) : null}
    </>
  );
}
