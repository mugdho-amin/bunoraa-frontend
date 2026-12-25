"use client";

import * as React from "react";
import Link from "next/link";
import { CircleAlert, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { StatusScreen } from "@/components/ui/StatusScreen";

type RouteErrorProps = {
  error: Error & { digest?: string; status?: number };
  reset: () => void;
  title?: string;
};

function describe(error: RouteErrorProps["error"], title: string) {
  const message = error.message?.toLowerCase() ?? "";
  if (error.status === 401 || error.status === 403) {
    return { title: "Please sign in again", description: "Your session has ended, or this page isn't available to your account." };
  }
  if (error.status === 429) {
    return { title: "Too many tries", description: "Please wait a minute, then try again." };
  }
  if (message.includes("fetch") || message.includes("network")) {
    return { offline: true, title: "Can't connect", description: "Check your internet connection, then try again." };
  }
  return { title, description: "Please try again. If it keeps happening, contact us and we'll help." };
}

/** What a customer sees when a page fails to load. */
export function RouteError({ error, reset, title = "Something went wrong" }: RouteErrorProps) {
  React.useEffect(() => {
    console.error("Page error:", { message: error.message, digest: error.digest, status: error.status });
  }, [error]);

  const content = describe(error, title);

  return (
    <StatusScreen
      icon={content.offline ? WifiOff : CircleAlert}
      tone="error"
      title={content.title}
      description={content.description}
    >
      <Button onClick={reset}>Try again</Button>
      <Button asChild variant="secondary">
        <Link href="/">Go to homepage</Link>
      </Button>
    </StatusScreen>
  );
}
