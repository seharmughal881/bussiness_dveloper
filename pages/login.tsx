import { FormEvent, useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import Link from "next/link";
import { signIn } from "next-auth/react";
import {
  Sparkles,
  Mail,
  Lock,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.6-6 8-11.3 8a12 12 0 1 1 0-24c3 0 5.7 1.1 7.8 3l5.7-5.7C33.6 6.1 29 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3 0 5.7 1.1 7.8 3l5.7-5.7C33.6 6.1 29 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5 0 9.4-1.9 12.8-5l-5.9-5c-2 1.4-4.4 2.2-6.9 2.2-5.2 0-9.6-3.3-11.2-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.7 2.2-2.1 4-3.9 5.3l5.9 5C40.9 35.4 44 30.2 44 24c0-1.2-.1-2.3-.4-3.5z"
      />
    </svg>
  );
}
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { BRAND } from "@/lib/mock";

const FEATURES = [
  "Multi-profile pipeline tracking across regions",
  "Real-time interview scheduling and feedback",
  "BD performance analytics with leaderboards",
  "AI-ready outreach engine for cold campaigns",
  "Unified communications across email & LinkedIn",
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("adnan.mustafa@kscope.ai");
  const [password, setPassword] = useState("demo1234");
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const callbackUrl =
    typeof router.query.callbackUrl === "string" ? router.query.callbackUrl : "/dashboard";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    if (res?.error) {
      setError("Invalid email or password.");
      setLoading(false);
      return;
    }
    router.push(callbackUrl);
  }

  function handleGoogle() {
    signIn("google", { callbackUrl });
  }

  return (
    <>
      <Head>
        <title>Sign in · {BRAND.name}</title>
      </Head>
      <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--color-bg)]">
        {/* LEFT — marketing */}
        <div className="relative lg:w-[60%] brand-gradient text-white overflow-hidden">
          {/* decorative blobs */}
          <div className="pointer-events-none absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-white/5 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-40 -right-32 w-[500px] h-[500px] rounded-full bg-brand-300/10 blur-3xl" />
          <div className="pointer-events-none absolute inset-0 opacity-[0.06] [background-image:radial-gradient(circle_at_1px_1px,white_1px,transparent_0)] [background-size:24px_24px]" />

          <div className="relative h-full min-h-screen lg:min-h-full flex flex-col justify-between p-8 lg:p-14">
            {/* Logo */}
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur ring-1 ring-white/20">
                <Sparkles className="w-5 h-5 text-white" />
              </span>
              <div>
                <div className="font-semibold tracking-tight text-base">
                  {BRAND.name}
                </div>
                <div className="text-[11px] uppercase tracking-[0.18em] text-white/70">
                  Business Development Portal
                </div>
              </div>
            </div>

            {/* Hero */}
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 ring-1 ring-white/20 px-3 py-1 text-xs font-medium text-white/90 mb-6">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-300 pulse-dot" />
                Powering BD teams worldwide
              </div>
              <h1 className="text-4xl lg:text-5xl xl:text-6xl font-bold tracking-tight leading-[1.05]">
                Track. Apply. <br />
                Convert. Scale.
              </h1>
              <p className="mt-5 text-base lg:text-lg text-white/80 leading-relaxed max-w-lg">
                The all-in-one workspace your business development team needs to
                run a high-velocity outbound engine — from first touch to signed
                offer.
              </p>

              <ul className="mt-8 space-y-3">
                {FEATURES.map((f) => (
                  <li key={f} className="flex items-start gap-3 text-sm text-white/90">
                    <CheckCircle2 className="w-5 h-5 mt-0.5 text-brand-200 shrink-0" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Stat row */}
            <div className="mt-10 pt-6 border-t border-white/10 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-white">412</span>
                <span className="text-white/70">active applications</span>
              </div>
              <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-white/30" />
              <div className="flex items-center gap-2">
                <span className="font-semibold text-white">28</span>
                <span className="text-white/70">leads in pipeline</span>
              </div>
              <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-white/30" />
              <div className="flex items-center gap-2">
                <span className="font-semibold text-white">22</span>
                <span className="text-white/70">interviews this week</span>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT — form */}
        <div className="flex-1 flex items-center justify-center p-6 sm:p-10 bg-white dark:bg-[var(--color-bg-elev)]">
          <div className="w-full max-w-sm">
            <div className="mb-8">
              <h2 className="text-2xl font-bold tracking-tight text-ink-900 dark:text-ink-100">
                Welcome back
              </h2>
              <p className="mt-1.5 text-sm text-ink-500 dark:text-ink-400">
                Sign in to continue managing your BD pipeline.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-semibold text-ink-700 dark:text-ink-200 mb-1.5"
                >
                  Work email
                </label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  icon={<Mail className="w-4 h-4" />}
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold text-ink-700 dark:text-ink-200 mb-1.5"
                >
                  Password
                </label>
                <Input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  icon={<Lock className="w-4 h-4" />}
                />
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-ink-600 dark:text-ink-300 select-none cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-ink-300 text-brand-700 focus:ring-brand-500/30 dark:bg-white/5 dark:border-white/10"
                  />
                  Remember me
                </label>
                <a
                  href="#"
                  className="text-xs font-medium text-brand-700 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
                >
                  Forgot password?
                </a>
              </div>

              {error && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400" role="alert">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={loading}
              >
                {loading ? "Signing in..." : "Sign in"}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </Button>

              <div className="relative my-5">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-ink-200 dark:border-white/10" />
                </div>
                <div className="relative flex justify-center text-xs">
                  <span className="px-2 bg-white dark:bg-[var(--color-bg-elev)] text-ink-500 dark:text-ink-400">
                    or
                  </span>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="lg"
                className="w-full"
                onClick={handleGoogle}
              >
                <GoogleIcon className="w-4 h-4" />
                Continue with Google
              </Button>
            </form>

            <p className="mt-8 text-center text-sm text-ink-500 dark:text-ink-400">
              Don&apos;t have an account?{" "}
              <Link
                href="/signup"
                className="font-semibold text-brand-700 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
              >
                Create one
              </Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
