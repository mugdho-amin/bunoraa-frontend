"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bell,
  ShoppingBag,
  Tag,
  AlertTriangle,
  Info,
  MessageSquare,
  CheckCheck,
  Archive,
  Search,
  X,
  Loader2,
  Settings,
  Inbox,
  CreditCard,
  Check,
  BellOff,
  Trash2,
  MoreHorizontal,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useNotifications, type NotificationFilters } from "@/components/notifications/useNotifications";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AuthGate } from "@/components/auth/AuthGate";
import { useConfirm } from "@/components/ui/ConfirmProvider";
import { EmptyState } from "@/components/ui/EmptyState";
import { useToast } from "@/components/ui/ToastProvider";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { apiFetch } from "@/lib/api";
import type { NotificationItem } from "@/lib/types";

// ── Constants ───────────────────────────────────────────────────────────────

const PAGE_SIZE = 15;
const TABS = ["all", "unread"] as const;
type Tab = (typeof TABS)[number];

const TYPE_ICONS: Record<string, LucideIcon> = {
  system: Bell,
  order: ShoppingBag,
  promotion: Tag,
  marketing: MessageSquare,
  transactional: CreditCard,
  custom: Info,
  alert: AlertTriangle,
};

// ── Helpers ──────────────────────────────────────────────────────────────────

function getTypeKey(note: NotificationItem): string {
  return (note.type || note.category || "system").toLowerCase();
}

function formatRelativeTime(dateStr?: string | null): string {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 60) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) {
    return diffHours === 1 ? "1h ago" : `${diffHours}h ago`;
  }
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

function getTimeGroup(dateStr?: string | null): string {
  if (!dateStr) return "Older";
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const noteDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  if (noteDay.getTime() === today.getTime()) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return "This week";
  if (diffDays < 30) return "This month";
  return "Older";
}

function groupNotifications(notes: NotificationItem[]): { label: string; items: NotificationItem[] }[] {
  const groups: Record<string, NotificationItem[]> = {};
  for (const note of notes) {
    const group = getTimeGroup(note.created_at);
    if (!groups[group]) groups[group] = [];
    groups[group].push(note);
  }
  const order = ["Today", "Yesterday", "This week", "This month", "Older"];
  return order
    .filter((label) => groups[label]?.length)
    .map((label) => ({ label, items: groups[label] }));
}

function filterBySearch(note: NotificationItem, query: string): boolean {
  if (!query.trim()) return true;
  const q = query.toLowerCase();
  return (
    (note.title || "").toLowerCase().includes(q) ||
    (note.message || "").toLowerCase().includes(q)
  );
}

function sortNotifications(notes: NotificationItem[]): NotificationItem[] {
  return [...notes].sort((a, b) => {
    const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
    const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
    return bTime - aTime;
  });
}

// ── Sub-components ──────────────────────────────────────────────────────────

function NotificationSkeleton() {
  return (
    <div className="space-y-1">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3.5">
          <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-2/3 rounded-md" />
            <Skeleton className="h-3.5 w-full rounded-md" />
          </div>
          <Skeleton className="h-3.5 w-12 shrink-0 rounded-md" />
        </div>
      ))}
    </div>
  );
}

function NotificationRow({
  note,
  selected,
  onToggle,
  onMarkRead,
  onArchive,
  onDelete,
}: {
  note: NotificationItem;
  selected: boolean;
  onToggle: (id: string) => void;
  onMarkRead: (id: string) => void;
  onArchive: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const isUnread = !note.is_read;
  const IconComponent = TYPE_ICONS[getTypeKey(note)] ?? Bell;
  const isAlert = getTypeKey(note) === "alert";
  const [showMenu, setShowMenu] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!showMenu) return;
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowMenu(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setShowMenu(false);
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [showMenu]);

  const text = (
    <>
      <span
        className={cn(
          "block text-sm leading-snug",
          isUnread ? "font-semibold text-foreground" : "font-medium text-foreground/80"
        )}
      >
        {note.title || "Notification"}
      </span>
      {note.message ? (
        <span className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {note.message}
        </span>
      ) : null}
      <span className="mt-1 block text-xs text-muted-foreground">
        {formatRelativeTime(note.created_at)}
      </span>
    </>
  );

  return (
    <div
      className={cn(
        "group relative flex items-start gap-3 rounded-2xl py-3 pl-3 pr-1 transition-colors duration-150 sm:pl-4",
        "hover:bg-muted/50",
        isUnread && "bg-primary/5"
      )}
    >
      {/* Checkbox */}
      <label className="relative -my-1 -ml-2 flex h-11 w-8 shrink-0 cursor-pointer items-center justify-center">
        <input
          type="checkbox"
          checked={selected}
          onChange={() => onToggle(note.id)}
          className="peer sr-only"
          aria-label={`Select: ${note.title || "notification"}`}
        />
        <span
          className={cn(
            "flex h-[18px] w-[18px] items-center justify-center rounded-md border transition-all duration-150",
            selected
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border group-hover:border-foreground/30",
            "peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40"
          )}
        >
          {selected && <Check className="h-3 w-3" strokeWidth={3} />}
        </span>
      </label>

      {/* Icon */}
      <div
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
          isAlert
            ? "bg-destructive/10 text-destructive"
            : isUnread
              ? "bg-primary/10 text-primary"
              : "bg-muted text-muted-foreground"
        )}
      >
        <IconComponent className="h-[18px] w-[18px]" strokeWidth={1.8} />
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          {note.url ? (
            <Link
              href={note.url}
              onClick={() => {
                if (isUnread) onMarkRead(note.id);
              }}
              className="min-w-0 flex-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              {text}
            </Link>
          ) : (
            <div className="min-w-0 flex-1">{text}</div>
          )}

          <div className="flex shrink-0 items-center">
            {/* Unread dot */}
            {isUnread && (
              <span className="h-2 w-2 shrink-0 rounded-full bg-primary" role="img" aria-label="Unread" />
            )}

            {/* Overflow menu */}
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setShowMenu(!showMenu)}
                className="-my-1 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                aria-label={`Actions for ${note.title || "notification"}`}
                aria-haspopup="menu"
                aria-expanded={showMenu}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
              {showMenu && (
                <div className="absolute right-0 top-full z-20 mt-1 w-52 origin-top-right animate-scale-in overflow-hidden rounded-2xl border border-border bg-card p-1.5 shadow-premium" role="menu">
                  {note.url && (
                    <Link
                      href={note.url}
                      onClick={() => setShowMenu(false)}
                      className="flex items-center min-h-11 gap-3 rounded-xl px-3 text-sm text-foreground hover:bg-muted"
                      role="menuitem"
                    >
                      <Info className="h-4 w-4 text-muted-foreground" />
                      View details
                    </Link>
                  )}
                  {isUnread && (
                    <button
                      type="button"
                      onClick={() => { onMarkRead(note.id); setShowMenu(false); }}
                      className="flex w-full items-center min-h-11 gap-3 rounded-xl px-3 text-sm text-foreground hover:bg-muted"
                      role="menuitem"
                    >
                      <CheckCheck className="h-4 w-4 text-muted-foreground" />
                      Mark as read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => { onArchive(note.id); setShowMenu(false); }}
                    className="flex w-full items-center min-h-11 gap-3 rounded-xl px-3 text-sm text-foreground hover:bg-muted"
                      role="menuitem"
                  >
                    <Archive className="h-4 w-4 text-muted-foreground" />
                    {note.is_archived ? "Restore" : "Archive"}
                  </button>
                  <div className="my-1 h-px bg-border/60" />
                  <button
                    type="button"
                    onClick={() => { onDelete(note.id); setShowMenu(false); }}
                    className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-destructive hover:bg-destructive/10"
                    role="menuitem"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main component ──────────────────────────────────────────────────────────

export function NotificationsPageContent() {
  const [activeTab, setActiveTab] = React.useState<Tab>("all");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE);

  const queryClient = useQueryClient();
  const { push } = useToast();
  const confirm = useConfirm();
  const reportFailure = () => push("Could not update your notifications. Try again.", "error");

  const hookFilters = React.useMemo<NotificationFilters>(() => {
    if (activeTab === "unread") return { unread: true };
    return {};
  }, [activeTab]);

  const { notificationsQuery, unreadCountQuery, markAllRead, markRead } =
    useNotifications(hookFilters, {
      includeList: true,
      includeUnread: true,
    });

  const archiveMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      return apiFetch("/notifications/archive/", {
        method: "POST",
        body: { notification_ids: ids },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications", "unread"] });
      setSelectedIds(new Set());
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      return apiFetch("/notifications/delete/", {
        method: "POST",
        body: { notification_ids: ids },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      queryClient.invalidateQueries({ queryKey: ["notifications", "unread"] });
      setSelectedIds(new Set());
    },
  });

  const notifications = React.useMemo(
    () => notificationsQuery.data ?? [],
    [notificationsQuery.data]
  );
  const unreadCount = unreadCountQuery.data?.count ?? 0;

  const filtered = React.useMemo(() => {
    let result = sortNotifications(notifications);
    if (searchQuery) {
      result = result.filter((n) => filterBySearch(n, searchQuery));
    }
    return result;
  }, [notifications, searchQuery]);

  const totalFiltered = filtered.length;
  const visibleNotifications = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < totalFiltered;
  const groups = React.useMemo(() => groupNotifications(visibleNotifications), [visibleNotifications]);

  // Reset pagination when filters change
  React.useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchQuery, activeTab]);

  // Selection
  const isAllSelected =
    visibleNotifications.length > 0 &&
    visibleNotifications.every((n) => selectedIds.has(n.id));

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (isAllSelected) setSelectedIds(new Set());
    else setSelectedIds(new Set(visibleNotifications.map((n) => n.id)));
  };

  const clearSelection = () => setSelectedIds(new Set());

  const handleMarkSelectedRead = () => {
    if (selectedIds.size === 0) return;
    markRead.mutate(Array.from(selectedIds), { onSuccess: clearSelection, onError: reportFailure });
  };

  const deleteNotifications = async (ids: string[]) => {
    const confirmed = await confirm({
      title: ids.length === 1 ? "Delete this notification?" : `Delete ${ids.length} notifications?`,
      description: "You can't get it back. Archive keeps it out of the way instead.",
      confirmLabel: "Delete",
      destructive: true,
    });
    if (confirmed) deleteMutation.mutate(ids, { onError: reportFailure });
  };

  const handleDeleteSelected = () => {
    if (selectedIds.size === 0) return;
    void deleteNotifications(Array.from(selectedIds));
  };

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <AuthGate
      title="Notifications"
      description="Sign in to view your notifications."
    >
      <div className="mx-auto w-full max-w-3xl px-[var(--page-gutter)] py-5 sm:py-10">
        {/* Header */}
        <div className="mb-5 sm:mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                Notifications
              </h1>
              {unreadCount > 0 && (
                <Badge variant="primary" size="sm">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => markAllRead.mutate(undefined, { onError: reportFailure })}
                aria-label="Mark all read"
                disabled={markAllRead.isPending || unreadCount === 0}
              >
                {markAllRead.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCheck className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">Mark all read</span>
              </Button>
              <Button
                asChild
                variant="ghost"
                size="icon"
                aria-label="Notification preferences"
              >
                <Link href="/account/notifications/">
                  <Settings className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Tabs + Search */}
        <div className="mb-6 space-y-4">
          {/* Tabs */}
          <div className="flex gap-1 rounded-full bg-muted p-1">
            {TABS.map((tab) => {
              const isActive = activeTab === tab;
              const label = tab === "all" ? "All" : "Unread";
              const count = tab === "all" ? totalFiltered : unreadCount;

              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => { setActiveTab(tab); clearSelection(); }}
                  className={cn(
                    "relative flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium transition-all",
                    isActive
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {label}
                  {count > 0 && (
                    <span
                      className={cn(
                        "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold",
                        isActive ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                      )}
                    >
                      {count > 99 ? "99+" : count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              type="search"
              placeholder="Search notifications..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              inputSize="sm"
              className="pl-10 pr-9"
              aria-label="Search notifications"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-0 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Bulk actions */}
        {selectedIds.size > 0 && (
          <div className="sticky top-[calc(var(--header-offset)+0.5rem)] z-10 mb-4 flex flex-wrap items-center gap-x-3 rounded-2xl border border-border bg-card py-1.5 pl-4 pr-1.5 shadow-soft-lg">
            <span className="text-sm font-medium text-foreground">
              {selectedIds.size} selected
            </span>
            <div className="ml-auto flex items-center">
              <Button variant="ghost" size="sm" className="rounded-full px-3" onClick={handleMarkSelectedRead} disabled={markRead.isPending}>
                {markRead.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />}
                Mark read
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDeleteSelected}
                disabled={deleteMutation.isPending}
                className="rounded-full px-3 text-destructive hover:bg-destructive/10"
              >
                {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Delete
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={clearSelection} aria-label="Clear selection">
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {/* Notification list / states */}
        {notificationsQuery.isLoading ? (
          <NotificationSkeleton />
        ) : notificationsQuery.isError ? (
          <EmptyState
            icon={AlertTriangle}
            title="We couldn't load your notifications"
            description="Check your connection and try again."
            actionLabel="Try again"
            onAction={() => notificationsQuery.refetch()}
          />
        ) : visibleNotifications.length === 0 ? (
          searchQuery ? (
            <EmptyState
              icon={Search}
              title="No matching notifications"
              description="Try a different search word."
              actionLabel="Clear search"
              onAction={() => setSearchQuery("")}
            />
          ) : (
            <EmptyState
              icon={BellOff}
              title={activeTab === "unread" ? "Nothing unread" : "No notifications yet"}
              description="Updates about your orders and account will show up here."
              actionLabel="Browse products"
              actionHref="/products/"
            />
          )
        ) : (
          <div className="space-y-6">
            {/* Select all */}
            <div className="flex items-center px-1">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={isAllSelected}
                  onChange={toggleSelectAll}
                  className="peer sr-only"
                  aria-label="Select all"
                />
                <span
                  className={cn(
                    "flex h-[18px] w-[18px] items-center justify-center rounded-md border transition-all",
                    isAllSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border"
                  )}
                >
                  {isAllSelected && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
                Select all
              </label>
            </div>

            {/* Grouped notifications */}
            {groups.map((group) => (
              <div key={group.label}>
                <div className="mb-1.5 px-1">
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground/70">
                    {group.label}
                  </span>
                </div>
                <div className="space-y-0.5">
                  {group.items.map((note) => (
                    <NotificationRow
                      key={note.id}
                      note={note}
                      selected={selectedIds.has(note.id)}
                      onToggle={toggleSelect}
                      onMarkRead={(id) => markRead.mutate([id], { onError: reportFailure })}
                      onArchive={(id) => archiveMutation.mutate([id], { onError: reportFailure })}
                      onDelete={(id) => void deleteNotifications([id])}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Load more */}
        {hasMore && (
          <div className="mt-6 flex flex-col items-center gap-2">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setVisibleCount((p) => p + PAGE_SIZE)}
              className="w-full sm:w-auto"
            >
              <Inbox className="h-4 w-4" />
              Load more
            </Button>
            <p className="text-xs text-muted-foreground">
              Showing {visibleNotifications.length} of {totalFiltered}
            </p>
          </div>
        )}
      </div>
    </AuthGate>
  );
}
