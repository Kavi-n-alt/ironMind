"use client";

import { useState } from "react";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

export function AuthPanel() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  if (!isSupabaseConfigured || !supabase) {
    return (
      <section className="bg-zinc-900 border border-amber-500/40 rounded-2xl p-6 space-y-3">
        <h2 className="text-lg font-bold text-amber-300">
          Supabase Auth Not Configured
        </h2>
        <p className="text-sm text-zinc-300">
          Add <code className="text-emerald-300">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
          and{" "}
          <code className="text-emerald-300">
            NEXT_PUBLIC_SUPABASE_ANON_KEY
          </code>{" "}
          to <code className="text-emerald-300">frontend/.env.local</code> and
          restart Next.js. (Never put{" "}
          <code className="text-red-300">GEMINI_API_KEY</code> or a service-role
          key in the frontend.)
        </p>
      </section>
    );
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase) return;

    setError(null);
    setMessage(null);

    if (!email.trim() || !password) {
      setError("Enter both your email and password.");
      return;
    }

    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: displayName.trim()
              ? { display_name: displayName.trim() }
              : undefined,
          },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setMessage(
            "Account created. Check your email to confirm your address, then sign in."
          );
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
      }
    } catch (err) {
      const raw =
        err instanceof Error ? err.message : "Authentication failed.";
      if (/email rate limit|over_email_send_rate_limit/i.test(raw)) {
        setError(
          "Supabase email rate limit reached (free tier allows only a few confirmation emails per hour). Wait a bit, sign in if you already created this account, or disable 'Confirm email' in Supabase Dashboard -> Authentication -> Providers -> Email for local dev."
        );
      } else {
        setError(raw);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="max-w-md mx-auto bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-5">
      <div className="space-y-1">
        <h2 className="text-xl font-bold text-white">
          {mode === "signin" ? "Sign in to IronMind" : "Create your IronMind account"}
        </h2>
        <p className="text-xs text-zinc-400">
          Your reps, streaks, and proof-of-work profile are scoped strictly to your account via Supabase RLS.
        </p>
      </div>

      <div className="flex gap-2 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
        <button
          type="button"
          onClick={() => {
            setMode("signin");
            setError(null);
            setMessage(null);
          }}
          className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition ${
            mode === "signin"
              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setError(null);
            setMessage(null);
          }}
          className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition ${
            mode === "signup"
              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
              : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          Sign Up
        </button>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
        {mode === "signup" && (
          <div className="space-y-1">
            <label
              htmlFor="display-name"
              className="text-xs text-zinc-400 block"
            >
              Display Name (optional)
            </label>
            <input
              id="display-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Kavin"
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500"
            />
          </div>
        )}

        <div className="space-y-1">
          <label htmlFor="auth-email" className="text-xs text-zinc-400 block">
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="space-y-1">
          <label
            htmlFor="auth-password"
            className="text-xs text-zinc-400 block"
          >
            Password
          </label>
          <input
            id="auth-password"
            type="password"
            autoComplete={
              mode === "signin" ? "current-password" : "new-password"
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            required
            minLength={6}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-500/10 border border-red-500/40 text-red-300 text-xs"
          >
            {error}
          </div>
        )}

        {message && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs">
            {message}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 font-bold text-sm transition"
        >
          {loading
            ? "Please wait..."
            : mode === "signin"
              ? "Sign In"
              : "Create Account"}
        </button>
      </form>
    </section>
  );
}
