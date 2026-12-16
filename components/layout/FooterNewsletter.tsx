"use client";

import * as React from "react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { getMetaBrowserIds, trackMetaLead } from "@/lib/metaPixel";

type Status = "idle" | "loading" | "success" | "error";

export function FooterNewsletter() {
  const [email, setEmail] = React.useState("");
  const [status, setStatus] = React.useState<Status>("idle");
  const [message, setMessage] = React.useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setStatus("error");
      setMessage("Please enter a valid email address.");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      setStatus("error");
      setMessage("Please enter a valid email address (e.g., name@example.com).");
      return;
    }
    setStatus("loading");
    setMessage(null);
    try {
      const response = await apiFetch("/cms/subscribers/", {
        method: "POST",
        body: { email: trimmed, ...getMetaBrowserIds() },
      });
      trackMetaLead("newsletter", response.meta?.meta_event_id);
      setStatus("success");
      setMessage("Thanks for subscribing. Watch your inbox for updates.");
      setEmail("");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "Unable to subscribe right now.");
    }
  };

  return (
    <div className="rounded-2xl border border-border/60 bg-background/60 p-4">
      <p className="text-sm font-semibold">Join the Bunoraa circle</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Monthly drops, artisan stories, and early access invites.
      </p>
      <form className="mt-3 flex flex-col gap-2 sm:flex-row" onSubmit={handleSubmit}>
        <label htmlFor="footer-newsletter-email" className="sr-only">
          Email address
        </label>
        <input
          id="footer-newsletter-email"
          className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm"
          type="email"
          placeholder="Email address"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />
        <Button
          type="submit"
          variant="primary-gradient"
          className="shrink-0"
          disabled={status === "loading"}
        >
          {status === "loading" ? "Joining..." : "Join"}
        </Button>
      </form>
      {message ? (
        <p className="mt-2 text-xs text-muted-foreground" aria-live="polite">
          {message}
        </p>
      ) : null}
    </div>
  );
}
