import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { StatusScreen } from "@/components/ui/StatusScreen";

export default function NotFound() {
  return (
    <StatusScreen
      icon={SearchX}
      title="Page not found"
      description="This page doesn't exist, or it has moved."
    >
      <Button asChild>
        <Link href="/products/">Browse all products</Link>
      </Button>
      <Button asChild variant="secondary">
        <Link href="/search/">Search the shop</Link>
      </Button>
      <Button asChild variant="ghost">
        <Link href="/">Go to homepage</Link>
      </Button>
    </StatusScreen>
  );
}
