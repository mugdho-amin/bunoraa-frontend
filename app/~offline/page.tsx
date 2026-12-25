import Link from "next/link";
import { WifiOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { StatusScreen } from "@/components/ui/StatusScreen";

export default function OfflinePage() {
  return (
    <StatusScreen
      icon={WifiOff}
      title="You're offline"
      description="Check your internet connection, then try again."
    >
      <Button asChild>
        <Link href="/">Try again</Link>
      </Button>
    </StatusScreen>
  );
}
