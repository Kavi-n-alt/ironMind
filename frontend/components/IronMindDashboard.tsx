"use client";

import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";
import { fetchModules, fetchStats, submitRep } from "@/lib/api";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import {
  ROLE_OPTIONS,
  type EnergyMode,
  type ModuleItem,
  type RepHistoryItem,
  type RepReviewResponse,
  type TargetRole,
} from "@/lib/types";
import { AuthPanel } from "./AuthPanel";
import { CoachFeedbackPanel } from "./CoachFeedbackPanel";
import { HeaderStats } from "./HeaderStats";
import { ModuleCard } from "./ModuleCard";
import { RecentRepsHistory } from "./RecentRepsHistory";
import { RoleEnergySelector } from "./RoleEnergySelector";

export function IronMindDashboard() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);

  const [selectedRole, setSelectedRole] =
    useState<TargetRole>("Software Engineer");
  const [energyMode, setEnergyMode] = useState<EnergyMode>("Normal");

  const [modules, setModules] = useState<ModuleItem[]>([]);
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [modulesLoading, setModulesLoading] = useState(false);
  const [modulesError, setModulesError] = useState<string | null>(null);

  const [repsLogged, setRepsLogged] = useState<number | null>(null);
  const [confidence, setConfidence] = useState<number | null>(null);
  const [currentStreak, setCurrentStreak] = useState<number | null>(null);
  const [recentReps, setRecentReps] = useState<RepHistoryItem[]>([]);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [userCode, setUserCode] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [latestReview, setLatestReview] = useState<RepReviewResponse | null>(
    null
  );

  const accessToken = session?.access_token ?? null;
  const selectedRoleOption = ROLE_OPTIONS.find((r) => r.id === selectedRole);
  const activeModule =
    modules.find((m) => m.id === activeModuleId) ?? modules[0] ?? null;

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

  const refreshStats = useCallback(async (token: string) => {
    setStatsLoading(true);
    setStatsError(null);
    try {
      const data = await fetchStats(token);
      setRepsLogged(data.reps_logged);
      setConfidence(data.confidence);
      setCurrentStreak(data.current_streak);
      setRecentReps(data.recent_reps);
    } catch (err) {
      setStatsError(
        err instanceof Error ? err.message : "Failed to load saved stats."
      );
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const refreshModules = useCallback(async (role: TargetRole, token: string) => {
    const roleMeta = ROLE_OPTIONS.find((r) => r.id === role);
    if (!roleMeta?.available) {
      setModules([]);
      setActiveModuleId(null);
      setModulesLoading(false);
      setModulesError(null);
      return;
    }

    setModulesLoading(true);
    setModulesError(null);
    try {
      const data = await fetchModules(role, token);
      setModules(data.modules);
      setActiveModuleId((prev) =>
        data.modules.some((m) => m.id === prev)
          ? prev
          : (data.modules[0]?.id ?? null)
      );
    } catch (err) {
      setModules([]);
      setActiveModuleId(null);
      setModulesError(
        err instanceof Error ? err.message : "Failed to load modules."
      );
    } finally {
      setModulesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;

    fetchStats(accessToken)
      .then((data) => {
        if (cancelled) return;
        setRepsLogged(data.reps_logged);
        setConfidence(data.confidence);
        setCurrentStreak(data.current_streak);
        setRecentReps(data.recent_reps);
        setStatsError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setStatsError(
          err instanceof Error ? err.message : "Failed to load saved stats."
        );
      })
      .finally(() => {
        if (!cancelled) setStatsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken) return;
    const roleMeta = ROLE_OPTIONS.find((r) => r.id === selectedRole);
    if (!roleMeta?.available) return;

    let cancelled = false;
    fetchModules(selectedRole, accessToken)
      .then((data) => {
        if (cancelled) return;
        setModules(data.modules);
        setActiveModuleId((prev) =>
          data.modules.some((m) => m.id === prev)
            ? prev
            : (data.modules[0]?.id ?? null)
        );
        setModulesError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setModules([]);
        setActiveModuleId(null);
        setModulesError(
          err instanceof Error ? err.message : "Failed to load modules."
        );
      })
      .finally(() => {
        if (!cancelled) setModulesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRole, accessToken]);

  async function handleSignOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setRepsLogged(null);
    setConfidence(null);
    setCurrentStreak(null);
    setRecentReps([]);
    setModules([]);
    setActiveModuleId(null);
    setLatestReview(null);
    setStatsError(null);
    setModulesError(null);
    setSubmitError(null);
    setUserCode("");
  }

  function handleSelectRole(role: TargetRole) {
    const roleMeta = ROLE_OPTIONS.find((r) => r.id === role);
    setSelectedRole(role);
    setLatestReview(null);
    setSubmitError(null);
    setValidationError(null);
    setModulesError(null);
    if (!roleMeta?.available) {
      setModules([]);
      setActiveModuleId(null);
      setModulesLoading(false);
    } else if (role !== selectedRole && accessToken) {
      setModulesLoading(true);
    }
  }

  function handleSelectModule(moduleId: string) {
    setActiveModuleId(moduleId);
    setLatestReview(null);
    setSubmitError(null);
    setValidationError(null);
  }

  async function handleSubmitRep() {
    if (!activeModule || !accessToken) return;

    if (!userCode.trim()) {
      setValidationError(
        "Please write your code or logic before submitting a rep."
      );
      return;
    }

    setValidationError(null);
    setSubmitError(null);
    setLatestReview(null);
    setSubmitting(true);

    try {
      const review = await submitRep(
        {
          module_id: activeModule.id,
          role: selectedRole,
          task_prompt: activeModule.task_prompt,
          user_code: userCode,
          energy_mode: energyMode,
        },
        accessToken
      );

      setLatestReview(review);
      setRepsLogged(review.reps_logged);
      setConfidence(review.confidence_after);
      setCurrentStreak(review.current_streak);
      await refreshStats(accessToken);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Could not reach backend. Make sure FastAPI is running on port 8000."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const backendBannerError = statsError || modulesError;

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-6 md:p-10 font-sans">
      <div className="max-w-4xl mx-auto space-y-6">
        <HeaderStats
          role={selectedRole}
          day={activeModule?.day ?? null}
          repsLogged={repsLogged}
          confidence={confidence}
          currentStreak={currentStreak}
          loading={statsLoading}
          userEmail={session?.user?.email}
          onSignOut={() => void handleSignOut()}
        />

        {!authReady ? (
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-sm text-zinc-400 flex items-center gap-3">
            <span className="h-4 w-4 rounded-full border-2 border-zinc-600 border-t-emerald-400 animate-spin" />
            Checking session...
          </div>
        ) : !accessToken ? (
          <AuthPanel />
        ) : (
          <>
            {backendBannerError && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-red-500/10 border border-red-500/40 text-red-300 text-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div>
                  <strong className="font-semibold">Backend unavailable: </strong>
                  {backendBannerError}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void refreshStats(accessToken);
                    void refreshModules(selectedRole, accessToken);
                  }}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-400/40 text-xs font-semibold text-red-200 transition"
                >
                  Retry Connection
                </button>
              </div>
            )}

            <RoleEnergySelector
              selectedRole={selectedRole}
              onSelectRole={handleSelectRole}
              energyMode={energyMode}
              onSelectEnergy={setEnergyMode}
            />

            {!selectedRoleOption?.available ? (
              <section className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-center space-y-3">
                <span className="inline-block text-[11px] uppercase tracking-wider px-3 py-1 rounded-full bg-zinc-800 text-amber-300 font-semibold">
                  Coming Soon
                </span>
                <h2 className="text-xl font-bold text-white">
                  {selectedRole} Track
                </h2>
                <p className="text-sm text-zinc-400 max-w-md mx-auto">
                  {selectedRoleOption?.tagline} The architecture is ready — v1
                  launches with Software Engineer daily reps first.
                </p>
                <button
                  type="button"
                  onClick={() => handleSelectRole("Software Engineer")}
                  className="mt-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs transition"
                >
                  Back to Software Engineer
                </button>
              </section>
            ) : (
              <>
                {modulesLoading ? (
                  <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-sm text-zinc-400 flex items-center gap-3">
                    <span className="h-4 w-4 rounded-full border-2 border-zinc-600 border-t-emerald-400 animate-spin" />
                    Loading {selectedRole} modules...
                  </div>
                ) : modulesError ? null : modules.length === 0 ? (
                  <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-sm text-zinc-400">
                    No active modules found for {selectedRole}. Run{" "}
                    <code className="text-emerald-300">
                      backend/sql/002_seed_modules.sql
                    </code>{" "}
                    in Supabase to seed Days 1–3.
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {modules.map((mod) => {
                        const active = activeModule?.id === mod.id;
                        return (
                          <button
                            key={mod.id}
                            type="button"
                            onClick={() => handleSelectModule(mod.id)}
                            className={`px-4 py-2 rounded-xl text-xs font-semibold transition border text-left ${
                              active
                                ? "bg-zinc-800 border-emerald-400 text-white"
                                : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700"
                            }`}
                          >
                            <div className="text-[10px] uppercase tracking-wider opacity-75">
                              Day {mod.day} · {mod.difficulty}
                            </div>
                            <div className="truncate max-w-[180px]">
                              {mod.title}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {activeModule && (
                      <ModuleCard
                        module={activeModule}
                        userCode={userCode}
                        onUserCodeChange={(value) => {
                          setUserCode(value);
                          if (validationError && value.trim()) {
                            setValidationError(null);
                          }
                        }}
                        validationError={validationError}
                        submitError={submitError}
                        submitting={submitting}
                        onSubmit={() => void handleSubmitRep()}
                      />
                    )}

                    {latestReview && <CoachFeedbackPanel review={latestReview} />}
                  </>
                )}
              </>
            )}

            <RecentRepsHistory
              reps={recentReps}
              loading={statsLoading}
              error={statsError}
            />
          </>
        )}
      </div>
    </main>
  );
}
