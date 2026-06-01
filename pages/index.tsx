import { useEffect } from "react";
import { useRouter } from "next/router";

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/dashboard");
  }, [router]);
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg)]">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 rounded-2xl brand-gradient animate-pulse" />
        <div className="text-sm text-ink-500">Loading portal…</div>
      </div>
    </div>
  );
}
