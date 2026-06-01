import Link from "next/link";
import { Compass, Home } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg)] px-6">
      <div className="max-w-md w-full text-center">
        <div className="inline-flex w-16 h-16 rounded-2xl brand-gradient items-center justify-center shadow-[var(--shadow-pop)]">
          <Compass className="w-7 h-7 text-white" />
        </div>
        <div className="mt-6 text-7xl font-bold tracking-tight text-ink-900 dark:text-ink-50">404</div>
        <h1 className="mt-2 text-lg font-semibold text-ink-900 dark:text-ink-100">Page not found</h1>
        <p className="mt-2 text-sm text-ink-500 dark:text-ink-400">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="mt-6 flex items-center gap-3 justify-center">
          <Link href="/dashboard">
            <Button variant="primary">
              <Home className="w-3.5 h-3.5" /> Back to dashboard
            </Button>
          </Link>
          <Link href="/applications">
            <Button variant="outline">View applications</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
