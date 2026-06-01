import { FormEvent, useState } from "react";
import { useRouter } from "next/router";
import Head from "next/head";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { Sparkles, Mail, Lock, User as UserIcon, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { BRAND } from "@/lib/mock";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setLoading(true);
    try {
      const r = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      if (!r.ok) {
        const body = (await r.json().catch(() => ({}))) as { error?: string };
        setError(body.error ?? `Request failed (${r.status})`);
        setLoading(false);
        return;
      }
      // Immediately sign the new user in via the credentials provider so they
      // land on the dashboard with a session instead of bouncing through login.
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });
      if (res?.error) {
        // Account created but sign-in failed — send to login with a hint.
        router.push(`/login?registered=1`);
        return;
      }
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
      setLoading(false);
    }
  }

  return (
    <>
      <Head>
        <title>Create account · {BRAND.name}</title>
      </Head>
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-bg)] p-6">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-3 mb-8">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl brand-gradient">
              <Sparkles className="w-5 h-5 text-white" />
            </span>
            <div>
              <div className="text-base font-semibold tracking-tight text-ink-900 dark:text-ink-100">
                {BRAND.name}
              </div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-ink-500 dark:text-ink-400">
                Create your account
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-[var(--color-bg-elev)] border border-ink-200 dark:border-white/10 shadow-sm p-7">
            <h1 className="text-xl font-semibold tracking-tight text-ink-900 dark:text-ink-100 mb-1">
              Get started
            </h1>
            <p className="text-sm text-ink-500 dark:text-ink-400 mb-6">
              New accounts start with developer-level access. Ask an admin for a role upgrade once you're in.
            </p>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div>
                <label className="text-xs font-medium text-ink-700 dark:text-ink-200 mb-1.5 block">
                  Full name
                </label>
                <Input
                  icon={<UserIcon className="w-4 h-4" />}
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jane Doe"
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className="text-xs font-medium text-ink-700 dark:text-ink-200 mb-1.5 block">
                  Email
                </label>
                <Input
                  icon={<Mail className="w-4 h-4" />}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-medium text-ink-700 dark:text-ink-200 mb-1.5 block">
                  Password
                </label>
                <Input
                  icon={<Lock className="w-4 h-4" />}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  required
                  minLength={8}
                />
              </div>

              {error && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
                  {error}
                </p>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                {loading ? "Creating account…" : "Create account"}
                {!loading && <ArrowRight className="w-4 h-4" />}
              </Button>
            </form>

            <p className="mt-6 text-center text-sm text-ink-500 dark:text-ink-400">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold text-brand-700 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
