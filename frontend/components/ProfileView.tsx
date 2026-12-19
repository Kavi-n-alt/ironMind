"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchProfile } from "@/lib/api";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { ProfileResponse } from "@/lib/types";
import { AuthPanel } from "./AuthPanel";

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function ProfileView() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const accessToken = session?.access_token ?? null;

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setSession(data.session ?? null);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;

    fetchProfile(accessToken)
      .then((data) => {
        if (cancelled) return;
        setProfile(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load proof-of-work profile."
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  async function handleCopySummary() {
    if (!profile) return;
    const summary = [
      `IronMind Proof-of-Work — ${profile.display_name}`,
      `Target Role: ${profile.target_role}`,
      `Reps Logged: ${profile.reps_logged} (${profile.passed_reps} PASS)`,
      `Confidence Score: ${profile.confidence_score}%`,
      `Streak: ${profile.current_streak}d current / ${profile.longest_streak}d longest`,
      `Tiers: Warm-up (${profile.difficulty_counts["Warm-up"] ?? 0}), Working Set (${profile.difficulty_counts["Working Set"] ?? 0}), PR (${profile.difficulty_counts["PR"] ?? 0})`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked in non-HTTPS contexts.
    }
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-6 md:p-10 font-sans">
      <div className="max-w-4xl mx-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-5">
          <div>
            <Link
              href="/"
              className="text-xs uppercase tracking-wider text-emerald-400 hover:underline"
            >
              ← Back to Daily Reps
            </Link>
            <h1 className="text-3xl font-black tracking-tight text-white mt-1">
              Proof-of-Work <span className="text-emerald-400">Profile</span>
            </h1>
            <p className="text-zinc-400 text-sm">
              Verified daily reps, streaks, and progression tiers.
            </p>
          </div>
          {profile && (
            <button
              type="button"
              onClick={() => void handleCopySummary()}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs transition"
            >
              {copied ? "Copied Summary!" : "Copy Resume Summary"}
            </button>
          )}
        </header>

        {!authReady ? (
          <p className="text-sm text-zinc-400">Checking session...</p>
        ) : !accessToken ? (
          <AuthPanel />
        ) : loading ? (
          <p className="text-sm text-zinc-400">Loading proof-of-work...</p>
        ) : error ? (
          <div
            role="alert"
            className="p-4 rounded-xl bg-red-500/10 border border-red-500/40 text-red-300 text-sm"
          >
            {error}
          </div>
        ) : profile ? (
          <>
            <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <div className="text-2xl font-bold text-emerald-400">
                  {profile.reps_logged}
                </div>
                <div className="text-xs text-zinc-400 mt-1">
                  Total Reps ({profile.passed_reps} PASS)
                </div>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <div className="text-2xl font-bold text-emerald-400">
                  {profile.confidence_score}%
                </div>
                <div className="text-xs text-zinc-400 mt-1">Confidence Score</div>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <div className="text-2xl font-bold text-amber-300">
                  {profile.current_streak}d
                </div>
                <div className="text-xs text-zinc-400 mt-1">Current Streak</div>
              </div>
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4">
                <div className="text-2xl font-bold text-white">
                  {profile.longest_streak}d
                </div>
                <div className="text-xs text-zinc-400 mt-1">Longest Streak</div>
              </div>
            </section>

            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3">
                <h2 className="text-xs uppercase tracking-wider text-zinc-400 font-bold">
                  Difficulty Breakdown
                </h2>
                <div className="grid grid-cols-3 gap-2 text-center">
                  {(["Warm-up", "Working Set", "PR"] as const).map((tier) => (
                    <div
                      key={tier}
                      className="bg-zinc-950 border border-zinc-800 rounded-xl p-3"
                    >
                      <div className="text-lg font-bold text-emerald-300">
                        {profile.difficulty_counts[tier] ?? 0}
                      </div>
                      <div className="text-[11px] text-zinc-400">{tier}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3">
                <h2 className="text-xs uppercase tracking-wider text-zinc-400 font-bold">
                  Roles Trained
                </h2>
                {Object.keys(profile.role_counts).length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No reps completed yet.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {Object.entries(profile.role_counts).map(([role, count]) => (
                      <span
                        key={role}
                        className="px-3 py-1.5 rounded-full bg-zinc-950 border border-zinc-800 text-xs text-zinc-200"
                      >
                        {role} •{" "}
                        <strong className="text-emerald-400">{count}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </section>

            <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4">
              <h2 className="text-xs uppercase tracking-wider text-zinc-400 font-bold">
                Completed Reps ({profile.display_name})
              </h2>
              {profile.completed_reps.length === 0 ? (
                <p className="text-sm text-zinc-400">
                  No completed reps yet. Head back to the dashboard to log Day 1.
                </p>
              ) : (
                <ul className="space-y-3">
                  {profile.completed_reps.map((rep) => (
                    <li
                      key={rep.id}
                      className="bg-zinc-950 border border-zinc-800 rounded-xl p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold border ${
                              rep.verdict === "PASS"
                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                                : rep.verdict === "RETRY"
                                  ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                                  : "bg-zinc-800 text-zinc-300 border-zinc-700"
                            }`}
                          >
                            {rep.verdict}
                          </span>
                          <span className="text-white font-semibold">
                            {rep.module_title ?? rep.module_id ?? rep.role}
                          </span>
                          {rep.difficulty && (
                            <span className="px-2 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-300">
                              {rep.difficulty}
                            </span>
                          )}
                        </div>
                        <span className="text-zinc-500">
                          {rep.role} • {rep.energy_mode} •{" "}
                          {formatDate(rep.created_at)}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400 whitespace-pre-line">
                        {rep.feedback}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}
