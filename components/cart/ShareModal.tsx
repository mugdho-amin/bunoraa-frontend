"use client";

import * as React from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

type ShareState = {
  name: string;
  permission: string;
  expires_days: number;
  password: string;
};

type ShareResult = {
  share_url?: string;
  share_token?: string;
};

const fieldClass =
  "mt-1.5 h-12 w-full rounded-xl border border-border bg-card px-3.5 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30";

export function ShareModal({
  isOpen,
  onClose,
  shareState,
  onShareStateChange,
  shareResult,
  isSharing = false,
  onShare,
  onCopyLink,
}: {
  isOpen: boolean;
  onClose: () => void;
  shareState: ShareState;
  onShareStateChange: (state: ShareState) => void;
  shareResult: ShareResult | null;
  isSharing?: boolean;
  onShare: () => void;
  onCopyLink: () => void;
}) {
  const shareUrl = shareResult?.share_url;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Share your bag"
      description="Anyone with the link can open this bag, unless you add a password."
      maxWidth="md"
      footer={
        <div className="flex gap-2">
          <Button
            variant={shareUrl ? "secondary" : "primary"}
            className="h-12 flex-1 rounded-full"
            onClick={onShare}
            loading={isSharing}
          >
            {shareUrl ? "Create new link" : "Create link"}
          </Button>
          {shareUrl ? (
            <Button className="h-12 flex-1 rounded-full" onClick={onCopyLink}>
              <Copy className="h-4 w-4" aria-hidden="true" />
              Copy link
            </Button>
          ) : null}
        </div>
      }
    >
      <div className="space-y-4">
        <label className="block text-sm font-medium">
          Name (optional)
          <input
            type="text"
            value={shareState.name}
            onChange={(event) => onShareStateChange({ ...shareState, name: event.target.value })}
            className={fieldClass}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-medium">
            They can
            <select
              value={shareState.permission}
              onChange={(event) =>
                onShareStateChange({ ...shareState, permission: event.target.value })
              }
              className={fieldClass}
            >
              <option value="view">View only</option>
              <option value="edit">Edit items</option>
              <option value="purchase">Purchase</option>
            </select>
          </label>
          <label className="block text-sm font-medium">
            Link works for
            <select
              value={shareState.expires_days}
              onChange={(event) =>
                onShareStateChange({ ...shareState, expires_days: Number(event.target.value) })
              }
              className={fieldClass}
            >
              {Array.from(new Set([1, 7, 30, 90, 365, shareState.expires_days]))
                .sort((a, b) => a - b)
                .map((days) => (
                  <option key={days} value={days}>
                    {days === 1 ? "1 day" : `${days} days`}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <label className="block text-sm font-medium">
          Password (optional)
          <input
            type="password"
            autoComplete="new-password"
            value={shareState.password}
            onChange={(event) =>
              onShareStateChange({ ...shareState, password: event.target.value })
            }
            className={fieldClass}
          />
        </label>
        {shareUrl ? (
          <p className="break-all rounded-xl bg-muted px-3.5 py-3 text-sm" role="status">
            {shareUrl}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
